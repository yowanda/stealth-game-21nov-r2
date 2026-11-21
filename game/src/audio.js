// audio.js — all sound is synthesized with WebAudio: no audio files.
export function makeAudio() {
  let ctx = null;
  let muted = false;
  let stepCount = 0;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    // Soft footstep tick; volume scales with how close the walker is.
    footstep(distance01) {
      stepCount++;
      noiseBurst(0.05, 0.10 * distance01, 900);
    },
    guardStep(distance01) {
      noiseBurst(0.06, 0.16 * distance01, 500);
    },
    throwPebble() { noiseBurst(0.08, 0.12, 2400); },
    pebbleLand() { tone(1900, 0.07, "sine", 0.14, 0, 900); noiseBurst(0.06, 0.12, 1800); },
    pickup() { tone(880, 0.1, "sine", 0.16); tone(1318, 0.14, "sine", 0.16, 0.08); },
    spotted() {
      tone(220, 0.16, "sawtooth", 0.14, 0, 440);
      tone(440, 0.2, "sawtooth", 0.12, 0.14, 660);
    },
    caught() {
      tone(330, 0.18, "square", 0.12, 0, 165);
      tone(165, 0.4, "square", 0.12, 0.16, 82);
    },
    levelClear() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.16, i * 0.11));
    },
    win() {
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.3, "triangle", 0.16, i * 0.13));
    },
    click() { tone(660, 0.05, "sine", 0.1); },
  };
}
