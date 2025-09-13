# North Star - All-Purpose Download Manager

An immersive one-stop hub for seamless media downloads with priority support for YouTube and Instagram.

## 🎯 Core Features

- **One-click downloads** directly from webpages (no copy-paste)
- **YouTube support** (videos, audio, playlists) - Priority #1
- **Instagram support** (posts, reels, stories, carousels) - Priority #2
- **Background processing** with pause/resume/cancel
- **Clean, modern UI** with dark/light mode toggle
- **Download history** and progress tracking

## 🏗️ Architecture

### 1. Browser Extension (`/extension`)
- Detects playable videos on YouTube and Instagram
- One-click download with quality selection
- Communicates with Python backend via WebSocket/HTTP

### 2. Python Backend (`/backend`)
- **yt-dlp** for video extraction
- **FFmpeg** for post-processing
- **Job queue system** with SQLite storage
- **Cookie-based authentication** for Instagram
- **REST API** for extension communication

### 3. Desktop Control Panel (`/desktop`)
- **Tauri + React** application
- Download management interface
- Progress monitoring and history
- Settings and preferences

## 🚀 Quick Start

### Backend Setup
```bash
cd backend
pip install -r requirements.txt
python main.py
```

### Desktop App
```bash
cd desktop
npm install
npm run tauri dev
```

### Browser Extension
1. Open Chrome/Firefox extension management
2. Load unpacked extension from `/extension` folder
3. Navigate to YouTube or Instagram
4. Click the extension icon when it lights up

## 📋 Development Roadmap

- [x] Project structure setup
- [ ] Browser extension (video detection)
- [ ] Python backend (yt-dlp integration)
- [ ] Desktop control panel UI
- [ ] Download management system
- [ ] Cookie authentication
- [ ] FFmpeg post-processing
- [ ] End-to-end testing

## 🛠️ Tech Stack

- **Extension**: Vanilla JS, Chrome Extension API
- **Backend**: Python, FastAPI, yt-dlp, FFmpeg, SQLite
- **Desktop**: Tauri, React, TypeScript, Tailwind CSS
