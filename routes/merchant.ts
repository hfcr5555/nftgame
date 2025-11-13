import express from "express";
import db from "../apps/bot/src/db";

const router = express.Router();

// Получить текущий адрес мерчанта
router.get("/address", (req, res) => {
  const row = db
    .prepare("SELECT value FROM settings WHERE key = 'merchant_address'")
    .get() as { value: string } | undefined;

  if (!row) {
    return res.status(404).json({ ok: false, error: "Merchant address not found" });
  }

  res.json({ ok: true, address: row.value });
});

// Обновить (изменить) адрес мерчанта
router.post("/address", (req, res) => {
  const { address } = req.body;
  if (!address) {
    return res.status(400).json({ ok: false, error: "Address is required" });
  }

  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('merchant_address', ?)").run(address);
  res.json({ ok: true, message: "Merchant address updated", address });
});

export default router;
