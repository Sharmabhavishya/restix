// Two tiny sounds, made in the browser (no files): a soft tap and a two-note "done".
// Only ever played straight after the person's own tap, quietly, and switched off for good with one
// tap (components/sound-toggle.tsx). A phone on silent stays silent where the browser allows it.
const KEY = "restix:sound";
let ctx: AudioContext | null = null;
let unlockBound = false;
const listeners = new Set<() => void>();

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

function unlock() {
  if (!soundOn() || typeof AudioContext === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { /* ignore */ }
}

function bindUnlock() {
  if (unlockBound || typeof window === "undefined" || typeof AudioContext === "undefined") return;
  unlockBound = true;
  const onGesture = () => {
    window.removeEventListener("pointerdown", onGesture);
    window.removeEventListener("keydown", onGesture);
    unlockBound = false;
    unlock();
  };
  window.addEventListener("pointerdown", onGesture, { passive: true, once: true });
  window.addEventListener("keydown", onGesture, { passive: true, once: true });
}

if (typeof window !== "undefined" && soundOn()) {
  bindUnlock();
}

export function setSound(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode: lasts for this page */ }
  if (on) {
    unlock();
    if (!ctx) bindUnlock();
  } else if (ctx && ctx.state === "running") {
    void ctx.suspend();
  }
  for (const l of listeners) l();
}
export function onSoundChange(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

function audio(): AudioContext | null {
  if (!soundOn() || typeof AudioContext === "undefined") return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch { return null; }
}

function note(ac: AudioContext, from: number, to: number, start: number, length: number, gain: number, type: OscillatorType) {
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const vol = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + length);
  vol.gain.linearRampToValueAtTime(0, t + length + 0.01);
  osc.connect(vol).connect(ac.destination);
  osc.onended = () => { osc.disconnect(); vol.disconnect(); };
  osc.start(t);
  osc.stop(t + length + 0.015);
}

/** A soft tap under the finger. */
export function playTap() {
  const ac = audio();
  if (ac) note(ac, 420, 300, 0, 0.06, 0.05, "sine");
}
/** Something worked. */
export function playDone() {
  const ac = audio();
  if (!ac) return;
  note(ac, 659, 659, 0, 0.16, 0.07, "sine");
  note(ac, 988, 988, 0.11, 0.34, 0.08, "sine");
}
/** A short buzz on phones that support it, tied to the same switch. */
export function buzz(ms: number) {
  if (soundOn()) navigator.vibrate?.(ms);
}
/** Something's missing: two low notes, softer than the good one. */
export function playNope() {
  const ac = audio();
  if (!ac) return;
  note(ac, 220, 196, 0, 0.11, 0.06, "sine");
  note(ac, 185, 165, 0.1, 0.16, 0.06, "sine");
}
