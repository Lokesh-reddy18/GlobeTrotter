// name: [wave type, start Hz, end Hz, seconds, volume]
const SOUNDS = {
  bow: ['triangle', 520, 120, 0.12, 0.12],
  hit: ['square', 220, 60, 0.09, 0.1],
  hurt: ['sawtooth', 160, 50, 0.3, 0.22],
  fireball: ['sawtooth', 90, 420, 0.45, 0.12],
  blast: ['square', 110, 30, 0.4, 0.2],
  roar: ['sawtooth', 110, 40, 1.4, 0.25],
  shard: ['sine', 440, 1760, 1.6, 0.2],
  win: ['triangle', 392, 784, 1.2, 0.22],
  lose: ['triangle', 300, 70, 1.2, 0.22],
  swing: ['sine', 700, 180, 0.14, 0.14],
  block: ['square', 900, 500, 0.08, 0.1],
  pick: ['sine', 600, 900, 0.1, 0.14],
  alert: ['square', 320, 640, 0.16, 0.08],
  crack: ['sawtooth', 240, 40, 0.3, 0.18],
};

// Filtered noise under the tone gives blows their thud: [cutoff Hz, seconds, volume].
const THUDS = {
  hit: [900, 0.12, 0.5],
  hurt: [500, 0.22, 0.6],
  block: [3000, 0.08, 0.35],
  blast: [350, 0.6, 0.8],
  swing: [1800, 0.16, 0.18],
  crack: [2400, 0.25, 0.4],
};

export function createAudio() {
  let context = null;
  let muted = false;
  let noise = null;

  function thud([cutoff, seconds, volume]) {
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + seconds);
  }

  return {
    // Browsers only allow audio to begin from a click or tap.
    unlock() {
      context ??= new AudioContext();
      context.resume();
    },
    toggle: () => (muted = !muted),
    play(name) {
      if (!context || muted) return;
      const [type, from, to, seconds, volume] = SOUNDS[name];
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, now);
      oscillator.frequency.exponentialRampToValueAtTime(to, now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + seconds);
      if (THUDS[name]) thud(THUDS[name]);
    },
  };
}
