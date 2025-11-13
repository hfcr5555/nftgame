import { Router } from "express";
import db from "../db";

const router = Router();

// получить баланс пользователя
router.get("/:tg_id", (req, res) => {
  const tg_id = req.params.tg_id;
  const user = db.prepare("SELECT * FROM users WHERE tg_id=?").get(tg_id);
  if (!user) {
    db.prepare("INSERT INTO users (tg_id, balance_ton) VALUES (?, 0)").run(tg_id);
    return res.json({ ok: true, balance_ton: 0 });
  }
  res.json({ ok: true, balance_ton: user.balance_ton });
});

// пополнить баланс (пока просто прибавляем вручную)
router.post("/deposit", (req, res) => {
  const { tg_id, amount } = req.body;
  if (!tg_id || !amount) return res.status(400).json({ ok: false, error: "bad_request" });

  db.prepare("UPDATE users SET balance_ton = balance_ton + ? WHERE tg_id=?").run(amount, tg_id);
  const newBal = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id);
  res.json({ ok: true, balance_ton: newBal.balance_ton });
});

export default router;
