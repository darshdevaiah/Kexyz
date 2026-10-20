// src/lib/audio.ts
// ─────────────────────────────────────────────────────────────────────────────
// Kexyz sound synthesis engine.
//
// Design approach for each pack:
//   mechanical   – layered square + filtered noise burst, subtle pitch variation
//   typewriter   – dry bandpass-filtered noise + hollow body osc, carriage bell on Enter
//   retro        – 8-bit square wave with short envelope + occasional pitch up-chirp
//   laser        – frequency-sweep oscillator (zap) with random start/end pitch
//   shotgun      – white-noise burst shaped with fast attack + exponential decay,
//                  layered with a pitched thump oscillator
//
// All sounds are synthesized with Web Audio API nodes (no external samples).
// Nodes disconnect themselves after playback to prevent memory leaks.
// Volume and mute are applied on the master gain for every sound path.
// ─────────────────────────────────────────────────────────────────────────────

/** Small utility: get current AudioContext time safely */
function now(ctx: AudioContext) {
  return ctx.currentTime;
}

/** Clamp a value between min and max */
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

/** Random float in [lo, hi] */
function rand(lo: number, hi: number) {
  return lo + Math.random() * (hi - lo);
}

/**
 * Create a GainNode wired to destination, pre-scaled by volume.
 * Returns the gain node so individual sounds can apply their own envelope on top.
 */
function masterGain(ctx: AudioContext, volume: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = clamp(volume, 0, 1);
  g.connect(ctx.destination);
  return g;
}

// ─────────────────────────────────────────────────────────────────────────────
// MECHANICAL
// Crisp click: short square-wave pop + bandpass-filtered noise burst.
// Pitch and duration vary slightly per press.
// ─────────────────────────────────────────────────────────────────────────────
export function playMechanical(ctx: AudioContext, volume: number, muted: boolean) {
  if (muted) return;
  const t = now(ctx);
  const mg = masterGain(ctx, volume * 0.55);

  // ① Tonal click body – square wave with fast decay
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = rand(700, 1050); // slight pitch variation
  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.7, t);
  oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  osc.connect(oscGain).connect(mg);
  osc.start(t);
  osc.stop(t + 0.05);

  // ② Noise transient – white noise through a bandpass (gives the "click" attack)
  const bufLen = ctx.sampleRate * 0.04;
  const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) nd[i] = Math.random() * 2 - 1;

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuf;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = rand(1800, 2600);
  bp.Q.value = 2;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.5, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

  noiseSrc.connect(bp).connect(noiseGain).connect(mg);
  noiseSrc.start(t);
  noiseSrc.stop(t + 0.04);
}

// ─────────────────────────────────────────────────────────────────────────────
// TYPEWRITER
// Dry hollow clack: filtered noise (the impact) + low resonant body.
// Enter gets a distinct carriage-return sound with a short bell finish.
// Space gets a heavier thump.
// ─────────────────────────────────────────────────────────────────────────────
export function playTypewriter(
  ctx: AudioContext,
  volume: number,
  muted: boolean,
  key: string = ""
) {
  if (muted) return;
  const t = now(ctx);

  if (key === "Enter") {
    // Carriage return: long sliding thunk + bell ping
    const mg = masterGain(ctx, volume * 0.5);

    // Thunk
    const thunk = ctx.createOscillator();
    thunk.type = "sine";
    thunk.frequency.setValueAtTime(180, t);
    thunk.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.8, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    thunk.connect(tg).connect(mg);
    thunk.start(t);
    thunk.stop(t + 0.2);

    // Bell ping (delayed)
    const bell = ctx.createOscillator();
    bell.type = "sine";
    bell.frequency.value = 1400;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0, t + 0.12);
    bg.gain.linearRampToValueAtTime(0.4, t + 0.14);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    bell.connect(bg).connect(mg);
    bell.start(t + 0.12);
    bell.stop(t + 0.5);
    return;
  }

  const isSpace = key === " ";
  const mg = masterGain(ctx, volume * (isSpace ? 0.65 : 0.5));

  // Filtered noise impact
  const dur = isSpace ? 0.09 : 0.06;
  const bufLen = Math.ceil(ctx.sampleRate * dur);
  const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) nd[i] = Math.random() * 2 - 1;

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuf;

  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = isSpace ? 200 : 500;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(isSpace ? 0.8 : 0.55, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

  noiseSrc.connect(hp).connect(noiseGain).connect(mg);
  noiseSrc.start(t);
  noiseSrc.stop(t + dur + 0.01);

  // Hollow body resonance
  const body = ctx.createOscillator();
  body.type = "sine";
  body.frequency.value = isSpace ? rand(110, 140) : rand(180, 260);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(isSpace ? 0.5 : 0.35, t);
  bg.gain.exponentialRampToValueAtTime(0.001, t + (isSpace ? 0.1 : 0.07));
  body.connect(bg).connect(mg);
  body.start(t);
  body.stop(t + (isSpace ? 0.11 : 0.08));
}

// ─────────────────────────────────────────────────────────────────────────────
// RETRO COMPUTER
// 8-bit square-wave blip with short punchy envelope and randomised pitch.
// Occasional up-chirp adds variety.
// ─────────────────────────────────────────────────────────────────────────────
export function playRetro(ctx: AudioContext, volume: number, muted: boolean) {
  if (muted) return;
  const t = now(ctx);
  const mg = masterGain(ctx, volume * 0.45);

  const pitches = [220, 277, 330, 370, 440, 494, 554, 659, 784];
  const baseFreq = pitches[Math.floor(Math.random() * pitches.length)];
  const chirp = Math.random() < 0.25; // 25 % chance of up-chirp

  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(baseFreq, t);
  if (chirp) osc.frequency.linearRampToValueAtTime(baseFreq * 2, t + 0.05);

  const eg = ctx.createGain();
  eg.gain.setValueAtTime(0.7, t);
  eg.gain.setValueAtTime(0.7, t + 0.02);
  eg.gain.linearRampToValueAtTime(0, t + 0.08);

  osc.connect(eg).connect(mg);
  osc.start(t);
  osc.stop(t + 0.09);
}

// ─────────────────────────────────────────────────────────────────────────────
// LASER MODE
// Descending-frequency zap: sawtooth + sine overlay, rapid sweep.
// Wide pitch range and occasional rising zap for variety.
// ─────────────────────────────────────────────────────────────────────────────
export function playLaser(ctx: AudioContext, volume: number, muted: boolean) {
  if (muted) return;
  const t = now(ctx);
  const mg = masterGain(ctx, volume * 0.45);

  const rising = Math.random() < 0.2; // 20 % rising zap
  const startFreq = rising ? rand(400, 600) : rand(1200, 2400);
  const endFreq   = rising ? rand(1600, 3200) : rand(200, 500);
  const dur = rand(0.06, 0.12);

  // Main zap oscillator
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(startFreq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);

  const eg = ctx.createGain();
  eg.gain.setValueAtTime(0.7, t);
  eg.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc.connect(eg).connect(mg);
  osc.start(t);
  osc.stop(t + dur + 0.01);

  // Harmonic shimmer – sine at 1.5× frequency
  const shimmer = ctx.createOscillator();
  shimmer.type = "sine";
  shimmer.frequency.setValueAtTime(startFreq * 1.5, t);
  shimmer.frequency.exponentialRampToValueAtTime(endFreq * 1.5, t + dur);

  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.2, t);
  sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.7);

  shimmer.connect(sg).connect(mg);
  shimmer.start(t);
  shimmer.stop(t + dur + 0.01);
}

// ─── Recorded Sample Management for Real Audio Packs ──────────────────────────

const SHOTGUN_URLS = [
  "/sounds/shotgun/shotgun_1.wav",
  "/sounds/shotgun/shotgun_2.wav",
  "/sounds/shotgun/shotgun_3.wav",
  "/sounds/shotgun/shotgun_4.wav",
  "/sounds/shotgun/shotgun_5.wav",
];
const SHOTGUN_PUMP_URL = "/sounds/shotgun/shotgun_pump.wav";

