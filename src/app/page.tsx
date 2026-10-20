"use client";
import React, { useRef, useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { Play, Volume2, VolumeX, Upload, ChevronRight } from "lucide-react";
import { useAudio, soundPacks } from "@/context/AudioProvider";

/* ─── Keyboard Visual ─────────────────────────────────────────────────── */
type KeyDef = { label: string; weight: number };

const LIME_KEYS = new Set(["K", "E", "X", "Y", "Z"]);

const KEYBOARD_ROWS: KeyDef[][] = [
  [
    { label: "Esc", weight: 1.25 },
    { label: "F1", weight: 1 }, { label: "F2", weight: 1 }, { label: "F3", weight: 1 }, { label: "F4", weight: 1 },
    { label: "F5", weight: 1 }, { label: "F6", weight: 1 }, { label: "F7", weight: 1 }, { label: "F8", weight: 1 },
    { label: "F9", weight: 1 }, { label: "F10", weight: 1 }, { label: "F11", weight: 1 }, { label: "F12", weight: 1 },
  ],
  [
    { label: "`", weight: 1 }, { label: "1", weight: 1 }, { label: "2", weight: 1 }, { label: "3", weight: 1 },
    { label: "4", weight: 1 }, { label: "5", weight: 1 }, { label: "6", weight: 1 }, { label: "7", weight: 1 },
    { label: "8", weight: 1 }, { label: "9", weight: 1 }, { label: "0", weight: 1 }, { label: "-", weight: 1 },
    { label: "=", weight: 1 }, { label: "⌫", weight: 1.8 },
  ],
  [
    { label: "Tab", weight: 1.5 },
    { label: "Q", weight: 1 }, { label: "W", weight: 1 }, { label: "R", weight: 1 }, { label: "T", weight: 1 },
    { label: "U", weight: 1 }, { label: "I", weight: 1 }, { label: "O", weight: 1 }, { label: "P", weight: 1 },
    { label: "[", weight: 1 }, { label: "]", weight: 1 },
    { label: "\\", weight: 1.3 },
  ],
  [
    { label: "Caps", weight: 1.7 },
    { label: "A", weight: 1 }, { label: "S", weight: 1 }, { label: "D", weight: 1 },
    { label: "K", weight: 1 }, { label: "E", weight: 1 }, { label: "X", weight: 1 }, { label: "Y", weight: 1 }, { label: "Z", weight: 1 },
    { label: "F", weight: 1 }, { label: "G", weight: 1 }, { label: "H", weight: 1 },
    { label: "Enter", weight: 2.1 },
  ],
  [
    { label: "Shift", weight: 2.1 },
    { label: "J", weight: 1 }, { label: "C", weight: 1 }, { label: "V", weight: 1 }, { label: "B", weight: 1 },
    { label: "N", weight: 1 }, { label: "M", weight: 1 }, { label: "L", weight: 1 },
    { label: ",", weight: 1 }, { label: ".", weight: 1 }, { label: "/", weight: 1 },
    { label: "Shift", weight: 2.5 },
  ],
  [
    { label: "Ctrl", weight: 1.3 },
    { label: "Alt", weight: 1.2 },
    { label: "⌘", weight: 1.2 },
    { label: "Space", weight: 6.2 },
    { label: "⌘", weight: 1.2 },
    { label: "Alt", weight: 1.2 },
    { label: "Ctrl", weight: 1.3 },
  ],
];

const FLOATING_PARTICLES = [
  { top: "-10%", left: "6%", size: 3, delay: "0s", duration: "4.8s" },
  { top: "-8%", right: "8%", size: 4, delay: "1.2s", duration: "5.2s" },
  { top: "25%", left: "-2%", size: 2.5, delay: "0.6s", duration: "4.2s" },
  { top: "45%", right: "-3%", size: 3.5, delay: "2.0s", duration: "5.6s" },
  { bottom: "12%", left: "4%", size: 3, delay: "1.5s", duration: "4.5s" },
  { bottom: "-6%", right: "12%", size: 4, delay: "0.9s", duration: "5.0s" },
  { bottom: "-10%", left: "18%", size: 2.5, delay: "2.4s", duration: "6.0s" },
  { top: "15%", right: "22%", size: 3, delay: "1.8s", duration: "4.6s" },
];

function isKeyActive(label: string, pressed?: string): boolean {
  if (!pressed) return false;
  const p = pressed.trim().toUpperCase();
  const l = label.trim().toUpperCase();

  if (l === p) return true;
  if (label === "Space" && (pressed === " " || p === "SPACE")) return true;
  if (label === "Enter" && (p === "ENTER" || pressed === "\n" || pressed === "\r")) return true;
  if (label === "⌫" && (p === "BACKSPACE" || pressed === "⌫" || p === "DELETE")) return true;
  if (label === "Esc" && (p === "ESCAPE" || p === "ESC")) return true;
  if (label === "Tab" && p === "TAB") return true;
  if (label === "Caps" && (p === "CAPSLOCK" || p === "CAPS")) return true;
  if (label === "Shift" && p === "SHIFT") return true;
  if (label === "Ctrl" && (p === "CONTROL" || p === "CTRL")) return true;
  if (label === "Alt" && (p === "ALT" || p === "OPTION")) return true;
  if (label === "⌘" && (p === "META" || p === "COMMAND" || p === "CMD" || pressed === "⌘")) return true;

  // Numbers & shifted symbol matching
  const symbolMap: Record<string, string> = {
    "1": "!", "2": "@", "3": "#", "4": "$", "5": "%",
    "6": "^", "7": "&", "8": "*", "9": "(", "0": ")",
    "-": "_", "=": "+", "`": "~", "[": "{", "]": "}",
    "\\": "|", ";": ":", "'": '"', ",": "<", ".": ">", "/": "?"
  };
  if (symbolMap[label] && symbolMap[label] === pressed) return true;

  return false;
}

/**
 * Calculates depth tier for progressive background recede around K, E, X, Y, Z.
 * 0 = K, E, X, Y, Z focal keys (neon lime, raised 3D)
 * 1 = Inner surrounding ring (emerald-charcoal, high contrast)
 * 2 = Mid surrounding ring (darker charcoal)
 * 3 = Outer edge ring (softly recedes into background)
 */
function getKeyDepthTier(label: string, rowIdx: number, colIdx: number, rowLength: number): 0 | 1 | 2 | 3 {
  if (LIME_KEYS.has(label)) {
    return 0;
  }

  const dy = Math.abs(rowIdx - 3);
  const normalizedColCenter = colIdx / Math.max(rowLength - 1, 1);
  const dx = Math.abs(normalizedColCenter - 0.5) * 5.5;
  const score = Math.sqrt(dx * dx + dy * dy * 2.2);

  if (score <= 1.8) {
    return 1;
  } else if (score <= 3.4) {
    return 2;
  } else {
    return 3;
  }
}

function KeyboardIllustration({
  pressedKey,
  onKeyClick,
}: {
  pressedKey?: string;
  onKeyClick?: (label: string) => void;
}) {
  const getKeyStyle = (
    label: string,
    weight: number,
    tier: 0 | 1 | 2 | 3
  ): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      flex: `${weight} 1 0px`,
      minWidth: 0,
      height: "clamp(34px, 5.2vw, 56px)",
      borderRadius: "clamp(6px, 0.9vw, 9px)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      fontSize:
        label.length > 2
          ? "clamp(9px, 1.2vw, 12px)"
          : label === "Space"
          ? 0
          : "clamp(10px, 1.5vw, 15px)",
      position: "relative",
      userSelect: "none",
      cursor: "pointer",
      boxSizing: "border-box",
      transformStyle: "preserve-3d",
      overflow: "hidden",
    };

    if (tier === 0) {
      // Focal KEXYZ keys — crisp, raised, fully saturated lime
      return {
        ...baseStyle,
        fontWeight: 800,
        background: "linear-gradient(180deg, #dcff88 0%, #B6F36B 42%, #8be02c 100%)",
        border: "1px solid #c4f05a",
        borderBottom: "clamp(2.5px, 0.45vw, 4px) solid #4d8a18",
        color: "#060a04",
        boxShadow: [
          "0 0 18px rgba(182,243,107,0.75)",
          "0 0 42px rgba(182,243,107,0.35)",
          "0 6px 14px rgba(0,0,0,0.75)",
          "inset 0 1px 2px rgba(255,255,255,0.9)",
        ].join(", "),
        opacity: 1,
      };
    }

    if (tier === 1) {
      // Inner surrounding ring — perceptibly darker than KEXYZ to create focus depth
      return {
        ...baseStyle,
        fontWeight: 600,
        background: "linear-gradient(180deg, #14191b 0%, #0d1110 100%)",
        border: "1px solid #1f2d22",
        borderBottom: "clamp(2px, 0.4vw, 3px) solid #070b08",
        color: "#5a7060",
        boxShadow: "0 3px 8px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.05)",
        opacity: 0.78,
      };
    }

    if (tier === 2) {
      // Mid surrounding ring — clearly receding
      return {
        ...baseStyle,
        fontWeight: 600,
        background: "linear-gradient(180deg, #0f1411 0%, #09100c 100%)",
        border: "1px solid #161e18",
        borderBottom: "clamp(2px, 0.4vw, 3px) solid #050605",
        color: "#374a3b",
        boxShadow: "0 2px 6px rgba(0,0,0,0.7)",
        opacity: 0.58,
      };
    }

    // Tier 3: Outer edge — almost melts into the background
    return {
      ...baseStyle,
      fontWeight: 600,
      background: "linear-gradient(180deg, #0b0f0c 0%, #060806 100%)",
      border: "1px solid #101510",
      borderBottom: "clamp(1.5px, 0.35vw, 2.5px) solid #040504",
      color: "#253028",
      boxShadow: "0 1px 4px rgba(0,0,0,0.65)",
      opacity: 0.42,
    };
  };

  return (
    <div
      className="hero-kb-board"
      style={{
        width: "100%",
        transform: "rotateX(8deg)",
        transformStyle: "preserve-3d",
        position: "relative",
      }}
    >
      {KEYBOARD_ROWS.map((row, ri) => (
        <div
          key={ri}
          className="hero-kb-row"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "stretch",
            gap: "clamp(3.5px, 0.6vw, 7px)",
            marginBottom: ri < KEYBOARD_ROWS.length - 1 ? "clamp(3.5px, 0.6vw, 7px)" : 0,
            width: "100%",
            transformStyle: "preserve-3d",
          }}
        >
          {row.map((k, ki) => {
            const isLime = LIME_KEYS.has(k.label);
            const tier = getKeyDepthTier(k.label, ri, ki, row.length);
            const isTyped = isKeyActive(k.label, pressedKey);
            const classNames = [
              "hero-3d-key",
              isLime ? "hero-key-lime" : "",
              isTyped ? "hero-key-typed" : "",
            ].filter(Boolean).join(" ");

            return (
              <div
                key={ki}
                className={classNames}
                style={getKeyStyle(k.label, k.weight, tier)}
                onClick={() => onKeyClick?.(k.label)}
                role="button"
                tabIndex={-1}
                aria-label={k.label === "Space" ? "Space" : k.label}
              >
                {/* Specular shine overlay */}
                <div
                  className="hero-key-shine"
                  style={{
                    background: isLime
                      ? "linear-gradient(180deg, rgba(255,255,255,0.4) 0%, transparent 60%)"
                      : "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 50%)",
                  }}
                />
                {k.label !== "Space" && (
                  <span style={{ position: "relative", zIndex: 1 }}>{k.label}</span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ─── Waveform decoration ─────────────────────────────────────────────── */
function WaveformPanel({ active }: { active: boolean }) {
  const bars = [3, 8, 14, 20, 14, 8, 20, 12, 6, 18, 10, 24, 8, 16, 10, 6, 20, 14, 8, 4];
  return (
    <div style={{
      background: "rgba(17,21,19,0.9)",
      border: "1px solid rgba(182,243,107,0.2)",
      borderRadius: 12,
      padding: "12px 16px",
      display: "flex",
      flexDirection: "column",
      gap: 8,
      minWidth: 180,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{
          width: 6, height: 6, borderRadius: "50%",
          background: active ? "#B6F36B" : "#3a4a3c",
          boxShadow: active ? "0 0 6px #B6F36B" : "none",
        }} />
        <span style={{ fontSize: 11, color: "#A2AAA4", fontWeight: 600, letterSpacing: "0.05em" }}>
          AUDIO OUTPUT
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 32 }}>
        {bars.map((h, i) => (
          <div
            key={i}
            style={{
              width: 3,
              height: active ? h : 3,
              background: `linear-gradient(180deg, #B6F36B ${active ? "0%" : "100%"}, #4a7a20 100%)`,
              borderRadius: 2,
              opacity: active ? 0.7 + (i % 3) * 0.1 : 0.2,
              transition: `height ${0.1 + (i % 5) * 0.05}s ease, opacity 0.3s`,
              animation: active ? `waveBar ${0.6 + (i % 4) * 0.2}s ease-in-out ${i * 0.04}s infinite` : "none",
            }}
          />
        ))}
      </div>
      <span style={{ fontSize: 10, color: "#4a5e4d" }}>44.1kHz · Stereo</span>
    </div>
  );
}

/* ─── Sound Pack Card Icons ───────────────────────────────────────────── */
function PackIcon({ id }: { id: string }) {
  const iconStyle: React.CSSProperties = {
    width: 48, height: 48, borderRadius: 12, marginBottom: 16,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 22, flexShrink: 0,
  };

  const icons: Record<string, React.ReactElement> = {
    mechanical: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #1e3020, #0e1a10)", border: "1px solid rgba(182,243,107,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="5" width="4" height="4" rx="1" fill="#B6F36B" opacity="0.9"/>
          <rect x="9" y="5" width="4" height="4" rx="1" fill="#6b7d6e" opacity="0.6"/>
          <rect x="15" y="5" width="4" height="4" rx="1" fill="#6b7d6e" opacity="0.6"/>
          <rect x="3" y="11" width="4" height="4" rx="1" fill="#6b7d6e" opacity="0.6"/>
          <rect x="9" y="11" width="4" height="4" rx="1" fill="#B6F36B" opacity="0.9"/>
          <rect x="15" y="11" width="4" height="4" rx="1" fill="#6b7d6e" opacity="0.6"/>
          <rect x="5" y="17" width="12" height="4" rx="1" fill="#6b7d6e" opacity="0.4"/>
        </svg>
      </div>
    ),
    typewriter: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a1e10, #1a1008)", border: "1px solid rgba(200,160,80,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="6" width="18" height="12" rx="2" fill="#3d2a10" stroke="#c89040" strokeWidth="1"/>
          <rect x="5" y="8" width="3" height="3" rx="0.5" fill="#c89040" opacity="0.8"/>
          <rect x="10" y="8" width="3" height="3" rx="0.5" fill="#c89040" opacity="0.8"/>
          <rect x="15" y="8" width="3" height="3" rx="0.5" fill="#c89040" opacity="0.8"/>
          <rect x="7" y="13" width="10" height="2" rx="0.5" fill="#c89040" opacity="0.5"/>
          <line x1="12" y1="2" x2="12" y2="6" stroke="#c89040" strokeWidth="1.5"/>
        </svg>
      </div>
    ),
    retro: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #101830, #080f20)", border: "1px solid rgba(80,140,255,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="2" y="4" width="20" height="16" rx="2" fill="#101830" stroke="#508cff" strokeWidth="1"/>
          <rect x="4" y="6" width="16" height="10" rx="1" fill="#0a0e1a"/>
          <text x="6" y="14" fill="#508cff" fontSize="7" fontFamily="monospace">C:\&gt;_</text>
          <rect x="4" y="18" width="4" height="1" rx="0.5" fill="#508cff" opacity="0.6"/>
        </svg>
      </div>
    ),
    laser: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #1a0830, #0d0418)", border: "1px solid rgba(200,80,255,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <line x1="4" y1="12" x2="20" y2="12" stroke="#c850ff" strokeWidth="2"/>
          <circle cx="4" cy="12" r="2" fill="#c850ff" opacity="0.8"/>
          <line x1="14" y1="8" x2="20" y2="12" stroke="#c850ff" strokeWidth="1" opacity="0.5"/>
          <line x1="14" y1="16" x2="20" y2="12" stroke="#c850ff" strokeWidth="1" opacity="0.5"/>
          <circle cx="20" cy="12" r="3" fill="#c850ff" opacity="0.3"/>
          <circle cx="20" cy="12" r="1.5" fill="#c850ff"/>
        </svg>
      </div>
    ),
    shotgun: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a1008, #1a0800)", border: "1px solid rgba(255,100,40,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <ellipse cx="12" cy="12" r="7" fill="#2a1008" stroke="#ff6428" strokeWidth="1"/>
          <ellipse cx="12" cy="12" r="3" fill="#ff6428" opacity="0.3"/>
          <ellipse cx="12" cy="12" r="1.5" fill="#ff6428"/>
          {/* Pre-computed ray lines at 0°,60°,120°,180°,240°,300° — static to avoid SSR/client float mismatch */}
          <line x1="16" y1="12" x2="19" y2="12" stroke="#ff6428" strokeWidth="1" opacity="0.5"/>
          <line x1="14" y1="8.54" x2="14.5" y2="5.94" stroke="#ff6428" strokeWidth="1" opacity="0.5"/>
          <line x1="10" y1="8.54" x2="9.5" y2="5.94" stroke="#ff6428" strokeWidth="1" opacity="0.5"/>
          <line x1="8" y1="12" x2="5" y2="12" stroke="#ff6428" strokeWidth="1" opacity="0.5"/>
          <line x1="10" y1="15.46" x2="9.5" y2="18.06" stroke="#ff6428" strokeWidth="1" opacity="0.5"/>
          <line x1="14" y1="15.46" x2="14.5" y2="18.06" stroke="#ff6428" strokeWidth="1" opacity="0.5"/>
        </svg>
      </div>
    ),
    cartoon: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a2208, #161204)", border: "1px solid rgba(255,204,0,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M7 6 C7 3.5 17 3.5 17 6 C17 8.5 7 8.5 7 11 C7 13.5 17 13.5 17 16 C17 18.5 7 18.5 7 21" stroke="#ffcc00" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="17" cy="5" r="2.5" fill="#ffcc00"/>
          <path d="M19 10 L22 9 M19 14 L22 14.5" stroke="#ffcc00" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
        </svg>
      </div>
    ),
    hammer: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #182026, #0d1217)", border: "1px solid rgba(144,205,244,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="11" y="4" width="9" height="5" rx="1.5" transform="rotate(45 11 4)" fill="#90cdf4" opacity="0.9"/>
          <line x1="10" y1="11" x2="4" y2="17" stroke="#cbd5e0" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="18" y1="5" x2="22" y2="3" stroke="#90cdf4" strokeWidth="1.5" strokeLinecap="round" opacity="0.8"/>
          <line x1="15" y1="2" x2="15" y2="0.5" stroke="#90cdf4" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
          <line x1="21" y1="9" x2="23" y2="10" stroke="#90cdf4" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
        </svg>
      </div>
    ),
    carhorn: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a0e0e, #180606)", border: "1px solid rgba(255,77,77,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="5" cy="12" r="3" fill="#ff4d4d" opacity="0.8"/>
          <path d="M8 12 L14 10 L14 14 Z" fill="#ff4d4d" opacity="0.7"/>
          <path d="M14 10 L18 6 L18 18 L14 14 Z" fill="#ff4d4d" opacity="0.9"/>
          <path d="M20 9 A4 4 0 0 1 20 15" stroke="#ff4d4d" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          <path d="M22 7 A7 7 0 0 1 22 17" stroke="#ff4d4d" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" fill="none"/>
        </svg>
      </div>
    ),
    fart: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #1b2408, #0e1404)", border: "1px solid rgba(132,204,22,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="15" cy="10" r="4" fill="#84cc16" opacity="0.8"/>
          <circle cx="11" cy="14" r="3.5" fill="#84cc16" opacity="0.7"/>
          <circle cx="17" cy="14" r="3.5" fill="#84cc16" opacity="0.85"/>
          <circle cx="8" cy="11" r="2.5" fill="#84cc16" opacity="0.5"/>
          <path d="M4 14 C6 14, 7 15, 8 16" stroke="#84cc16" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.6"/>
          <path d="M3 10 C5 10, 6 11, 7 11" stroke="#84cc16" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.4"/>
        </svg>
      </div>
    ),
    burp: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #1c260d, #0d1404)", border: "1px solid rgba(156,204,101,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="10" cy="14" r="5" fill="#9ccc65" opacity="0.8"/>
          <circle cx="16" cy="9" r="3.5" fill="#9ccc65" opacity="0.6"/>
          <circle cx="12" cy="6" r="2" fill="#9ccc65" opacity="0.4"/>
          <path d="M5 12 C6 10, 8 10, 9 12" stroke="#9ccc65" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M15 16 C17 17, 19 16, 20 14" stroke="#9ccc65" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
        </svg>
      </div>
    ),
    thunder: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #161830, #090a18)", border: "1px solid rgba(129,140,248,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M13 2 L6 13 L12 13 L10 22 L18 10 L12 10 Z" fill="#818cf8" stroke="#818cf8" strokeWidth="1" strokeLinejoin="round"/>
          <path d="M4 6 C4 4.5, 6 3.5, 8 4" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
        </svg>
      </div>
    ),
    glass: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #0a202c, #041018)", border: "1px solid rgba(56,189,248,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <polygon points="12,3 17,10 11,11" fill="#38bdf8" opacity="0.8"/>
          <polygon points="7,8 11,11 6,17" fill="#38bdf8" opacity="0.6"/>
          <polygon points="11,11 18,12 15,19" fill="#38bdf8" opacity="0.9"/>
          <polygon points="11,11 15,19 8,20" fill="#38bdf8" opacity="0.5"/>
          <polygon points="18,12 21,7 17,10" fill="#38bdf8" opacity="0.4"/>
        </svg>
      </div>
    ),
    camera: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #281e08, #140e03)", border: "1px solid rgba(251,191,36,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="7" width="18" height="13" rx="2" stroke="#fbbf24" strokeWidth="1.5"/>
          <path d="M8 7 L9.5 4.5 L14.5 4.5 L16 7" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="12" cy="13.5" r="4" stroke="#fbbf24" strokeWidth="1.5"/>
          <circle cx="12" cy="13.5" r="1.5" fill="#fbbf24"/>
          <circle cx="18" cy="10" r="1" fill="#fbbf24" opacity="0.7"/>
        </svg>
      </div>
    ),
    bark: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a1608, #160a03)", border: "1px solid rgba(251,146,60,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M5 19 L7 12 L10 11 L13 7 L15 8 L14 11 L18 12 L18 14 L14 14 L11 19 Z" fill="#fb923c" opacity="0.85"/>
          <circle cx="13" cy="9" r="1" fill="#160a03"/>
          <path d="M19 11 A3 3 0 0 1 19 15" stroke="#fb923c" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          <path d="M21 9 A6 6 0 0 1 21 17" stroke="#fb923c" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" fill="none"/>
        </svg>
      </div>
    ),
    waterdrop: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #082622, #041412)", border: "1px solid rgba(45,212,191,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 3 C12 3, 6 11, 6 15 A6 6 0 0 0 18 15 C18 11, 12 3, 12 3 Z" fill="#2dd4bf" opacity="0.8"/>
          <ellipse cx="10" cy="14" rx="2" ry="3" fill="#ffffff" opacity="0.35"/>
          <path d="M4 20 Q12 22 20 20" stroke="#2dd4bf" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
        </svg>
      </div>
    ),
    chalkboard: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #0e1e16, #060e0a)", border: "1px solid rgba(134,239,172,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="4" width="18" height="13" rx="1.5" stroke="#86efac" strokeWidth="1.5"/>
          <line x1="6" y1="8" x2="11" y2="8" stroke="#86efac" strokeWidth="1.5" strokeLinecap="round" opacity="0.9"/>
          <line x1="6" y1="12" x2="9" y2="12" stroke="#86efac" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
          <rect x="13" y="14" width="5" height="2" rx="0.5" fill="#f5f7f4"/>
          <line x1="2" y1="19" x2="22" y2="19" stroke="#86efac" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
        </svg>
      </div>
    ),
    rubberduck: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a2206, #141002)", border: "1px solid rgba(250,204,21,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 5 C10.5 5 9.5 6 9.5 7.5 C9.5 9 10.5 9.8 11 10 C8 10.5 6 12.5 6 15 C6 17.8 8.2 19 12 19 C16 19 19 17.5 19 14.5 C19 13.5 18 12.8 17 12.8 C15.8 12.8 14.5 13.5 13.5 13.5 C13 13.5 13 10 13 8 C13 6 13 5 12 5 Z" fill="#facc15" opacity="0.9"/>
          <ellipse cx="8" cy="7.5" rx="2.5" ry="1.2" fill="#f97316"/>
          <circle cx="11.5" cy="7" r="1" fill="#141002"/>
          <path d="M4 20 Q12 21.5 20 20" stroke="#facc15" strokeWidth="1.2" strokeLinecap="round" opacity="0.4"/>
        </svg>
      </div>
    ),
    notification: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #181c3a, #0a0c1a)", border: "1px solid rgba(129,140,248,0.35)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 4 C8.5 4 6 6.5 6 10 L6 14 L4 16 L20 16 L18 14 L18 10 C18 6.5 15.5 4 12 4 Z" stroke="#818cf8" strokeWidth="1.5" strokeLinejoin="round"/>
          <path d="M10 17 A2 2 0 0 0 14 17" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round"/>
          <circle cx="17.5" cy="5.5" r="2.5" fill="#38bdf8"/>
        </svg>
      </div>
    ),
    airhorn: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #2a1205, #140802)", border: "1px solid rgba(249,115,22,0.35)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="10" width="6" height="11" rx="1.5" fill="#ea580c" opacity="0.9"/>
          <path d="M7 10 L7 6 L9 6 L9 10" stroke="#f97316" strokeWidth="1.5"/>
          <path d="M9 8 L18 4 L18 12 L9 8 Z" fill="#f97316"/>
          <path d="M20 6 A4 4 0 0 1 20 10" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M22 4.5 A7 7 0 0 1 22 11.5" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
        </svg>
      </div>
    ),
    piano: (
      <div style={{ ...iconStyle, background: "linear-gradient(135deg, #18191c, #0a0b0d)", border: "1px solid rgba(226,232,240,0.3)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="4" width="18" height="16" rx="2" stroke="#e2e8f0" strokeWidth="1.5"/>
          <line x1="7.5" y1="4" x2="7.5" y2="20" stroke="#e2e8f0" strokeWidth="1" opacity="0.6"/>
          <line x1="12" y1="4" x2="12" y2="20" stroke="#e2e8f0" strokeWidth="1" opacity="0.6"/>
          <line x1="16.5" y1="4" x2="16.5" y2="20" stroke="#e2e8f0" strokeWidth="1" opacity="0.6"/>
          <rect x="6" y="4" width="3" height="10" rx="0.5" fill="#f8fafc"/>
          <rect x="15" y="4" width="3" height="10" rx="0.5" fill="#f8fafc"/>
        </svg>
      </div>
    ),
  };
  return icons[id] || null;
}

