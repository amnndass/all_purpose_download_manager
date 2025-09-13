import asyncio
import os
import json
import yt_dlp
from typing import Dict, List, Optional, Callable
from models import DownloadJob, DownloadStatus, VideoInfo, QualityOption
from database import AsyncSessionLocal
from sqlalchemy import select, update
from datetime import datetime
import logging
from cookie_manager import cookie_manager

logger = logging.getLogger(__name__)

class DownloadManager:
    def __init__(self, download_dir: str = "./downloads"):
        self.download_dir = download_dir
        self.active_downloads: Dict[int, asyncio.Task] = {}
        self.progress_callbacks: Dict[int, Callable] = {}
        
        # Ensure download directory exists
        os.makedirs(download_dir, exist_ok=True)
        
        # Cookie manager reference
        self.cookie_manager = cookie_manager
        
        # yt-dlp options
        self.ydl_opts_base = {
            'format': 'best',
            'outtmpl': os.path.join(download_dir, '%(title)s.%(ext)s'),
            'writeinfojson': True,
            'writethumbnail': True,
            'ignoreerrors': False,
            # Add headers to avoid throttling
            'http_headers': {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            # Retry settings
            'retries': 3,
            'fragment_retries': 3,
            'extractor_retries': 3,
            # Throttling settings
            'sleep_interval': 1,
            'max_sleep_interval': 5,
        }

    async def get_video_info(self, url: str) -> VideoInfo:
        """Extract video information without downloading"""
        ydl_opts = {
            **self.ydl_opts_base,
            'quiet': True,
            'no_warnings': True,
        }
        
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            try:
                info = ydl.extract_info(url, download=False)
                
                # Handle playlists
                if 'entries' in info:
                    info = info['entries'][0]  # Get first video for now
                
                # Extract quality options
                qualities = []
                if 'formats' in info:
                    for fmt in info['formats']:
                        if fmt.get('vcodec') != 'none' or fmt.get('acodec') != 'none':
                            qualities.append(QualityOption(
                                format_id=fmt['format_id'],
                                quality=fmt.get('format_note', 'Unknown'),
                                ext=fmt['ext'],
                                filesize=fmt.get('filesize'),
                                vcodec=fmt.get('vcodec'),
                                acodec=fmt.get('acodec'),
                                resolution=fmt.get('resolution')
                            ))
                
                # Convert duration from float to int (seconds)
                duration = info.get('duration')
                if duration is not None:
                    duration = int(duration)
                
                return VideoInfo(
                    url=url,
                    title=info.get('title', 'Unknown'),
                    site=info.get('extractor', 'Unknown'),
                    duration=duration,
                    uploader=info.get('uploader'),
                    upload_date=info.get('upload_date'),
                    thumbnail_url=info.get('thumbnail'),
                    qualities=qualities,
                    supports_audio_only=any(fmt.get('acodec') != 'none' for fmt in info.get('formats', []))
                )
                
            except Exception as e:
                logger.error(f"Error extracting info for {url}: {e}")
                raise

    async def start_download(self, job_id: int, progress_callback: Optional[Callable] = None):
        """Start downloading a job"""
        if job_id in self.active_downloads:
            return  # Already downloading
        
        if progress_callback:
            self.progress_callbacks[job_id] = progress_callback
        
        task = asyncio.create_task(self._download_worker(job_id))
        self.active_downloads[job_id] = task
        
        try:
            await task
        except asyncio.CancelledError:
            logger.info(f"Download {job_id} was cancelled")
        finally:
            self.active_downloads.pop(job_id, None)
            self.progress_callbacks.pop(job_id, None)

    async def pause_download(self, job_id: int):
        """Pause a download"""
        if job_id in self.active_downloads:
            self.active_downloads[job_id].cancel()
            
            async with AsyncSessionLocal() as session:
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(status=DownloadStatus.PAUSED)
                )
                await session.commit()

    async def resume_download(self, job_id: int):
        """Resume a paused download"""
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(DownloadJob).where(DownloadJob.id == job_id)
            )
            job = result.scalar_one_or_none()
            
            if job and job.status == DownloadStatus.PAUSED:
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(status=DownloadStatus.PENDING)
                )
                await session.commit()
                
                await self.start_download(job_id)

    async def cancel_download(self, job_id: int):
        """Cancel a download and clean up files"""
        if job_id in self.active_downloads:
            self.active_downloads[job_id].cancel()
        
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(DownloadJob).where(DownloadJob.id == job_id)
            )
            job = result.scalar_one_or_none()
            
            if job:
                # Clean up partial files
                if job.file_path and os.path.exists(job.file_path):
                    try:
                        os.remove(job.file_path)
                    except OSError:
                        pass
                
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(status=DownloadStatus.CANCELLED)
                )
                await session.commit()

    async def _download_worker(self, job_id: int):
        """Worker function that handles the actual download"""
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(DownloadJob).where(DownloadJob.id == job_id)
            )
            job = result.scalar_one_or_none()
            
            if not job:
                return
            
            try:
                # Update status to downloading
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(
                        status=DownloadStatus.DOWNLOADING,
                        started_at=datetime.utcnow()
                    )
                )
                await session.commit()
                
                # Configure yt-dlp options
                def progress_hook(d):
                    # Run progress hook in thread-safe way
                    try:
                        loop = asyncio.get_event_loop()
                        if loop.is_running():
                            asyncio.create_task(self._progress_hook(job_id, d))
                    except RuntimeError:
                        # No event loop running, skip progress update
                        pass
                
                ydl_opts = {
                    **self.ydl_opts_base,
                    'progress_hooks': [progress_hook],
                }
                
                # Add cookies for Instagram authentication
                if 'instagram.com' in job.url:
                    ydl_opts = cookie_manager.update_yt_dlp_options(ydl_opts, 'instagram.com')
                
                # Set quality/format options
                if job.download_type == "audio":
                    ydl_opts.update({
                        'format': 'bestaudio/best',
                        'postprocessors': [{
                            'key': 'FFmpegExtractAudio',
                            'preferredcodec': 'mp3',
                            'preferredquality': '192',
                        }]
                    })
                elif job.quality and job.quality != "best":
                    ydl_opts['format'] = job.quality
                
                # Download the video
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    await asyncio.get_event_loop().run_in_executor(
                        None, ydl.download, [job.url]
                    )
                
                # Update status to completed
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(
                        status=DownloadStatus.COMPLETED,
                        completed_at=datetime.utcnow(),
                        progress=100.0
                    )
                )
                await session.commit()
                
            except Exception as e:
                logger.error(f"Download failed for job {job_id}: {e}")
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(
                        status=DownloadStatus.FAILED,
                        error_message=str(e)
                    )
                )
                await session.commit()

    async def _progress_hook(self, job_id: int, d: Dict):
        """Handle download progress updates"""
        if d['status'] == 'downloading':
            downloaded = d.get('downloaded_bytes', 0)
            total = d.get('total_bytes') or d.get('total_bytes_estimate', 0)
            speed = d.get('speed', 0)
            eta = d.get('eta', 0)
            
            progress = (downloaded / total * 100) if total > 0 else 0
            
            async with AsyncSessionLocal() as session:
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(
                        downloaded_bytes=downloaded,
                        file_size=total,
                        progress=progress,
                        speed=speed or 0,
                        eta=eta
                    )
                )
                await session.commit()
            
            # Call progress callback if registered
            if job_id in self.progress_callbacks:
                callback = self.progress_callbacks[job_id]
                await callback(job_id, progress, speed, eta)
        
        elif d['status'] == 'finished':
            # Download completed - update status and file path
            filename = d.get('filename', '')
            file_size = d.get('total_bytes', 0)
            
            async with AsyncSessionLocal() as session:
                await session.execute(
                    update(DownloadJob)
                    .where(DownloadJob.id == job_id)
                    .values(
                        status=DownloadStatus.COMPLETED,
                        file_path=filename,
                        file_size=file_size,
                        downloaded_bytes=file_size,
                        progress=100.0,
                        completed_at=datetime.utcnow()
                    )
                )
                await session.commit()

# Global download manager instance
download_manager = DownloadManager()