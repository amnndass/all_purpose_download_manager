from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
from database import get_db, init_db
from models import DownloadJob, DownloadRequest, DownloadResponse, DownloadStatus, VideoInfo
from downloader import download_manager
from cookie_manager import cookie_manager
#for types
from typing import List, Dict
import asyncio
import json
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="North Star Download Manager API", version="1.0.0")

# CORS middleware for browser extension
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify actual origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WebSocket connections for real-time updates
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_text(json.dumps(message))
            except:
                pass  # Connection might be closed

manager = ConnectionManager()

@app.on_event("startup")
async def startup_event():
    await init_db()
    logger.info("North Star Download Manager API started")

@app.get("/")
async def root():
    return {"message": "North Star Download Manager API"}

@app.get("/health")
async def health_check():
    return {"status": "ok", "message": "Backend is running"}

@app.get("/api/video-info")
async def get_video_info(url: str) -> VideoInfo:
    """Get video information without downloading"""
    try:
        info = await download_manager.get_video_info(url)
        return info
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to extract video info: {str(e)}")

@app.post("/api/download", response_model=DownloadResponse)
async def create_download(
    request: DownloadRequest,
    db: AsyncSession = Depends(get_db)
):
    """Create a new download job"""
    try:
        # Get video info first
        video_info = await download_manager.get_video_info(request.url)
        
        # Create download job
        job = DownloadJob(
            url=request.url,
            title=video_info.title,
            site=video_info.site,
            download_type=request.download_type,
            quality=request.quality,
            format=request.format,
            thumbnail_url=video_info.thumbnail_url,
            duration=video_info.duration,
            uploader=video_info.uploader,
            upload_date=video_info.upload_date,
            extra_metadata={"video_info": video_info.dict()}
        )
        
        db.add(job)
        await db.commit()
        await db.refresh(job)
        
        # Start download in background
        asyncio.create_task(download_manager.start_download(
            job.id, 
            progress_callback=lambda job_id, progress, speed, eta: manager.broadcast({
                "type": "progress",
                "job_id": job_id,
                "progress": progress,
                "speed": speed,
                "eta": eta
            })
        ))
        
        response = DownloadResponse.from_orm(job)
        
        # Broadcast new job to connected clients
        await manager.broadcast({
            "type": "new_job",
            "job": response.dict()
        })
        
        return response
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to create download: {str(e)}")

@app.get("/api/downloads", response_model=List[DownloadResponse])
async def get_downloads(
    status: DownloadStatus = None,
    limit: int = 50,
    offset: int = 0,
    db: AsyncSession = Depends(get_db)
):
    """Get download jobs with optional filtering"""
    query = select(DownloadJob)
    
    if status:
        query = query.where(DownloadJob.status == status)
    
    query = query.offset(offset).limit(limit).order_by(DownloadJob.created_at.desc())
    
    result = await db.execute(query)
    jobs = result.scalars().all()
    
    return [DownloadResponse.from_orm(job) for job in jobs]

@app.get("/api/downloads/{job_id}", response_model=DownloadResponse)
async def get_download(job_id: int, db: AsyncSession = Depends(get_db)):
    """Get a specific download job"""
    result = await db.execute(select(DownloadJob).where(DownloadJob.id == job_id))
    job = result.scalar_one_or_none()
    
    if not job:
        raise HTTPException(status_code=404, detail="Download not found")
    
    return DownloadResponse.from_orm(job)

@app.post("/api/downloads/{job_id}/pause")
async def pause_download(job_id: int, db: AsyncSession = Depends(get_db)):
    """Pause a download"""
    await download_manager.pause_download(job_id)
    
    await manager.broadcast({
        "type": "status_change",
        "job_id": job_id,
        "status": "paused"
    })
    
    return {"message": "Download paused"}

@app.post("/api/downloads/{job_id}/resume")
async def resume_download(job_id: int, db: AsyncSession = Depends(get_db)):
    """Resume a paused download"""
    await download_manager.resume_download(job_id)
    
    await manager.broadcast({
        "type": "status_change",
        "job_id": job_id,
        "status": "downloading"
    })
    
    return {"message": "Download resumed"}

@app.post("/api/downloads/{job_id}/cancel")
async def cancel_download(job_id: int, db: AsyncSession = Depends(get_db)):
    """Cancel a download"""
    await download_manager.cancel_download(job_id)
    
    await manager.broadcast({
        "type": "status_change",
        "job_id": job_id,
        "status": "cancelled"
    })
    
    return {"message": "Download cancelled"}

@app.delete("/api/downloads/{job_id}")
async def delete_download(job_id: int, db: AsyncSession = Depends(get_db)):
    """Delete a download job from history"""
    # Cancel if still active
    await download_manager.cancel_download(job_id)
    
    # Delete from database
    await db.execute(delete(DownloadJob).where(DownloadJob.id == job_id))
    await db.commit()
    
    await manager.broadcast({
        "type": "job_deleted",
        "job_id": job_id
    })
    
    return {"message": "Download deleted"}

@app.post("/api/cookies/upload")
async def upload_cookies(domain: str, cookies: List[Dict]):
    """Upload cookies from browser extension"""
    try:
        cookie_file = cookie_manager.save_cookies_from_extension(cookies, domain)
        return {"message": f"Cookies saved for {domain}", "cookie_file": cookie_file}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to save cookies: {str(e)}")

@app.post("/api/cookies/extract")
async def extract_browser_cookies(browser: str = "chrome", domain: str = "instagram.com"):
    """Extract cookies from browser"""
    try:
        cookie_file = cookie_manager.extract_browser_cookies(browser, domain)
        if cookie_file:
            return {"message": f"Cookies extracted for {domain}", "cookie_file": cookie_file}
        else:
            raise HTTPException(status_code=404, detail="No cookies found")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to extract cookies: {str(e)}")

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for real-time updates"""
    await manager.connect(websocket)
    try:
        while True:
            # Keep connection alive
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)