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
