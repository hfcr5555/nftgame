import Tabs from "../components/Tabs";
import CaseCard from "../components/CaseCard";
import Header from "../components/Header";

// временные картинки — замени на свои пути
import case1 from "../assets/cases/case1.png";
import case2 from "../assets/cases/case2.png";
import case3 from "../assets/cases/case3.png";

export default function CasesScreen() {
  const tabs = [
    { key: "free", title: "Free" },
    { key: "top", title: "Топовые" },
    { key: "trend", title: "В тренде" },
    { key: "premium", title: "Премиум" },
  ];
  const [active, setActive] = useState("free");

  return (
    <>
      <Header />
      <Tabs active={active} onChange={setActive} items={tabs} />

      {/* Free */}
      {active === "free" && (
        <section className="section">
          <h2 className="section-title">Free</h2>
          <p className="section-sub">
            Бесплатные сумки, которые можно получить по промокоду или за приглашения друзей.
          </p>
          <div className="row">
            <CaseCard img={case1} name="Promo Bag" />
            <CaseCard img={case2} name="Friends Bag" />
            <CaseCard img={case3} name="Ads Bag" />
          </div>
        </section>
      )}

      {/* Топовые */}
      {active === "top" && (
        <section className="section">
          <h2 className="section-title">Топовые</h2>
          <p className="section-sub">
            Здесь собрано всё самое яркое и желанное: эксклюзивные звёздные и NFT-подарки.
          </p>
          <div className="row">
            <CaseCard img={case1} name="Glacier" price={30} />
            <CaseCard img={case2} name="City Life" price={65} />
            <CaseCard img={case3} name="Priestly" price={220} />
          </div>
        </section>
      )}

      {/* В тренде */}
      {active === "trend" && (
        <section className="section">
          <h2 className="section-title">В тренде</h2>
          <p className="section-sub">
            Самые стильные и актуальные NFT-подарки для твоего инвентаря. Получи то, чего ты реально достоин.
          </p>
          <div className="row">
            <CaseCard img={case1} name="Riot Pack" price={390} />
            <CaseCard img={case2} name="Travel Bag" price={650} />
            <CaseCard img={case3} name="Secret Toys" price={890} />
          </div>
        </section>
      )}

      {/* Премиум */}
      {active === "premium" && (
        <section className="section">
          <h2 className="section-title">Премиум</h2>
          <p className="section-sub">Тяжёлый люкс: PEPE, Durove Cap и другие эксклюзивные NFT-гифты.</p>
          <div className="row">
            <CaseCard img={case1} name="Ardente" price={1150} />
            <CaseCard img={case2} name="Crypto Punk" price={1450} />
            <CaseCard img={case3} name="Money Bag" price={1990} />
          </div>
        </section>
      )}

      <div className="spacer-64" />
    </>
  );
}

import { useState } from "react";
