"use client";
import React from "react";
import { useAudio, soundPacks } from "@/context/AudioProvider";
import { Play } from "lucide-react";

export default function SoundLibraryPage() {
  const { activePackId, setActivePackId, playSound } = useAudio();

  return (
    <main style={{ flex: 1, padding: "32px", background: "#090B0A", color: "#F5F7F4" }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8, letterSpacing: "-0.02em" }}>
        Sound Library
      </h1>
      <p style={{ color: "#A2AAA4", marginBottom: 32 }}>
        Preview and select a sound pack. Your selection is remembered.
      </p>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: 16,
      }}>
        {soundPacks.map((pack) => {
          const active = pack.id === activePackId;
          return (
            <div
              key={pack.id}
              style={{
                background: active ? "rgba(182,243,107,0.07)" : "#111513",
                border: `1px solid ${active ? "rgba(182,243,107,0.35)" : "rgba(182,243,107,0.12)"}`,
                borderRadius: 14,
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 16,
                minHeight: 120,
                transition: "border-color 0.2s, background 0.2s",
              }}
            >
              <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "#F5F7F4" }}>
                {pack.name}
              </h2>
              <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
                <button
                  onClick={() => playSound("", pack.id)}
                  style={{
                    flex: 1,
                    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                    padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                    cursor: "pointer", border: "none",
                    background: "rgba(182,243,107,0.12)", color: "#B6F36B",
                    transition: "background 0.15s",
                  }}
                >
                  <Play size={13} fill="currentColor" />
                  Preview
                </button>
                <button
                  onClick={() => setActivePackId(pack.id)}
                  style={{
                    flex: 1,
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                    cursor: "pointer",
                    background: active ? "#B6F36B" : "transparent",
                    color: active ? "#090B0A" : "#A2AAA4",
                    border: `1px solid ${active ? "#B6F36B" : "rgba(182,243,107,0.12)"}`,
                    transition: "all 0.15s",
                  }}
                >
                  {active ? "✓ Selected" : "Select"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
