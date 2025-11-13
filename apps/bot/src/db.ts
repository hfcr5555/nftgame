import Database from "better-sqlite3";

// Создаём или открываем базу данных
const db = new Database("database.db");

// Таблица пользователей
db.prepare(`
CREATE TABLE IF NOT EXISTS users (
  tg_id TEXT PRIMARY KEY,
  username TEXT,
  balance_ton REAL DEFAULT 0
)
`).run();

// Таблица кейсов
db.prepare(`
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  price_ton REAL NOT NULL
)
`).run();

// Таблица предметов (дропов)
db.prepare(`
CREATE TABLE IF NOT EXISTS drops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  rarity TEXT NOT NULL,
  weight INTEGER NOT NULL,
  FOREIGN KEY (case_id) REFERENCES cases(id)
)
`).run();

// Таблица открытий пользователем (история дропов)
db.prepare(`
CREATE TABLE IF NOT EXISTS user_drops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tg_id TEXT NOT NULL,
  case_id INTEGER NOT NULL,
  drop_title TEXT NOT NULL,
  rarity TEXT NOT NULL,
  date INTEGER NOT NULL,
  FOREIGN KEY (case_id) REFERENCES cases(id)
)
`).run();

// Таблица настроек (например, TON-адрес мерчанта)
db.prepare(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
)
`).run();

// Краш: таблица раундов
db.prepare(`
CREATE TABLE IF NOT EXISTS crash_rounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_seed TEXT NOT NULL,
  server_seed_hash TEXT NOT NULL,
  client_seed TEXT,
  nonce INTEGER DEFAULT 0,
  started_at INTEGER,
  ended_at INTEGER,
  bust REAL,                -- во сколько "взорвался" (например 3.27)
  status TEXT               -- WAITING|RUNNING|CRASHED
)
`).run();

// Краш: таблица ставок
db.prepare(`
CREATE TABLE IF NOT EXISTS crash_bets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  round_id INTEGER NOT NULL,
  tg_id TEXT NOT NULL,
  amount REAL NOT NULL,
  cashed_at REAL,           -- множитель кэшаута (null если не успел)
  win_amount REAL,          -- начисленная сумма (0 или amount*cashed_at)
  created_at INTEGER NOT NULL,
  FOREIGN KEY (round_id) REFERENCES crash_rounds(id)
)
`).run();


// Добавляем пример TON-адреса мерчанта (если нет)
const hasAddress = db.prepare("SELECT * FROM settings WHERE key='merchant_address'").get();
if (!hasAddress) {
  db.prepare("INSERT INTO settings (key, value) VALUES ('merchant_address', ?)").run(
    "UQDW-oMWsZOYOKZuwowzeEemF9_X5M9PTReZrSkqFNSEQSA" // можешь заменить на свой
  );
}

export default db;
