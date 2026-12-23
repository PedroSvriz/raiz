import type { Settings } from '../store/state';

let audio: AudioContext | undefined;

/** Vibración corta y, si se activó, dos notas. */
export function celebrate({ sound, vibration }: Settings): void {
  if (vibration) navigator.vibrate?.(35);
  if (!sound) return;
  audio ??= new AudioContext();
  const t = audio.currentTime;
  for (const [i, hz] of [523, 784].entries()) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.12, t + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.18);
    osc.connect(gain).connect(audio.destination);
    osc.start(t + i * 0.09);
    osc.stop(t + i * 0.09 + 0.2);
  }
}
