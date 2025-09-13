import { DownloadJob, VideoInfo } from '../types';

const API_BASE = 'http://127.0.0.1:8000/api';

class DownloadAPI {
  async getDownloads(status?: string, limit = 50, offset = 0): Promise<DownloadJob[]> {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    params.append('limit', limit.toString());
    params.append('offset', offset.toString());

    const response = await fetch(`${API_BASE}/downloads?${params}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch downloads: ${response.statusText}`);
    }
    return response.json();
  }

  async getDownload(jobId: number): Promise<DownloadJob> {
    const response = await fetch(`${API_BASE}/downloads/${jobId}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch download: ${response.statusText}`);
    }
    return response.json();
  }

  async createDownload(data: {
    url: string;
    download_type?: string;
    quality?: string;
    format?: string;
    audio_only?: boolean;
  }): Promise<DownloadJob> {
    const response = await fetch(`${API_BASE}/download`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`Failed to create download: ${response.statusText}`);
    }
    return response.json();
  }

  async pauseDownload(jobId: number): Promise<void> {
    const response = await fetch(`${API_BASE}/downloads/${jobId}/pause`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Failed to pause download: ${response.statusText}`);
    }
  }

  async resumeDownload(jobId: number): Promise<void> {
    const response = await fetch(`${API_BASE}/downloads/${jobId}/resume`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Failed to resume download: ${response.statusText}`);
    }
  }

  async cancelDownload(jobId: number): Promise<void> {
    const response = await fetch(`${API_BASE}/downloads/${jobId}/cancel`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Failed to cancel download: ${response.statusText}`);
    }
  }

  async deleteDownload(jobId: number): Promise<void> {
    const response = await fetch(`${API_BASE}/downloads/${jobId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(`Failed to delete download: ${response.statusText}`);
    }
  }

  async getVideoInfo(url: string): Promise<VideoInfo> {
    const response = await fetch(`${API_BASE}/video-info?url=${encodeURIComponent(url)}`);
    if (!response.ok) {
      throw new Error(`Failed to get video info: ${response.statusText}`);
    }
    return response.json();
  }
}

export const downloadAPI = new DownloadAPI();
