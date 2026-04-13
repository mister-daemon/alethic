import json
import os
import socket
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse

# --- CONFIGURATION ---
SUPABASE_URL = (os.getenv("VITE_SUPABASE_URL") or "").strip().strip('"').strip("'")
LOCAL_EVENT_API = (os.getenv("LOCAL_EVENT_API") or "").strip().strip('"').strip("'")
SUPABASE_KEY = (
    os.getenv("VITE_SUPABASE_PUBLISHABLE_KEY")
    or ""
).strip().strip('"').strip("'")
BAIT_FILE = "!000_financial_records.db"
SPARSE_SIZE = 1024 * 1024 * 1024  # 1GB
ENABLE_KILL_SWITCH = False


def create_sparse_file(filename, size):
    if os.path.exists(filename):
        return
    print(f"[*] Creating bait file: {filename} ({size / (1024**3):.1f} GB)")
    with open(filename, "wb") as file_obj:
        file_obj.truncate(size)


def alert_dashboard(max_attempts=3):
    payload = {
        "event_type": "ALERT",
        "hostname": socket.gethostname(),
        "status": "CONTAINED",
        "ip_address": "127.0.0.1",
    }

    if LOCAL_EVENT_API:
        for relay_url in [u.strip() for u in LOCAL_EVENT_API.split(",") if u.strip()]:
            try:
                req = urllib.request.Request(
                    relay_url,
                    data=json.dumps(payload).encode(),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=5) as response:
                    print(f"[*] Alert relayed via backend ({relay_url}). Status: {response.status}")
                    return True
            except Exception as error:
                print(f"[!] Local relay failed ({relay_url}): {error}")

    if not SUPABASE_URL or not SUPABASE_KEY:
        print("[!] Supabase credentials missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.")
        return False

    parsed = urlparse(SUPABASE_URL)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        print(f"[!] Invalid SUPABASE_URL: {SUPABASE_URL}")
        return False

    url = f"{SUPABASE_URL.rstrip('/')}/rest/v1/tarpit_events"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }

    for _ in range(max_attempts):
        try:
            req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=5) as response:
                print(f"[*] Alert pushed. Status: {response.status}")
                return True
        except urllib.error.HTTPError as error:
            error_body = error.read().decode()
            print(f"[!] Supabase Rejected Data: {error.code} - {error_body}")
        except Exception as error:
            print(f"[!] Connection Error: {error}")
        time.sleep(0.25)
    return False


def engage_kill_switch():
    print("[!!!] TRIGGER DETECTED! Engaging Network Kill Switch...")
    print("[*] Simulation: Network interface isolated.")


def respond_to_trigger(trigger_message):
    print(trigger_message)
    delivered = alert_dashboard()
    if not delivered:
        print("[!] Alert delivery failed.")
    if ENABLE_KILL_SWITCH:
        engage_kill_switch()
    else:
        print("[*] Kill switch disabled temporarily.")


def monitor_bait():
    bait_path = os.path.abspath(BAIT_FILE)
    create_sparse_file(bait_path, SPARSE_SIZE)
    initial_stat = os.stat(bait_path)
    initial_mtime = initial_stat.st_mtime
    print(f"[*] Aletic Python Agent Active. Monitoring {BAIT_FILE}...")

    try:
        while True:
            current_stat = os.stat(bait_path)
            if current_stat.st_mtime != initial_mtime:
                respond_to_trigger(f"[!] BAIT FILE MODIFIED: {BAIT_FILE}")
                break
            time.sleep(0.5)
    except FileNotFoundError:
        respond_to_trigger(f"[!] BAIT FILE DELETED/RENAMED: {BAIT_FILE}")
    except KeyboardInterrupt:
        print("[*] Agent stopped.")


if __name__ == "__main__":
    monitor_bait()
