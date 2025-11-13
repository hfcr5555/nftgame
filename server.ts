// server.ts
import express = require("express");
import cors = require("cors");
import bodyParser = require("body-parser");
import path = require("path");
import { createServer } from "http";
import { Server } from "socket.io";

const app = express();
const httpServer = createServer(app);

// --- CORS (добавь сюда свой ngrok-домен при желании) ---
const ALLOWED = [/^https?:\/\/localhost(:\d+)?$/, /\.ngrok-free\.app$/];
app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (ALLOWED.some((r) => r.test(origin))) return cb(null, true);
      cb(null, true); // телега инлайн вебвью без origin — пропускаем
    },
    credentials: true,
  })
);
app.use(bodyParser.json());

// ==================== CRASH SOCKET =====================
const io = new Server(httpServer, {
  cors: { origin: "*" },
  path: "/socket.io", // стандартный путь
});

const crashNs = io.of("/crash"); // отдельный неймспейс, чтобы не мешать фронту

let gameInProgress = false;
let currentMultiplier = 1.0;
let crashPoint = 0;
let players: Record<
  string,
  { username: string; bet: number; cashedOut: boolean }
> = {};

const getRandomCrashPoint = (): number => {
  const r = Math.random();
  return Math.max(1.1, Math.floor((100 * (1 - r)) / r) / 100);
};

const startRound = () => {
  if (gameInProgress) return;
  gameInProgress = true;
  currentMultiplier = 1.0;
  crashPoint = getRandomCrashPoint();
  players = {};

  console.log(`🎮 Раунд: краш при x${crashPoint.toFixed(2)}`);
  crashNs.emit("game_start", { crashPoint });

  const interval = setInterval(() => {
    if (currentMultiplier >= crashPoint) {
      clearInterval(interval);
      crashNs.emit("game_crash", { multiplier: currentMultiplier });
      console.log(`💥 Краш на x${currentMultiplier.toFixed(2)}`);
      gameInProgress = false;
      setTimeout(startRound, 5000);
    } else {
      currentMultiplier += 0.01 + currentMultiplier * 0.015;
      crashNs.emit("multiplier_update", { multiplier: currentMultiplier });
    }
  }, 150);
};

crashNs.on("connection", (socket) => {
  console.log("🟢 crash connect:", socket.id);

  socket.on("place_bet", (data: { username: string; amount: number }) => {
    if (!gameInProgress) return;
    players[socket.id] = {
      username: data.username,
      bet: data.amount,
      cashedOut: false,
    };
    crashNs.emit("bet_placed", {
      username: data.username,
      amount: data.amount,
    });
  });

  socket.on("cashout", () => {
    const p = players[socket.id];
    if (!p || p.cashedOut || !gameInProgress) return;
    const win = p.bet * currentMultiplier;
    p.cashedOut = true;
    crashNs.emit("player_cashout", {
      username: p.username,
      win,
      at: currentMultiplier,
    });
  });

  socket.on("disconnect", () => {
    delete players[socket.id];
  });
});

// ==================== API =====================
// пример: /api/health, всё остальное под /api/* — перед статикой
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, crash: { inProgress: gameInProgress, crashPoint } });
});

// ==================== STATIC WEBAPP =====================
const DIST = path.resolve(process.cwd(), "apps", "webapp", "dist");
const INDEX = path.join(DIST, "index.html");

app.use(express.static(DIST, { index: "index.html", maxAge: "5m" }));

// Любой другой путь — отдать index.html (SPA)
app.get("*", (_req, res) => {
  res.sendFile(INDEX);
});

// ==================== START =====================
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
httpServer.listen(PORT, () => {
  console.log(`✅ Server on http://localhost:${PORT}`);
  startRound();
});
