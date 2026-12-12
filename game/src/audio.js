// Procedural WebAudio: soft footsteps, shard chimes, gate rumble and a low vault drone.
// No audio files, no network — every sound is synthesized on first user gesture.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let droneNodes = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startDrone();
    return true;
  }

  function startDrone() {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    gain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(master);
    osc.start(); lfo.start();
    droneNodes = { osc, gain, lfo };
  }

  function tone(freq, duration, type = 'sine', volume = 0.2, delay = 0, slideTo = null) {
    if (!ensure()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    step(sprinting) { tone(sprinting ? 130 : 105, 0.07, 'triangle', 0.05, 0, 70); },
    shard(count) {
      const base = 523 * Math.pow(1.122, count);
      tone(base, 0.35, 'sine', 0.22);
      tone(base * 1.5, 0.45, 'sine', 0.16, 0.07);
      tone(base * 2, 0.55, 'triangle', 0.10, 0.14);
    },
    gateOpen() {
      tone(82, 1.1, 'sawtooth', 0.10, 0, 55);
      tone(164, 0.9, 'triangle', 0.14, 0.1, 220);
      tone(659, 0.7, 'sine', 0.16, 0.35);
      tone(988, 0.9, 'sine', 0.14, 0.5);
    },
    hurt() { tone(220, 0.28, 'square', 0.12, 0, 110); },
    wardenNear() { tone(880, 0.16, 'sine', 0.045, 0, 830); },
    click() { tone(740, 0.06, 'triangle', 0.08); },
    escaped() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.6, 'triangle', 0.18, i * 0.13));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.7, 'sine', 0.16, i * 0.18));
    },
  };
}
