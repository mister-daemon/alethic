import os
import time

# --- CONFIGURATION ---
TARGET_DIR = os.getenv("TARGET_DIR", "demo_target")
EXT = ".locked"

def simulate_attack():
    """Encrypt files in target directory and the bait file."""
    print(f"[!] Starting attack in ./{TARGET_DIR} ...")
    if not os.path.isdir(TARGET_DIR):
        print(f"[!] TARGET_DIR does not exist: {TARGET_DIR}")
        return
    
    # Get files in target dir
    files = sorted(os.listdir(TARGET_DIR))
    
    # Also look for the bait file in root
    bait_file = "!000_financial_records.db"
    
    all_targets = []
    if os.path.exists(bait_file):
        all_targets.append(bait_file)
    
    for f in files:
        all_targets.append(os.path.join(TARGET_DIR, f))
    
    for path in all_targets:
        if path.endswith(EXT):
            continue
            
        new_path = path + EXT
        print(f"[*] Encrypting: {os.path.basename(path)} -> {os.path.basename(new_path)}")
        
        try:
            os.rename(path, new_path)
        except Exception as e:
            print(f"[!] Failed to encrypt {path}: {e}")
            
        time.sleep(0.3)

if __name__ == "__main__":
    simulate_attack()
    print("[*] Attack run complete.")
