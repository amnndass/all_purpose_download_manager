// Background service worker for North Star Download Manager
const API_BASE = 'http://127.0.0.1:8000/api';

// Track detected videos per tab
const detectedVideos = new Map();

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'VIDEO_DETECTED') {
    handleVideoDetected(message, sender.tab.id);
  } else if (message.type === 'DOWNLOAD_REQUEST') {
    handleDownloadRequest(message, sendResponse);
    return true; // Keep message channel open for async response
  }
});

// Handle video detection from content scripts
function handleVideoDetected(message, tabId) {
  const { url, title, site, thumbnail } = message.data;
  
  // Store detected video
  detectedVideos.set(tabId, {
    url,
    title,
    site,
    thumbnail,
    timestamp: Date.now()
  });
  
  // Update extension icon to show video is available
  chrome.action.setIcon({
    tabId: tabId,
    path: {
      16: 'icons/icon16-active.png',
      32: 'icons/icon32-active.png',
      48: 'icons/icon48-active.png',
      128: 'icons/icon128-active.png'
    }
  });
  
  chrome.action.setBadgeText({
    tabId: tabId,
    text: '1'
  });
  
  chrome.action.setBadgeBackgroundColor({
    tabId: tabId,
    color: '#4CAF50'
  });
}

// Handle download requests
async function handleDownloadRequest(message, sendResponse) {
  try {
    const { url, downloadType, quality, audioOnly } = message.data;
    
    const response = await fetch(`${API_BASE}/download`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: url,
        download_type: downloadType || 'video',
        quality: quality || 'best',
        audio_only: audioOnly || false
      })
    });
    
    if (response.ok) {
      const result = await response.json();
      sendResponse({ success: true, data: result });
      
      // Show notification
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Download Started',
        message: `Downloading: ${result.title || 'Video'}`
      });
    } else {
      const error = await response.text();
      sendResponse({ success: false, error: error });
    }
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

// Clean up detected videos when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  detectedVideos.delete(tabId);
});

// Reset icon when navigating away from supported sites
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'loading') {
    const url = tab.url;
    const supportedSites = ['youtube.com', 'instagram.com'];
    const isSupported = supportedSites.some(site => url.includes(site));
    
    if (!isSupported) {
      chrome.action.setIcon({
        tabId: tabId,
        path: {
          16: 'icons/icon16.png',
          32: 'icons/icon32.png',
          48: 'icons/icon48.png',
          128: 'icons/icon128.png'
        }
      });
      chrome.action.setBadgeText({ tabId: tabId, text: '' });
      detectedVideos.delete(tabId);
    }
  }
});

// Get detected video for popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_DETECTED_VIDEO') {
    const tabId = message.tabId;
    const video = detectedVideos.get(tabId);
    sendResponse({ video: video || null });
  }
});
