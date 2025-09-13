// YouTube Content Script - Detects videos and adds download buttons
(function() {
    'use strict';

    let currentVideoUrl = '';
    let downloadButton = null;

    // Function to get current video info
    function getCurrentVideoInfo() {
        const url = window.location.href;
        const videoId = new URLSearchParams(window.location.search).get('v');
        
        if (!videoId) return null;

        const titleElement = document.querySelector('h1.ytd-video-primary-info-renderer yt-formatted-string, h1.style-scope.ytd-video-primary-info-renderer');
        const channelElement = document.querySelector('#owner-name a, .ytd-channel-name a');
        
        return {
            url: url,
            videoId: videoId,
            title: titleElement ? titleElement.textContent.trim() : 'Unknown Title',
            channel: channelElement ? channelElement.textContent.trim() : 'Unknown Channel',
            site: 'youtube'
        };
    }

    // Function to create download button
    function createDownloadButton() {
        const button = document.createElement('button');
        button.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7,10 12,15 17,10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Download
        `;
        button.style.cssText = `
            background: #ff0000;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 20px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 500;
            display: flex;
            align-items: center;
            gap: 6px;
            margin-left: 8px;
            transition: all 0.2s ease;
        `;
        
        button.addEventListener('mouseenter', () => {
            button.style.background = '#cc0000';
        });
        
        button.addEventListener('mouseleave', () => {
            button.style.background = '#ff0000';
        });

        button.addEventListener('click', async () => {
            const videoInfo = getCurrentVideoInfo();
            if (videoInfo) {
                button.innerHTML = 'Downloading...';
                button.disabled = true;
                
                try {
                    // First check if backend is running
                    const healthCheck = await fetch('http://127.0.0.1:8000/health', {
                        method: 'GET',
                        mode: 'cors'
                    }).catch(() => null);

                    if (!healthCheck || !healthCheck.ok) {
                        throw new Error('Backend not running. Start your Python server first.');
                    }

                    const response = await fetch('http://127.0.0.1:8000/api/download', {
                        method: 'POST',
                        mode: 'cors',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            url: videoInfo.url,
                            download_type: 'video',
                            quality: 'best'
                        })
                    });

                    if (response.ok) {
                        const result = await response.json();
                        button.innerHTML = '✓ Added to Downloads';
                        button.style.background = '#00aa00';
                        console.log('Download started:', result);
                        setTimeout(() => {
                            button.innerHTML = `
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                    <polyline points="7,10 12,15 17,10"/>
                                    <line x1="12" y1="15" x2="12" y2="3"/>
                                </svg>
                                Download
                            `;
                            button.style.background = '#ff0000';
                            button.disabled = false;
                        }, 2000);
                    } else {
                        const errorData = await response.json().catch(() => ({}));
                        throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
                    }
                } catch (error) {
                    console.error('Download error:', error);
                    button.innerHTML = '✗ ' + (error.message.includes('Backend') ? 'Backend Off' : 'Failed');
                    button.style.background = '#aa0000';
                    button.title = error.message;
                    setTimeout(() => {
                        button.innerHTML = `
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="7,10 12,15 17,10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                            </svg>
                            Download
                        `;
                        button.style.background = '#ff0000';
                        button.disabled = false;
                        button.title = `Download ${videoInfo.title}`;
                    }, 3000);
                }
            }
        });

        return button;
    }

    // Function to add download button to YouTube interface
    function addDownloadButton() {
        // Remove existing button
        if (downloadButton) {
            downloadButton.remove();
            downloadButton = null;
        }

        // Find the subscribe button container
        const subscribeContainer = document.querySelector('#subscribe-button, .ytd-subscribe-button-renderer');
        if (subscribeContainer && subscribeContainer.parentElement) {
            downloadButton = createDownloadButton();
            subscribeContainer.parentElement.insertBefore(downloadButton, subscribeContainer.nextSibling);
        }
    }

    // Function to check if we're on a video page
    function isVideoPage() {
        return window.location.pathname === '/watch' && window.location.search.includes('v=');
    }

    // Function to handle URL changes
    function handleUrlChange() {
        const newUrl = window.location.href;
        if (newUrl !== currentVideoUrl) {
            currentVideoUrl = newUrl;
            
            if (isVideoPage()) {
                // Wait for page elements to load
                setTimeout(() => {
                    addDownloadButton();
                }, 1000);
            } else {
                // Remove button if not on video page
                if (downloadButton) {
                    downloadButton.remove();
                    downloadButton = null;
                }
            }
        }
    }

    // Initialize
    currentVideoUrl = window.location.href;
    
    // Add button if already on video page
    if (isVideoPage()) {
        setTimeout(() => {
            addDownloadButton();
        }, 2000);
    }

    // Listen for navigation changes (YouTube is SPA)
    let lastUrl = location.href;
    new MutationObserver(() => {
        const url = location.href;
        if (url !== lastUrl) {
            lastUrl = url;
            handleUrlChange();
        }
    }).observe(document, { subtree: true, childList: true });

    // Also listen for popstate events
    window.addEventListener('popstate', handleUrlChange);
    
    // Send message to background script that content script is loaded
    chrome.runtime.sendMessage({
        type: 'content_script_loaded',
        site: 'youtube',
        url: window.location.href
    });

})();