const FART_URLS = [
  "/sounds/fart/fart_0.mp3",
  "/sounds/fart/fart_1.mp3",
  "/sounds/fart/fart_2.mp3",
  "/sounds/fart/fart_3.mp3",
  "/sounds/fart/fart_4.mp3",
  "/sounds/fart/fart_5.mp3",
  "/sounds/fart/fart_6.mp3",
  "/sounds/fart/fart_7.mp3",
  "/sounds/fart/fart_8.mp3",
  "/sounds/fart/fart_9.mp3",
];

const BURP_URLS = [
  "/sounds/burp/burp_1.wav",
  "/sounds/burp/burp_2.wav",
  "/sounds/burp/burp_3.wav",
  "/sounds/burp/burp_4.wav",
  "/sounds/burp/burp_5.wav",
];
const BURP_LONG_URL = "/sounds/burp/burp_long.wav";

const THUNDER_URLS = [
  "/sounds/thunder/thunder_1.wav",
  "/sounds/thunder/thunder_2.wav",
  "/sounds/thunder/thunder_3.wav",
  "/sounds/thunder/thunder_4.wav",
  "/sounds/thunder/thunder_5.wav",
];
const THUNDER_LONG_URL = "/sounds/thunder/thunder_long.wav";

const GLASS_URLS = [
  "/sounds/glass/glass_1.wav",
  "/sounds/glass/glass_2.wav",
  "/sounds/glass/glass_3.wav",
  "/sounds/glass/glass_4.wav",
  "/sounds/glass/glass_5.wav",
  "/sounds/glass/glass_6.wav",
];
const GLASS_LONG_URL = "/sounds/glass/glass_long.wav";

const CHALK_URLS = [
  "/sounds/chalkboard/chalk_1.wav",
  "/sounds/chalkboard/chalk_2.wav",
  "/sounds/chalkboard/chalk_3.wav",
  "/sounds/chalkboard/chalk_4.wav",
  "/sounds/chalkboard/chalk_5.wav",
];
const CHALK_LONG_URL = "/sounds/chalkboard/chalk_long.wav";

const DUCK_URLS = [
  "/sounds/rubberduck/duck_1.wav",
  "/sounds/rubberduck/duck_2.wav",
  "/sounds/rubberduck/duck_3.wav",
  "/sounds/rubberduck/duck_4.wav",
  "/sounds/rubberduck/duck_5.wav",
];
const DUCK_LONG_URL = "/sounds/rubberduck/duck_long.wav";

const HORN_URLS = [
  "/sounds/airhorn/horn_1.wav",
  "/sounds/airhorn/horn_2.wav",
  "/sounds/airhorn/horn_3.wav",
  "/sounds/airhorn/horn_4.wav",
  "/sounds/airhorn/horn_5.wav",
];
const HORN_LONG_URL = "/sounds/airhorn/horn_long.wav";

const NOTIFICATION_URLS = [
  "/sounds/notification/notif_1.wav",
  "/sounds/notification/notif_2.wav",
  "/sounds/notification/notif_3.wav",
  "/sounds/notification/notif_4.wav",
  "/sounds/notification/notif_5.wav",
];
const NOTIFICATION_LONG_URL = "/sounds/notification/notif_long.wav";

const CAMERA_URLS = [
  "/sounds/camera/camera_1.wav",
  "/sounds/camera/camera_2.wav",
  "/sounds/camera/camera_3.wav",
  "/sounds/camera/camera_4.wav",
  "/sounds/camera/camera_5.wav",
];
const CAMERA_LONG_URL = "/sounds/camera/camera_long.wav";

const BARK_URLS = [
  "/sounds/bark/bark_1.wav",
  "/sounds/bark/bark_2.wav",
  "/sounds/bark/bark_3.wav",
  "/sounds/bark/bark_4.wav",
  "/sounds/bark/bark_5.wav",
  "/sounds/bark/bark_6.wav",
];

const WATERDROP_URLS = [
  "/sounds/waterdrop/waterdrop_1.wav",
  "/sounds/waterdrop/waterdrop_2.wav",
  "/sounds/waterdrop/waterdrop_3.wav",
  "/sounds/waterdrop/waterdrop_4.wav",
  "/sounds/waterdrop/waterdrop_5.wav",
  "/sounds/waterdrop/waterdrop_6.wav",
];

const shotgunBuffers: AudioBuffer[] = [];
let shotgunPumpBuffer: AudioBuffer | null = null;
const fartBuffers: AudioBuffer[] = [];

const burpBuffers: AudioBuffer[] = [];
let burpLongBuffer: AudioBuffer | null = null;

const thunderBuffers: AudioBuffer[] = [];
let thunderLongBuffer: AudioBuffer | null = null;

const glassBuffers: AudioBuffer[] = [];
let glassLongBuffer: AudioBuffer | null = null;

const chalkboardBuffers: AudioBuffer[] = [];
let chalkboardLongBuffer: AudioBuffer | null = null;

const rubberduckBuffers: AudioBuffer[] = [];
let rubberduckLongBuffer: AudioBuffer | null = null;

const airhornBuffers: AudioBuffer[] = [];
let airhornLongBuffer: AudioBuffer | null = null;

const notificationBuffers: AudioBuffer[] = [];
let notificationLongBuffer: AudioBuffer | null = null;

const cameraBuffers: AudioBuffer[] = [];
let cameraLongBuffer: AudioBuffer | null = null;

const barkBuffers: AudioBuffer[] = [];
const waterdropBuffers: AudioBuffer[] = [];

const PIANO_NOTES = [
  "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5", "C6"
] as const;
const PIANO_URLS: Record<string, string> = {
  C3: "/sounds/piano/C3.wav",
  Ds3: "/sounds/piano/Ds3.wav",
  Fs3: "/sounds/piano/Fs3.wav",
  A3: "/sounds/piano/A3.wav",
  C4: "/sounds/piano/C4.wav",
  Ds4: "/sounds/piano/Ds4.wav",
  Fs4: "/sounds/piano/Fs4.wav",
  A4: "/sounds/piano/A4.wav",
  C5: "/sounds/piano/C5.wav",
  Ds5: "/sounds/piano/Ds5.wav",
  Fs5: "/sounds/piano/Fs5.wav",
  A5: "/sounds/piano/A5.wav",
  C6: "/sounds/piano/C6.wav",
};
const pianoBuffers: Record<string, AudioBuffer> = {};

let isPreloading = false;

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  startTime: number;
}

let activeShotgunVoices: ActiveVoice[] = [];
let lastShotgunIdx = -1;
const MAX_SHOTGUN_VOICES = 3;

let activeFartVoices: ActiveVoice[] = [];
let lastFartIdx = -1;
const MAX_FART_VOICES = 2;

let activeBurpVoices: ActiveVoice[] = [];
let lastBurpIdx = -1;
const MAX_BURP_VOICES = 2;

let activeThunderVoices: ActiveVoice[] = [];
let lastThunderIdx = -1;
const MAX_THUNDER_VOICES = 3;

let activeGlassVoices: ActiveVoice[] = [];
let lastGlassIdx = -1;
const MAX_GLASS_VOICES = 3;

let activeChalkVoices: ActiveVoice[] = [];
let lastChalkIdx = -1;
const MAX_CHALK_VOICES = 3;

let activeDuckVoices: ActiveVoice[] = [];
let lastDuckIdx = -1;
const MAX_DUCK_VOICES = 3;

let activeHornVoices: ActiveVoice[] = [];
let lastHornIdx = -1;
const MAX_HORN_VOICES = 2;

let activeNotificationVoices: ActiveVoice[] = [];
let lastNotificationIdx = -1;
const MAX_NOTIFICATION_VOICES = 3;

let activePianoVoices: ActiveVoice[] = [];
const MAX_PIANO_VOICES = 10;

let activeCameraVoices: ActiveVoice[] = [];
let lastCameraIdx = -1;
const MAX_CAMERA_VOICES = 3;

let activeBarkVoices: ActiveVoice[] = [];
let lastBarkIdx = -1;
const MAX_BARK_VOICES = 2;

let activeWaterdropVoices: ActiveVoice[] = [];
let lastWaterdropIdx = -1;
const MAX_WATERDROP_VOICES = 3;

