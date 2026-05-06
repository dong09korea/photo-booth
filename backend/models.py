from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base

class Booth(Base):
    __tablename__ = "booths"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    location = Column(String, nullable=True)
    status = Column(String, default="active")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    devices = relationship("Device", back_populates="booth", cascade="all, delete-orphan")
    sessions = relationship("Session", back_populates="booth", cascade="all, delete-orphan")

class Device(Base):
    __tablename__ = "devices"
    id = Column(Integer, primary_key=True, index=True)
    booth_id = Column(Integer, ForeignKey("booths.id"))
    device_name = Column(String)
    device_role = Column(String) # main, camera, admin, aerial, orbit
    angle_name = Column(String, nullable=True)
    angle_order = Column(Integer, default=0)
    connection_status = Column(String, default="disconnected")
    last_seen_at = Column(DateTime, nullable=True)
    capabilities_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    booth = relationship("Booth", back_populates="devices")

class Session(Base):
    __tablename__ = "sessions"
    id = Column(Integer, primary_key=True, index=True)
    booth_id = Column(Integer, ForeignKey("booths.id"))
    mode = Column(String) # four_cut, multi_angle, aerial, orbit_180
    selected_frame_id = Column(String, nullable=True)
    selected_filter_id = Column(String, nullable=True)
    status = Column(String, default="created") # created, ready, capturing, processing, completed, failed, expired
    download_token = Column(String, unique=True, index=True, nullable=True)
    qr_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime, nullable=True)
    expired_at = Column(DateTime, nullable=True)

    booth = relationship("Booth", back_populates="sessions")
    photos = relationship("SessionPhoto", back_populates="session", cascade="all, delete-orphan")
    outputs = relationship("FinalOutput", back_populates="session", cascade="all, delete-orphan")

class SessionPhoto(Base):
    __tablename__ = "session_photos"
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("sessions.id"))
    device_id = Column(Integer, ForeignKey("devices.id"), nullable=True)
    shot_order = Column(Integer)
    angle_name = Column(String, nullable=True)
    original_file_path = Column(String, nullable=True)
    processed_file_path = Column(String, nullable=True)
    capture_status = Column(String, default="pending") # pending, capturing, uploaded, failed
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    session = relationship("Session", back_populates="photos")

class FinalOutput(Base):
    __tablename__ = "final_outputs"
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("sessions.id"))
    output_type = Column(String) # final_image, gif, mp4, original_zip
    file_path = Column(String)
    download_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    session = relationship("Session", back_populates="outputs")
