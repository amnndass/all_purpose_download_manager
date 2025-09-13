import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/tauri';
import { listen } from '@tauri-apps/api/event';
import { 
  Download, 
  Play, 
  Pause, 
  X, 
  FolderOpen, 
  Settings, 
  Moon, 
  Sun,
  RefreshCw,
  Trash2
} from 'lucide-react';
import DownloadCard from './components/DownloadCard';
import StatsCard from './components/StatsCard';
import { DownloadJob, DownloadStats } from './types';
import { downloadAPI } from './services/api';

function App() {
  const [downloads, setDownloads] = useState<DownloadJob[]>([]);
  const [stats, setStats] = useState<DownloadStats>({
    active: 0,
    completed: 0,
    total: 0,
    totalSize: 0
  });
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'active' | 'completed' | 'all'>('active');

  useEffect(() => {
    initializeApp();
    setupWebSocket();
  }, []);

  const initializeApp = async () => {
    try {
      await loadDownloads();
      await updateStats();
      
      // Load theme preference
      const savedTheme = localStorage.getItem('theme');
      if (savedTheme === 'dark') {
        setDarkMode(true);
        document.documentElement.classList.add('dark');
      }
    } catch (error) {
      console.error('Failed to initialize app:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupWebSocket = () => {
    const ws = new WebSocket('ws://127.0.0.1:8000/ws');
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      switch (data.type) {
        case 'progress':
          updateDownloadProgress(data.job_id, data.progress, data.speed, data.eta);
          break;
        case 'status_change':
          updateDownloadStatus(data.job_id, data.status);
          break;
        case 'new_job':
          addNewDownload(data.job);
          break;
        case 'job_deleted':
          removeDownload(data.job_id);
          break;
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  };

  const loadDownloads = async () => {
    try {
      const data = await downloadAPI.getDownloads();
      setDownloads(data);
    } catch (error) {
      console.error('Failed to load downloads:', error);
    }
  };

  const updateStats = async () => {
    try {
      const data = await downloadAPI.getDownloads();
      const active = data.filter(d => d.status === 'downloading' || d.status === 'pending').length;
      const completed = data.filter(d => d.status === 'completed').length;
      const totalSize = data.reduce((sum, d) => sum + (d.file_size || 0), 0);
      
      setStats({
        active,
        completed,
        total: data.length,
        totalSize
      });
    } catch (error) {
      console.error('Failed to update stats:', error);
    }
  };

  const updateDownloadProgress = (jobId: number, progress: number, speed: number, eta: number) => {
    setDownloads(prev => prev.map(download => 
      download.id === jobId 
        ? { ...download, progress, speed, eta }
        : download
    ));
  };

  const updateDownloadStatus = (jobId: number, status: string) => {
    setDownloads(prev => prev.map(download => 
      download.id === jobId 
        ? { ...download, status }
        : download
    ));
    updateStats();
  };

  const addNewDownload = (job: DownloadJob) => {
    setDownloads(prev => [job, ...prev]);
    updateStats();
  };

  const removeDownload = (jobId: number) => {
    setDownloads(prev => prev.filter(d => d.id !== jobId));
    updateStats();
  };

  const handlePauseResume = async (jobId: number, currentStatus: string) => {
    try {
      if (currentStatus === 'downloading') {
        await downloadAPI.pauseDownload(jobId);
      } else if (currentStatus === 'paused') {
        await downloadAPI.resumeDownload(jobId);
      }
    } catch (error) {
      console.error('Failed to pause/resume download:', error);
    }
  };

  const handleCancel = async (jobId: number) => {
    try {
      await downloadAPI.cancelDownload(jobId);
    } catch (error) {
      console.error('Failed to cancel download:', error);
    }
  };

  const handleDelete = async (jobId: number) => {
    try {
      await downloadAPI.deleteDownload(jobId);
    } catch (error) {
      console.error('Failed to delete download:', error);
    }
  };

  const openDownloadsFolder = async () => {
    try {
      await invoke('open_downloads_folder');
    } catch (error) {
      console.error('Failed to open downloads folder:', error);
    }
  };

  const toggleTheme = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    
    if (newDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const filteredDownloads = downloads.filter(download => {
    switch (selectedTab) {
      case 'active':
        return download.status === 'downloading' || download.status === 'pending' || download.status === 'paused';
      case 'completed':
        return download.status === 'completed';
      default:
        return true;
    }
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-primary-600" />
          <p className="text-gray-600 dark:text-gray-400">Loading North Star...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <Download className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">North Star</h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">Download Manager</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <button
                onClick={() => loadDownloads()}
                className="btn-ghost"
                title="Refresh"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              
              <button
                onClick={openDownloadsFolder}
                className="btn-ghost"
                title="Open Downloads Folder"
              >
                <FolderOpen className="h-4 w-4" />
              </button>
              
              <button
                onClick={toggleTheme}
                className="btn-ghost"
                title="Toggle Theme"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              
              <button className="btn-ghost" title="Settings">
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="px-6 py-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatsCard
            title="Active Downloads"
            value={stats.active}
            icon={<Download className="h-5 w-5" />}
            color="blue"
          />
          <StatsCard
            title="Completed"
            value={stats.completed}
            icon={<Play className="h-5 w-5" />}
            color="green"
          />
          <StatsCard
            title="Total Downloads"
            value={stats.total}
            icon={<RefreshCw className="h-5 w-5" />}
            color="purple"
          />
          <StatsCard
            title="Total Size"
            value={`${(stats.totalSize / (1024 * 1024 * 1024)).toFixed(1)} GB`}
            icon={<FolderOpen className="h-5 w-5" />}
            color="orange"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="-mb-px flex space-x-8">
            {[
              { key: 'active', label: 'Active', count: stats.active },
              { key: 'completed', label: 'Completed', count: stats.completed },
              { key: 'all', label: 'All', count: stats.total }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setSelectedTab(tab.key as any)}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  selectedTab === tab.key
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                {tab.label}
                <span className="ml-2 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-300 py-0.5 px-2 rounded-full text-xs">
                  {tab.count}
                </span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Downloads List */}
      <div className="px-6 py-4">
        {filteredDownloads.length === 0 ? (
          <div className="text-center py-12">
            <Download className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
              No downloads found
            </h3>
            <p className="text-gray-500 dark:text-gray-400">
              {selectedTab === 'active' 
                ? 'No active downloads. Use the browser extension to start downloading.'
                : selectedTab === 'completed'
                ? 'No completed downloads yet.'
                : 'No downloads in your history.'
              }
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDownloads.map(download => (
              <DownloadCard
                key={download.id}
                download={download}
                onPauseResume={() => handlePauseResume(download.id, download.status)}
                onCancel={() => handleCancel(download.id)}
                onDelete={() => handleDelete(download.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
