import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { exec, spawn } from "child_process";

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Trigger Ransomware Simulation (Python)
  app.post("/api/simulate-attack", async (req, res) => {
    console.log("[*] API Request: Triggering Python Ransomware Simulation...");
    exec("python3 fake_ransomware_sim.py", (error, stdout, stderr) => {
      if (error) console.error(`[Sim Error]: ${error.message}`);
      if (stderr) console.error(`[Sim Stderr]: ${stderr}`);
      console.log(`[Sim Output]: ${stdout}`);
    });
    res.json({ status: "Simulation started" });
  });

  // API Route: Start Tarpit Agent (Python)
  app.post("/api/start-agent", async (req, res) => {
    console.log("[*] API Request: Starting Python Tarpit Agent...");
    const agent = spawn("python3", ["tarpit_agent.py"], {
      env: process.env
    });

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
    ALETIC V1.0 - ACTIVE DEFENSE COMMAND CENTER
    Server running on http://localhost:${PORT}
    ================================================
    `);
  });
}

startServer().catch((err) => {
  console.error("[!] Server failed to start:", err);
});