export async function preloadRecordedSamples(ctx: AudioContext) {
  if (typeof window === "undefined") return;
  if (isPreloading) return;
  isPreloading = true;

  const loadBuffer = async (url: string): Promise<AudioBuffer | null> => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arrayBuffer = await res.arrayBuffer();
      return await ctx.decodeAudioData(arrayBuffer);
    } catch {
      return null;
    }
  };

  try {
    const [
      shotgunLoaded, pumpLoaded,
      fartLoaded,
      burpLoaded, burpLongLoaded,
      thunderLoaded, thunderLongLoaded,
      glassLoaded, glassLongLoaded,
      chalkLoaded, chalkLongLoaded,
      duckLoaded, duckLongLoaded,
      hornLoaded, hornLongLoaded,
      notifLoaded, notifLongLoaded,
      cameraLoaded, cameraLongLoaded,
      barkLoaded,
      waterdropLoaded,
      pianoLoaded,
    ] = await Promise.all([
      Promise.all(SHOTGUN_URLS.map(loadBuffer)),
      loadBuffer(SHOTGUN_PUMP_URL),
      Promise.all(FART_URLS.map(loadBuffer)),
      Promise.all(BURP_URLS.map(loadBuffer)),
      loadBuffer(BURP_LONG_URL),
      Promise.all(THUNDER_URLS.map(loadBuffer)),
      loadBuffer(THUNDER_LONG_URL),
      Promise.all(GLASS_URLS.map(loadBuffer)),
      loadBuffer(GLASS_LONG_URL),
      Promise.all(CHALK_URLS.map(loadBuffer)),
      loadBuffer(CHALK_LONG_URL),
      Promise.all(DUCK_URLS.map(loadBuffer)),
      loadBuffer(DUCK_LONG_URL),
      Promise.all(HORN_URLS.map(loadBuffer)),
      loadBuffer(HORN_LONG_URL),
      Promise.all(NOTIFICATION_URLS.map(loadBuffer)),
      loadBuffer(NOTIFICATION_LONG_URL),
      Promise.all(CAMERA_URLS.map(loadBuffer)),
      loadBuffer(CAMERA_LONG_URL),
      Promise.all(BARK_URLS.map(loadBuffer)),
      Promise.all(WATERDROP_URLS.map(loadBuffer)),
      Promise.all(PIANO_NOTES.map(n => loadBuffer(PIANO_URLS[n]))),
    ]);

    shotgunBuffers.length = 0;
    for (const b of shotgunLoaded) if (b) shotgunBuffers.push(b);
    if (pumpLoaded) shotgunPumpBuffer = pumpLoaded;

    fartBuffers.length = 0;
    for (const b of fartLoaded) if (b) fartBuffers.push(b);

    burpBuffers.length = 0;
    for (const b of burpLoaded) if (b) burpBuffers.push(b);
    if (burpLongLoaded) burpLongBuffer = burpLongLoaded;

    thunderBuffers.length = 0;
    for (const b of thunderLoaded) if (b) thunderBuffers.push(b);
    if (thunderLongLoaded) thunderLongBuffer = thunderLongLoaded;

    glassBuffers.length = 0;
    for (const b of glassLoaded) if (b) glassBuffers.push(b);
    if (glassLongLoaded) glassLongBuffer = glassLongLoaded;

    chalkboardBuffers.length = 0;
    for (const b of chalkLoaded) if (b) chalkboardBuffers.push(b);
    if (chalkLongLoaded) chalkboardLongBuffer = chalkLongLoaded;

    rubberduckBuffers.length = 0;
    for (const b of duckLoaded) if (b) rubberduckBuffers.push(b);
    if (duckLongLoaded) rubberduckLongBuffer = duckLongLoaded;

    airhornBuffers.length = 0;
    for (const b of hornLoaded) if (b) airhornBuffers.push(b);
    if (hornLongLoaded) airhornLongBuffer = hornLongLoaded;

    notificationBuffers.length = 0;
    for (const b of notifLoaded) if (b) notificationBuffers.push(b);
    if (notifLongLoaded) notificationLongBuffer = notifLongLoaded;

    PIANO_NOTES.forEach((n, idx) => {
      if (pianoLoaded && pianoLoaded[idx]) {
        pianoBuffers[n] = pianoLoaded[idx]!;
      }
    });

    cameraBuffers.length = 0;
    for (const b of cameraLoaded) if (b) cameraBuffers.push(b);
    if (cameraLongLoaded) cameraLongBuffer = cameraLongLoaded;

    barkBuffers.length = 0;
    for (const b of barkLoaded) if (b) barkBuffers.push(b);

    waterdropBuffers.length = 0;
    for (const b of waterdropLoaded) if (b) waterdropBuffers.push(b);
  } catch {
    // Network or decode issue; falls back gracefully
  } finally {
    isPreloading = false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SHOTGUN
// Real recorded 12-gauge shotgun field discharges (Charles Daly, Benelli Nova,
// Winchester Model 12) with sharp crack, powerful body, natural short reverberant
// tail, and mechanical pump action for Enter/Space.
// ─────────────────────────────────────────────────────────────────────────────
export function playShotgun(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;

  if (shotgunBuffers.length === 0 && !isPreloading) {
    preloadRecordedSamples(ctx);
  }

  const t = now(ctx);

  if (shotgunBuffers.length > 0) {
    const mg = masterGain(ctx, volume);

    // Overlap management: gently fade out voices exceeding max concurrent voices
    while (activeShotgunVoices.length >= MAX_SHOTGUN_VOICES) {
      const oldest = activeShotgunVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    const isPumpKey = key === "Enter" || key === " " || key === "Space";
    let bufferToPlay: AudioBuffer;

    if (isPumpKey && shotgunPumpBuffer) {
      bufferToPlay = shotgunPumpBuffer;
    } else {
      let idx = Math.floor(Math.random() * shotgunBuffers.length);
      if (shotgunBuffers.length > 1 && idx === lastShotgunIdx) {
        idx = (idx + 1) % shotgunBuffers.length;
      }
      lastShotgunIdx = idx;
      bufferToPlay = shotgunBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.98 + Math.random() * 0.04;

    const voiceGain = ctx.createGain();
    const vel = 0.95 + Math.random() * 0.1;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);

    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeShotgunVoices.push(voiceObj);
    source.onended = () => {
      activeShotgunVoices = activeShotgunVoices.filter((v) => v !== voiceObj);
    };
    return;
  }

  // ── Fallback synthesis (used only if recorded buffers are still downloading) ──
  playSyntheticShotgun(ctx, volume, t);
}

function playSyntheticShotgun(ctx: AudioContext, volume: number, t: number) {
  const mg = masterGain(ctx, volume * 0.75);

  // ① Supersonic muzzle blast transient (sharp crack)
  const crackDur = rand(0.045, 0.065);
  const crackLen = Math.ceil(ctx.sampleRate * crackDur);
  const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
  const cd = crackBuf.getChannelData(0);
  for (let i = 0; i < crackLen; i++) {
    const raw = (Math.random() * 2 - 1) * 3.0;
    cd[i] = Math.tanh(raw);
  }
  const crackSrc = ctx.createBufferSource();
  crackSrc.buffer = crackBuf;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = rand(1800, 2400);
  bp.Q.value = 1.4;

  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime(1.0, t);
  crackGain.gain.exponentialRampToValueAtTime(0.001, t + crackDur);

  crackSrc.connect(bp).connect(crackGain).connect(mg);
  crackSrc.start(t);
  crackSrc.stop(t + crackDur + 0.01);

  // ② Concussive sub-bass body (deep explosive thump)
  const subDur = rand(0.18, 0.24);
  const sub = ctx.createOscillator();
  sub.type = "triangle";
  sub.frequency.setValueAtTime(rand(140, 170), t);
  sub.frequency.exponentialRampToValueAtTime(rand(38, 46), t + 0.08);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0, t);
  subGain.gain.linearRampToValueAtTime(1.0, t + 0.003);
  subGain.gain.exponentialRampToValueAtTime(0.001, t + subDur);

  sub.connect(subGain).connect(mg);
  sub.start(t);
  sub.stop(t + subDur + 0.01);

  // ③ Low-mid concussive boom
  const boomDur = rand(0.16, 0.22);
  const boomLen = Math.ceil(ctx.sampleRate * boomDur);
  const boomBuf = ctx.createBuffer(1, boomLen, ctx.sampleRate);
  const bd = boomBuf.getChannelData(0);
  for (let i = 0; i < boomLen; i++) bd[i] = Math.random() * 2 - 1;
  const boomSrc = ctx.createBufferSource();
  boomSrc.buffer = boomBuf;

  const boomLp = ctx.createBiquadFilter();
  boomLp.type = "lowpass";
  boomLp.frequency.setValueAtTime(700, t);
  boomLp.frequency.exponentialRampToValueAtTime(120, t + boomDur);

  const boomGain = ctx.createGain();
  boomGain.gain.setValueAtTime(0.9, t);
  boomGain.gain.exponentialRampToValueAtTime(0.001, t + boomDur);

  boomSrc.connect(boomLp).connect(boomGain).connect(mg);
  boomSrc.start(t);
  boomSrc.stop(t + boomDur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// CARTOON
// Playful boings, comedic pops, squeaks, and spring sounds with pitch modulation.
// ─────────────────────────────────────────────────────────────────────────────
export function playCartoon(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  const t = now(ctx);
  const mg = masterGain(ctx, volume * 0.55);

  const isSpace = key === " " || key === "Space";
  const isEnter = key === "Enter";
  const variant = isEnter ? 0 : isSpace ? 1 : Math.floor(Math.random() * 3);

  if (variant === 0) {
    // 1. Spring Boing (Jaw harp / comic spring)
    const baseFreq = rand(170, 240);
    const targetFreq = baseFreq * rand(2.2, 3.2);
    const boingDur = rand(0.24, 0.35);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, t + boingDur * 0.5);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, t + boingDur);

    // LFO for comedic vibrato / twang
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rand(16, 22);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 35;
    lfo.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + boingDur);

    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0, t);
    eg.gain.linearRampToValueAtTime(0.8, t + 0.01);
    eg.gain.exponentialRampToValueAtTime(0.001, t + boingDur);

    osc.connect(eg).connect(mg);
    osc.start(t);
    osc.stop(t + boingDur + 0.01);
  } else if (variant === 1) {
    // 2. Comedic Cork Pop / Bubble Plop
    const startFreq = rand(950, 1500);
    const endFreq = rand(160, 280);
    const popDur = rand(0.04, 0.07);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + popDur);

    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.9, t);
    eg.gain.exponentialRampToValueAtTime(0.001, t + popDur);

    osc.connect(eg).connect(mg);
    osc.start(t);
    osc.stop(t + popDur + 0.01);
  } else {
    // 3. Rubbery Squeak / Comic chirp
    const squeakDur = rand(0.07, 0.12);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    const startFreq = rand(900, 1500);
    const endFreq = startFreq * rand(1.3, 1.8);
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.linearRampToValueAtTime(endFreq, t + squeakDur * 0.4);
    osc.frequency.linearRampToValueAtTime(startFreq * 0.8, t + squeakDur);

    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.7, t);
    eg.gain.exponentialRampToValueAtTime(0.001, t + squeakDur);

    osc.connect(eg).connect(mg);
    osc.start(t);
    osc.stop(t + squeakDur + 0.01);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// HAMMER
