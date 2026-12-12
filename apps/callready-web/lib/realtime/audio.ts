export function playDispatchTone() {
  const context = new AudioContext();
  const now = context.currentTime;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.connect(context.destination);
  tone(context, gain, 880, now, 0.16);
  tone(context, gain, 660, now + 0.18, 0.22);
  window.setTimeout(() => void context.close(), 700);
}

function tone(
  context: AudioContext,
  gain: GainNode,
  frequency: number,
  when: number,
  duration: number,
) {
  const oscillator = context.createOscillator();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  oscillator.connect(gain);
  gain.gain.exponentialRampToValueAtTime(0.04, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  oscillator.start(when);
  oscillator.stop(when + duration);
}
