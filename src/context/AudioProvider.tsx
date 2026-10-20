// src/context/AudioProvider.tsx
"use client";
import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import {
  playMechanical,
  playTypewriter,
  playRetro,
  playLaser,
  playShotgun,
  playCartoon,
  playHammer,
  playCarHorn,
  playFart,
  playBurp,
  playThunder,
  playGlass,
  playCamera,
  playBark,
  playWaterDrop,
  playChalkboard,
  playRubberDuck,
  playAirHorn,
  playNotification,
  playPiano,
  playCustom,
  preloadRecordedSamples,
} from "@/lib/audio";

// ─── Types ────────────────────────────────────────────────────────────────────

/** A sound pack's play function receives the AudioContext, current volume,
 *  mute state, and optionally the key that was pressed (for packs that vary
 *  sound by key, e.g. Typewriter Enter vs regular keys). */
export type PlayFn = (
  audioCtx: AudioContext,
  volume: number,
  muted: boolean,
  key?: string
) => void;

export type SoundPack = {
  id: string;
  name: string;
  description?: string;
  play: PlayFn;
  /** @deprecated kept so any code still calling .generator() doesn't crash */
  generator: (audioCtx: AudioContext) => void;
};

// ─── Sound pack definitions ───────────────────────────────────────────────────

export const soundPacks: SoundPack[] = [
  {
    id: "mechanical",
    name: "Mechanical",
    description: "",
    play: (ctx, vol, muted) => playMechanical(ctx, vol, muted),
    get generator() { return (ctx: AudioContext) => playMechanical(ctx, 0.5, false); },
  },
  {
    id: "typewriter",
    name: "Typewriter",
    description: "",
    play: (ctx, vol, muted, key) => playTypewriter(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playTypewriter(ctx, 0.5, false); },
  },
  {
    id: "retro",
    name: "Retro Computer",
    description: "",
    play: (ctx, vol, muted) => playRetro(ctx, vol, muted),
    get generator() { return (ctx: AudioContext) => playRetro(ctx, 0.5, false); },
  },
  {
    id: "laser",
    name: "Laser Mode",
    description: "",
    play: (ctx, vol, muted) => playLaser(ctx, vol, muted),
    get generator() { return (ctx: AudioContext) => playLaser(ctx, 0.5, false); },
  },
  {
    id: "shotgun",
    name: "Shotgun",
    description: "",
    play: (ctx, vol, muted, key) => playShotgun(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playShotgun(ctx, 0.5, false); },
  },
  {
    id: "cartoon",
    name: "Cartoon",
    description: "",
    play: (ctx, vol, muted, key) => playCartoon(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playCartoon(ctx, 0.5, false); },
  },
  {
    id: "hammer",
    name: "Hammer",
    description: "",
    play: (ctx, vol, muted, key) => playHammer(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playHammer(ctx, 0.5, false); },
  },
  {
    id: "carhorn",
    name: "Car Horn",
    description: "",
    play: (ctx, vol, muted, key) => playCarHorn(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playCarHorn(ctx, 0.5, false); },
  },
  {
    id: "fart",
    name: "Fart",
    description: "",
    play: (ctx, vol, muted, key) => playFart(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playFart(ctx, 0.5, false); },
  },
  {
    id: "burp",
    name: "Burp",
    description: "",
    play: (ctx, vol, muted, key) => playBurp(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playBurp(ctx, 0.5, false); },
  },
  {
    id: "thunder",
    name: "Thunder",
    description: "",
    play: (ctx, vol, muted, key) => playThunder(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playThunder(ctx, 0.5, false); },
  },
  {
    id: "glass",
    name: "Glass Break",
    description: "",
    play: (ctx, vol, muted, key) => playGlass(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playGlass(ctx, 0.5, false); },
  },
  {
    id: "camera",
    name: "Camera",
    description: "",
    play: (ctx, vol, muted, key) => playCamera(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playCamera(ctx, 0.5, false); },
  },
  {
    id: "bark",
    name: "Dog Bark",
    description: "",
    play: (ctx, vol, muted, key) => playBark(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playBark(ctx, 0.5, false); },
  },
  {
    id: "waterdrop",
    name: "Water Drop",
    description: "",
    play: (ctx, vol, muted, key) => playWaterDrop(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playWaterDrop(ctx, 0.5, false); },
  },
  {
    id: "chalkboard",
    name: "Chalkboard",
    description: "",
    play: (ctx, vol, muted, key) => playChalkboard(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playChalkboard(ctx, 0.5, false); },
  },
  {
    id: "rubberduck",
    name: "Rubber Duck",
    description: "",
    play: (ctx, vol, muted, key) => playRubberDuck(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playRubberDuck(ctx, 0.5, false); },
  },
  {
    id: "airhorn",
    name: "Air Horn",
    description: "",
    play: (ctx, vol, muted, key) => playAirHorn(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playAirHorn(ctx, 0.5, false); },
  },
  {
    id: "notification",
    name: "Notification",
    description: "",
    play: (ctx, vol, muted, key) => playNotification(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playNotification(ctx, 0.5, false); },
  },
  {
    id: "piano",
    name: "Piano",
    description: "",
    play: (ctx, vol, muted, key) => playPiano(ctx, vol, muted, key),
    get generator() { return (ctx: AudioContext) => playPiano(ctx, 0.5, false); },
  },
];

