import db from "./db";

console.log("=== USERS ===");
console.log(db.prepare("SELECT * FROM users").all());

console.log("=== CASES ===");
console.log(db.prepare("SELECT * FROM cases").all());

console.log("=== ITEMS ===");
console.log(db.prepare("SELECT * FROM items").all());
