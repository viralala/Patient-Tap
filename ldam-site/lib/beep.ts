/** Browser beeps (Web Audio), so the page gives audible feedback even without the board's buzzer. */

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const C =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  ctx ??= new C();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const secs = (ms: number) => ms / 1000;

/** Play a pattern of beep lengths in ms, with a short gap between them. */
function playPattern(lengths: number[], freq: number): void {
  if (!enabled) return;
  const a = audio();
  if (!a) return;
  const gap = 0.09;
  let t0 = a.currentTime;
  for (const ms of lengths) {
    const len = secs(ms);
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.15, t0 + 0.01);
    gain.gain.setValueAtTime(0.15, t0 + len - 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    osc.connect(gain).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + len + 0.02);
    t0 += len + gap;
  }
}

/** The patterns the Uno's buzzer plays for card problems (see the sketch header). */
export const ALARM_PATTERNS: Record<"wrong" | "corrupt" | "locked" | "memory" | "warn", number[]> = {
  wrong: [80, 80, 80], // incorrect card
  corrupt: [400, 80, 80], // damaged data on the card
  locked: [400, 400], // restricted card
  memory: [80, 400, 80], // storage problem: does not fit, write or verify failed
  warn: [200, 200], // card is not blank
};

export function playAlarm(kind: keyof typeof ALARM_PATTERNS): void {
  playPattern(ALARM_PATTERNS[kind], 1100);
}

/** Play `times` short beeps. Needs a prior click on the page (browser rule), which Connect or any button gives. */
export function playBeep(times = 1, freq = 2000, ms = 120): void {
  if (!enabled) return;
  const a = audio();
  if (!a) return;
  const gap = 0.07;
  for (let i = 0; i < times; i++) {
    const t0 = a.currentTime + i * (ms / 1000 + gap);
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.15, t0 + 0.01);
    gain.gain.setValueAtTime(0.15, t0 + ms / 1000 - 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    osc.connect(gain).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + ms / 1000 + 0.02);
  }
}
