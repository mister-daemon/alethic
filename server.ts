import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { spawn } from "child_process";
import { createClient } from "@supabase/supabase-js";

// Load environment variables (.env.local first, then .env)
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
} else {
  dotenv.config();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function toWslPath(winPath: string) {
  const normalized = winPath.replace(/\\/g, "/");
  const drive = normalized.slice(0, 1).toLowerCase();
  const rest = normalized.slice(2);
  return `/mnt/${drive}${rest}`;
}

function shQuote(value: string) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function resolveWslPythonCommand() {
  if (process.env.WSL_PYTHON_BIN) return process.env.WSL_PYTHON_BIN;
  return "python3";
}

function resolveSupabaseEnv() {
  const supabaseUrl = (process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const supabaseKey = (process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY ?? "").trim();
  const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase config. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local");
  }

  return {
    supabaseUrl,
    supabaseKey,
    supabaseServiceRoleKey,
  };
}

function spawnWslPython(scriptName: string) {
  const wslCwd = toWslPath(process.cwd());
  const pythonCmd = resolveWslPythonCommand();
  const { supabaseUrl, supabaseKey } = resolveSupabaseEnv();
  // Disabled by default for WSL -> Windows localhost mismatch.
  // Set LOCAL_EVENT_API in env to re-enable explicit relay targets.
  const localRelayCandidates = (process.env.LOCAL_EVENT_API ?? "").trim();
  const bashCommand =
    `cd ${shQuote(wslCwd)} && ` +
    `export ` +
    `LOCAL_EVENT_API=${shQuote(localRelayCandidates)} ` +
    `VITE_SUPABASE_URL=${shQuote(supabaseUrl)} ` +
    `VITE_SUPABASE_PUBLISHABLE_KEY=${shQuote(supabaseKey)} ` +
    `&& ` +
    `${shQuote(pythonCmd)} -u ${shQuote(scriptName)}`;
  console.log(`[*] Running in WSL: ${bashCommand}`);

  return spawn("wsl", ["bash", "-lc", bashCommand], {
    env: process.env,
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;
  const { supabaseUrl, supabaseKey, supabaseServiceRoleKey } = resolveSupabaseEnv();

  const supabase = createClient(supabaseUrl, supabaseKey);
  const supabaseAdmin = supabaseServiceRoleKey ? createClient(supabaseUrl, supabaseServiceRoleKey) : null;
  const readClient = supabaseAdmin ?? supabase;
  app.use(express.json());

  app.post("/api/tarpit-event", async (req, res) => {
    if (!supabase) {
      res.status(500).json({ error: "Supabase client not configured" });
      return;
    }

    const payload = req.body;
    const { error } = await supabase.from("tarpit_events").insert(payload);
    if (error) {
      res.status(500).json({ error: error.message, details: error.details });
      return;
    }

    res.json({ status: "ok" });
  });

  app.get("/api/events", async (_req, res) => {
    const { data, error } = await readClient
      .from("tarpit_events")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message, details: error.details });
      return;
    }
    res.json({ events: data ?? [] });
  });

  app.get("/api/metrics", async (_req, res) => {
    const { data, error } = await readClient
      .from("tarpit_events")
      .select("hostname,status,created_at");
    if (error) {
      res.status(500).json({ error: error.message, details: error.details });
      return;
    }

    const rows = data ?? [];
    const latestByHost = new Map<string, { status: string }>();
    let activeTraps = 0;
    for (const row of rows) {
      const status = (row.status ?? "PENDING") as string;
      if (status !== "CONTAINED") activeTraps += 1;
      const host = ((row.hostname ?? "Unknown") as string).trim();
      latestByHost.set(host, { status });
    }
    const total = latestByHost.size;
    let isolated = 0;
    latestByHost.forEach((value) => {
      if (value.status === "CONTAINED") isolated += 1;
    });
    res.json({
      activeTraps,
      deviceStats: {
        total,
        isolated,
        active: Math.max(total - isolated, 0),
      },
      containmentCount: rows.filter((row) => (row.status ?? "PENDING") === "CONTAINED").length,
    });
  });

  // API Route: Trigger Ransomware Simulation (Python)
  app.post("/api/simulate-attack", async (req, res) => {
    console.log("[*] API Request: Triggering Python Ransomware Simulation...");
    const sim = spawnWslPython("fake_ransomware_sim.py");

    sim.stdout.on("data", (data) => console.log(`[Sim Output]: ${data}`));
    sim.stderr.on("data", (data) => console.error(`[Sim Stderr]: ${data}`));
    sim.on("error", (error) => console.error(`[Sim Error]: ${error.message}`));
    res.json({ status: "Simulation started" });
  });

  // API Route: Start Tarpit Agent (Python)
  app.post("/api/start-agent", async (req, res) => {
    console.log("[*] API Request: Starting Python Tarpit Agent...");
    const agent = spawnWslPython("tarpit_agent.py");

    agent.stdout.on("data", (data) => console.log(`[Python Agent]: ${data}`));
    agent.stderr.on("data", (data) => console.error(`[Python Agent Error]: ${data}`));

    res.json({ status: "Agent active" });
  });

  // API Route: System Health
  app.get("/api/health", (req, res) => {
    res.json({ status: "Aletic Backend Operational", timestamp: new Date().toISOString() });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`
    ================================================
    ALETHIC V1.5 - ACTIVE DEFENSE COMMAND CENTER
    Server running on http://localhost:${PORT}
    ================================================
    `);
  });
}

startServer().catch((err) => {
  console.error("[!] Server failed to start:", err);
});
