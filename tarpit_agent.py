import argparse
import json
import logging
import os
import socket
import subprocess
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse

# --- CONFIGURATION ---
# SUPABASE_URL = (os.getenv("VITE_SUPABASE_URL") or "").strip().strip('"').strip("'")
SUPABASE_URL="https://nmabzyyareftzzeicalm.supabase.co"
SUPABASE_KEY="sb_publishable_A-qDFc58VSOu4G3Sf8csUA_ZpP4cvBx"
LOCAL_EVENT_API = (os.getenv("LOCAL_EVENT_API") or "").strip().strip('"').strip("'")
# SUPABASE_KEY = (
#    os.getenv("VITE_SUPABASE_PUBLISHABLE_KEY")
#    or ""
#).strip().strip('"').strip("'")
HONEYPOT_DIR = os.getenv("HONEYPOT_DIR", "demo_target")
DECOY_TOKENS = [
    ("finance/financial_q1.xlsx", b"quarter,revenue,profit\nQ1,1298342,412334\n"),
    ("finance/payroll.pdf", b"%PDF-1.4\n% Simulated payroll snapshot\n"),
    ("infra/config.json", b'{\n  "env":"prod",\n  "rotation_days": 30,\n  "backup": true\n}\n'),
    ("infra/ssh_keys.txt", b"-----BEGIN OPENSSH PRIVATE KEY-----\nredacted\n-----END OPENSSH PRIVATE KEY-----\n"),
    ("ops/incident_response.md", b"# Incident Response\nEscalation ladder and host isolation flow.\n"),
    ("!000_financial_records.db", b"SQLite format 3\x00simulated-data"),
]
SPARSE_SIZE = 128 * 1024 * 1024  # 128MB bait database placeholder
ENABLE_KILL_SWITCH = False
LOG_FILE = "alethic_defense.log"
KILL_SWITCH_FLAG_FILE = ".alethic_kill_switch"
logger = logging.getLogger("alethic-agent")


def configure_logging(log_file):
    logger.setLevel(logging.INFO)
    if logger.handlers:
        logger.handlers.clear()

    formatter = logging.Formatter("%(asctime)s | %(levelname)s | %(message)s")
    file_handler = logging.FileHandler(log_file)
    file_handler.setFormatter(formatter)
    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    logger.addHandler(stream_handler)


def write_kill_switch_flag(flag_file, trigger_message):
    with open(flag_file, "w", encoding="utf-8") as file_obj:
        file_obj.write(f"{int(time.time())}|{trigger_message}\n")
    logger.info("[*] Kill switch flag written: %s", flag_file)


def ensure_parent_dir(path):
    parent_dir = os.path.dirname(path)
    if parent_dir:
        os.makedirs(parent_dir, exist_ok=True)


def set_hidden_attribute(path):
    if os.name == "nt":
        try:
            subprocess.run(["attrib", "+H", path], check=False, capture_output=True)
        except Exception:
            pass
        return

    if os.uname().sysname == "Darwin":
        try:
            subprocess.run(["chflags", "hidden", path], check=False, capture_output=True)
        except Exception:
            pass


def create_sparse_file(filename, size):
    ensure_parent_dir(filename)
    if os.path.exists(filename):
        set_hidden_attribute(filename)
        return
    logger.info("[*] Creating bait file: %s (%.1f GB)", filename, size / (1024**3))
    with open(filename, "wb") as file_obj:
        file_obj.truncate(size)
    set_hidden_attribute(filename)


def create_decoy_file(path, content):
    ensure_parent_dir(path)
    if not os.path.exists(path):
        with open(path, "wb") as file_obj:
            file_obj.write(content)
    set_hidden_attribute(path)


