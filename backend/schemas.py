from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class BoothBase(BaseModel):
    name: str
    location: Optional[str] = None
    status: Optional[str] = "active"

class BoothCreate(BoothBase):
    pass

class Booth(BoothBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DeviceBase(BaseModel):
    device_name: str
    device_role: str
    angle_name: Optional[str] = None
    angle_order: Optional[int] = 0

class DeviceCreate(DeviceBase):
    booth_id: int

class DeviceUpdate(BaseModel):
    device_name: Optional[str] = None
    device_role: Optional[str] = None
    angle_name: Optional[str] = None
    angle_order: Optional[int] = None

class Device(DeviceBase):
    id: int
    booth_id: int
    connection_status: str
    last_seen_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True

class SessionCreate(BaseModel):
    booth_id: int
    mode: str
    selected_frame_id: Optional[str] = None
    selected_filter_id: Optional[str] = None

class Session(BaseModel):
    id: int
    booth_id: int
    mode: str
    status: str
    download_token: Optional[str]
    qr_url: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True
