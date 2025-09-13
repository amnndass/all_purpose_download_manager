// Instagram Content Script - Detects posts, reels, stories and adds download buttons
(function() {
    'use strict';

    let processedPosts = new Set();

    // Function to get Instagram media info
    function getInstagramMediaInfo(element) {
        // Try to find the post URL
        let postUrl = '';
        const timeElement = element.querySelector('time');
        if (timeElement && timeElement.parentElement && timeElement.parentElement.href) {
            postUrl = timeElement.parentElement.href;
        }

        // Try to find media elements
        const videoElement = element.querySelector('video');
        const imageElement = element.querySelector('img[src*="scontent"]');
        
        if (!videoElement && !imageElement) return null;

        // Get username
        const usernameElement = element.querySelector('a[href^="/"][role="link"] span, h2 a');
        const username = usernameElement ? usernameElement.textContent.trim() : 'unknown';

        // Get caption
        const captionElement = element.querySelector('[data-testid="post-caption"] span, article span[dir="auto"]');
        const caption = captionElement ? captionElement.textContent.trim() : '';

        return {
            url: postUrl || window.location.href,
            username: username,
            caption: caption.substring(0, 100) + (caption.length > 100 ? '...' : ''),
            hasVideo: !!videoElement,
            hasImage: !!imageElement,
            site: 'instagram',
            type: videoElement ? 'video' : 'image'
        };
    }

    // Function to create download button
    function createDownloadButton(mediaInfo) {
        const button = document.createElement('button');
        button.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7,10 12,15 17,10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
        `;
        
        button.title = `Download ${mediaInfo.type} from @${mediaInfo.username}`;
        button.style.cssText = `
            position: absolute;
            top: 8px;
            right: 8px;
            background: rgba(0, 0, 0, 0.8);
            color: white;
            border: none;
            padding: 8px;
            border-radius: 50%;
            cursor: pointer;
            z-index: 1000;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        
        button.addEventListener('mouseenter', () => {
            button.style.background = 'rgba(0, 0, 0, 0.9)';
            button.style.transform = 'scale(1.1)';
        });
        
        button.addEventListener('mouseleave', () => {
            button.style.background = 'rgba(0, 0, 0, 0.8)';
            button.style.transform = 'scale(1)';
        });

        button.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            button.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <circle cx="12" cy="12" r="10"/>
                </svg>
            `;
            button.disabled = true;
            
            try {
                const response = await fetch('http://127.0.0.1:8000/api/download', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        url: mediaInfo.url,
                        download_type: mediaInfo.type === 'video' ? 'video' : 'image',
                        quality: 'best'
                    })
                });

                if (response.ok) {
                    button.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="20,6 9,17 4,12"/>
                        </svg>
                    `;
                    button.style.background = 'rgba(0, 170, 0, 0.8)';
                    setTimeout(() => {
                        button.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="7,10 12,15 17,10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                            </svg>
                        `;
                        button.style.background = 'rgba(0, 0, 0, 0.8)';
                        button.disabled = false;
                    }, 2000);
                } else {
                    throw new Error('Download failed');
                }
            } catch (error) {
                console.error('Instagram download error:', error);
                button.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                `;
                button.style.background = 'rgba(170, 0, 0, 0.8)';
                setTimeout(() => {
                    button.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7,10 12,15 17,10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                    `;
                    button.style.background = 'rgba(0, 0, 0, 0.8)';
                    button.disabled = false;
                }, 2000);
            }
        });

        return button;
    }

    // Function to add download buttons to Instagram posts
    function addDownloadButtons() {
        // Find all article elements (Instagram posts)
        const posts = document.querySelectorAll('article[role="presentation"], article');
        
        posts.forEach(post => {
            // Skip if already processed
            const postId = post.innerHTML.substring(0, 100); // Simple ID based on content
            if (processedPosts.has(postId)) return;
            
            const mediaInfo = getInstagramMediaInfo(post);
            if (!mediaInfo) return;
            
            // Find media container
            const mediaContainer = post.querySelector('div[role="button"] > div, ._aagv');
            if (!mediaContainer) return;
            
            // Check if button already exists
            if (mediaContainer.querySelector('[data-download-button]')) return;
            
            // Make container relative for absolute positioning
            if (getComputedStyle(mediaContainer).position === 'static') {
                mediaContainer.style.position = 'relative';
            }
            
            const downloadButton = createDownloadButton(mediaInfo);
            downloadButton.setAttribute('data-download-button', 'true');
            mediaContainer.appendChild(downloadButton);
            
            processedPosts.add(postId);
        });
    }

    // Function to handle stories
    function addStoryDownloadButton() {
        const storyContainer = document.querySelector('[role="dialog"] section');
        if (!storyContainer) return;
        
        // Check if button already exists
        if (storyContainer.querySelector('[data-story-download]')) return;
        
        const videoElement = storyContainer.querySelector('video');
        const imageElement = storyContainer.querySelector('img');
        
        if (!videoElement && !imageElement) return;
        
        const mediaInfo = {
            url: window.location.href,
            username: 'story',
            caption: 'Instagram Story',
            hasVideo: !!videoElement,
            hasImage: !!imageElement,
            site: 'instagram',
            type: videoElement ? 'video' : 'image'
        };
        
        const button = createDownloadButton(mediaInfo);
        button.setAttribute('data-story-download', 'true');
        button.style.top = '60px';
        button.style.right = '20px';
        
        storyContainer.style.position = 'relative';
        storyContainer.appendChild(button);
    }

    // Initialize and observe changes
    function initialize() {
        addDownloadButtons();
        addStoryDownloadButton();
    }

    // Run initially
    setTimeout(initialize, 1000);

    // Observe DOM changes for new posts
    const observer = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        mutations.forEach(mutation => {
            if (mutation.addedNodes.length > 0) {
                shouldUpdate = true;
            }
        });
        
        if (shouldUpdate) {
            setTimeout(() => {
                addDownloadButtons();
                addStoryDownloadButton();
            }, 500);
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    // Listen for URL changes (Instagram is SPA)
    let lastUrl = location.href;
    new MutationObserver(() => {
        const url = location.href;
        if (url !== lastUrl) {
            lastUrl = url;
            processedPosts.clear(); // Clear processed posts on navigation
            setTimeout(initialize, 1000);
        }
    }).observe(document, { subtree: true, childList: true });

    // Send message to background script
    chrome.runtime.sendMessage({
        type: 'content_script_loaded',
        site: 'instagram',
        url: window.location.href
    });

})();