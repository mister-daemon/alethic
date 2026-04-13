import urllib.request
import json

# --- PASTE YOUR NEW CREDENTIALS HERE ---
URL = "https://nmabzyyareftzzeicalm.supabase.co/rest/v1/tarpit_events"
KEY = "sb_publishable_A-qDFc58VSOu4G3Sf8csUA_ZpP4cvBx"  # Your new anon/publishable key

data = {
    "event_type": "TEST_ALERT",
    "hostname": "Windows-Dummy-Test",
    "status": "CONTAINED",
    "ip_address": "127.0.0.1"
}

headers = {
    "apikey": KEY,
    "Authorization": f"Bearer {KEY}",
    "Content-Type": "application/json",
    "Prefer": "return=minimal"
}

print(f"[*] Sending dummy data to {URL}...")

try:
    req = urllib.request.Request(URL, data=json.dumps(data).encode(), headers=headers, method="POST")
    with urllib.request.urlopen(req) as response:
        print(f"[*] SUCCESS! Data pushed. Supabase responded with status: {response.status}")
except Exception as e:
    if hasattr(e, 'read'):
        print(f"[!] Supabase Rejected Data: {e.code} - {e.read().decode()}")
    else:
        print(f"[!] Network Error: {e}")