/* ─── Pack colors ─────────────────────────────────────────────────────── */
const PACK_META: Record<string, { accent: string; accentDim: string }> = {
  mechanical: { accent: "#B6F36B", accentDim: "rgba(182,243,107,0.12)" },
  typewriter: { accent: "#c89040", accentDim: "rgba(200,144,64,0.12)" },
  retro:      { accent: "#508cff", accentDim: "rgba(80,140,255,0.12)" },
  laser:      { accent: "#c850ff", accentDim: "rgba(200,80,255,0.12)" },
  shotgun:    { accent: "#ff6428", accentDim: "rgba(255,100,40,0.12)" },
  cartoon:    { accent: "#ffcc00", accentDim: "rgba(255,204,0,0.12)" },
  hammer:     { accent: "#90cdf4", accentDim: "rgba(144,205,244,0.12)" },
  carhorn:    { accent: "#ff4d4d", accentDim: "rgba(255,77,77,0.12)" },
  fart:       { accent: "#84cc16", accentDim: "rgba(132,204,22,0.12)" },
  burp:       { accent: "#9ccc65", accentDim: "rgba(156,204,101,0.14)" },
  thunder:    { accent: "#818cf8", accentDim: "rgba(129,140,248,0.14)" },
  glass:      { accent: "#38bdf8", accentDim: "rgba(56,189,248,0.14)" },
  camera:     { accent: "#fbbf24", accentDim: "rgba(251,191,36,0.14)" },
  bark:       { accent: "#fb923c", accentDim: "rgba(251,146,60,0.14)" },
  waterdrop:  { accent: "#2dd4bf", accentDim: "rgba(45,212,191,0.14)" },
  chalkboard: { accent: "#86efac", accentDim: "rgba(134,239,172,0.14)" },
  rubberduck:   { accent: "#facc15", accentDim: "rgba(250,204,21,0.14)" },
  notification: { accent: "#818cf8", accentDim: "rgba(129,140,248,0.14)" },
  airhorn:      { accent: "#f97316", accentDim: "rgba(249,115,22,0.14)" },
  piano:        { accent: "#f8fafc", accentDim: "rgba(248,250,252,0.14)" },
  custom:       { accent: "#B6F36B", accentDim: "rgba(182,243,107,0.12)" },
};