// Heavy hammer strikes on anvil/metal:
//   ① Sharp metal-on-metal impact transient
//   ② Dense solid core knock
//   ③ Inharmonic metallic bell / anvil clang resonance
// ─────────────────────────────────────────────────────────────────────────────
export function playHammer(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  const t = now(ctx);
  const isHeavy = key === "Enter" || key === " " || key === "Space";
  const mg = masterGain(ctx, volume * (isHeavy ? 0.65 : 0.55));

  // ① Sharp metal-on-metal impact transient (0-18ms)
  const impLen = Math.ceil(ctx.sampleRate * 0.02);
  const impBuf = ctx.createBuffer(1, impLen, ctx.sampleRate);
  const id = impBuf.getChannelData(0);
  for (let i = 0; i < impLen; i++) id[i] = Math.random() * 2 - 1;
  const impSrc = ctx.createBufferSource();
  impSrc.buffer = impBuf;

  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = rand(2200, 3200);

  const impGain = ctx.createGain();
  impGain.gain.setValueAtTime(0.85, t);
  impGain.gain.exponentialRampToValueAtTime(0.001, t + 0.018);

  impSrc.connect(hp).connect(impGain).connect(mg);
  impSrc.start(t);
  impSrc.stop(t + 0.02);

  // ② Heavy solid body thud (dense hammer mass)
  const thud = ctx.createOscillator();
  thud.type = "sine";
  const thudStart = isHeavy ? rand(140, 180) : rand(180, 240);
  thud.frequency.setValueAtTime(thudStart, t);
  thud.frequency.exponentialRampToValueAtTime(isHeavy ? 45 : 75, t + (isHeavy ? 0.12 : 0.07));

  const thudGain = ctx.createGain();
  thudGain.gain.setValueAtTime(0.9, t);
  thudGain.gain.exponentialRampToValueAtTime(0.001, t + (isHeavy ? 0.14 : 0.08));

  thud.connect(thudGain).connect(mg);
  thud.start(t);
  thud.stop(t + (isHeavy ? 0.15 : 0.09));

  // ③ Metallic inharmonic ring (anvil / steel hammer head resonance)
  const modes = [
    { freq: isHeavy ? 620 : 840,  gain: 0.45, dur: isHeavy ? 0.35 : 0.18 },
    { freq: isHeavy ? 1180 : 1420, gain: 0.35, dur: isHeavy ? 0.28 : 0.14 },
    { freq: isHeavy ? 2450 : 2890, gain: 0.25, dur: isHeavy ? 0.20 : 0.10 },
  ];

  modes.forEach(m => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = m.freq * rand(0.97, 1.03);

    const og = ctx.createGain();
    og.gain.setValueAtTime(m.gain, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + m.dur);

    osc.connect(og).connect(mg);
    osc.start(t);
    osc.stop(t + m.dur + 0.01);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// CAR HORN
// Realistic short honks and varied dual-tone automotive horn sounds.
// ─────────────────────────────────────────────────────────────────────────────
export function playCarHorn(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  const t = now(ctx);
  const mg = masterGain(ctx, volume * 0.45);

  const isDouble = key === "Enter" || Math.random() < 0.15;
  const pairs = [
    { low: 345, high: 435 }, // Standard American sedan dual tone (F4 / A4)
    { low: 370, high: 466 }, // Compact car (F#4 / Bb4)
    { low: 310, high: 390 }, // European dual tone (Eb4 / G4)
    { low: 415, high: 520 }, // High-pitched city beep (Ab4 / C5)
  ];
  const horn = pairs[Math.floor(Math.random() * pairs.length)];
  const dur = isDouble ? 0.08 : rand(0.09, 0.14);

  const playHonk = (startTime: number, honkDur: number) => {
    [horn.low, horn.high].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq * rand(0.99, 1.01), startTime);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = freq * 1.5;
      bp.Q.value = 2.5;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, startTime);
      g.gain.linearRampToValueAtTime(0.45, startTime + 0.008);
      g.gain.setValueAtTime(0.45, startTime + honkDur - 0.015);
      g.gain.linearRampToValueAtTime(0.001, startTime + honkDur);

      osc.connect(bp).connect(g).connect(mg);
      osc.start(startTime);
      osc.stop(startTime + honkDur + 0.01);
    });
  };

  playHonk(t, dur);

  if (isDouble) {
    playHonk(t + dur + 0.05, dur * 0.9);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FART
// Genuine recorded comedy fart sound effects (SoundDogs / The Onion):
// Variations include short & dry, deep & bassy, raspy & airy, wet & bubbly,
// and long trumpeting blasts for Enter/Space.
// ─────────────────────────────────────────────────────────────────────────────
export function playFart(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;

  if (fartBuffers.length === 0 && !isPreloading) {
    preloadRecordedSamples(ctx);
  }

  const t = now(ctx);

  if (fartBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.9);

    // Overlap management: duck previous voice during rapid typing to keep playback punchy
    while (activeFartVoices.length >= MAX_FART_VOICES) {
      const oldest = activeFartVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.03);
          oldest.source.stop(t + 0.035);
        } catch { /* ignore */ }
      }
    }

    const isLongKey = key === "Enter" || key === " " || key === "Space";
    let bufferToPlay: AudioBuffer;

    if (isLongKey && (fartBuffers[5] || fartBuffers[6])) {
      // Long flatulent expulsions: fart_5 (large trumpeting) or fart_6 (long raspy)
      const longChoices = [fartBuffers[5], fartBuffers[6]].filter(Boolean);
      bufferToPlay = longChoices[Math.floor(Math.random() * longChoices.length)];
    } else {
      // Multiple natural variations:
      // Short dry / firm / squeaks / cute: 1, 3, 4, 7, 8
      // Deep / wet / bubbly / prrt: 0, 2, 9
      const standardIndices = [0, 1, 2, 3, 4, 7, 8, 9].filter((i) => i < fartBuffers.length);
      let idx = standardIndices[Math.floor(Math.random() * standardIndices.length)];
      if (standardIndices.length > 1 && idx === lastFartIdx) {
        idx = standardIndices[(standardIndices.indexOf(idx) + 1) % standardIndices.length];
      }
      lastFartIdx = idx;
      bufferToPlay = fartBuffers[idx] || fartBuffers[0];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    // Vary naturally in pitch, duration, and intensity without artificial repetition
    source.playbackRate.value = 0.95 + Math.random() * 0.1;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);

    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeFartVoices.push(voiceObj);
    source.onended = () => {
      activeFartVoices = activeFartVoices.filter((v) => v !== voiceObj);
    };
    return;
  }

  // ── Fallback synthesis (used only if recorded buffers are still downloading) ──
  playSyntheticFart(ctx, volume, key, t);
}