def deploy_decoys(honeypot_dir):
    os.makedirs(honeypot_dir, exist_ok=True)
    tracked_paths = []
    for relative_path, content in DECOY_TOKENS:
        abs_path = os.path.abspath(os.path.join(honeypot_dir, relative_path))
        if abs_path.endswith(".db"):
            create_sparse_file(abs_path, SPARSE_SIZE)
        else:
            create_decoy_file(abs_path, content)
        tracked_paths.append(abs_path)
    return tracked_paths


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
                    logger.info("[*] Alert relayed via backend (%s). Status: %s", relay_url, response.status)
                    return True
            except Exception as error:
                logger.warning("[!] Local relay failed (%s): %s", relay_url, error)

    if not SUPABASE_URL or not SUPABASE_KEY:
        logger.warning("[!] Supabase credentials missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.")
        return False

    parsed = urlparse(SUPABASE_URL)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        logger.warning("[!] Invalid SUPABASE_URL: %s", SUPABASE_URL)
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
                logger.info("[*] Alert pushed. Status: %s", response.status)
                return True
        except urllib.error.HTTPError as error:
            error_body = error.read().decode()
            logger.error("[!] Supabase Rejected Data: %s - %s", error.code, error_body)
        except Exception as error:
            logger.error("[!] Connection Error: %s", error)
        time.sleep(0.25)
    return False


def engage_kill_switch(safe_mode):
    if safe_mode:
        logger.warning("[SAFE MODE] Kill switch requested, action logged only.")
        return

    logger.warning("[!!!] TRIGGER DETECTED! Engaging Network Kill Switch...")
    logger.info("[*] Simulation: Network interface isolated.")


def respond_to_trigger(trigger_message, safe_mode, kill_switch_flag_file):
    logger.warning(trigger_message)
    write_kill_switch_flag(kill_switch_flag_file, trigger_message)
    delivered = alert_dashboard()
    if not delivered:
        logger.warning("[!] Alert delivery failed.")
    if ENABLE_KILL_SWITCH:
        engage_kill_switch(safe_mode)
    else:
        logger.info("[*] Kill switch disabled temporarily.")


def capture_token_stats(paths):
    snapshot = {}
    for path in paths:
        stat = os.stat(path)
        snapshot[path] = (stat.st_mtime_ns, stat.st_size)
    return snapshot


def monitor_bait(honeypot_dir, safe_mode, kill_switch_flag_file):
    honeypot_root = os.path.abspath(honeypot_dir)
    tracked_paths = deploy_decoys(honeypot_root)
    if os.path.exists(kill_switch_flag_file):
        os.remove(kill_switch_flag_file)
    initial_snapshot = capture_token_stats(tracked_paths)
    logger.info("[*] Aletic Python Agent Active. Monitoring honeypot directory: %s", honeypot_root)
    logger.info("[*] Active canary tokens: %s", len(tracked_paths))
    logger.info("[*] Safe mode: %s", "enabled" if safe_mode else "disabled")

    try:
        while True:
            for token_path in tracked_paths:
                if not os.path.exists(token_path):
                    respond_to_trigger(
                        f"[!] CANARY TOKEN DELETED/RENAMED: {token_path}",
                        safe_mode,
                        kill_switch_flag_file,
                    )
                    return

                current_stat = os.stat(token_path)
                current_sig = (current_stat.st_mtime_ns, current_stat.st_size)
                if current_sig != initial_snapshot[token_path]:
                    respond_to_trigger(
                        f"[!] CANARY TOKEN MODIFIED: {token_path}",
                        safe_mode,
                        kill_switch_flag_file,
                    )
                    return
            time.sleep(0.5)
    except KeyboardInterrupt:
        logger.info("[*] Agent stopped.")


def parse_args():
    parser = argparse.ArgumentParser(description="Aletic canary token defense agent")
    parser.add_argument(
        "--safe-mode",
        action="store_true",
        help="Log kill-switch action without executing it (recommended for demos).",
    )
    parser.add_argument(
        "--honeypot-dir",
        default=HONEYPOT_DIR,
        help=f"Honeypot directory to deploy and monitor (default: {HONEYPOT_DIR}).",
    )
    parser.add_argument(
        "--log-file",
        default=LOG_FILE,
        help=f"Local log file path (default: {LOG_FILE}).",
    )
    parser.add_argument(
        "--kill-switch-flag",
        default=KILL_SWITCH_FLAG_FILE,
        help=f"Local flag file used by simulator to halt encryption (default: {KILL_SWITCH_FLAG_FILE}).",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    configure_logging(args.log_file)
    HONEYPOT_DIR = args.honeypot_dir
    monitor_bait(HONEYPOT_DIR, args.safe_mode, args.kill_switch_flag)
