// All sounds are synthesised on the spot, so the game ships no audio files.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});

  SS.createAudio = function () {
    let ctx = null;
    let noise = null;
    let muted = false;
    const last = {};

    function ready(name, gap) {
      if (muted || !ctx || ctx.state !== 'running') return false;
      if (ctx.currentTime - (last[name] ?? -1) < gap) return false;
      last[name] = ctx.currentTime;
      return true;
    }

    function play(source, volume, length, delay = 0) {
      const at = ctx.currentTime + delay;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      source.connect(gain).connect(ctx.destination);
      source.start(at);
      source.stop(at + length);
    }

    function tone(type, from, to, volume, length, delay = 0) {
      const at = ctx.currentTime + delay;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(from, at);
      o.frequency.exponentialRampToValueAtTime(to, at + length);
      play(o, volume, length, delay);
    }

    function hiss(volume, length, speed) {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      s.playbackRate.value = speed;
      play(s, volume, length);
    }

    const tune = (notes, type, step) => notes.forEach((f, i) => tone(type, f, f, 0.14, step * 1.8, i * step));

    return {
      unlock() {
        const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!ctx && Ctor) {
          ctx = new Ctor();
          noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
          const data = noise.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        if (ctx && ctx.state !== 'running') ctx.resume();
      },
      suspend() { if (ctx) ctx.suspend(); },
      setMuted(value) { muted = value; },
      on(fx) {
        if (fx.type === 'throw' && ready('throw', 0.1)) hiss(0.035, 0.09, 0.55 + fx.ball * 0.05);
        if (fx.type === 'kill' && ready('kill', 0.05)) tone('triangle', 200, 60, 0.14, 0.11);
        if (fx.type === 'boom' && ready('boom', 0.12)) hiss(0.14, 0.25, 0.35);
        if (fx.type === 'hurt' && ready('hurt', 0.1)) tone('square', 180, 60, 0.08, 0.16);
        if (fx.type === 'gate' && ready('gate', 0)) tune(fx.good ? [520, 780] : [300, 200], 'square', 0.07);
        if (fx.type === 'card' && ready('card', 0.06)) tone('triangle', 620, 940, 0.09, 0.1);
        if (fx.type === 'ball' && ready('ball', 0)) tune([440, 660, 880], 'triangle', 0.07);
        if (fx.type === 'whistle' && ready('whistle', 0)) for (const d of [0, 0.16]) tone('square', 2300, 2150, 0.05, 0.14, d);
        if (fx.type === 'boss' && ready('boss', 0)) tune([110, 104, 98], 'sawtooth', 0.22);
        if (fx.type === 'won' && ready('won', 0)) tune([523, 659, 784, 1047], 'triangle', 0.12);
        if (fx.type === 'lost' && ready('lost', 0)) tune([330, 262, 196], 'triangle', 0.18);
      },
    };
  };
})();
