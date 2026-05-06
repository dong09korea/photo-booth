from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect, UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base, get_db
import models
import schemas
from typing import List, Dict
import json
import uuid
import os
import shutil
from PIL import Image
import imageio
import socket

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("uploads/sessions", exist_ok=True)

# Serve uploaded files statically
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "localhost"

@app.get("/api/server-info")
def server_info():
    return {"lan_ip": get_lan_ip()}

class ConnectionManager:
    def __init__(self):
        # booth_id -> {device_id: websocket}
        self.active_connections: Dict[int, Dict[int, WebSocket]] = {}

    async def connect(self, websocket: WebSocket, booth_id: int, device_id: int):
        await websocket.accept()
        if booth_id not in self.active_connections:
            self.active_connections[booth_id] = {}
        self.active_connections[booth_id][device_id] = websocket

    def disconnect(self, booth_id: int, device_id: int):
        if booth_id in self.active_connections:
            if device_id in self.active_connections[booth_id]:
                del self.active_connections[booth_id][device_id]

    async def broadcast_to_booth(self, booth_id: int, message: dict):
        if booth_id in self.active_connections:
            for device_id, connection in list(self.active_connections[booth_id].items()):
                try:
                    await connection.send_text(json.dumps(message))
                except Exception:
                    pass

    async def send_to_device(self, booth_id: int, device_id: int, message: dict):
        if booth_id in self.active_connections and device_id in self.active_connections[booth_id]:
            try:
                await self.active_connections[booth_id][device_id].send_text(json.dumps(message))
            except Exception:
                pass

manager = ConnectionManager()

@app.post("/api/booths", response_model=schemas.Booth)
def create_booth(booth: schemas.BoothCreate, db: Session = Depends(get_db)):
    db_booth = models.Booth(**booth.model_dump())
    db.add(db_booth)
    db.commit()
    db.refresh(db_booth)
    return db_booth

@app.get("/api/booths", response_model=List[schemas.Booth])
def get_booths(db: Session = Depends(get_db)):
    return db.query(models.Booth).all()

@app.delete("/api/booths/{booth_id}")
def delete_booth(booth_id: int, db: Session = Depends(get_db)):
    db_booth = db.query(models.Booth).filter(models.Booth.id == booth_id).first()
    if not db_booth:
        raise HTTPException(status_code=404, detail="Booth not found")
    
    # Optional: Delete associated devices and sessions, or let cascade handle it.
    # For MVP, just delete the booth itself.
    db.delete(db_booth)
    db.commit()
    return {"message": "Booth deleted"}

@app.post("/api/devices/register", response_model=schemas.Device)
def register_device(device: schemas.DeviceCreate, db: Session = Depends(get_db)):
    db_device = models.Device(**device.model_dump())
    db.add(db_device)
    db.commit()
    db.refresh(db_device)
    return db_device

@app.get("/api/booths/{booth_id}/devices", response_model=List[schemas.Device])
def get_devices(booth_id: int, db: Session = Depends(get_db)):
    return db.query(models.Device).filter(models.Device.booth_id == booth_id).all()

@app.patch("/api/devices/{device_id}", response_model=schemas.Device)
def update_device(device_id: int, device: schemas.DeviceUpdate, db: Session = Depends(get_db)):
    db_device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not db_device:
        raise HTTPException(status_code=404, detail="Device not found")
    for key, value in device.model_dump(exclude_unset=True).items():
        setattr(db_device, key, value)
    db.commit()
    db.refresh(db_device)
    return db_device

@app.post("/api/sessions", response_model=schemas.Session)
def create_session(session: schemas.SessionCreate, db: Session = Depends(get_db)):
    db_session = models.Session(**session.model_dump(), download_token=str(uuid.uuid4()))
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    
    os.makedirs(f"uploads/sessions/{db_session.id}/originals", exist_ok=True)
    os.makedirs(f"uploads/sessions/{db_session.id}/processed", exist_ok=True)
    os.makedirs(f"uploads/sessions/{db_session.id}/outputs", exist_ok=True)
    
    return db_session

@app.post("/api/sessions/{session_id}/start")
async def start_session(session_id: int, db: Session = Depends(get_db)):
    db_session = db.query(models.Session).filter(models.Session.id == session_id).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    db_session.status = "capturing"
    db.commit()
    
    booth_id = db_session.booth_id
    mode = db_session.mode
    devices = db.query(models.Device).filter(models.Device.booth_id == booth_id).all()
    
    # Broadcast start capture
    await manager.broadcast_to_booth(booth_id, {
        "event": "start_capture",
        "session_id": session_id,
        "mode": mode
    })
    
    return {"message": "Session started"}

@app.post("/api/sessions/{session_id}/photos/upload")
async def upload_photo(
    session_id: int, 
    device_id: int = Form(...), 
    shot_order: int = Form(...), 
    file: UploadFile = File(...), 
    db: Session = Depends(get_db)
):
    file_location = f"uploads/sessions/{session_id}/originals/{device_id}_{shot_order}_{file.filename}"
    with open(file_location, "wb+") as file_object:
        shutil.copyfileobj(file.file, file_object)
        
    photo = models.SessionPhoto(
        session_id=session_id,
        device_id=device_id,
        shot_order=shot_order,
        original_file_path=file_location,
        capture_status="uploaded"
    )
    db.add(photo)
    db.commit()
    
    # Check if we should generate output
    # For now, let's just trigger complete from frontend or handle it here
    
    return {"message": "Photo uploaded successfully"}

@app.get("/api/sessions/by-token/{token}")
def get_session_by_token(token: str, db: Session = Depends(get_db)):
    db_session = db.query(models.Session).filter(models.Session.download_token == token).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    photos = db.query(models.SessionPhoto).filter(models.SessionPhoto.session_id == db_session.id).all()
    photo_urls = []
    for p in photos:
        normalized = p.original_file_path.replace("\\", "/")
        if normalized.startswith("uploads/"):
            normalized = normalized[len("uploads/"):]
        photo_urls.append(f"/uploads/{normalized}")
    
    return {
        "session_id": db_session.id,
        "mode": db_session.mode,
        "created_at": str(db_session.created_at),
        "photo_urls": photo_urls
    }

@app.websocket("/ws/booths/{booth_id}/devices/{device_id}")
async def websocket_endpoint(websocket: WebSocket, booth_id: int, device_id: int, db: Session = Depends(get_db)):
    await manager.connect(websocket, booth_id, device_id)
    
    # Update device connection status
    db_device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if db_device:
        db_device.connection_status = "connected"
        db.commit()
        
    await manager.broadcast_to_booth(booth_id, {
        "event": "device_state_updated"
    })
        
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("event") == "photo_uploaded":
                 await manager.broadcast_to_booth(booth_id, {
                    "event": "photo_uploaded",
                    "session_id": message.get("session_id")
                 })
                 
            if message.get("event") == "capture_done":
                await manager.broadcast_to_booth(booth_id, {
                    "event": "capture_done",
                    "device_id": device_id
                })

            if message.get("event") == "video_frame":
                await manager.broadcast_to_booth(booth_id, {
                    "event": "video_frame",
                    "device_id": device_id,
                    "frame": message.get("frame")
                })
            
    except WebSocketDisconnect:
        manager.disconnect(booth_id, device_id)
        db_device = db.query(models.Device).filter(models.Device.id == device_id).first()
        if db_device:
            db_device.connection_status = "disconnected"
            db.commit()
        await manager.broadcast_to_booth(booth_id, {
            "event": "device_state_updated"
        })
