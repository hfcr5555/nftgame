// src/widgets/Rocket.tsx
import React from "react";

export default function Rocket({ neon, crashed }: { neon?: boolean; crashed?: boolean }) {
  return (
    <div className={`rocket ${neon ? "neon" : ""} ${crashed ? "off" : ""}`}>
      <svg viewBox="0 0 64 64" width="56" height="56">
        {/* корпус */}
        <defs>
          <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0af" />
            <stop offset="100%" stopColor="#6a5df6" />
          </linearGradient>
          <radialGradient id="fire" cx="50%" cy="20%" r="60%">
            <stop offset="0%" stopColor="#fff59e" />
            <stop offset="60%" stopColor="#ff8a00" />
            <stop offset="100%" stopColor="#ff0033" />
          </radialGradient>
        </defs>

        <g filter="url(#glow)">
          {/* огонь */}
          {!crashed && (
            <ellipse cx="32" cy="58" rx="8" ry="10" fill="url(#fire)" opacity="0.9">
              <animate attributeName="ry" dur="0.35s" values="8;11;8" repeatCount="indefinite" />
              <animate attributeName="opacity" dur="0.35s" values="0.9;0.7;0.9" repeatCount="indefinite" />
            </ellipse>
          )}

          {/* крылья */}
          <path d="M16 40 L8 50 L24 46 Z" fill="#1f2a55" opacity="0.9" />
          <path d="M48 40 L56 50 L40 46 Z" fill="#1f2a55" opacity="0.9" />

          {/* корпус */}
          <path
            d="M32 6 C28 10 22 20 22 30 C22 40 28 48 32 52 C36 48 42 40 42 30 C42 20 36 10 32 6 Z"
            fill="url(#body)"
            stroke="#8ad8ff"
            strokeWidth="1.2"
            opacity="0.98"
          />
          {/* иллюминатор */}
          <circle cx="32" cy="28" r="5.5" fill="#00132a" stroke="#8ad8ff" strokeWidth="1.2" />
          <circle cx="32" cy="28" r="2" fill="#8ad8ff" />
        </g>

        {/* мягкое свечение */}
        <filter id="glow">
          <feGaussianBlur stdDeviation="0.5" />
        </filter>
      </svg>
    </div>
  );
}
