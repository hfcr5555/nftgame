import express, { Application } from "express";
import crypto from "crypto";
import db from "../apps/bot/src/db";
import type { Server } from "socket.io";

const router = express.Router();

// Типы
interface User { tg_id: string; balance_ton: number; }
type Phase = "WAITING" | "RUNNING" | "CRASHED";

let ioRef: Server | null = null;

// Текущее состояние раунда в памяти
let phase: Phase = "WAITING";
let currentRoundId: number | null = null;
let currentMultiplier = 1.0;
let bustPoint = 2.0;           // где взорвёмся
let tickTimer: NodeJS.Timeout | null = null;
let lobbyTimer: NodeJS.Timeout | null = null;

const LOBBY_MS = 6000;         // время ожидания ставок
const TICK_MS = 100;           // частота роста множителя
const GROWTH_PER_TICK = 0.015; // прирост (≈ x1.5/сек при 100мс) — можно подстроить

// ========= Provably Fair =========
function newServerSeed(): string {
  return crypto.randomBytes(32).toString("hex");
}
function sha256hex(s: string) {
  return crypto.createHash("sha256").update(s).digest("hex");
}
/**
 * Вычисляем bust по seed+nonce (классическая crash-модель).
 * Чем меньше хэш-число — тем выше множитель.
 */
function computeBust(serverSeed: string, clientSeed: string, nonce: number): number {
  const hmac = crypto.createHmac("sha256", serverSeed);
  hmac.update(`${clientSeed}:${nonce}`);
  const digest = hmac.digest("hex");
  // Берём первые 52 бита как число [0,1)
  const r = parseInt(digest.substring(0, 13), 16) / Math.pow(2, 52);
  // Формула краша (можно тюнить, эта даёт bust от x1.0 до x~инф, среднее ~1.7-2.0)
  const result = Math.max(1.0, 1 / (1 - r));
  // Ограничим сверху до, скажем, x100 (как многие клоны)
  return Math.min(parseFloat(result.toFixed(2)), 100);
}

// ========= Жизненный цикл раунда =========
function startLobby() {
  phase = "WAITING";
  currentMultiplier = 1.0;

  // создаём server_seed и client_seed, nonce=0
  const serverSeed = newServerSeed();
  const serverSeedHash = sha256hex(serverSeed);
  const clientSeed = "blockgift"; // можно заменить на публичное (дата/номер игры)

  db.prepare(`
    INSERT INTO crash_rounds (server_seed, server_seed_hash, client_seed, nonce, started_at, status)
    VALUES (?, ?, ?, 0, ?, 'WAITING')
  `).run(serverSeed, serverSeedHash, clientSeed, Date.now());

  const row = db.prepare("SELECT last_insert_rowid() as id").get() as { id: number };
  currentRoundId = row.id;

  // заранее вычислим bustPoint для RUNNING (nonce + 1)
  bustPoint = computeBust(serverSeed, clientSeed, 1);

  // оповестим клиентов
  ioRef?.emit("crash:phase", { phase, round_id: currentRoundId, server_seed_hash: serverSeedHash, lobby_ms: LOBBY_MS });

  // через LOBBY_MS стартуем
  if (lobbyTimer) clearTimeout(lobbyTimer);
  lobbyTimer = setTimeout(startRun, LOBBY_MS);
}

function startRun() {
  phase = "RUNNING";
  currentMultiplier = 1.0;
  // отметим старт
  if (currentRoundId) {
    db.prepare(`UPDATE crash_rounds SET status='RUNNING' WHERE id=?`).run(currentRoundId);
  }

  ioRef?.emit("crash:phase", { phase, round_id: currentRoundId });

  // тикер роста множителя
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    currentMultiplier = parseFloat((currentMultiplier * (1 + GROWTH_PER_TICK)).toFixed(2));
    // отправляем всем текущее значение
    ioRef?.emit("crash:tick", { x: currentMultiplier });

    if (currentMultiplier >= bustPoint) {
      clearInterval(tickTimer!);
      tickTimer = null;
      finishCrash();
    }
  }, TICK_MS);
}

