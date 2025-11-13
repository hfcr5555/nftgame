import express from "express";
import db from "../apps/bot/src/db"; // твой реальный путь

const router = express.Router();

// Интерфейсы для типизации
interface User {
  tg_id: string;
  balance_ton: number;
}

interface Case {
  id: number;
  title: string;
  price_ton: number;
}

interface Drop {
  id: number;
  case_id: number;
  title: string;
  rarity: string;
  weight: number;
}

// 📦 Получить список кейсов
router.get("/", (req, res) => {
  const cases = db.prepare("SELECT * FROM cases").all() as Case[];
  res.json(cases);
});

// 🎲 Открытие кейса
router.post("/open", (req, res) => {
  const { tg_id, case_id } = req.body;

  if (!tg_id || !case_id) {
    return res.status(400).json({ ok: false, error: "Недостаточно данных" });
  }

  const user = db.prepare("SELECT * FROM users WHERE tg_id=?").get(tg_id) as User;
  if (!user) return res.json({ ok: false, error: "Пользователь не найден" });

  const theCase = db.prepare("SELECT * FROM cases WHERE id=?").get(case_id) as Case;
  if (!theCase) return res.json({ ok: false, error: "Кейс не найден" });

  if (user.balance_ton < theCase.price_ton) {
    return res.json({ ok: false, error: "Недостаточно средств" });
  }

  // 💰 Списываем цену кейса
  db.prepare("UPDATE users SET balance_ton = balance_ton - ? WHERE tg_id=?").run(
    theCase.price_ton,
    tg_id
  );

  // 🎁 Получаем предметы кейса
  const items = db.prepare("SELECT * FROM drops WHERE case_id=?").all(case_id) as Drop[];

  // 🎯 Выбираем предмет по весам
  const totalWeight = items.reduce((sum: number, item: Drop) => sum + item.weight, 0);
  let rand = Math.random() * totalWeight;
  let winner: Drop | null = null;

  for (const it of items) {
    if (rand < it.weight) {
      winner = it;
      break;
    }
    rand -= it.weight;
  }

  if (!winner) winner = items[0];

  // 🧾 Записываем в историю
  db.prepare(
    "INSERT INTO user_drops (tg_id, case_id, drop_title, rarity, date) VALUES (?, ?, ?, ?, ?)"
  ).run(tg_id, case_id, winner.title, winner.rarity, Date.now());

  // 🔄 Обновляем баланс
  const updated = db.prepare("SELECT balance_ton FROM users WHERE tg_id=?").get(tg_id) as {
    balance_ton: number;
  };

  return res.json({
    ok: true,
    new_balance: updated.balance_ton,
    drop: { title: winner.title, rarity: winner.rarity },
  });
});

export default router;
