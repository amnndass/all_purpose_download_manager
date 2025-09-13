import React from 'react';
import { Play, Pause, X, Trash2, Download, Clock, FolderOpen, ExternalLink } from 'lucide-react';

interface DownloadJob {
  id: number;
  url: string;
  title: string;
  site: string;
  status: string;
  progress: number;
  speed: number;
  eta: number;
  file_size: number;
  downloaded_bytes: number;
  thumbnail_url?: string;
  file_path?: string;
}

interface DownloadCardProps {
  download: DownloadJob;
  onPauseResume: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

const DownloadCard: React.FC<DownloadCardProps> = ({
  download,
  onPauseResume,
  onCancel,
  onDelete
}) => {
  const openFile = async () => {
    if (download.file_path && download.status === 'completed') {
      try {
        // Use Tauri's shell API to open the file
        const { open } = await import('@tauri-apps/api/shell');
        await open(download.file_path);
      } catch (error) {
        console.error('Failed to open file:', error);
      }
    }
  };

  const openDownloadsFolder = async () => {
    try {
      // Use Tauri's shell API to open the downloads folder
      const { open } = await import('@tauri-apps/api/shell');
      await open('downloads');
    } catch (error) {
      console.error('Failed to open downloads folder:', error);
    }
  };
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatSpeed = (speed: number) => {
    return formatBytes(speed) + '/s';
  };

  const formatTime = (seconds: number) => {
    if (!seconds || seconds === Infinity) return '--:--';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'downloading': return 'text-blue-600 bg-blue-100';
      case 'completed': return 'text-green-600 bg-green-100';
      case 'paused': return 'text-yellow-600 bg-yellow-100';
      case 'failed': return 'text-red-600 bg-red-100';
      case 'cancelled': return 'text-gray-600 bg-gray-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
      <div className="flex items-start space-x-4">
        {/* Thumbnail */}
        <div className="flex-shrink-0">
          {download.thumbnail_url ? (
            <img
              src={download.thumbnail_url}
              alt={download.title}
              className="w-16 h-12 object-cover rounded"
            />
          ) : (
            <div className="w-16 h-12 bg-gray-200 dark:bg-gray-700 rounded flex items-center justify-center">
              <Download className="h-6 w-6 text-gray-400" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                {download.title || 'Unknown Title'}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {download.site} • {download.url}
              </p>
            </div>
            
            <div className="flex items-center space-x-1 ml-4">
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(download.status)}`}>
                {download.status}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          {download.status === 'downloading' || download.status === 'paused' ? (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                <span>{download.progress.toFixed(1)}%</span>
                <span>{formatBytes(download.downloaded_bytes)} / {formatBytes(download.file_size)}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${download.progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                <span className="flex items-center">
                  <Download className="h-3 w-3 mr-1" />
                  {formatSpeed(download.speed)}
                </span>
                <span className="flex items-center">
                  <Clock className="h-3 w-3 mr-1" />
                  {formatTime(download.eta)}
                </span>
              </div>
            </div>
          ) : download.status === 'completed' ? (
            <div className="mt-2">
              <div className="text-xs text-green-600 dark:text-green-400 mb-2">
                Downloaded {formatBytes(download.file_size)}
              </div>
              {download.file_path && (
                <div className="text-xs text-gray-600 dark:text-gray-400 truncate">
                  📁 {download.file_path}
                </div>
              )}
            </div>
          ) : null}

          {/* Actions */}
          <div className="flex items-center justify-end space-x-2 mt-3">
            {download.status === 'completed' && download.file_path && (
              <>
                <button
                  onClick={openFile}
                  className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                  title="Open File"
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
                <button
                  onClick={openDownloadsFolder}
                  className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                  title="Open Downloads Folder"
                >
                  <FolderOpen className="h-4 w-4" />
                </button>
              </>
            )}
            {(download.status === 'downloading' || download.status === 'paused') && (
              <>
                <button
                  onClick={onPauseResume}
                  className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                  title={download.status === 'downloading' ? 'Pause' : 'Resume'}
                >
                  {download.status === 'downloading' ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={onCancel}
                  className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                  title="Cancel"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              onClick={onDelete}
              className="p-1 text-gray-400 hover:text-red-600 transition-colors"
              title="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DownloadCard;