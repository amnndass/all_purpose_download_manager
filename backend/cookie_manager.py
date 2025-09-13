import json
import os
import sqlite3
import shutil
from typing import Dict, List, Optional
from pathlib import Path
import logging

logger = logging.getLogger(__name__)

class CookieManager:
    def __init__(self, cookies_dir: str = "./cookies"):
        self.cookies_dir = Path(cookies_dir)
        self.cookies_dir.mkdir(exist_ok=True)
        
    def extract_browser_cookies(self, browser: str = "chrome", domain: str = "instagram.com") -> Optional[str]:
        """Extract cookies from browser for a specific domain"""
        try:
            if browser.lower() == "chrome":
                return self._extract_chrome_cookies(domain)
            elif browser.lower() == "firefox":
                return self._extract_firefox_cookies(domain)
            else:
                logger.warning(f"Unsupported browser: {browser}")
                return None
        except Exception as e:
            logger.error(f"Failed to extract cookies from {browser}: {e}")
            return None
    
    def _extract_chrome_cookies(self, domain: str) -> Optional[str]:
        """Extract cookies from Chrome browser"""
        import platform
        
        # Chrome cookie database paths for different OS
        if platform.system() == "Windows":
            chrome_path = Path.home() / "AppData/Local/Google/Chrome/User Data/Default/Cookies"
        elif platform.system() == "Darwin":  # macOS
            chrome_path = Path.home() / "Library/Application Support/Google/Chrome/Default/Cookies"
        else:  # Linux
            chrome_path = Path.home() / ".config/google-chrome/Default/Cookies"
        
        if not chrome_path.exists():
            logger.warning(f"Chrome cookies database not found at {chrome_path}")
            return None
        
        # Copy database to avoid locking issues
        temp_db = self.cookies_dir / "temp_cookies.db"
        shutil.copy2(chrome_path, temp_db)
        
        try:
            conn = sqlite3.connect(temp_db)
            cursor = conn.cursor()
            
            # Query cookies for the domain
            cursor.execute("""
                SELECT name, value, host_key, path, expires_utc, is_secure, is_httponly
                FROM cookies 
                WHERE host_key LIKE ?
            """, (f"%{domain}%",))
            
            cookies = cursor.fetchall()
            conn.close()
            
            if cookies:
                # Convert to Netscape format for yt-dlp
                cookie_file = self.cookies_dir / f"{domain}_cookies.txt"
                with open(cookie_file, 'w') as f:
                    f.write("# Netscape HTTP Cookie File\n")
                    for cookie in cookies:
                        name, value, host, path, expires, secure, httponly = cookie
                        f.write(f"{host}\tTRUE\t{path}\t{str(secure).upper()}\t{expires}\t{name}\t{value}\n")
                
                return str(cookie_file)
            
        except Exception as e:
            logger.error(f"Error reading Chrome cookies: {e}")
        finally:
            if temp_db.exists():
                temp_db.unlink()
        
        return None
    
    def _extract_firefox_cookies(self, domain: str) -> Optional[str]:
        """Extract cookies from Firefox browser"""
        import platform
        
        # Firefox profile path
        if platform.system() == "Windows":
            firefox_path = Path.home() / "AppData/Roaming/Mozilla/Firefox/Profiles"
        elif platform.system() == "Darwin":  # macOS
            firefox_path = Path.home() / "Library/Application Support/Firefox/Profiles"
        else:  # Linux
            firefox_path = Path.home() / ".mozilla/firefox"
        
        if not firefox_path.exists():
            logger.warning(f"Firefox profile directory not found at {firefox_path}")
            return None
        
        # Find default profile
        profiles = list(firefox_path.glob("*.default*"))
        if not profiles:
            logger.warning("No Firefox default profile found")
            return None
        
        cookies_db = profiles[0] / "cookies.sqlite"
        if not cookies_db.exists():
            logger.warning(f"Firefox cookies database not found at {cookies_db}")
            return None
        
        # Copy database to avoid locking issues
        temp_db = self.cookies_dir / "temp_firefox_cookies.db"
        shutil.copy2(cookies_db, temp_db)
        
        try:
            conn = sqlite3.connect(temp_db)
            cursor = conn.cursor()
            
            # Query cookies for the domain
            cursor.execute("""
                SELECT name, value, host, path, expiry, isSecure, isHttpOnly
                FROM moz_cookies 
                WHERE host LIKE ?
            """, (f"%{domain}%",))
            
            cookies = cursor.fetchall()
            conn.close()
            
            if cookies:
                # Convert to Netscape format for yt-dlp
                cookie_file = self.cookies_dir / f"{domain}_firefox_cookies.txt"
                with open(cookie_file, 'w') as f:
                    f.write("# Netscape HTTP Cookie File\n")
                    for cookie in cookies:
                        name, value, host, path, expires, secure, httponly = cookie
                        f.write(f"{host}\tTRUE\t{path}\t{str(secure).upper()}\t{expires}\t{name}\t{value}\n")
                
                return str(cookie_file)
            
        except Exception as e:
            logger.error(f"Error reading Firefox cookies: {e}")
        finally:
            if temp_db.exists():
                temp_db.unlink()
        
        return None
    
    def save_cookies_from_extension(self, cookies: List[Dict], domain: str) -> str:
        """Save cookies received from browser extension"""
        cookie_file = self.cookies_dir / f"{domain}_extension_cookies.txt"
        
        with open(cookie_file, 'w') as f:
            f.write("# Netscape HTTP Cookie File\n")
            for cookie in cookies:
                name = cookie.get('name', '')
                value = cookie.get('value', '')
                domain_attr = cookie.get('domain', domain)
                path = cookie.get('path', '/')
                expires = cookie.get('expirationDate', 0)
                secure = cookie.get('secure', False)
                
                f.write(f"{domain_attr}\tTRUE\t{path}\t{str(secure).upper()}\t{int(expires)}\t{name}\t{value}\n")
        
        return str(cookie_file)
    
    def get_cookie_file(self, domain: str) -> Optional[str]:
        """Get the most recent cookie file for a domain"""
        cookie_files = list(self.cookies_dir.glob(f"{domain}*_cookies.txt"))
        
        if cookie_files:
            # Return the most recently modified file
            latest_file = max(cookie_files, key=lambda f: f.stat().st_mtime)
            return str(latest_file)
        
        return None
    
    def update_yt_dlp_options(self, ydl_opts: Dict, domain: str) -> Dict:
        """Update yt-dlp options with cookies if available"""
        cookie_file = self.get_cookie_file(domain)
        
        if cookie_file and os.path.exists(cookie_file):
            ydl_opts['cookiefile'] = cookie_file
            logger.info(f"Using cookies from {cookie_file} for {domain}")
        else:
            logger.warning(f"No cookies found for {domain}")
        
        return ydl_opts

# Global cookie manager instance
cookie_manager = CookieManager()