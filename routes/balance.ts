import { Router } from "express";
import db from "../apps/bot/src/db";
import axios from "axios";

const router = Router();

interface UserBalance { balance_ton: number; }
const isTestnet = (process.env.TON_NETWORK || "mainnet") !== "mainnet";
const TONAPI_BASE = isTestnet ? "https://testnet.tonapi.io" : "https://tonapi.io";
const MERCHANT = process.env.MERCHANT_TON_ADDRESS || "";
const VERIFY_DISABLED = (process.env.TON_VERIFY_DISABLED || "false") === "true";
const TONAPI_KEY = process.env.TONAPI_KEY || "";

// гарантируем таблицу “deposits” для защиты от повторного зачёта
db.exec(`
CREATE TABLE IF NOT EXISTS deposits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tg_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  tx_hash TEXT UNIQUE,
  created_at INTEGER NOT NULL
);
`);

// === баланс (как был)
router.get("/balance/:tg_id", (req, res) => {
  const { tg_id } = req.params;
  const user = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as UserBalance | undefined;
  if (!user) return res.json({ ok: true, balance_ton: 0 });
  res.json({ ok: true, balance_ton: user.balance_ton });
});

/**
 * Реальное пополнение:
 * front уже делает sendTransaction через TON Connect, затем вызывает этот роут.
 * Тело запроса:
 *   { tg_id: number, amount: number, from_address?: string }
 * Мы подтянем последние входящие транзакции мерчанта из TonAPI и найдём подходящую:
 *  - входящая на MERCHANT
 *  - сумма ≈ amount (допуск 1%)
 *  - (если передан from_address) источник совпадает
 *  - транзакция новая и ещё не засчитана (tx_hash не в deposits)
 */
router.post("/balance/deposit", async (req, res) => {
  try {
    const { tg_id, amount, from_address } = req.body as { tg_id: number; amount: number; from_address?: string };
    if (!tg_id || !amount || amount <= 0) {
      return res.status(400).json({ ok: false, error: "bad_request" });
    }

    // dev-режим без проверки (как было раньше)
    if (VERIFY_DISABLED) {
      // создаём пользователя при необходимости
      const user = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as UserBalance | undefined;
      if (!user) db.prepare("INSERT INTO users (tg_id, balance_ton) VALUES (?,0)").run(tg_id);
      db.prepare("UPDATE users SET balance_ton = balance_ton + ? WHERE tg_id=?").run(amount, tg_id);
      const updated = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as UserBalance;
      db.prepare("INSERT INTO deposits (tg_id, amount, tx_hash, created_at) VALUES (?,?,?,?)")
        .run(tg_id, amount, null, Date.now());
      return res.json({ ok: true, balance_ton: updated.balance_ton, dev: true });
    }

    if (!MERCHANT) {
      return res.status(500).json({ ok: false, error: "no_merchant_address" });
    }
    if (!TONAPI_KEY) {
      return res.status(500).json({ ok: false, error: "no_tonapi_key" });
    }

    // 1) подтянуть последние входящие транзакции мерчанта
    const limit = 25;
    const url = `${TONAPI_BASE}/v2/blockchain/accounts/${MERCHANT}/transactions?limit=${limit}`;
    const txResp = await axios.get(url, {
      headers: { Authorization: `Bearer ${TONAPI_KEY}` },
      timeout: 10000
    });

    type Tx = {
      hash: string;
      utime: number; // unix
      in_msg?: {
        value: string; // nanoTON (строка)
        source?: { address?: string }
        destination?: { address?: string }
      }
    };

    const txs: Tx[] = txResp.data?.transactions || txResp.data || [];
    if (!Array.isArray(txs) || txs.length === 0) {
      return res.status(402).json({ ok: false, error: "no_tx_found" });
    }

    // 2) ищем транзакцию: входящая на наш адрес, сумма ≈ amount, свежая, и (если указан) from совпадает
    const targetNano = Math.round(amount * 1e9);
    const tolerance = Math.max(1, Math.round(targetNano * 0.01)); // 1%
    const now = Math.floor(Date.now() / 1000);

    const match = txs.find((t) => {
      const inMsg = t.in_msg;
      if (!inMsg) return false;
      const toOK = (inMsg.destination?.address || "").toLowerCase() === MERCHANT.toLowerCase();
      if (!toOK) return false;

      const val = parseInt(inMsg.value || "0", 10);
      const sumOK = Math.abs(val - targetNano) <= tolerance;

      const src = (inMsg.source?.address || "").toLowerCase();
      const fromOK = from_address ? src === from_address.toLowerCase() : true;

      const freshOK = (now - t.utime) <= 15 * 60; // не старше 15 минут

      return sumOK && fromOK && freshOK;
    });

    if (!match) {
      return res.status(402).json({ ok: false, error: "payment_not_found" });
    }

    // 3) защита от повторного зачёта
    const already = db.prepare("SELECT 1 FROM deposits WHERE tx_hash=?").get(match.hash);
    if (already) {
      // уже засчитана — вернём текущий баланс
      const row = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as UserBalance | undefined;
      return res.json({ ok: true, balance_ton: row?.balance_ton ?? 0, duplicate: true });
    }

    // 4) зачисляем на баланс
    const user = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as UserBalance | undefined;
    if (!user) db.prepare("INSERT INTO users (tg_id, balance_ton) VALUES (?,0)").run(tg_id);

    db.prepare("UPDATE users SET balance_ton = balance_ton + ? WHERE tg_id=?").run(amount, tg_id);
    const updated = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as UserBalance;

    db.prepare("INSERT INTO deposits (tg_id, amount, tx_hash, created_at) VALUES (?,?,?,?)")
      .run(tg_id, amount, match.hash, Date.now());

    return res.json({ ok: true, balance_ton: updated.balance_ton, tx_hash: match.hash });
  } catch (e: any) {
    console.error("deposit error", e?.response?.data || e?.message || e);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

export default router;
