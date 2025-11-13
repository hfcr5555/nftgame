import React, { useEffect, useMemo, useState } from "react";
import "./styles/index.css";
import { TonConnectUIProvider, useTonConnectUI, useTonWallet } from "@tonconnect/ui-react";
import loadingGif from "./assets/splash.gif";
import CrashScreen from "./screens/CrashScreen"; // ✅ подключаем экран КРАШ
import tonIcon from "./assets/icons/ton.svg";

import case1 from "./assets/cases/case1.png";
import case2 from "./assets/cases/case2.png";
import case3 from "./assets/cases/case3.png";
import case4 from "./assets/cases/case4.png";
import case5 from "./assets/cases/case5.png";
import case6 from "./assets/cases/case6.png";
import case7 from "./assets/cases/case7.png";
import case8 from "./assets/cases/case8.png";
import case9 from "./assets/cases/case9.png";

import navCases from "./assets/icons/nav-cases.svg";
import navRocket from "./assets/icons/nav-rocket.svg";
import navProfile from "./assets/icons/nav-profile.svg";

type Item = { name: string; price: string; img: string };
type Section = { title: string; subtitle: string; items: Item[] };

export default function AppRoot() {
  return (
    <TonConnectUIProvider manifestUrl="https://e907a3a69f22.ngrok-free.app//tonconnect-manifest.json">
      <App />
    </TonConnectUIProvider>
  );
}

