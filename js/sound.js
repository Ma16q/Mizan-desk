// Every sound is synthesised, so there is nothing to download and nothing to load late.
let context;

function play(draw) {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") context.resume();
    draw(context, context.currentTime + 0.01);
  } catch {
    // No audio device or autoplay blocked: the screen already says everything the sound does.
  }
}

function tone(c, { at, freq, to = freq, peak, decay, type = "sine" }) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, at + decay);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + decay + 0.02);
}

// Struck metal rings at uneven multiples, and the high ones die first.
const PARTIALS = [[1, 0.06, 0.8], [2.76, 0.035, 0.42], [5.4, 0.018, 0.22], [8.93, 0.008, 0.12]];

/** A weight meets the pan. Heavier weights ring lower. */
export const clink = (weight) =>
  play((c, at) => PARTIALS.forEach(([ratio, peak, decay]) => tone(c, { at, freq: (1250 - weight * 190) * ratio, peak, decay })));

/** The seal comes down. */
export const stamp = () =>
  play((c, at) => {
    tone(c, { at, freq: 150, to: 46, peak: 0.32, decay: 0.2 });
    PARTIALS.forEach(([ratio, peak, decay]) => tone(c, { at: at + 0.02, freq: 420 * ratio, peak: peak * 0.6, decay: decay * 1.5 }));
  });

/** A focus session ends. */
export const chime = () =>
  play((c, at) => [440, 554.37, 659.25].forEach((freq, i) => tone(c, { at: at + i * 0.16, freq, peak: 0.08, decay: 0.6 })));
