#!/usr/bin/env python3
"""
North Star Download Manager Setup Script
Installs dependencies and sets up the development environment
"""

import subprocess
import sys
import os
from pathlib import Path

def run_command(cmd, cwd=None):
    """Run a command and handle errors"""
    try:
        result = subprocess.run(cmd, shell=True, cwd=cwd, check=True, capture_output=True, text=True)
        print(f"✓ {cmd}")
        return result.stdout
    except subprocess.CalledProcessError as e:
        print(f"✗ {cmd}")
        print(f"Error: {e.stderr}")
        return None

def main():
    project_root = Path(__file__).parent
    
    print("🌟 Setting up North Star Download Manager...")
    
    # Backend setup
    print("\n📦 Setting up Python backend...")
    backend_dir = project_root / "backend"
    
    if run_command("python -m pip install -r requirements.txt", cwd=backend_dir):
        print("✓ Backend dependencies installed")
    
    # Desktop app setup
    print("\n🖥️ Setting up desktop application...")
    desktop_dir = project_root / "desktop"
    
    if run_command("npm install", cwd=desktop_dir):
        print("✓ Desktop app dependencies installed")
    
    # Create downloads directory
    downloads_dir = project_root / "downloads"
    downloads_dir.mkdir(exist_ok=True)
    print("✓ Downloads directory created")
    
    # Create cookies directory
    cookies_dir = project_root / "backend" / "cookies"
    cookies_dir.mkdir(exist_ok=True)
    print("✓ Cookies directory created")
    
    print("\n🎉 Setup complete!")
    print("\nNext steps:")
    print("1. Start the backend: cd backend && python main.py")
    print("2. Start the desktop app: cd desktop && npm run tauri:dev")
    print("3. Load the browser extension from the /extension folder")

if __name__ == "__main__":
    main()