function finishCrash() {
  phase = "CRASHED";

  // Все ставки, у кого cashed_at IS NULL — проиграли (win_amount=0)
  if (currentRoundId) {
    db.prepare(`
      UPDATE crash_bets SET win_amount = 0
      WHERE round_id = ? AND cashed_at IS NULL
    `).run(currentRoundId);

    db.prepare(`
      UPDATE crash_rounds SET status='CRASHED', ended_at=?, bust=?
      WHERE id=?
    `).run(Date.now(), bustPoint, currentRoundId);
  }

  ioRef?.emit("crash:phase", { phase, bust: bustPoint });

  // Через небольшую паузу запустим новый лобби
  setTimeout(startLobby, 3000);
}

// ========= Публичные REST-ручки =========

// Состояние игры (для инициализации фронта)
router.get("/state", (_req, res) => {
  res.json({
    ok: true,
    phase,
    round_id: currentRoundId,
    x: currentMultiplier,
    bust: phase === "CRASHED" ? bustPoint : null
  });
});

// Сделать ставку (только в лобби)
router.post("/bet", (req, res) => {
  const { tg_id, amount } = req.body as { tg_id: string; amount: number };
  if (!tg_id || !(amount > 0)) return res.status(400).json({ ok: false, error: "bad_request" });
  if (phase !== "WAITING") return res.json({ ok: false, error: "Раунд уже идёт" });
  if (!currentRoundId) return res.json({ ok: false, error: "Нет активного раунда" });

  const user = db.prepare("SELECT * FROM users WHERE tg_id=?").get(tg_id) as User | undefined;
  if (!user) return res.json({ ok: false, error: "Пользователь не найден" });
  if (user.balance_ton < amount) return res.json({ ok: false, error: "Недостаточно средств" });

  // списываем
  db.prepare("UPDATE users SET balance_ton = balance_ton - ? WHERE tg_id=?").run(amount, tg_id);

  // регистрируем ставку
  db.prepare(`
    INSERT INTO crash_bets (round_id, tg_id, amount, created_at)
    VALUES (?, ?, ?, ?)
  `).run(currentRoundId, tg_id, amount, Date.now());

  const newBalance = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as { balance_ton: number };
  ioRef?.to(String(tg_id)).emit("balance:update", { balance_ton: newBalance.balance_ton });

  res.json({ ok: true, new_balance: newBalance.balance_ton });
});

// Кэшаут (только когда RUNNING и ставка ещё не кэшнута)
router.post("/cashout", (req, res) => {
  const { tg_id } = req.body as { tg_id: string };
  if (!tg_id) return res.status(400).json({ ok: false, error: "bad_request" });
  if (phase !== "RUNNING" || !currentRoundId) return res.json({ ok: false, error: "Сейчас нельзя кэшнуть" });

  // найдём активную ставку игрока в этом раунде
  const bet = db.prepare(`
    SELECT * FROM crash_bets WHERE round_id=? AND tg_id=? AND cashed_at IS NULL
  `).get(currentRoundId, tg_id) as any | undefined;

  if (!bet) return res.json({ ok: false, error: "Активная ставка не найдена" });

  const x = currentMultiplier;
  const win = parseFloat((bet.amount * x).toFixed(6));

  // фиксируем кэшаут
  db.prepare(`
    UPDATE crash_bets SET cashed_at=?, win_amount=?
    WHERE id=?
  `).run(x, win, bet.id);

  // начисляем на баланс
  db.prepare("UPDATE users SET balance_ton = balance_ton + ? WHERE tg_id=?").run(win, tg_id);
  const newBalance = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as { balance_ton: number };
  ioRef?.to(String(tg_id)).emit("balance:update", { balance_ton: newBalance.balance_ton });

  res.json({ ok: true, x, win, new_balance: newBalance.balance_ton });
});

// Подписка сокетами
export function initCrashEngine(io: Server, app: Application) {
  ioRef = io;

  io.on("connection", (socket) => {
    // tg_id прокидывай при коннекте (query или отдельным событием)
    const tg_id = (socket.handshake.query.tg_id as string) || "";
    if (tg_id) socket.join(String(tg_id));

    // отдадим текущее состояние
    socket.emit("crash:phase", { phase, round_id: currentRoundId, x: currentMultiplier });

    socket.on("disconnect", () => {});
  });

  // старт первого лобби при запуске сервера
  startLobby();
}

export default router;
