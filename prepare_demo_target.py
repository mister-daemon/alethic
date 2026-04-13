import argparse
import os
import random
import shutil
import string
import subprocess

TARGET_DIR_DEFAULT = "demo_target"
DEFAULT_FILE_COUNT = 80

CANARY_FILES = [
    "finance/financial_q1.xlsx",
    "finance/payroll.pdf",
    "infra/config.json",
    "infra/ssh_keys.txt",
    "ops/incident_response.md",
    "!000_financial_records.db",
]

NORMAL_EXTENSIONS = [".docx", ".pdf", ".jpg", ".png", ".xlsx", ".txt", ".json", ".csv"]
NORMAL_PREFIXES = [
    "budget",
    "meeting_notes",
    "vendor_contract",
    "employee_roster",
    "invoice",
    "statement",
    "network_map",
    "roadmap",
    "backup_report",
    "ticket_export",
]
SUBDIRS = ["finance", "ops", "infra", "design", "hr", "shared/archive", "shared/current"]


def set_hidden_attribute(path):
    if os.name == "nt":
        subprocess.run(["attrib", "+H", path], check=False, capture_output=True)
        return
    try:
        if os.uname().sysname == "Darwin":
            subprocess.run(["chflags", "hidden", path], check=False, capture_output=True)
    except Exception:
        pass


def random_text_blob(size=512):
    alphabet = string.ascii_letters + string.digits + " \n"
    return "".join(random.choice(alphabet) for _ in range(size))


def ensure_parent(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)


def write_file(path, content):
    ensure_parent(path)
    with open(path, "wb") as file_obj:
        file_obj.write(content)


def create_canaries(base_dir):
    created = []
    for relative_path in CANARY_FILES:
        absolute_path = os.path.join(base_dir, relative_path)
        if relative_path.endswith(".db"):
            write_file(absolute_path, b"SQLite format 3\x00demo-canary")
        elif relative_path.endswith(".json"):
            write_file(absolute_path, b'{\n  "env": "prod",\n  "secrets": "canary"\n}\n')
        else:
            write_file(absolute_path, random_text_blob(256).encode("utf-8"))
        set_hidden_attribute(absolute_path)
        created.append(absolute_path)
    return created


def create_normal_files(base_dir, count):
    created = []
    for index in range(count):
        extension = random.choice(NORMAL_EXTENSIONS)
        prefix = random.choice(NORMAL_PREFIXES)
        subdir = random.choice(SUBDIRS)
        file_name = f"{prefix}_{index + 1:03d}{extension}"
        absolute_path = os.path.join(base_dir, subdir, file_name)
        write_file(absolute_path, random_text_blob(random.randint(400, 1600)).encode("utf-8"))
        created.append(absolute_path)
    return created


def parse_args():
    parser = argparse.ArgumentParser(description="Prepare a before/after ransomware demo directory.")
    parser.add_argument("--target-dir", default=TARGET_DIR_DEFAULT, help=f"Directory to create (default: {TARGET_DIR_DEFAULT}).")
    parser.add_argument("--file-count", type=int, default=DEFAULT_FILE_COUNT, help=f"Number of normal dummy files to generate (default: {DEFAULT_FILE_COUNT}).")
    parser.add_argument("--reset", action="store_true", help="Delete the existing target directory before generating fresh files.")
    return parser.parse_args()


def main():
    args = parse_args()
    target_dir = os.path.abspath(args.target_dir)

    if args.reset and os.path.isdir(target_dir):
        shutil.rmtree(target_dir)

    os.makedirs(target_dir, exist_ok=True)
    normal_files = create_normal_files(target_dir, args.file_count)
    canary_files = create_canaries(target_dir)

    print(f"[*] Demo directory ready: {target_dir}")
    print(f"[*] Normal files created: {len(normal_files)}")
    print(f"[*] Canary files created: {len(canary_files)} (hidden attributes applied)")


if __name__ == "__main__":
    main()