// ─── Context ──────────────────────────────────────────────────────────────────

interface AudioContextProps {
  audioCtx: AudioContext | null;
  activePackId: string;
  setActivePackId: (id: string) => void;
  customBuffer: AudioBuffer | null;
  setCustomBuffer: (buf: AudioBuffer | null) => void;
  loadCustomAudio: (file: File) => Promise<boolean>;
  volume: number;
  setVolume: (v: number) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;
  /** Play the currently selected pack (or a provided packId override). */
  playSound: (key?: string, packId?: string) => void;
}

const AudioCtx = createContext<AudioContextProps | undefined>(undefined);

export const useAudio = () => {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error("useAudio must be used within AudioProvider");
  return ctx;
};

// ─── Provider ─────────────────────────────────────────────────────────────────

export const AudioProvider = ({ children }: { children: ReactNode }) => {
  const [audioCtx, setAudioCtxState] = useState<AudioContext | null>(null);
  const [activePackId, setActivePackId] = useState<string>("mechanical");
  const [customBuffer, setCustomBuffer] = useState<AudioBuffer | null>(null);
  const [volume, setVolume] = useState<number>(0.5);
  const [muted, setMuted] = useState<boolean>(false);

  /** Lazily initialise the AudioContext on first user gesture. */
  const ensureAudioCtx = useCallback((): AudioContext | null => {
    if (audioCtx) {
      // Resume if suspended (browser autoplay policy)
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    }
    try {
      const ctx = new (window.AudioContext ||
        (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!)();
      setAudioCtxState(ctx);
      return ctx;
    } catch {
      return null;
    }
  }, [audioCtx]);

  /** Load and decode a custom audio file (WAV, MP3, OGG) entirely in browser memory */
  const loadCustomAudio = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const ctx = ensureAudioCtx();
        if (!ctx) return false;
        const arrayBuffer = await file.arrayBuffer();
        const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
          ctx.decodeAudioData(arrayBuffer, resolve, reject);
        });
        setCustomBuffer(decoded);
        setActivePackId("custom");
        return true;
      } catch (err) {
        console.error("Failed to decode custom audio file:", err);
        return false;
      }
    },
    [ensureAudioCtx]
  );

  /** Play the active (or specified) pack's sound. */
  const playSound = useCallback(
    (key: string = "", packId?: string) => {
      const ctx = ensureAudioCtx();
      if (!ctx || muted) return;
      const id = packId ?? activePackId;
      if (id === "custom") {
        if (customBuffer) {
          playCustom(ctx, customBuffer, volume, muted, key);
        }
        return;
      }
      const pack = soundPacks.find((p) => p.id === id);
      if (pack) pack.play(ctx, volume, muted, key);
    },
    [ensureAudioCtx, activePackId, customBuffer, volume, muted]
  );

  // ── Preload recorded samples on mount ───────────────────────────────────
  useEffect(() => {
    const ctx = ensureAudioCtx();
    if (ctx) {
      preloadRecordedSamples(ctx);
    }
  }, [ensureAudioCtx]);

  // ── Persist settings to localStorage ──────────────────────────────────────
  useEffect(() => {
    try {
      const stored = localStorage.getItem("kexyz-settings");
      if (stored) {
        const s = JSON.parse(stored);
        if (s.activePackId && s.activePackId !== "custom") setActivePackId(s.activePackId);
        if (typeof s.volume === "number") setVolume(s.volume);
        if (typeof s.muted === "boolean") setMuted(s.muted);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "kexyz-settings",
        JSON.stringify({ activePackId, volume, muted })
      );
    } catch { /* ignore */ }
  }, [activePackId, volume, muted]);

  // ── Context value ──────────────────────────────────────────────────────────
  const value: AudioContextProps = {
    audioCtx,
    activePackId,
    setActivePackId,
    customBuffer,
    setCustomBuffer,
    loadCustomAudio,
    volume,
    setVolume,
    muted,
    setMuted,
    playSound,
  };

  return (
    <AudioCtx.Provider value={value}>
      {/* The wrapping div initialises the AudioContext on first interaction */}
      <div
        onClick={ensureAudioCtx}
        onKeyDown={ensureAudioCtx}
        style={{ height: "100%", display: "contents" }}
      >
        {children}
      </div>
    </AudioCtx.Provider>
  );
};

export default AudioProvider;
