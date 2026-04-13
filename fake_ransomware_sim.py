import os
import time

# --- CONFIGURATION ---
TARGET_DIR = "demo_target"
EXT = ".locked"

def setup_demo():
    """Create a folder with some dummy files for the simulation."""
    if not os.path.exists(TARGET_DIR):
        os.makedirs(TARGET_DIR)
    
    files = [
        "backup_2023.zip",
        "passwords.txt",
        "client_list.csv",
        "internal_memo.docx",
        "budget_plan.xlsx"
    ]
    
    for f in files:
        with open(os.path.join(TARGET_DIR, f), "w") as doc:
            doc.write("This is a dummy file for ransomware simulation.")
    
    print(f"[*] Demo environment ready in ./{TARGET_DIR}")

def simulate_attack():
    """Simulate ransomware behavior: sort alphabetically and 'encrypt'."""
    print("[!] Starting Ransomware Simulation...")
    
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
    setup_demo()
    simulate_attack()
    print("[*] Simulation complete.")
