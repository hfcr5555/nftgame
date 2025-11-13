import React, { useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import "../styles/crash.css";

// если гифки в src/assets:
import spaceGif from "../assets/space.gif";
import rocketGif from "../assets/rocket.gif";
// если в public/assets — используй строки ниже и закомментируй импорты:
// const spaceGif = "/assets/space.gif";
// const rocketGif = "/assets/rocket.gif";

type Phase = "WAITING" | "RUNNING" | "CRASHED";

const WS_URL = (typeof window !== "undefined" && window.location.origin) || "";

export default function CrashScreen() {
  const [phase, setPhase] = useState<Phase>("WAITING");
  const [x, setX] = useState(1.0);
  const [history, setHistory] = useState<number[]>([]);
  const [players, setPlayers] = useState(0);

  const [bet, setBet] = useState("");
  const [youBet, setYouBet] = useState<number | null>(null);
  const [youCashAt, setYouCashAt] = useState<number | null>(null);
  const [balance, setBalance] = useState<number | null>(null);

  const [diag, setDiag] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const rocketRef = useRef<HTMLImageElement | null>(null);

  // preload
  useEffect(() => {
    const s = new Image(); s.src = spaceGif;
    const r = new Image(); r.src = rocketGif;
  }, []);

  useEffect(() => {
    const s = io(`${WS_URL}/crash`, { path: "/socket.io", transports: ["websocket"] });
    socketRef.current = s;

    s.on("connect", () => {});
    s.on("disconnect", () => {});

    s.on("crash:state", (p: { phase: Phase; multiplier: number; playersOnline?: number; history?: number[] }) => {
      if (p.phase) setPhase(p.phase);
      if (typeof p.multiplier === "number") setX(p.multiplier);
      if (typeof p.playersOnline === "number") setPlayers(p.playersOnline);
      if (Array.isArray(p.history)) setHistory(p.history);
    });

    s.on("crash:tick", (m: number) => setX(m));
    s.on("crash:phase", (ph: Phase) => {
      setPhase(ph);
      if (ph === "WAITING") {
        setYouBet(null); setYouCashAt(null); setDiag(false);
      }
    });
    s.on("crash:history", (list: number[]) => setHistory(list));
    s.on("crash:diag_on", () => setDiag(true));

    s.on("cashout_done", (p: { tg_id: string; at: number; win: number }) => {
      setYouCashAt(p.at);
    });

    s.on("balance_update", (p: { balance_ton: number }) => {
      setBalance(p.balance_ton);
    });

    s.emit("crash:hello");
    return () => s.disconnect();
  }, []);

  const canBet = useMemo(() => phase === "WAITING" && !youBet && Number(bet) > 0, [phase, youBet, bet]);
  const canCash = useMemo(() => phase === "RUNNING" && youBet != null && youCashAt == null, [phase, youBet, youCashAt]);

  function placeBet() {
    const amount = Number(bet.replace(",", "."));
    if (!isFinite(amount) || amount <= 0) return;
    socketRef.current?.emit("crash:bet", { amount }, (ack: { ok: boolean; err?: string }) => {
      if (ack?.ok) setYouBet(amount);
      else alert(ack?.err || "Ставка не принята");
    });
  }

  function cashout() {
    socketRef.current?.emit("cashout", {}, (ack: { ok: boolean; err?: string }) => {
      if (!ack?.ok) alert(ack?.err || "Не удалось забрать");
    });
  }

  // позиция ракеты: до 6x — более вертикально, после — диагональ
  useEffect(() => {
    const el = rocketRef.current;
    if (!el) return;
    const capped = Math.min(Math.max(x, 1), 11.9);
    const t = (capped - 1) / (11.9 - 1); // 0..1

    let px: number, py: number;
    if (!diag) {
      // вертикальный подъём в первой фазе (1..6x)
      const t1 = Math.min(1, (capped - 1) / (6 - 1));
      px = 12 + 10 * t1;   // % слева
      py = 84 - 62 * t1;   // % сверху
    } else {
      // диагональ (6..11.9x)
      const t2 = Math.max(0, (capped - 6) / (11.9 - 6));
      px = 22 + 70 * t2;
      py = 22 - 12 * t2;
    }
    el.style.transform = `translate3d(${px}%, ${py}%, 0)`;
  }, [x, diag]);

  return (
    <div className="crash">
      {/* верхний HUD */}
      <div className="crash__hud">
        <div className="hud-pill"><span className="dot" />{players}</div>
        {balance != null && <div className="hud-balance">Баланс: {balance.toFixed(3)} TON</div>}
      </div>

      {/* история */}
      <div className="crash__history">
        {history.slice(0, 6).map((v, i) => (
          <span key={i} className={"chip " + (v < 2 ? "chip--low" : v < 10 ? "chip--mid" : "chip--high")}>
            {v.toFixed(2)}x
          </span>
        ))}
      </div>

      {/* сцена */}
      <div className="crash__stage">
        <img className="stage-gif" src={spaceGif} alt="" draggable={false} />
        <div className="stage-overlay" />

        {/* статус/множитель */}
        <div className={
          "stage-status " +
          (phase === "WAITING" ? "stage-status--waiting" : phase === "RUNNING" ? "stage-status--live" : "stage-status--crashed")
        }>
          {phase === "RUNNING" ? `${x.toFixed(2)}x` : phase === "WAITING" ? "Ожидание" : `КРАШ ${x.toFixed(2)}x`}
        </div>

        {/* ракета */}
        {phase !== "WAITING" && (
          <img ref={rocketRef} className={"rocket-img " + (phase === "RUNNING" ? "rocket--fly" : "rocket--boom")}
               src={rocketGif} alt="" draggable={false}/>
        )}
      </div>

      {/* панель */}
      <div className="crash__panel">
        <input
          className="bet-input"
          placeholder="Ставка, TON"
          inputMode="decimal"
          value={bet}
          onChange={(e) => setBet(e.target.value)}
          disabled={phase !== "WAITING" || youBet != null}
        />
        {youBet == null ? (
          <button className="btn-primary" disabled={!canBet} onClick={placeBet}>Сделать ставку</button>
        ) : youCashAt == null ? (
          <button className="btn-primary" disabled={!canCash} onClick={cashout}>Забрать @ {x.toFixed(2)}x</button>
        ) : (
          <button className="btn-primary" onClick={() => { setYouBet(null); setYouCashAt(null); }}>Ещё раз</button>
        )}
      </div>
    </div>
  );
}