/* ─── Interactive Keyboard Visualizer ─────────────────────────────────── */
const VIZ_KEYS = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["Z","X","C","V","B","N","M"],
];
function KeyboardVisualizer({
  pressedKey,
  onKeyClick,
}: {
  pressedKey: string;
  onKeyClick?: (k: string) => void;
}) {
  return (
    <div
      className="viz-container"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: "16px 20px",
        background: "#0a0d0b",
        borderRadius: 12,
        border: "1px solid rgba(182,243,107,0.1)",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {VIZ_KEYS.map((row, ri) => (
        <div
          key={ri}
          className="viz-row"
          style={{
            display: "flex",
            gap: 5,
            justifyContent: "center",
            width: "100%",
          }}
        >
          {row.map((k) => {
            const hit = pressedKey.toUpperCase() === k;
            return (
              <div
                key={k}
                className="viz-key"
                onClick={() => onKeyClick?.(k)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  background: hit ? "#B6F36B" : "#161e17",
                  color: hit ? "#090B0A" : "#4a5e4d",
                  border: `1px solid ${hit ? "#B6F36B" : "#2a332c"}`,
                  boxShadow: hit ? "0 0 12px rgba(182,243,107,0.6)" : "none",
                  transition: "all 0.1s ease",
                  userSelect: "none",
                  boxSizing: "border-box",
                }}
              >
                {k}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ─── Main page ─────────────────────────────────────────────────────────── */
export default function HomePage() {
  const {
    activePackId, setActivePackId,
    volume, setVolume, muted, setMuted,
    playSound: ctxPlaySound,
    loadCustomAudio,
  } = useAudio();
  const [pressedKey, setPressedKey] = useState("");
  const [waveActive, setWaveActive] = useState(false);
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pressedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** Play the active pack's sound and illuminate the hero keyboard and visualizer */
  const triggerSound = useCallback((key: string, packId?: string) => {
    ctxPlaySound(key, packId);
    setPressedKey(key);
    setWaveActive(true);
    clearTimeout(pressedTimer.current);
    pressedTimer.current = setTimeout(() => {
      setPressedKey("");
      setWaveActive(false);
    }, 280);
  }, [ctxPlaySound]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key && e.key !== "Unidentified") {
      triggerSound(e.key);
    }
  }, [triggerSound]);

  const handleInput = useCallback((e: React.FormEvent<HTMLTextAreaElement>) => {
    const nativeEvent = e.nativeEvent as InputEvent;
    if (nativeEvent?.data) {
      triggerSound(nativeEvent.data.slice(-1));
    }
  }, [triggerSound]);

  // Global physical key listener so keypresses anywhere on the page play the sound
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        return;
      }
      if (["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"].includes(e.key)) return;
      if (e.key && e.key !== "Unidentified") {
        triggerSound(e.key);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [triggerSound]);

  const processAudioFile = useCallback(async (file: File) => {
    if (!file) return;
    setCustomFile(file);
    if (customUrl) URL.revokeObjectURL(customUrl);
    setCustomUrl(URL.createObjectURL(file));
    await loadCustomAudio(file);
  }, [customUrl, loadCustomAudio]);

  const handleCustomFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processAudioFile(file);
    e.target.value = "";
  };

  const handleCustomDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processAudioFile(file);
  };

  const activePack = activePackId === "custom"
    ? { id: "custom", name: customFile ? customFile.name : "Custom Audio" }
    : (soundPacks.find((p) => p.id === activePackId) ?? soundPacks[0]);
  const meta = PACK_META[activePackId] ?? PACK_META.mechanical;

  return (
    <main style={{ background: "#090B0A", minHeight: "100vh" }}>

      {/* ═══════════════ HERO ════════════════════════════════════════════ */}
      <section style={{ padding: "80px 0 70px", position: "relative", overflow: "hidden" }}>
        {/* Background ambient radial glows */}
        <div style={{
          position: "absolute", top: "0%", left: "50%", transform: "translateX(-50%)",
          width: "900px", height: "600px",
          background: "radial-gradient(ellipse at 50% 25%, rgba(182,243,107,0.09) 0%, rgba(182,243,107,0.02) 50%, transparent 75%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", top: "52%", left: "50%", transform: "translate(-50%, -30%)",
          width: "750px", height: "450px",
          background: "radial-gradient(ellipse at center, rgba(182,243,107,0.13) 0%, rgba(182,243,107,0.03) 50%, transparent 75%)",
          pointerEvents: "none", filter: "blur(24px)",
        }} />

        <div className="container-xl" style={{ position: "relative", zIndex: 1 }}>
          {/* Centered Hero Content */}
          <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: "24px",
            maxWidth: "780px",
            margin: "0 auto 48px auto",
          }}>
            <div>
              <span style={{
                display: "inline-block",
                fontSize: 11, fontWeight: 700, letterSpacing: "0.14em",
                textTransform: "uppercase", color: "#B6F36B",
                background: "rgba(182,243,107,0.1)",
                border: "1px solid rgba(182,243,107,0.25)",
                padding: "6px 16px", borderRadius: 100,
                marginBottom: 20,
              }}>
                Your Sound. Your Rules.
              </span>
              <h1 style={{
                fontSize: "clamp(44px, 6.5vw, 76px)",
                fontWeight: 900, lineHeight: 1.05,
                letterSpacing: "-0.03em",
                color: "#F5F7F4",
                margin: 0,
              }}>
                Your keyboard.
                <br />
                <span style={{ color: "#B6F36B" }}>Your sound.</span>
              </h1>
            </div>

            <p style={{
              fontSize: "clamp(16px, 1.8vw, 19px)",
              color: "#A2AAA4",
              lineHeight: 1.6,
              maxWidth: 580,
              margin: 0,
            }}>
              No mechanical keyboard? No problem. Turn every keystroke into the sound you want.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "center" }}>
              <Link href="/#sound-packs" className="btn btn-primary" style={{ fontSize: 15, padding: "12px 26px" }}>
                Explore Sound Packs
                <ChevronRight size={16} />
              </Link>
              <Link href="/#playground" className="btn btn-secondary" style={{ fontSize: 15, padding: "12px 26px" }}>
                Open Playground
              </Link>
            </div>

            <p style={{ fontSize: 12, color: "#4a5e4d", margin: 0 }}>
              Free forever · No account needed
            </p>
          </div>

          {/* Centered Keyboard Centerpiece */}
          <div style={{
            width: "100%",
            maxWidth: "1120px",
            margin: "0 auto",
            position: "relative",
          }}>
            {/* Ambient soft lime glow behind keyboard */}
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "100%",
              maxWidth: "980px",
              height: "420px",
              background: "radial-gradient(ellipse at center, rgba(182,243,107,0.11) 0%, rgba(182,243,107,0.02) 50%, transparent 75%)",
              pointerEvents: "none",
              filter: "blur(36px)",
              zIndex: 0,
            }} />

            {/* Subtle floating particles */}
            {FLOATING_PARTICLES.map((p, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: p.top,
                  left: p.left,
                  right: p.right,
                  bottom: p.bottom,
                  width: p.size,
                  height: p.size,
                  borderRadius: "50%",
                  background: "#B6F36B",
                  boxShadow: "0 0 8px #B6F36B, 0 0 16px rgba(182,243,107,0.35)",
                  animation: `floatParticle ${p.duration} ease-in-out ${p.delay} infinite`,
                  pointerEvents: "none",
                  zIndex: 0,
                }}
              />
            ))}

            <div style={{ animation: "float 5s ease-in-out infinite", width: "100%", position: "relative", zIndex: 1 }}>
              <div className="hero-kb-stage" style={{ perspective: "1000px", perspectiveOrigin: "50% 40%", width: "100%" }}>
                <div className="hero-kb-zoom-wrap">
                  <KeyboardIllustration pressedKey={pressedKey} onKeyClick={triggerSound} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ SOUND PACKS ═════════════════════════════════════ */}
      <section id="sound-packs" style={{ padding: "80px 0" }}>
        <div className="container-xl">
          <div style={{ marginBottom: 48 }} className="sound-lib-header">
            <span className="section-label">Sound Library</span>
            <h2 className="section-title">Find your sound.</h2>
            <p className="section-sub">Twenty distinct sonic profiles. Completely different vibes. One setup.</p>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: 16,
          }} className="packs-grid">
            {soundPacks.map((pack) => {
              const pm = PACK_META[pack.id] ?? PACK_META.mechanical;
              const isSelected = activePackId === pack.id;
              return (
                <div
                  key={pack.id}
                  className="card sound-card"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    height: "100%",
                    padding: "20px 16px",
                    gap: 16,
                  }}
                >
                  <div className="sound-card-header" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
                    <PackIcon id={pack.id} />
                    <h3 className="sound-card-title" style={{ fontSize: 16, fontWeight: 700, color: "#F5F7F4", margin: 0, letterSpacing: "-0.01em" }}>
                      {pack.name}
                    </h3>
                  </div>
                  <div className="sound-card-actions" style={{ display: "flex", gap: 8, width: "100%", marginTop: "auto" }}>
                    <button
                      className="sound-card-btn sound-card-preview"
                      onClick={() => triggerSound("", pack.id)}
                      style={{
                        flex: 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 5,
                        padding: "8px 10px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        border: "none",
                        background: pm.accentDim,
                        color: pm.accent,
                        transition: "background 0.15s",
                        whiteSpace: "nowrap",
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = pm.accentDim.replace("0.12", "0.24"))}
                      onMouseLeave={e => (e.currentTarget.style.background = pm.accentDim)}
                    >
                      <Play size={12} fill="currentColor" />
                      Preview
                    </button>
                    <button
                      className="sound-card-btn sound-card-select"
                      onClick={() => setActivePackId(pack.id)}
                      style={{
                        flex: 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 4,
                        padding: "8px 10px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        background: isSelected ? pm.accent : "transparent",
                        color: isSelected ? "#090B0A" : "#A2AAA4",
                        border: `1px solid ${isSelected ? pm.accent : "rgba(182,243,107,0.14)"}`,
                        transition: "all 0.15s",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {isSelected ? "✓ Selected" : "Select"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════ PLAYGROUND ══════════════════════════════════════ */}
      <section id="playground" style={{ padding: "80px 0" }}>
        <div className="container-xl">
          <div style={{ marginBottom: 40 }}>
            <span className="section-label">Playground</span>
            <h2 className="section-title">Hear it as you type.</h2>
            <p className="section-sub">Select a sound pack, start typing, and hear your keyboard come alive.</p>
          </div>

          <div className="playground-panel">
            {/* Topbar */}
            <div className="playground-topbar">
              <div className="dot" style={{ background: "#ff5f56" }} />
              <div className="dot" style={{ background: "#febc2e" }} />
              <div className="dot" style={{ background: "#28c840" }} />
              <span className="playground-title-text" style={{ fontSize: 13, color: "#A2AAA4", marginLeft: 8 }}>Kexyz Playground</span>
              <div className="playground-active-badge" style={{
                marginLeft: "auto", display: "flex", alignItems: "center", gap: 8,
                background: meta.accentDim, border: `1px solid ${meta.accent}30`,
                borderRadius: 8, padding: "4px 12px",
              }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: meta.accent, boxShadow: `0 0 6px ${meta.accent}` }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: meta.accent }}>{activePack.name}</span>
              </div>
            </div>

            <div style={{ padding: "32px 28px", display: "grid", gridTemplateColumns: "1fr 340px", gap: 28 }} className="playground-body">
              {/* Left: typing area + visualizer */}
              <div className="playground-main-col" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {/* Pack selector */}
                <div className="pack-selector" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {soundPacks.map(p => {
                    const pm = PACK_META[p.id] ?? PACK_META.mechanical;
                    const active = p.id === activePackId;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setActivePackId(p.id)}
                        className="pack-selector-btn"
                        style={{
                          padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600,
                          cursor: "pointer", transition: "all 0.15s",
                          background: active ? pm.accentDim : "transparent",
                          color: active ? pm.accent : "#A2AAA4",
                          border: `1px solid ${active ? pm.accent + "50" : "rgba(182,243,107,0.12)"}`,
                        }}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  ref={textareaRef}
                  onKeyDown={handleKeyDown}
                  onInput={handleInput}
                  rows={6}
                  placeholder="Start typing and hear your keyboard come alive..."
                  className="playground-textarea"
                  style={{
                    background: "#0a0d0b",
                    border: "1px solid rgba(182,243,107,0.15)",
                    borderRadius: 12,
                    color: "#F5F7F4",
                    fontSize: 15,
                    lineHeight: 1.7,
                    padding: "16px 18px",
                    resize: "vertical",
                    outline: "none",
                    fontFamily: "inherit",
                    width: "100%",
                    boxSizing: "border-box",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={e => e.currentTarget.style.borderColor = "rgba(182,243,107,0.4)"}
                  onBlur={e => e.currentTarget.style.borderColor = "rgba(182,243,107,0.15)"}
                />

                <KeyboardVisualizer pressedKey={pressedKey} onKeyClick={triggerSound} />
              </div>

              {/* Right: controls + waveform */}
              <div className="playground-side-col" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                <WaveformPanel active={waveActive} />

                {/* Volume */}
                <div className="playground-volume-card" style={{
                  background: "#0a0d0b", border: "1px solid rgba(182,243,107,0.1)",
                  borderRadius: 12, padding: "20px",
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", color: "#A2AAA4", textTransform: "uppercase" }}>Volume</span>
                    <button
                      onClick={() => setMuted(!muted)}
                      style={{
                        background: muted ? "rgba(255,100,40,0.15)" : "rgba(182,243,107,0.1)",
                        border: `1px solid ${muted ? "rgba(255,100,40,0.3)" : "rgba(182,243,107,0.2)"}`,
                        borderRadius: 8, padding: "6px 10px", cursor: "pointer",
                        color: muted ? "#ff6428" : "#B6F36B",
                        display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600,
                        transition: "all 0.15s",
                      }}
                    >
                      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      {muted ? "Muted" : "Live"}
                    </button>
                  </div>
                  <input
                    type="range" min={0} max={1} step={0.01}
                    value={muted ? 0 : volume}
                    onChange={e => { setVolume(+e.target.value); if (muted) setMuted(false); }}
                    style={{ width: "100%" }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                    <span style={{ fontSize: 10, color: "#4a5e4d" }}>0%</span>
                    <span style={{ fontSize: 11, color: "#B6F36B", fontWeight: 600 }}>{Math.round(volume * 100)}%</span>
                    <span style={{ fontSize: 10, color: "#4a5e4d" }}>100%</span>
                  </div>
                </div>

                <div style={{ fontSize: 12, color: "#4a5e4d", lineHeight: 1.6, textAlign: "center" }}>
                  Click the textarea above and start typing to trigger sounds.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ CUSTOM SOUNDS ═══════════════════════════════════ */}
      <section id="custom-sounds" style={{ padding: "80px 0" }}>
        <div className="container-xl">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 64, alignItems: "center" }} className="custom-grid">
            <div>
              <span className="section-label">Custom Sounds</span>
              <h2 className="section-title">Bring your own audio.</h2>
              <p style={{ fontSize: 16, color: "#A2AAA4", lineHeight: 1.7, marginTop: 12 }}>
                Upload any WAV, MP3, or OGG file and use it as your keyboard sound. Everything stays local — nothing is sent to a server.
              </p>
              <ul style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 10, padding: 0, listStyle: "none" }}>
                {["WAV, MP3, OGG formats supported", "Stays 100% in your browser", "Plays on every keystroke", "Instant preview"].map(f => (
                  <li key={f} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "#A2AAA4" }}>
                    <span style={{ color: "#B6F36B", fontSize: 16 }}>✓</span> {f}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <label
                htmlFor="audio-upload"
                className="upload-zone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleCustomDrop}
              >
                <Upload size={28} color="#B6F36B" />
                <span style={{ fontSize: 15, fontWeight: 600, color: "#F5F7F4" }}>Drop your audio file here</span>
                <span style={{ fontSize: 13, color: "#A2AAA4" }}>or click to browse — WAV, MP3, OGG</span>
                {customFile && (
                  <span style={{
                    fontSize: 12, color: "#B6F36B",
                    background: "rgba(182,243,107,0.1)", padding: "4px 12px", borderRadius: 6,
                    marginTop: 4,
                  }}>
                    ✓ {customFile.name}
                  </span>
                )}
              </label>
              <input
                id="audio-upload" type="file" accept="audio/*,.wav,.mp3,.ogg"
                onChange={handleCustomFile}
                style={{ display: "none" }}
              />
              {customUrl && (
                <div style={{ marginTop: 16 }}>
                  <p style={{ fontSize: 12, color: "#A2AAA4", marginBottom: 8 }}>Preview your file:</p>
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <audio controls src={customUrl} style={{ width: "100%", colorScheme: "dark" }} />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ FOOTER ══════════════════════════════════════════ */}
      <footer style={{
        borderTop: "1px solid rgba(182,243,107,0.1)",
        padding: "40px 0",
        marginTop: 40,
      }}>
        <div className="container-xl">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div>
              <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: "#F5F7F4" }}>
                Ke<span style={{ color: "#B6F36B" }}>xyz</span>
              </span>
              <p style={{ fontSize: 13, color: "#4a5e4d", marginTop: 6 }}>
                Made for people who love the sound of typing.
              </p>
            </div>
            <div style={{ display: "flex", gap: 24 }}>
              {[["Sound Packs", "/#sound-packs"], ["Playground", "/#playground"], ["Custom Sounds", "/#custom-sounds"]].map(([name, href]) => (
                <Link key={name} href={href} style={{ fontSize: 13, color: "#A2AAA4", textDecoration: "none", transition: "color 0.15s" }}
                  onMouseEnter={e => (e.currentTarget.style.color = "#F5F7F4")}
                  onMouseLeave={e => (e.currentTarget.style.color = "#A2AAA4")}
                >
                  {name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* ═══════════════ RESPONSIVE CSS ══════════════════════════════════ */}
      <style>{`
        .packs-grid  {
          display: grid !important;
          grid-template-columns: repeat(5, 1fr) !important;
          gap: 16px !important;
        }
        .custom-grid { grid-template-columns: 1fr 1fr !important; }
        .playground-body { grid-template-columns: 1fr 340px !important; }

        @media (max-width: 1100px) {
          .packs-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 640px) {
          /* Sound Library compact cards */
          #sound-packs {
            padding: 44px 0 !important;
          }
          .sound-lib-header {
            margin-bottom: 20px !important;
          }
          .packs-grid {
            grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important;
            gap: 8px !important;
          }
          .sound-card {
            padding: 8px !important;
            gap: 6px !important;
            border-radius: 10px !important;
          }
          .sound-card:hover {
            transform: none !important;
          }
          .sound-card-header {
            flex-direction: row !important;
            align-items: center !important;
            gap: 7px !important;
            min-width: 0 !important;
            width: 100% !important;
          }
          .pack-icon-box,
          .sound-card-header > div:first-child {
            width: 24px !important;
            height: 24px !important;
            margin-bottom: 0 !important;
            border-radius: 6px !important;
            flex-shrink: 0 !important;
          }
          .sound-card-header svg {
            width: 13px !important;
            height: 13px !important;
          }
          .sound-card-title {
            font-size: 12px !important;
            font-weight: 700 !important;
            line-height: 1.2 !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
          }
          .sound-card-actions {
            display: flex !important;
            gap: 5px !important;
            width: 100% !important;
            margin-top: 0 !important;
          }
          .sound-card-btn {
            height: 26px !important;
            min-height: 26px !important;
            padding: 3px 6px !important;
            font-size: 10.5px !important;
            font-weight: 600 !important;
            border-radius: 6px !important;
            gap: 3px !important;
          }
          .sound-card-preview svg {
            width: 9px !important;
            height: 9px !important;
          }

          /* Playground responsive layout */
          .playground-panel {
            border-radius: 14px !important;
          }
          .playground-topbar {
            padding: 10px 14px !important;
            gap: 8px !important;
          }
          .playground-title-text {
            font-size: 12px !important;
            margin-left: 4px !important;
          }
          .playground-active-badge {
            padding: 3px 8px !important;
            font-size: 11px !important;
          }
          .playground-body {
            grid-template-columns: 1fr !important;
            padding: 14px 12px !important;
            gap: 18px !important;
          }
          .playground-main-col,
          .playground-side-col {
            min-width: 0 !important;
            width: 100% !important;
            gap: 16px !important;
          }
          .pack-selector {
            display: flex !important;
            flex-wrap: wrap !important;
            gap: 6px !important;
            width: 100% !important;
          }
          .pack-selector-btn {
            padding: 6px 10px !important;
            font-size: 11.5px !important;
            line-height: 1.2 !important;
            border-radius: 6px !important;
            white-space: nowrap !important;
          }
          .playground-textarea {
            padding: 12px 14px !important;
            font-size: 14px !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .playground-volume-card {
            padding: 14px !important;
          }

          /* Keyboard Visualizer on mobile */
          .viz-container {
            padding: 10px 4px !important;
            gap: 4px !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .viz-row {
            display: flex !important;
            justify-content: center !important;
            gap: 3px !important;
            width: 100% !important;
          }
          .viz-key {
            flex: 0 0 clamp(20px, 6.8vw, 29px) !important;
            width: clamp(20px, 6.8vw, 29px) !important;
            height: clamp(26px, 7.8vw, 32px) !important;
            font-size: 10px !important;
            border-radius: 4px !important;
          }

          /* Custom grid & sections on mobile */
          .custom-grid {
            grid-template-columns: 1fr !important;
            gap: 32px !important;
          }
          .upload-zone {
            padding: 24px 16px !important;
          }
        }

        @media (max-width: 480px) {
          .container-xl {
            padding-inline: 16px !important;
          }
        }
        /* ─── 3D Hero Keyboard ─────────────────────────────────── */
        .hero-kb-stage {
          perspective: 1100px;
          perspective-origin: 50% 40%;
          width: 100%;
          overflow: visible;
          position: relative;
        }

        /* Cinematic one-shot zoom toward KEXYZ cluster.
           transform-origin anchored at KEXYZ row (~58% down the board). */
        .hero-kb-zoom-wrap {
          width: 100%;
          position: relative;
          transform-origin: 50% 58%;
          animation: kbZoomIn 1.6s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        @keyframes kbZoomIn {
          from { transform: scale(0.88); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-kb-zoom-wrap {
            animation: none !important;
            transform: none !important;
          }
          /* Also flatten the 3D board tilt for reduced-motion */
          .hero-kb-board {
            transform: none !important;
          }
        }

        .hero-kb-board {
          transform: rotateX(10deg);
          transform-style: preserve-3d;
          width: 100%;
          position: relative;
          transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @media (max-width: 640px) {
          .hero-kb-board {
            transform: rotateX(6deg);
          }
        }

        .hero-kb-row {
          display: flex;
          gap: clamp(3.5px, 0.6vw, 7px);
          margin-bottom: clamp(3.5px, 0.6vw, 7px);
          width: 100%;
          transform-style: preserve-3d;
        }

        .hero-3d-key {
          position: relative;
          box-sizing: border-box;
          transform-style: preserve-3d;
          cursor: pointer;
          user-select: none;
          min-width: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          height: clamp(34px, 5.2vw, 56px);
          border-radius: clamp(6px, 0.9vw, 9px);
          transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1),
                      box-shadow 0.22s cubic-bezier(0.16, 1, 0.3, 1),
                      border-color 0.2s ease,
                      background 0.2s ease,
                      color 0.2s ease,
                      opacity 0.2s ease;
          will-change: transform, box-shadow;
        }

        .hero-key-shine {
          position: absolute;
          inset: 0;
          border-radius: clamp(4px, 0.7vw, 7px);
          pointer-events: none;
          transition: opacity 0.2s ease;
        }

        /* Hover interaction on desktop — z-index 50 clears the vignette (z-index 20) */
        @media (hover: hover) and (pointer: fine) {
          .hero-3d-key:not(.hero-key-lime):hover {
            transform: translateY(-4px) translateZ(14px) scale(1.05) !important;
            z-index: 50 !important;
            opacity: 1 !important;
            color: #B6F36B !important;
            background: linear-gradient(180deg, #1d2820 0%, #121814 100%) !important;
            border-color: rgba(182, 243, 107, 0.5) !important;
            box-shadow:
              0 12px 24px rgba(0, 0, 0, 0.85),
              0 0 16px rgba(182, 243, 107, 0.4),
              inset 0 1px 1px rgba(182, 243, 107, 0.55) !important;
          }

          .hero-3d-key.hero-key-lime:hover {
            transform: translateY(-5px) translateZ(18px) scale(1.06) !important;
            z-index: 55 !important;
            background: linear-gradient(180deg, #e4ff9e 0%, #c2fa6e 45%, #96e435 100%) !important;
            box-shadow:
              0 14px 32px rgba(0, 0, 0, 0.9),
              0 0 32px rgba(182, 243, 107, 0.9),
              0 0 60px rgba(182, 243, 107, 0.5),
              inset 0 1px 2px #ffffff !important;
          }
        }

        /* Active click state */
        .hero-3d-key:active {
          transform: translateY(2px) translateZ(2px) scale(0.98) !important;
          transition-duration: 0.05s !important;
        }

        /* Typing illumination (brief reaction triggered from Playground or click) */
        .hero-3d-key.hero-key-typed:not(.hero-key-lime) {
          transform: translateY(2px) translateZ(4px) scale(0.98) !important;
          z-index: 40 !important;
          opacity: 1 !important;
          color: #070a08 !important;
          background: linear-gradient(180deg, #d8ff8a 0%, #B6F36B 50%, #8ee031 100%) !important;
          border-color: #B6F36B !important;
          border-bottom: 1px solid #5d9e1f !important;
          box-shadow:
            0 0 25px rgba(182, 243, 107, 0.95),
            0 0 50px rgba(182, 243, 107, 0.6),
            inset 0 1px 2px rgba(255, 255, 255, 0.9) !important;
        }

        .hero-3d-key.hero-key-typed.hero-key-lime {
          transform: translateY(2px) translateZ(4px) scale(0.97) !important;
          z-index: 45 !important;
          color: #000000 !important;
          background: linear-gradient(180deg, #ffffff 0%, #f0ffd1 40%, #B6F36B 100%) !important;
          border-color: #ffffff !important;
          border-bottom: 1px solid #7bc529 !important;
          box-shadow:
            0 0 35px #ffffff,
            0 0 65px #B6F36B,
            0 0 100px rgba(182, 243, 107, 0.75),
            inset 0 0 10px #ffffff !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-3d-key {
            transform: none !important;
            transition: none !important;
          }
          .hero-3d-key:hover,
          .hero-3d-key:active,
          .hero-3d-key.hero-key-typed {
            transform: none !important;
          }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50%       { transform: translateY(-8px); }
        }
        @keyframes floatParticle {
          0%, 100% { transform: translateY(0px) translateX(0px); opacity: 0.2; }
          50%       { transform: translateY(-12px) translateX(5px); opacity: 0.65; }
        }
        @keyframes waveBar {
          0%, 100% { transform: scaleY(0.2); }
          50%       { transform: scaleY(1); }
        }
      `}</style>
    </main>
  );
}
