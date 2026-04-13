<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run locally with Vite

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set environment values in `.env.local`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_DB_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres` (optional)
3. Run the app:
   `npm run dev`

## Optional

- Install Supabase agent skills:
  `npx skills add supabase/agent-skills`

## Live Attack Demo (Viva)

### 1) Generate the before/after dummy folder

Creates a large folder of realistic files and mixes hidden canary tokens throughout it.

```bash
python3 prepare_demo_target.py --reset --target-dir demo_target --file-count 80
```

### 2) Run 1 - Baseline (without agent)

Panel sees full ransomware spread.

```bash
python3 fake_ransomware_sim.py --target-dir demo_target --delay 0.5
```

### 3) Reset folder for controlled A/B test

```bash
python3 prepare_demo_target.py --reset --target-dir demo_target --file-count 80
```

### 4) Run 2 - Defense enabled (with agent)

Terminal A (agent in safe demo mode):

```bash
python3 tarpit_agent.py --safe-mode --honeypot-dir demo_target
```

Terminal B (simulator):

```bash
python3 fake_ransomware_sim.py --target-dir demo_target --delay 0.5 --canary-hit-index 7
```

Expected behavior: encryption starts, canary token is touched, agent triggers alert + logs kill-switch action, simulator detects the local kill-switch flag and stops.

### Optional one-command A/B runner

```bash
./run_demo_ab.sh
```

Environment overrides (optional): `TARGET_DIR`, `FILE_COUNT`, `DELAY`, `CANARY_HIT_INDEX`, `LOG_FILE`.
