import os
import time
import socket
import json
import urllib.request

# --- CONFIGURATION ---
# Supabase credentials from environment variables
SUPABASE_URL = os.getenv("VITE_SUPABASE_URL")
SUPABASE_KEY = os.getenv("VITE_SUPABASE_ANON_KEY")

# The bait file
BAIT_FILE = "!000_financial_records.db"
SPARSE_SIZE = 1024 * 1024 * 1024  # 1GB

def create_sparse_file(filename, size):
    """Creates a sparse file that looks large but takes 0 bytes on disk."""
    if os.path.exists(filename):
        return
    print(f"[*] Creating bait file: {filename} ({size / (1024**3):.1f} GB)")
    with open(filename, "wb") as f:
        f.truncate(size)

def alert_dashboard():
    """Push alert to Supabase using standard urllib."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("[!] Supabase credentials missing.")
        return

    hostname = socket.gethostname()
    url = f"{SUPABASE_URL.rstrip('/')}/rest/v1/tarpit_events"
    
    data = {
        "event_type": "ALERT",
        "hostname": hostname,
        "status": "CONTAINED",
        "ip_address": "127.0.0.1"
    }
    
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
    }
    
    try:
        req = urllib.request.Request(url, data=json.dumps(data).encode(), headers=headers, method="POST")
        with urllib.request.urlopen(req) as response:
            print(f"[*] Alert pushed to dashboard. Status: {response.status}")
    except Exception as e:
        print(f"[!] Failed to alert dashboard: {e}")

def engage_kill_switch():
    """Sever network connection simulation."""
    print("[!!!] TRIGGER DETECTED! Engaging Network Kill Switch...")
    print("[*] Simulation: Network interface isolated.")

def monitor_bait():
    """Simple polling monitor for the bait file (since watchdog might not be available)."""
    bait_path = os.path.abspath(BAIT_FILE)
    create_sparse_file(bait_path, SPARSE_SIZE)
    
    # Get initial stat
    initial_stat = os.stat(bait_path)
    initial_mtime = initial_stat.st_mtime
    
    print(f"[*] Aletic Python Agent Active. Monitoring {BAIT_FILE}...")
    
    try:
        while True:
            current_stat = os.stat(bait_path)
            # Check if modified or renamed (ransomware often renames)
            if current_stat.st_mtime != initial_mtime:
                print(f"[!] BAIT FILE MODIFIED: {BAIT_FILE}")
                engage_kill_switch()
                alert_dashboard()
                break
            time.sleep(0.5)
    except FileNotFoundError:
        print(f"[!] BAIT FILE DELETED/RENAMED: {BAIT_FILE}")
        engage_kill_switch()
        alert_dashboard()
    except KeyboardInterrupt:
        print("[*] Agent stopped.")

if __name__ == "__main__":
    monitor_bait()
