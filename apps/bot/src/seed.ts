import db from "./db";
import { nanoid } from "nanoid";

function putCase(id: string, title: string, price: number) {
  db.prepare("INSERT OR IGNORE INTO cases (id,title,price_ton) VALUES (?,?,?)").run(id, title, price);
}
function putItem(caseId: string, title: string, rarity: string, weight: number) {
  db.prepare("INSERT OR IGNORE INTO items (id,case_id,title,rarity,weight) VALUES (?,?,?,?,?)").run(nanoid(10), caseId, title, rarity, weight);
}

// Пример кейсов
putCase("free1", "Free Case", 0);
putItem("free1", "Стикеры", "common", 7000);
putItem("free1", "Промокод -5%", "uncommon", 2500);
putItem("free1", "Промокод -20%", "rare", 500);

putCase("top1", "Top Case", 0.3);
putItem("top1", "Футболка", "uncommon", 6500);
putItem("top1", "Худи", "rare", 3000);
putItem("top1", "NFT", "legendary", 500);

putCase("premium1", "Premium Case", 1.15);
putItem("premium1", "Кепка", "uncommon", 6000);
putItem("premium1", "Рюкзак", "rare", 3000);
putItem("premium1", "NFT Rare", "legendary", 1000);

console.log("✅ Seed done. База данных создана и заполнена!");
