import express from "express";
import db from "../apps/bot/src/db";

const router = express.Router();

// Получить список кейсов
router.get("/", (req, res) => {
  const cases = db.prepare("SELECT * FROM cases").all();
  res.json(cases);
});

// Открытие кейса
router.post("/open", (req, res) => {
  const { tg_id, case_id } = req.body;

  if (!tg_id || !case_id) {
    return res.status(400).json({ ok: false, error: "Недостаточно данных" });
  }

  const user = db.prepare("SELECT * FROM users WHERE tg_id=?").get(tg_id);
  if (!user) return res.json({ ok: false, error: "Пользователь не найден" });

  const theCase = db.prepare("SELECT * FROM cases WHERE id=?").get(case_id);
  if (!theCase) return res.json({ ok: false, error: "Кейс не найден" });

  if (user.balance_ton < theCase.price_ton) {
    return res.json({ ok: false, error: "Недостаточно средств" });
  }

  // Списываем цену кейса
  db.prepare("UPDATE users SET balance_ton = balance_ton - ? WHERE tg_id=?").run(
    theCase.price_ton,
    tg_id
  );

  // Получаем дропы
  const items = db.prepare("SELECT * FROM drops WHERE case_id=?").all(case_id);

  // Выбираем случайный предмет по весу
  const totalWeight = items.reduce((sum: number, item: any) => sum + item.weight, 0);
  let rand = Math.random() * totalWeight;
  let winner: any = null;

  for (const it of items) {
    if (rand < it.weight) {
      winner = it;
      break;
    }
    rand -= it.weight;
  }

  if (!winner) winner = items[0];

  // Записываем в историю
  db.prepare(
    "INSERT INTO user_drops (tg_id, case_id, drop_title, rarity, date) VALUES (?, ?, ?, ?, ?)"
  ).run(tg_id, case_id, winner.title, winner.rarity, Date.now());

  // Получаем новый баланс
  const updated = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id);

  return res.json({
    ok: true,
    new_balance: updated.balance_ton,
    drop: { title: winner.title, rarity: winner.rarity },
  });
});

export default router;
