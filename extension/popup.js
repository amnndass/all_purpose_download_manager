// North Star Download Manager - Popup Script
(function() {
    'use strict';

    // DOM Elements
    const themeToggle = document.getElementById('themeToggle');
    const noVideoDetected = document.getElementById('noVideoDetected');
    const videoDetected = document.getElementById('videoDetected');
    const downloadStatus = document.getElementById('downloadStatus');
    const videoThumbnail = document.getElementById('videoThumbnail');
    const videoTitle = document.getElementById('videoTitle');
    const videoSite = document.getElementById('videoSite');
    const downloadType = document.getElementById('downloadType');
    const quality = document.getElementById('quality');
    const downloadBtn = document.getElementById('downloadBtn');
    const openAppBtn = document.getElementById('openAppBtn');
    const statusText = document.getElementById('statusText');
    const activeDownloads = document.getElementById('activeDownloads');
    const totalDownloads = document.getElementById('totalDownloads');

    // State
    let currentVideoInfo = null;
    let currentTheme = 'light';

    // Initialize
    async function initialize() {
        loadTheme();
        setupEventListeners();
        await checkCurrentTab();
        await updateStats();
    }

    // Theme Management
    function loadTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        setTheme(savedTheme);
    }

    function setTheme(theme) {
        currentTheme = theme;
        document.body.setAttribute('data-theme', theme);
        themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
        localStorage.setItem('theme', theme);
    }

    function toggleTheme() {
        setTheme(currentTheme === 'dark' ? 'light' : 'dark');
    }

    // Event Listeners
    function setupEventListeners() {
        themeToggle.addEventListener('click', toggleTheme);
        downloadBtn.addEventListener('click', handleDownload);
        openAppBtn.addEventListener('click', openDesktopApp);
    }

    // Check current tab for video content
    async function checkCurrentTab() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab) {
                showNoVideo();
                return;
            }

            const url = tab.url;
            const isYouTube = url.includes('youtube.com/watch');
            const isInstagram = url.includes('instagram.com');

            if (isYouTube) {
                await handleYouTubeVideo(tab);
            } else if (isInstagram) {
                await handleInstagramContent(tab);
            } else {
                showNoVideo();
            }
        } catch (error) {
            console.error('Error checking current tab:', error);
            showNoVideo();
        }
    }

    // Handle YouTube video detection
    async function handleYouTubeVideo(tab) {
        try {
            const videoId = new URLSearchParams(new URL(tab.url).search).get('v');
            if (!videoId) {
                showNoVideo();
                return;
            }

            // Get video info from backend
            const response = await fetch(`http://127.0.0.1:8000/api/video-info?url=${encodeURIComponent(tab.url)}`);
            
            if (response.ok) {
                const videoInfo = await response.json();
                showVideoDetected({
                    url: tab.url,
                    title: videoInfo.title || tab.title,
                    thumbnail: videoInfo.thumbnail || '',
                    site: 'YouTube',
                    duration: videoInfo.duration,
                    uploader: videoInfo.uploader
                });
            } else {
                // Fallback to basic info
                showVideoDetected({
                    url: tab.url,
                    title: tab.title.replace(' - YouTube', ''),
                    thumbnail: '',
                    site: 'YouTube'
                });
            }
        } catch (error) {
            console.error('Error handling YouTube video:', error);
            // Fallback to basic info
            showVideoDetected({
                url: tab.url,
                title: tab.title.replace(' - YouTube', ''),
                thumbnail: '',
                site: 'YouTube'
            });
        }
    }

    // Handle Instagram content detection
    async function handleInstagramContent(tab) {
        try {
            // Check if it's a post, reel, or story
            const url = tab.url;
            let contentType = 'Post';
            
            if (url.includes('/reel/')) {
                contentType = 'Reel';
            } else if (url.includes('/stories/')) {
                contentType = 'Story';
            }

            showVideoDetected({
                url: tab.url,
                title: `Instagram ${contentType}`,
                thumbnail: '',
                site: 'Instagram'
            });
        } catch (error) {
            console.error('Error handling Instagram content:', error);
            showNoVideo();
        }
    }

    // Show no video state
    function showNoVideo() {
        noVideoDetected.style.display = 'flex';
        videoDetected.style.display = 'none';
        downloadStatus.style.display = 'none';
        currentVideoInfo = null;
    }

    // Show video detected state
    function showVideoDetected(videoInfo) {
        currentVideoInfo = videoInfo;
        
        videoTitle.textContent = videoInfo.title;
        videoSite.textContent = videoInfo.site;
        
        if (videoInfo.thumbnail) {
            videoThumbnail.src = videoInfo.thumbnail;
            videoThumbnail.style.display = 'block';
        } else {
            videoThumbnail.style.display = 'none';
        }

        noVideoDetected.style.display = 'none';
        videoDetected.style.display = 'block';
        downloadStatus.style.display = 'none';
    }

    // Handle download
    async function handleDownload() {
        if (!currentVideoInfo) return;

        const downloadTypeValue = downloadType.value;
        const qualityValue = quality.value;

        downloadBtn.disabled = true;
        downloadBtn.innerHTML = '<span class="btn-icon">⏳</span>Downloading...';

        showStatus('Starting download...', 'loading');

        try {
            const response = await fetch('http://127.0.0.1:8000/api/download', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    url: currentVideoInfo.url,
                    download_type: downloadTypeValue,
                    quality: qualityValue
                })
            });

            if (response.ok) {
                const result = await response.json();
                showStatus('Download started successfully!', 'success');
                await updateStats();
                
                setTimeout(() => {
                    downloadBtn.disabled = false;
                    downloadBtn.innerHTML = '<span class="btn-icon">⬇️</span>Download';
                    hideStatus();
                }, 2000);
            } else {
                const error = await response.json();
                throw new Error(error.detail || 'Download failed');
            }
        } catch (error) {
            console.error('Download error:', error);
            showStatus(`Error: ${error.message}`, 'error');
            
            setTimeout(() => {
                downloadBtn.disabled = false;
                downloadBtn.innerHTML = '<span class="btn-icon">⬇️</span>Download';
                hideStatus();
            }, 3000);
        }
    }

    // Open desktop app
    function openDesktopApp() {
        // Try to open the desktop app (this would need native messaging or a protocol handler)
        chrome.tabs.create({ url: 'http://localhost:1420' });
    }

    // Show status message
    function showStatus(message, type = 'loading') {
        statusText.textContent = message;
        downloadStatus.className = `status-message ${type}`;
        downloadStatus.style.display = 'block';
        
        const statusIcon = downloadStatus.querySelector('.status-icon');
        switch (type) {
            case 'success':
                statusIcon.textContent = '✅';
                break;
            case 'error':
                statusIcon.textContent = '❌';
                break;
            case 'loading':
            default:
                statusIcon.textContent = '⏳';
                break;
        }
    }

    // Hide status message
    function hideStatus() {
        downloadStatus.style.display = 'none';
    }

    // Update download stats
    async function updateStats() {
        try {
            const response = await fetch('http://127.0.0.1:8000/api/downloads');
            if (response.ok) {
                const downloads = await response.json();
                const active = downloads.filter(d => 
                    d.status === 'downloading' || d.status === 'pending'
                ).length;
                const total = downloads.length;
                
                activeDownloads.textContent = `${active} active`;
                totalDownloads.textContent = `${total} total`;
            }
        } catch (error) {
            console.error('Error updating stats:', error);
            activeDownloads.textContent = '0 active';
            totalDownloads.textContent = '0 total';
        }
    }

    // Listen for messages from content scripts
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'video_detected') {
            showVideoDetected(message.videoInfo);
        } else if (message.type === 'no_video') {
            showNoVideo();
        }
    });

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }

})();