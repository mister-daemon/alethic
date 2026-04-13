import argparse
import os
import time

# --- CONFIGURATION ---
TARGET_DIR = os.getenv("TARGET_DIR", "demo_target")
EXT = ".locked"
DEFAULT_DELAY = 0.5
KILL_SWITCH_FLAG_FILE = ".alethic_kill_switch"
CANARY_NAMES = {
    "!000_financial_records.db",
    "financial_q1.xlsx",
    "payroll.pdf",
    "config.json",
    "ssh_keys.txt",
    "incident_response.md",
}


def parse_args():
    parser = argparse.ArgumentParser(description="Visual ransomware simulator for the honeypot demo.")
    parser.add_argument("--target-dir", default=TARGET_DIR, help=f"Directory to encrypt recursively (default: {TARGET_DIR}).")
    parser.add_argument("--delay", type=float, default=DEFAULT_DELAY, help=f"Seconds between each file encryption step (default: {DEFAULT_DELAY}).")
    parser.add_argument(
        "--kill-switch-flag",
        default=KILL_SWITCH_FLAG_FILE,
        help=f"Stop encryption if this file appears (default: {KILL_SWITCH_FLAG_FILE}).",
    )
    parser.add_argument(
        "--canary-hit-index",
        type=int,
        default=7,
        help="Position where the first canary token should be hit for the live demo sequence.",
    )
    return parser.parse_args()


def list_targets(target_dir):
    all_files = []
    for root, _, files in os.walk(target_dir):
        for file_name in files:
            path = os.path.join(root, file_name)
            if not path.endswith(EXT):
                all_files.append(path)
    return sorted(all_files)


def is_canary(path):
    return os.path.basename(path) in CANARY_NAMES


def order_targets(paths, canary_hit_index):
    normal_paths = [path for path in paths if not is_canary(path)]
    canary_paths = [path for path in paths if is_canary(path)]
    if not canary_paths:
        return normal_paths

    prefix_count = max(0, min(len(normal_paths), canary_hit_index))
    ordered = normal_paths[:prefix_count] + [canary_paths[0]] + normal_paths[prefix_count:] + canary_paths[1:]
    return ordered


def simulate_attack(target_dir, delay, kill_switch_flag, canary_hit_index):
    print(f"[!] Starting attack in ./{target_dir} ...")
    if not os.path.isdir(target_dir):
        print(f"[!] TARGET_DIR does not exist: {target_dir}")
        return

    all_targets = order_targets(list_targets(target_dir), canary_hit_index)

    if os.path.exists(kill_switch_flag):
        os.remove(kill_switch_flag)

    for index, path in enumerate(all_targets, start=1):
        if os.path.exists(kill_switch_flag):
            print(f"[!!!] Kill switch signal detected ({kill_switch_flag}). Halting encryption immediately.")
            break

        new_path = path + EXT
        print(f"[*] [{index:03d}/{len(all_targets):03d}] Encrypting: {os.path.basename(path)} -> {os.path.basename(new_path)}")

        try:
            os.rename(path, new_path)
        except Exception as error:
            print(f"[!] Failed to encrypt {path}: {error}")

        time.sleep(delay)


if __name__ == "__main__":
    args = parse_args()
    simulate_attack(args.target_dir, args.delay, args.kill_switch_flag, args.canary_hit_index)
    print("[*] Attack run complete.")
