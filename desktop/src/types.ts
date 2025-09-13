export interface DownloadJob {
  id: number;
  url: string;
  title: string;
  site: string;
  status: 'pending' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled';
  download_type: 'video' | 'audio' | 'playlist';
  quality?: string;
  format?: string;
  file_path?: string;
  file_size: number;
  downloaded_bytes: number;
  progress: number;
  speed: number;
  eta: number;
  thumbnail_url?: string;
  duration?: number;
  uploader?: string;
  upload_date?: string;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  error_message?: string;
  extra_metadata?: any;
}

export interface DownloadStats {
  active: number;
  completed: number;
  total: number;
  totalSize: number;
}

export interface VideoInfo {
  url: string;
  title: string;
  site: string;
  duration?: number;
  uploader?: string;
  upload_date?: string;
  thumbnail_url?: string;
  qualities: QualityOption[];
  supports_audio_only: boolean;
}

export interface QualityOption {
  format_id: string;
  quality: string;
  ext: string;
  filesize?: number;
  vcodec?: string;
  acodec?: string;
  resolution?: string;
}