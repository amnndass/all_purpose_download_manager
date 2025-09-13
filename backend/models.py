from sqlalchemy import Column, Integer, String, DateTime, Float, Boolean, Text, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.sql import func
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from datetime import datetime
from enum import Enum

Base = declarative_base()

class DownloadStatus(str, Enum):
    PENDING = "pending"
    DOWNLOADING = "downloading"
    PAUSED = "paused"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"

class DownloadType(str, Enum):
    VIDEO = "video"
    AUDIO = "audio"
    PLAYLIST = "playlist"

class DownloadJob(Base):
    __tablename__ = "download_jobs"
    
    id = Column(Integer, primary_key=True, index=True)
    url = Column(String, nullable=False)
    title = Column(String)
    site = Column(String)
    status = Column(String, default=DownloadStatus.PENDING)
    download_type = Column(String, default=DownloadType.VIDEO)
    quality = Column(String)
    format = Column(String)
    file_path = Column(String)
    file_size = Column(Integer, default=0)
    downloaded_bytes = Column(Integer, default=0)
    progress = Column(Float, default=0.0)
    speed = Column(Float, default=0.0)
    eta = Column(Integer)
    thumbnail_url = Column(String)
    duration = Column(Integer)
    uploader = Column(String)
    upload_date = Column(String)
    created_at = Column(DateTime, default=func.now())
    started_at = Column(DateTime)
    completed_at = Column(DateTime)
    error_message = Column(Text)
    extra_metadata = Column(JSON)

# Pydantic models for API
class DownloadRequest(BaseModel):
    url: str
    download_type: DownloadType = DownloadType.VIDEO
    quality: Optional[str] = "best"
    format: Optional[str] = None
    audio_only: bool = False

class DownloadResponse(BaseModel):
    model_config = {"from_attributes": True}
    
    id: int
    url: str
    title: Optional[str]
    site: Optional[str]
    status: DownloadStatus
    download_type: DownloadType
    quality: Optional[str]
    format: Optional[str]
    file_path: Optional[str]
    file_size: int
    downloaded_bytes: int
    progress: float
    speed: float
    eta: Optional[int]
    thumbnail_url: Optional[str]
    duration: Optional[int]
    uploader: Optional[str]
    upload_date: Optional[str]
    created_at: datetime
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    error_message: Optional[str]
    extra_metadata: Optional[Dict[str, Any]]

class QualityOption(BaseModel):
    format_id: str
    quality: str
    ext: str
    filesize: Optional[int]
    vcodec: Optional[str]
    acodec: Optional[str]
    resolution: Optional[str]

class VideoInfo(BaseModel):
    url: str
    title: str
    site: str
    duration: Optional[int]
    uploader: Optional[str]
    upload_date: Optional[str]
    thumbnail_url: Optional[str]
    qualities: List[QualityOption]
    supports_audio_only: bool