function playSyntheticFart(ctx: AudioContext, volume: number, key: string, t: number) {
  const mg = masterGain(ctx, volume * 0.65);
  const isLong = key === "Enter" || key === " " || key === "Space";
  const fartDur = isLong ? rand(0.25, 0.42) : rand(0.09, 0.22);
  const baseFreq = rand(65, 115);

  const bufLen = Math.ceil(ctx.sampleRate * fartDur);
  const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const d = buf.getChannelData(0);

  let phase = 0;
  let flutterPhase = 0;
  const flutterRate = rand(15, 30);

  for (let i = 0; i < bufLen; i++) {
    const progress = i / bufLen;
    flutterPhase += (2 * Math.PI * flutterRate) / ctx.sampleRate;
    const wobble = Math.sin(flutterPhase) * 0.28 + (Math.random() * 0.15 - 0.075);
    const pitchDrop = 1 - progress * 0.35;
    const instFreq = baseFreq * (1 + wobble) * pitchDrop;

    phase += (2 * Math.PI * instFreq) / ctx.sampleRate;
    if (phase > 2 * Math.PI) phase -= 2 * Math.PI;

    const buzz = Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase);
    const friction = (Math.random() * 2 - 1) * 0.3;
    d[i] = (buzz + friction) * (1 + Math.sin(flutterPhase) * 0.35);
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = rand(280, 420);
  bp.Q.value = 1.8;

  const eg = ctx.createGain();
  eg.gain.setValueAtTime(0, t);
  eg.gain.linearRampToValueAtTime(0.85, t + 0.012);
  eg.gain.setValueAtTime(0.85, t + fartDur * 0.6);
  eg.gain.exponentialRampToValueAtTime(0.001, t + fartDur);

  src.connect(bp).connect(eg).connect(mg);
  src.start(t);
  src.stop(t + fartDur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// BURP
// Real human burp recordings with different pitches, lengths, and textures.
// ─────────────────────────────────────────────────────────────────────────────
export function playBurp(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (burpBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);

  if (burpBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.95);

    while (activeBurpVoices.length >= MAX_BURP_VOICES) {
      const oldest = activeBurpVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    const isLongKey = key === "Enter" || key === " " || key === "Space";
    let bufferToPlay: AudioBuffer;

    if (isLongKey && burpLongBuffer) {
      bufferToPlay = burpLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * burpBuffers.length);
      if (burpBuffers.length > 1 && idx === lastBurpIdx) {
        idx = (idx + 1) % burpBuffers.length;
      }
      lastBurpIdx = idx;
      bufferToPlay = burpBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeBurpVoices.push(voiceObj);
    source.onended = () => {
      activeBurpVoices = activeBurpVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticBurp(ctx, volume, key, t);
}

function playSyntheticBurp(ctx: AudioContext, volume: number, key: string, t: number) {
  const mg = masterGain(ctx, volume * 0.65);
  const dur = key === "Enter" || key === " " ? rand(0.35, 0.55) : rand(0.12, 0.22);
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(rand(70, 95), t);
  osc.frequency.linearRampToValueAtTime(rand(50, 75), t + dur);

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = rand(400, 600);
  bp.Q.value = 2.0;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.8, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc.connect(bp).connect(g).connect(mg);
  osc.start(t);
  osc.stop(t + dur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// THUNDER
// Realistic thunderclaps & rumbles, using short natural sections for keystrokes.
// ─────────────────────────────────────────────────────────────────────────────
export function playThunder(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (thunderBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);

  if (thunderBuffers.length > 0) {
    const mg = masterGain(ctx, volume);

    while (activeThunderVoices.length >= MAX_THUNDER_VOICES) {
      const oldest = activeThunderVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.045);
          oldest.source.stop(t + 0.05);
        } catch { /* ignore */ }
      }
    }

    const isLongKey = key === "Enter" || key === " " || key === "Space";
    let bufferToPlay: AudioBuffer;

    if (isLongKey && thunderLongBuffer) {
      bufferToPlay = thunderLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * thunderBuffers.length);
      if (thunderBuffers.length > 1 && idx === lastThunderIdx) {
        idx = (idx + 1) % thunderBuffers.length;
      }
      lastThunderIdx = idx;
      bufferToPlay = thunderBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.97 + Math.random() * 0.06;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeThunderVoices.push(voiceObj);
    source.onended = () => {
      activeThunderVoices = activeThunderVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticThunder(ctx, volume, key, t);
}

function playSyntheticThunder(ctx: AudioContext, volume: number, key: string, t: number) {
  const mg = masterGain(ctx, volume * 0.7);
  const dur = key === "Enter" ? 0.6 : 0.35;
  const bufLen = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(320, t);
  lp.frequency.exponentialRampToValueAtTime(70, t + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  src.connect(lp).connect(g).connect(mg);
  src.start(t);
  src.stop(t + dur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// GLASS BREAK (IMPROVED)
// Authentic glass shattering with sharp impacts, crisp bottle/pane breaks,
// crystalline shard resonance, and heavy window shatter for Enter/Space.
// ─────────────────────────────────────────────────────────────────────────────
export function playGlass(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (glassBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);
  const isLongKey = key === "Enter" || key === " " || key === "Space";

  if (glassBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.95);

    while (activeGlassVoices.length >= MAX_GLASS_VOICES) {
      const oldest = activeGlassVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    let bufferToPlay: AudioBuffer;
    if (isLongKey && glassLongBuffer) {
      bufferToPlay = glassLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * glassBuffers.length);
      if (glassBuffers.length > 1 && idx === lastGlassIdx) {
        idx = (idx + 1) % glassBuffers.length;
      }
      lastGlassIdx = idx;
      bufferToPlay = glassBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.98 + Math.random() * 0.05;

    // High-shelf filter for delicate shard brilliance
    const sparkleFilter = ctx.createBiquadFilter();
    sparkleFilter.type = "highshelf";
    sparkleFilter.frequency.setValueAtTime(5000, t);
    sparkleFilter.gain.setValueAtTime(1.2, t);

    const voiceGain = ctx.createGain();
    const vel = (isLongKey ? 1.05 : 0.92) + Math.random() * 0.12;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(sparkleFilter);
    sparkleFilter.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeGlassVoices.push(voiceObj);
    source.onended = () => {
      activeGlassVoices = activeGlassVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticGlass(ctx, volume, key, t);
}

function playSyntheticGlass(ctx: AudioContext, volume: number, key: string, t: number) {
  const isLong = key === "Enter" || key === " " || key === "Space";
  const mg = masterGain(ctx, volume * 0.7);
  const dur = isLong ? 0.55 : 0.35;

  // Sharp noise burst for shatter impact
  const bufLen = Math.floor(ctx.sampleRate * 0.08);
  const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(2800, t);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.9, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  src.connect(hp).connect(ng).connect(mg);
  src.start(t);

  // Resonant crystalline shard modes (tinkling frequencies)
  const freqs = isLong ? [3200, 4800, 6400, 8100] : [3600, 5200, 7400];
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i] * (0.95 + Math.random() * 0.1);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    const g = ctx.createGain();
    const delay = i * 0.02 + Math.random() * 0.02;
    const shardDur = dur - delay;
    g.gain.setValueAtTime(0.3 / (i + 1), t + delay);
    g.gain.exponentialRampToValueAtTime(0.001, t + delay + shardDur);
    osc.connect(g).connect(mg);
    osc.start(t + delay);
    osc.stop(t + delay + shardDur + 0.01);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CAMERA
// Real camera shutter mechanisms, crisp clicks, and mechanical release sounds.
// ─────────────────────────────────────────────────────────────────────────────
export function playCamera(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (cameraBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);

  if (cameraBuffers.length > 0) {
    const mg = masterGain(ctx, volume);

    while (activeCameraVoices.length >= MAX_CAMERA_VOICES) {
      const oldest = activeCameraVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.03);
          oldest.source.stop(t + 0.035);
        } catch { /* ignore */ }
      }
    }

    const isLongKey = key === "Enter" || key === " " || key === "Space";
    let bufferToPlay: AudioBuffer;

    if (isLongKey && cameraLongBuffer) {
      bufferToPlay = cameraLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * cameraBuffers.length);
      if (cameraBuffers.length > 1 && idx === lastCameraIdx) {
        idx = (idx + 1) % cameraBuffers.length;
      }
      lastCameraIdx = idx;
      bufferToPlay = cameraBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.98 + Math.random() * 0.04;

    const voiceGain = ctx.createGain();
    const vel = 0.94 + Math.random() * 0.12;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeCameraVoices.push(voiceObj);
    source.onended = () => {
      activeCameraVoices = activeCameraVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticCamera(ctx, volume, t);
}

function playSyntheticCamera(ctx: AudioContext, volume: number, t: number) {
  const mg = masterGain(ctx, volume * 0.75);

  // ① Initial mirror slap & curtain release transient (mechanical noise burst)
  const bufLen1 = Math.floor(ctx.sampleRate * 0.025);
  const buf1 = ctx.createBuffer(1, bufLen1, ctx.sampleRate);
  const d1 = buf1.getChannelData(0);
  for (let i = 0; i < bufLen1; i++) d1[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.006));
  const src1 = ctx.createBufferSource();
  src1.buffer = buf1;
  const bp1 = ctx.createBiquadFilter();
  bp1.type = "bandpass";
  bp1.frequency.setValueAtTime(2200, t);
  bp1.Q.setValueAtTime(2.5, t);
  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0.9, t);
  g1.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
  src1.connect(bp1).connect(g1).connect(mg);
  src1.start(t);

  // ② Second mechanical curtain click / mirror return at t + 0.042s
  const t2 = t + 0.042;
  const bufLen2 = Math.floor(ctx.sampleRate * 0.035);
  const buf2 = ctx.createBuffer(1, bufLen2, ctx.sampleRate);
  const d2 = buf2.getChannelData(0);
  for (let i = 0; i < bufLen2; i++) d2[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
  const src2 = ctx.createBufferSource();
  src2.buffer = buf2;
  const bp2 = ctx.createBiquadFilter();
  bp2.type = "bandpass";
  bp2.frequency.setValueAtTime(3100, t2);
  bp2.Q.setValueAtTime(3.0, t2);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.85, t2);
  g2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.035);
  src2.connect(bp2).connect(g2).connect(mg);
  src2.start(t2);

  // ③ Low mechanical body thump
  const thunk = ctx.createOscillator();
  thunk.type = "sine";
  thunk.frequency.setValueAtTime(220, t);
  thunk.frequency.exponentialRampToValueAtTime(60, t + 0.04);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.45, t);
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  thunk.connect(tg).connect(mg);
  thunk.start(t);
  thunk.stop(t + 0.05);
}

// ─────────────────────────────────────────────────────────────────────────────
// DOG BARK
// Genuine dog bark recordings with different pitches, distances, and patterns.
// ─────────────────────────────────────────────────────────────────────────────
export function playBark(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (barkBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);

  if (barkBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.9);

    while (activeBarkVoices.length >= MAX_BARK_VOICES) {
      const oldest = activeBarkVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    let idx = Math.floor(Math.random() * barkBuffers.length);
    if (barkBuffers.length > 1 && idx === lastBarkIdx) {
      idx = (idx + 1) % barkBuffers.length;
    }
    lastBarkIdx = idx;
    const bufferToPlay = barkBuffers[idx];

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.97 + Math.random() * 0.06;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeBarkVoices.push(voiceObj);
    source.onended = () => {
      activeBarkVoices = activeBarkVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticBark(ctx, volume, t);
}

function playSyntheticBark(ctx: AudioContext, volume: number, t: number) {
  const mg = masterGain(ctx, volume * 0.6);
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(450, t);
  osc.frequency.exponentialRampToValueAtTime(180, t + 0.15);

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 600;
  bp.Q.value = 3.0;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.8, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

  osc.connect(bp).connect(g).connect(mg);
  osc.start(t);
  osc.stop(t + 0.22);
}

// ─────────────────────────────────────────────────────────────────────────────
// WATER DROP
// Real individual water droplets hitting surfaces with natural resonance & decay.
// ─────────────────────────────────────────────────────────────────────────────
export function playWaterDrop(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (waterdropBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);

  if (waterdropBuffers.length > 0) {
    const mg = masterGain(ctx, volume);

    while (activeWaterdropVoices.length >= MAX_WATERDROP_VOICES) {
      const oldest = activeWaterdropVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    let idx = Math.floor(Math.random() * waterdropBuffers.length);
    if (waterdropBuffers.length > 1 && idx === lastWaterdropIdx) {
      idx = (idx + 1) % waterdropBuffers.length;
    }
    lastWaterdropIdx = idx;
    const bufferToPlay = waterdropBuffers[idx];

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.97 + Math.random() * 0.06;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeWaterdropVoices.push(voiceObj);
    source.onended = () => {
      activeWaterdropVoices = activeWaterdropVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticWaterDrop(ctx, volume, t);
}

function playSyntheticWaterDrop(ctx: AudioContext, volume: number, t: number) {
  const mg = masterGain(ctx, volume * 0.55);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(1400, t);
  osc.frequency.exponentialRampToValueAtTime(500, t + 0.12);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

  osc.connect(g).connect(mg);
  osc.start(t);
  osc.stop(t + 0.16);
}

// ─────────────────────────────────────────────────────────────────────────────
// CHALKBOARD
// Real chalk writing, taps, and squeaks on blackboard with natural friction.
// ─────────────────────────────────────────────────────────────────────────────
export function playChalkboard(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (chalkboardBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);
  const isLongKey = key === "Enter" || key === " " || key === "Space";

  if (chalkboardBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.9);

    while (activeChalkVoices.length >= MAX_CHALK_VOICES) {
      const oldest = activeChalkVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.03);
          oldest.source.stop(t + 0.035);
        } catch { /* ignore */ }
      }
    }

    let bufferToPlay: AudioBuffer;
    if (isLongKey && chalkboardLongBuffer) {
      bufferToPlay = chalkboardLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * chalkboardBuffers.length);
      if (chalkboardBuffers.length > 1 && idx === lastChalkIdx) {
        idx = (idx + 1) % chalkboardBuffers.length;
      }
      lastChalkIdx = idx;
      bufferToPlay = chalkboardBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.98 + Math.random() * 0.05;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeChalkVoices.push(voiceObj);
    source.onended = () => {
      activeChalkVoices = activeChalkVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticChalk(ctx, volume, key, t);
}

function playSyntheticChalk(ctx: AudioContext, volume: number, key: string, t: number) {
  const mg = masterGain(ctx, volume * 0.45);
  const isLong = key === "Enter" || key === " " || key === "Space";
  const dur = isLong ? 0.35 : 0.18;

  const bufLen = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(rand(2400, 3600), t);
  bp.Q.setValueAtTime(12, t);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  src.connect(bp).connect(g).connect(mg);
  src.start(t);
  src.stop(t + dur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// RUBBER DUCK
// Real rubber duck toy squeaks with playful pitch inflection and squeak-in/out.
// ─────────────────────────────────────────────────────────────────────────────
export function playRubberDuck(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (rubberduckBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);
  const isLongKey = key === "Enter" || key === " " || key === "Space";

  if (rubberduckBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.88);

    while (activeDuckVoices.length >= MAX_DUCK_VOICES) {
      const oldest = activeDuckVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.03);
          oldest.source.stop(t + 0.035);
        } catch { /* ignore */ }
      }
    }

    let bufferToPlay: AudioBuffer;
    if (isLongKey && rubberduckLongBuffer) {
      bufferToPlay = rubberduckLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * rubberduckBuffers.length);
      if (rubberduckBuffers.length > 1 && idx === lastDuckIdx) {
        idx = (idx + 1) % rubberduckBuffers.length;
      }
      lastDuckIdx = idx;
      bufferToPlay = rubberduckBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.97 + Math.random() * 0.06;

    const voiceGain = ctx.createGain();
    const vel = 0.92 + Math.random() * 0.16;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeDuckVoices.push(voiceObj);
    source.onended = () => {
      activeDuckVoices = activeDuckVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticRubberDuck(ctx, volume, key, t);
}

function playSyntheticRubberDuck(ctx: AudioContext, volume: number, key: string, t: number) {
  const mg = masterGain(ctx, volume * 0.7);
  const isLong = key === "Enter" || key === " " || key === "Space";
  const dur = isLong ? 0.38 : 0.24;

  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(750, t);
  osc.frequency.exponentialRampToValueAtTime(1750, t + dur * 0.35);
  osc.frequency.exponentialRampToValueAtTime(1050, t + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.85, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc.connect(g).connect(mg);
  osc.start(t);
  osc.stop(t + dur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// NOTIFICATION
// Short, clean, modern two-tone digital notification chime (0.2–0.5s duration)
// with crisp harmonic clarity and natural acoustic decay.
// ─────────────────────────────────────────────────────────────────────────────
export function playNotification(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (notificationBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);
  const isLongKey = key === "Enter" || key === " " || key === "Space";

  if (notificationBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.90);

    while (activeNotificationVoices.length >= MAX_NOTIFICATION_VOICES) {
      const oldest = activeNotificationVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    let bufferToPlay: AudioBuffer;
    if (isLongKey && notificationLongBuffer) {
      bufferToPlay = notificationLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * notificationBuffers.length);
      if (notificationBuffers.length > 1 && idx === lastNotificationIdx) {
        idx = (idx + 1) % notificationBuffers.length;
      }
      lastNotificationIdx = idx;
      bufferToPlay = notificationBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.99 + Math.random() * 0.02;

    const voiceGain = ctx.createGain();
    const vel = (isLongKey ? 1.0 : 0.94) + Math.random() * 0.08;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeNotificationVoices.push(voiceObj);
    source.onended = () => {
      activeNotificationVoices = activeNotificationVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticNotification(ctx, volume, key, t);
}

function playSyntheticNotification(ctx: AudioContext, volume: number, key: string, t: number) {
  const isLong = key === "Enter" || key === " " || key === "Space";
  const mg = masterGain(ctx, volume * 0.6);

  const osc1 = ctx.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(isLong ? 659.25 : 783.99, t);

  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0.7, t);
  g1.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

  osc1.connect(g1).connect(mg);
  osc1.start(t);
  osc1.stop(t + 0.23);

  const t2 = t + 0.11;
  const osc2 = ctx.createOscillator();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(isLong ? 1046.50 : 1174.66, t2);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.85, t2);
  g2.gain.exponentialRampToValueAtTime(0.001, t2 + (isLong ? 0.38 : 0.24));

  osc2.connect(g2).connect(mg);
  osc2.start(t2);
  osc2.stop(t2 + (isLong ? 0.39 : 0.25));
}

// ─────────────────────────────────────────────────────────────────────────────
// AIR HORN
// Genuine powerful multi-chime air horn blast with sharp attack, rich harmonic
// body, and natural acoustic decay.
// ─────────────────────────────────────────────────────────────────────────────
export function playAirHorn(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (airhornBuffers.length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);
  const isLongKey = key === "Enter" || key === " " || key === "Space";

  if (airhornBuffers.length > 0) {
    const mg = masterGain(ctx, volume * 0.92);

    while (activeHornVoices.length >= MAX_HORN_VOICES) {
      const oldest = activeHornVoices.shift();
      if (oldest) {
        try {
          oldest.gain.gain.cancelScheduledValues(t);
          oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
          oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.035);
          oldest.source.stop(t + 0.04);
        } catch { /* ignore */ }
      }
    }

    let bufferToPlay: AudioBuffer;
    if (isLongKey && airhornLongBuffer) {
      bufferToPlay = airhornLongBuffer;
    } else {
      let idx = Math.floor(Math.random() * airhornBuffers.length);
      if (airhornBuffers.length > 1 && idx === lastHornIdx) {
        idx = (idx + 1) % airhornBuffers.length;
      }
      lastHornIdx = idx;
      bufferToPlay = airhornBuffers[idx];
    }

    const source = ctx.createBufferSource();
    source.buffer = bufferToPlay;
    source.playbackRate.value = 0.98 + Math.random() * 0.04;

    const voiceGain = ctx.createGain();
    const vel = (isLongKey ? 1.05 : 0.94) + Math.random() * 0.10;
    voiceGain.gain.setValueAtTime(vel, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeHornVoices.push(voiceObj);
    source.onended = () => {
      activeHornVoices = activeHornVoices.filter(v => v !== voiceObj);
    };
    return;
  }

  playSyntheticAirHorn(ctx, volume, key, t);
}

function playSyntheticAirHorn(ctx: AudioContext, volume: number, key: string, t: number) {
  const isLong = key === "Enter" || key === " " || key === "Space";
  const dur = isLong ? 0.45 : 0.24;
  const mg = masterGain(ctx, volume * 0.65);

  const osc1 = ctx.createOscillator();
  osc1.type = "sawtooth";
  osc1.frequency.setValueAtTime(311.13, t);

  const osc2 = ctx.createOscillator();
  osc2.type = "sawtooth";
  osc2.frequency.setValueAtTime(392.00, t);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.85, t + 0.015);
  g.gain.setValueAtTime(0.85, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc1.connect(g);
  osc2.connect(g);
  g.connect(mg);

  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + dur + 0.01);
  osc2.stop(t + dur + 0.01);
}

// ─────────────────────────────────────────────────────────────────────────────
// PIANO
// Authentic Yamaha C5 Grand Piano recordings (Alexander Holm) mapped across
// octaves with natural acoustic decay, dynamic velocity, polyphony and preview.
// ─────────────────────────────────────────────────────────────────────────────

const PIANO_KEY_MAP: Record<string, number> = {
  // Lower octave (bottom row)
  z: 48, x: 50, c: 52, v: 53, b: 55, n: 57, m: 59, ",": 60, ".": 62, "/": 64,
  // Middle octave (home row standard musical typing)
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68,
  h: 69, u: 70, j: 71, k: 72, o: 73, l: 74, p: 75, ";": 76, "'": 77,
  // Upper row / numbers
  q: 60, r: 65, i: 72, "[": 77, "]": 79,
  "1": 72, "2": 74, "3": 76, "4": 77, "5": 79, "6": 81, "7": 83, "8": 84, "9": 86, "0": 88,
  // Control keys
  backspace: 55, tab: 72,
};

const PIANO_ANCHORS = [
  { note: "C3", midi: 48 },
  { note: "Ds3", midi: 51 },
  { note: "Fs3", midi: 54 },
  { note: "A3", midi: 57 },
  { note: "C4", midi: 60 },
  { note: "Ds4", midi: 63 },
  { note: "Fs4", midi: 66 },
  { note: "A4", midi: 69 },
  { note: "C5", midi: 72 },
  { note: "Ds5", midi: 75 },
  { note: "Fs5", midi: 78 },
  { note: "A5", midi: 81 },
  { note: "C6", midi: 84 },
] as const;

function playPianoNote(
  ctx: AudioContext,
  targetMidi: number,
  volume: number,
  startTime: number,
  durationSec: number = 1.4,
  velocity: number = 1.0
) {
  const mg = masterGain(ctx, volume * 0.90);

  // Manage polyphony (up to 10 voices so chords ring naturally)
  while (activePianoVoices.length >= MAX_PIANO_VOICES) {
    const oldest = activePianoVoices.shift();
    if (oldest) {
      try {
        oldest.gain.gain.cancelScheduledValues(startTime);
        oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, startTime);
        oldest.gain.gain.linearRampToValueAtTime(0.001, startTime + 0.04);
        oldest.source.stop(startTime + 0.045);
      } catch { /* ignore */ }
    }
  }

  // Find closest anchor note
  let closest: (typeof PIANO_ANCHORS)[number] = PIANO_ANCHORS[0];
  let minDiff = Math.abs(targetMidi - closest.midi);
  for (let i = 1; i < PIANO_ANCHORS.length; i++) {
    const diff = Math.abs(targetMidi - PIANO_ANCHORS[i].midi);
    if (diff < minDiff) {
      minDiff = diff;
      closest = PIANO_ANCHORS[i];
    }
  }

  const semitones = targetMidi - closest.midi;
  const rate = Math.pow(2, semitones / 12);
  const buffer = pianoBuffers[closest.note];

  if (buffer) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;

    const voiceGain = ctx.createGain();
    const vel = velocity * (0.92 + Math.random() * 0.12);
    voiceGain.gain.setValueAtTime(vel, startTime);

    source.connect(voiceGain);
    voiceGain.connect(mg);
    source.start(startTime);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime };
    activePianoVoices.push(voiceObj);
    source.onended = () => {
      activePianoVoices = activePianoVoices.filter(v => v !== voiceObj);
    };
  } else {
    playSyntheticPianoNote(ctx, volume * velocity, targetMidi, startTime);
  }
}

export function playPiano(ctx: AudioContext, volume: number, muted: boolean, key: string = "") {
  if (muted) return;
  if (Object.keys(pianoBuffers).length === 0 && !isPreloading) preloadRecordedSamples(ctx);

  const t = now(ctx);

  // 1. PREVIEW: Play a short, realistic piano demonstration arpeggio & chord
  if (!key || key.trim() === "") {
    const arpeggio = [
      { midi: 60, time: 0.00, vel: 0.85 }, // C4
      { midi: 64, time: 0.11, vel: 0.88 }, // E4
      { midi: 67, time: 0.22, vel: 0.90 }, // G4
      { midi: 72, time: 0.33, vel: 0.92 }, // C5
      { midi: 76, time: 0.44, vel: 0.95 }, // E5
      // Resolving warm chord:
      { midi: 48, time: 0.60, vel: 0.95 }, // C3 (bass root)
      { midi: 55, time: 0.60, vel: 0.88 }, // G3
      { midi: 64, time: 0.60, vel: 0.92 }, // E4
      { midi: 72, time: 0.60, vel: 0.94 }, // C5
    ];
    for (const note of arpeggio) {
      playPianoNote(ctx, note.midi, volume, t + note.time, 1.4, note.vel);
    }
    return;
  }

  // 2. SPACE KEY: Deep, rich resonant tonic bass chord
  if (key === " " || key === "Space") {
    playPianoNote(ctx, 48, volume, t, 1.5, 0.96); // C3
    playPianoNote(ctx, 55, volume, t, 1.5, 0.88); // G3
    playPianoNote(ctx, 60, volume, t, 1.5, 0.90); // C4
    return;
  }

  // 3. ENTER KEY: Sparkling C-major triad
  if (key === "Enter") {
    playPianoNote(ctx, 60, volume, t, 1.5, 0.95); // C4
    playPianoNote(ctx, 64, volume, t, 1.5, 0.90); // E4
    playPianoNote(ctx, 67, volume, t, 1.5, 0.92); // G4
    playPianoNote(ctx, 72, volume, t, 1.5, 0.98); // C5
    return;
  }

  // 4. ALPHANUMERIC & KEYBOARD KEYS:
  const lowerKey = key.toLowerCase();
  let targetMidi: number;
  if (PIANO_KEY_MAP[lowerKey] !== undefined) {
    targetMidi = PIANO_KEY_MAP[lowerKey];
  } else {
    // Diatonic fallback: C4 - D4 - E4 - F4 - G4 - A4 - B4 - C5 based on char code
    const DIATONIC_SCALE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
    const idx = Math.abs(key.charCodeAt(0)) % DIATONIC_SCALE.length;
    targetMidi = DIATONIC_SCALE[idx];
  }

  playPianoNote(ctx, targetMidi, volume, t, 1.4, 1.0);
}

function playSyntheticPianoNote(ctx: AudioContext, volume: number, midi: number, t: number) {
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  const mg = masterGain(ctx, volume * 0.7);

  const osc1 = ctx.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(freq, t);

  const osc2 = ctx.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(freq * 2, t);

  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0.85, t);
  g1.gain.exponentialRampToValueAtTime(0.001, t + 0.8);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.35, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

  osc1.connect(g1).connect(mg);
  osc2.connect(g2).connect(mg);

  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + 0.85);
  osc2.stop(t + 0.30);
}

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM AUDIO
// User-uploaded audio playback (WAV, MP3, OGG) with voice management,
// rapid keypress polyphony, volume/mute handling, and clean node cleanup.
// ─────────────────────────────────────────────────────────────────────────────
let activeCustomVoices: ActiveVoice[] = [];
const MAX_CUSTOM_VOICES = 12;

export function playCustom(
  ctx: AudioContext,
  buffer: AudioBuffer,
  volume: number,
  muted: boolean,
  key: string = ""
) {
  if (muted || volume <= 0 || !buffer) return;

  const t = now(ctx);
  const mg = masterGain(ctx, volume);

  // Manage voice limit to avoid audio overload on rapid typing
  while (activeCustomVoices.length >= MAX_CUSTOM_VOICES) {
    const oldest = activeCustomVoices.shift();
    if (oldest) {
      try {
        oldest.gain.gain.cancelScheduledValues(t);
        oldest.gain.gain.setValueAtTime(oldest.gain.gain.value, t);
        oldest.gain.gain.linearRampToValueAtTime(0.001, t + 0.025);
        oldest.source.stop(t + 0.03);
      } catch { /* ignore */ }
    }
  }

  try {
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(1.0, t);

    source.connect(voiceGain);
    voiceGain.connect(mg);

    source.start(t);

    const voiceObj: ActiveVoice = { source, gain: voiceGain, startTime: t };
    activeCustomVoices.push(voiceObj);

    source.onended = () => {
      activeCustomVoices = activeCustomVoices.filter(v => v !== voiceObj);
      try {
        source.disconnect();
        voiceGain.disconnect();
      } catch { /* ignore */ }
    };
  } catch (err) {
    console.error("Custom sound playback error:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Legacy buffer helpers (kept for backward compatibility with playAudioBuffer
// calls that may still exist elsewhere in the codebase)
// ─────────────────────────────────────────────────────────────────────────────
export function createOscillatorBuffer(
  audioCtx: AudioContext,
  frequency: number,
  type: OscillatorType = "sine",
  durationSec: number = 0.2,
  gainValue: number = 0.5
): AudioBuffer {
  const sampleRate = audioCtx.sampleRate;
  const frameCount = sampleRate * durationSec;
  const buffer = audioCtx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    const time = i / sampleRate;
    const angle = 2 * Math.PI * frequency * time;
    switch (type) {
      case "sine":      data[i] = Math.sin(angle); break;
      case "square":    data[i] = Math.sign(Math.sin(angle)); break;
      case "sawtooth":  data[i] = 2 * (time * frequency - Math.floor(0.5 + time * frequency)); break;
      case "triangle":  data[i] = Math.abs(2 * (time * frequency - Math.floor(time * frequency + 0.5))) * 2 - 1; break;
      default:          data[i] = Math.sin(angle);
    }
  }
  return buffer;
}

export function playAudioBuffer(
  audioCtx: AudioContext,
  buffer: AudioBuffer,
  volume: number,
  muted: boolean
) {
  if (muted) return;
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const gain = audioCtx.createGain();
  gain.gain.value = clamp(volume, 0, 1);
  source.connect(gain).connect(audioCtx.destination);
  source.start();
}