function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("cases");
  const [balance, setBalance] = useState(0);

  const [showDeposit, setShowDeposit] = useState(false);
  const [depositTab, setDepositTab] = useState<"gifts" | "wallet">("wallet");
  const [amount, setAmount] = useState("");
  const [tonConnectUI] = useTonConnectUI();
  const wallet = useTonWallet();

  const tgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 1;
  const maskAddr = (a: string) => (a.length > 10 ? `${a.slice(0, 5)}...${a.slice(-5)}` : a);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    fetch(`/api/balance/${tgId}`)
      .then((r) => r.json())
      .then((d) => setBalance(d.balance_ton || 0))
      .catch(() => setBalance(0));
  }, [tgId]);

  function onOpenDeposit() {
    setShowDeposit(true);
  }

  async function handleTonDeposit() {
    const amt = parseFloat(amount || "0");
    if (!wallet) {
      await tonConnectUI.openModal();
      return;
    }
    if (!(amt > 0)) {
      alert("Введите корректную сумму");
      return;
    }

    const resp = await fetch("/api/merchant");
    const data = await resp.json();
    if (!data.ok || !data.address) {
      alert("Ошибка: не удалось получить адрес мерчанта.");
      return;
    }

    const tx = {
      validUntil: Math.floor(Date.now() / 1000) + 600,
      messages: [{ address: data.address, amount: Math.round(amt * 1e9).toString() }],
    };

    try {
      await tonConnectUI.sendTransaction(tx);
    } catch {
      alert("Платёж отменён в кошельке");
      return;
    }

    const res = await fetch("/api/balance/deposit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tg_id: tgId, amount: amt, from_address: wallet.account.address }),
    }).then((r) => r.json());

    if (res?.ok) {
      setBalance(res.balance_ton ?? res.new_balance ?? balance + amt);
      setShowDeposit(false);
      setAmount("");
    } else alert("Ошибка сервера");
  }

  async function linkWallet() {
    await tonConnectUI.openModal();
  }
  async function unlinkWallet() {
    try {
      await tonConnectUI.disconnect();
    } catch {}
  }

  const sections: Section[] = useMemo(
    () => [
      {
        title: "Free",
        subtitle: "Бесплатные сумки, которые можно получить по промокоду или за друзей.",
        items: [
          { name: "Promo Bag", price: "Free", img: case1 },
          { name: "Friends Bag", price: "Free", img: case2 },
          { name: "Ads Bag", price: "Free", img: case3 },
        ],
      },
      {
        title: "Топовые",
        subtitle: "Самые яркие и желанные NFT-подарки!",
        items: [
          { name: "Glacier", price: "30", img: case4 },
          { name: "City Life", price: "65", img: case5 },
          { name: "Priestly", price: "220", img: case6 },
        ],
      },
      {
        title: "Премиум",
        subtitle: "PEPE, Durove Cap и другие эксклюзивы.",
        items: [
          { name: "Ardente", price: "1150", img: case7 },
          { name: "Crypto Punk", price: "1450", img: case8 },
          { name: "Money Bag", price: "1990", img: case9 },
        ],
      },
    ],
    []
  );

  if (loading)
    return (
      <div className="loading-screen">
        <img src={loadingGif} alt="loading" className="loading-icon" />
        <p className="loading-text">Загрузка...</p>
      </div>
    );

  return (
    <div className="app dark-theme">
      {/* Баланс сверху */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(15, 15, 20, 0.9)",
          padding: "8px 14px",
          borderRadius: "20px",
          width: "130px",
          margin: "12px auto 5px",
          boxShadow: "0 0 10px rgba(0, 200, 255, 0.4)",
        }}
      >
        <img src={tonIcon} alt="TON" style={{ width: 18, height: 18, marginRight: 6 }} />
        <span style={{ color: "white", fontWeight: "600" }}>{balance.toFixed(2)}</span>
        <button
          onClick={onOpenDeposit}
          style={{
            background: "white",
            border: "none",
            borderRadius: "50%",
            marginLeft: 8,
            width: 22,
            height: 22,
            cursor: "pointer",
            fontWeight: "bold",
            color: "black",
          }}
        >
          +
        </button>
      </div>

      {/* ✅ Кейсы */}
      {activeTab === "cases" && (
        <div className="cases-wrapper">
          {sections.map((sec) => (
            <section key={sec.title}>
              <h2 className="section-title">{sec.title}</h2>
              <p className="section-subtitle">{sec.subtitle}</p>
              <div className="cases-grid">
                {sec.items.map((it) => (
                  <div className="case-card" key={it.name}>
                    <img src={it.img} alt={it.name} />
                    <p className="case-name">{it.name}</p>
                    <div className="case-price">
                      {it.price === "Free" ? (
                        <span className="free-label">Free</span>
                      ) : (
                        <div className="price-tag">
                          <img src={tonIcon} alt="TON" />
                          <span>{it.price}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ✅ Краш игра */}
      {activeTab === "rocket" && <CrashScreen />}

      {/* Навигация */}
      <nav className="bottom-nav">
        <button className={`nav-btn ${activeTab === "cases" ? "active" : ""}`} onClick={() => setActiveTab("cases")}>
          <img src={navCases} alt="" />
          <span>Кейсы</span>
        </button>
        <button className={`nav-btn ${activeTab === "rocket" ? "active" : ""}`} onClick={() => setActiveTab("rocket")}>
          <img src={navRocket} alt="" />
          <span>Краш</span>
        </button>
        <button className={`nav-btn ${activeTab === "profile" ? "active" : ""}`} onClick={() => setActiveTab("profile")}>
          <img src={navProfile} alt="" />
          <span>Профиль</span>
        </button>
      </nav>

      {/* Модальное окно пополнения */}
      {showDeposit && (
        <>
          <div
            onClick={() => setShowDeposit(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.6)",
              backdropFilter: "blur(6px)",
              zIndex: 98,
            }}
          />
          <div
            style={{
              position: "fixed",
              left: 0,
              right: 0,
              bottom: 0,
              background: "#0e0e0f",
              color: "#fff",
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              boxShadow: "0 -8px 30px rgba(0,180,255,0.25)",
              padding: "18px 16px 28px",
              zIndex: 99,
              maxWidth: 480,
              margin: "0 auto",
              height: "min(70vh, 460px)",
              overflowY: "auto",
              animation: "slideUp 0.35s ease",
            }}
          >
            <div style={{ width: 50, height: 5, borderRadius: 3, background: "#333", margin: "0 auto 16px" }} />
            <div style={{ textAlign: "center", fontWeight: 700, fontSize: 18, marginBottom: 12 }}>Пополнение</div>

            <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 16 }}>
              <button
                onClick={() => setDepositTab("gifts")}
                style={{
                  background: depositTab === "gifts" ? "#007aff" : "#1c1c1c",
                  color: "#fff",
                  padding: "10px 18px",
                  borderRadius: 14,
                  border: "none",
                }}
              >
                Подарки
              </button>
              <button
                onClick={() => setDepositTab("wallet")}
                style={{
                  background: depositTab === "wallet" ? "#007aff" : "#1c1c1c",
                  color: "#fff",
                  padding: "10px 18px",
                  borderRadius: 14,
                  border: "none",
                }}
              >
                Кошелёк
              </button>
            </div>

            {depositTab === "wallet" ? (
              <div>
                <div
                  style={{
                    background: "#1a1a1a",
                    padding: "12px",
                    borderRadius: 12,
                    textAlign: "center",
                    marginBottom: 12,
                    color: wallet ? "#ddd" : "#888",
                  }}
                >
                  {wallet ? (
                    <>
                      <span style={{ opacity: 0.8, marginRight: 4 }}>Адрес:</span>
                      <b>{maskAddr(wallet.account.address)}</b>
                    </>
                  ) : (
                    <>Кошелёк не привязан</>
                  )}
                </div>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Сумма TON"
                  style={{
                    width: "100%",
                    background: "#161616",
                    color: "#fff",
                    border: "1px solid #333",
                    borderRadius: 14,
                    padding: "14px 12px",
                    textAlign: "center",
                    fontSize: 16,
                    marginBottom: 12,
                  }}
                />

                <button
                  onClick={handleTonDeposit}
                  disabled={!wallet || !(parseFloat(amount || "0") > 0)}
                  style={{
                    width: "100%",
                    border: "none",
                    borderRadius: 14,
                    padding: "14px",
                    background: "#007aff",
                    color: "#fff",
                    fontSize: 16,
                    fontWeight: 600,
                    opacity: !wallet || !(parseFloat(amount || "0") > 0) ? 0.6 : 1,
                    cursor: !wallet || !(parseFloat(amount || "0") > 0) ? "not-allowed" : "pointer",
                  }}
                >
                  Пополнить
                </button>

                {!wallet ? (
                  <button
                    onClick={linkWallet}
                    style={{
                      width: "100%",
                      border: "none",
                      borderRadius: 12,
                      padding: "12px",
                      background: "#007aff",
                      color: "#fff",
                      fontWeight: 600,
                      marginTop: 12,
                    }}
                  >
                    Привязать кошелёк
                  </button>
                ) : (
                  <button
                    onClick={unlinkWallet}
                    style={{
                      width: "100%",
                      borderRadius: 12,
                      padding: "12px",
                      background: "transparent",
                      color: "#ff4d4d",
                      border: "1px solid #ff4d4d",
                      fontWeight: 600,
                      marginTop: 12,
                    }}
                  >
                    Отвязать кошелёк
                  </button>
                )}
              </div>
            ) : (
              <div
                style={{
                  background: "#1a1a1a",
                  padding: "14px",
                  borderRadius: 12,
                  textAlign: "center",
                  marginTop: 8,
                  color: "#aaa",
                  fontSize: 15,
                }}
              >
                Пополнение через NFT-подарки добавим позже 💎
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
