// Studio sound engine: procedural music tracks + game-show sound effects (Web Audio API).
// Optional: drop real audio files into web/audio/ and list them in web/audio/custom.json
// e.g. {"music":{"lobby":"lobby.mp3"},"sfx":{"correct":"correct.mp3"}} to override the synths.
const Sound = (() => {
  let ctx, master, comp, musicBus, musicDuck, sfxBus, reverbIn, noiseBuf;
  let musicVol = 0.6, sfxVol = 0.8;
  let custom = { music: {}, sfx: {} };
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    // "playback" asks for a bigger output buffer: far fewer dropouts on slow TV chips
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4;
    comp.attack.value = 0.005; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
    musicDuck = ctx.createGain(); musicDuck.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.55; musicBus.connect(musicDuck);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
    // live reverb: a cheap filtered echo (the real convolver reverb is only used when pre-rendering)
    reverbIn = ctx.createGain(); reverbIn.gain.value = 0.32;
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.11;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    reverbIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    fetch('../audio/custom.json').then(r => r.ok ? r.json() : null).then(j => { if (j) custom = Object.assign({ music: {}, sfx: {} }, j); }).catch(() => {});
    setTimeout(prerenderAll, 200);
  }

  // ---------------------------------------------------------------- offline pre-rendering
  // Slow TV chips can't synthesise music live without dropouts, so every music loop and every heavy
  // effect is rendered once (OfflineAudioContext) and then played back as a plain sample: almost no CPU.
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const RATE = 32000;
  let offIR = null, queue = Promise.resolve();
  function offlineIR() {
    if (offIR) return offIR;
    const len = Math.floor(RATE * 1.8);
    offIR = new OAC(2, 1, RATE).createBuffer(2, len, RATE);
    for (let ch = 0; ch < 2; ch++) { const d = offIR.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    return offIR;
  }
  // Run fn(out) against an offline context (temporarily swapping the globals the instruments use).
  function renderOffline(seconds, fn) {
    const job = () => {
      const t0 = performance.now();
      const off = new OAC(2, Math.ceil(seconds * RATE), RATE);
      const out = off.createGain(); out.connect(off.destination);
      const conv = off.createConvolver(); conv.buffer = offlineIR(); conv.connect(off.destination);
      const rin = off.createGain(); rin.gain.value = 0.32; rin.connect(conv);
      const saved = [ctx, reverbIn, sfxBus];
      ctx = off; reverbIn = rin; sfxBus = out;
      try { fn(out); } finally { [ctx, reverbIn, sfxBus] = saved; }
      return new Promise((res, rej) => {
        const done = b => { console.log(`rendered ${seconds.toFixed(1)}s audio in ${Math.round(performance.now() - t0)}ms`); res(b); };
        off.oncomplete = e => done(e.renderedBuffer);
        const p = off.startRendering(); if (p && p.then) p.then(done, rej);
      });
    };
    const p = queue.then(job);
    queue = p.catch(() => {}).then(() => new Promise(r => setTimeout(r, 30))); // one at a time
    return p;
  }
  function toLiveBuffer(src, frames) {
    const b = ctx.createBuffer(2, Math.max(1, frames), RATE);
    for (let ch = 0; ch < 2; ch++) b.getChannelData(ch).set(src.getChannelData(ch).subarray(0, frames));
    return b;
  }
  // Rendered audio is kept in IndexedDB (16-bit), so the TV only renders once (until the synth code changes).
  let DBP = null, VER = '';
  function db() {
    if (DBP) return DBP;
    DBP = new Promise(res => {
      try {
        const r = indexedDB.open('qnl-audio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('b');
        r.onsuccess = () => res(r.result); r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return DBP;
  }
  function version() {
    if (VER) return VER;
    const src = JSON.stringify(TRACKS) + Object.values(I).join('') + Object.values(FX).join('') + offlineIR.toString() + RATE;
    let h = 2166136261; for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (VER = (h >>> 0).toString(36));
  }
  function dbGet(k) {
    return db().then(d => d && new Promise(res => {
      try { const q = d.transaction('b').objectStore('b').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); }
    }));
  }
  function dbPut(k, v) { db().then(d => { if (d) try { d.transaction('b', 'readwrite').objectStore('b').put(v, k); } catch (e) { } }); }
  function cleanOld() { // drop renders made by older versions of the synth
    db().then(d => { if (!d) return; try { const st = d.transaction('b', 'readwrite').objectStore('b'); const q = st.getAllKeys(); q.onsuccess = () => q.result.forEach(k => { if (!String(k).startsWith(version() + ':')) st.delete(k); }); } catch (e) { } });
  }
  function pack(buf, frames) {
    const a = buf.getChannelData(0), b = buf.getChannelData(1);
    let peak = 1e-6; for (let i = 0; i < frames; i++) { const x = Math.abs(a[i]), y = Math.abs(b[i]); if (x > peak) peak = x; if (y > peak) peak = y; }
    const k = 32767 / peak, l = new Int16Array(frames), r = new Int16Array(frames);
    for (let i = 0; i < frames; i++) { l[i] = Math.round(a[i] * k); r[i] = Math.round(b[i] * k); }
    return { frames, scale: peak / 32767, l, r };
  }
  function unpack(o) {
    const b = ctx.createBuffer(2, Math.max(1, o.frames), RATE);
    [o.l, o.r].forEach((src, ch) => { const d = b.getChannelData(ch); for (let i = 0; i < o.frames; i++) d[i] = src[i] * o.scale; });
    return b;
  }
  // make() → Promise<{buf, frames}> rendered offline
  function cached(key, make) {
    const k = version() + ':' + key;
    return dbGet(k).then(hit => {
      if (hit && hit.l) return unpack(hit);
      return make().then(({ buf, frames }) => { dbPut(k, pack(buf, frames)); return toLiveBuffer(buf, frames); });
    });
  }
  const music = {}, musicJobs = {};
  function renderTrack(name) {
    if (music[name]) return Promise.resolve(music[name]);
    if (musicJobs[name]) return musicJobs[name];
    const tr = TRACKS[name];
    if (!tr || !OAC) return Promise.resolve(null);
    const spb = 60 / tr.bpm / 4, steps = 16 * Math.max(4, tr.chords.length), loop = steps * spb, tail = 2.5;
    musicJobs[name] = cached('m:' + name, () => renderOffline(loop + tail, out => {
      for (let st = 0; st < steps; st++) schedule(tr, st, st * spb, spb, out);
    }).then(buf => {
      // fold the tail back onto the start so the loop is seamless
      const L = Math.round(loop * RATE);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = L; i < d.length; i++) d[i - L] += d[i]; }
      return { buf, frames: L };
    })).then(b => (music[name] = b)).catch(e => { console.warn('render music', name, e); return null; });
    return musicJobs[name];
  }
  const HEAVY = { opening: 15.5, correct: 3.4, wrong: 1.2, reveal: 2.4, stinger: 2.6, fanfare: 3.4, sadTrombone: 2.8, cash: 1.4, freeze: 1.6,
    shield: 1.8, timeUp: 1.4, whoosh: 1.1, drumroll: d => (d || 2) + 2.2, applause: d => (d || 2.5) + 1.2 };
  const fxBufs = {}, fxJobs = {};
  function renderFx(name, args) {
    const key = name + JSON.stringify(args);
    if (fxBufs[key] || fxJobs[key] || !OAC) return;
    const len = typeof HEAVY[name] === 'function' ? HEAVY[name](...args) : HEAVY[name];
    fxJobs[key] = cached('f:' + key, () => renderOffline(len, () => FX[name](...args)).then(buf => {
      // trim trailing silence to save memory
      let end = buf.length; const a = buf.getChannelData(0), b = buf.getChannelData(1);
      while (end > 1 && Math.abs(a[end - 1]) < 1e-4 && Math.abs(b[end - 1]) < 1e-4) end--;
      return { buf, frames: end };
    })).then(b => { fxBufs[key] = b; }).catch(e => console.warn('render fx', name, e));
  }
  function prerenderAll() {
    cleanOld();
    renderFx('opening', []); renderTrack('showtime');
    ['welcome', 'menu'].forEach(renderTrack);
    [['correct', []], ['wrong', []], ['reveal', []], ['stinger', []], ['whoosh', []], ['cash', []], ['fanfare', []],
     ['drumroll', [1.2]], ['drumroll', [2]], ['drumroll', [1.5]], ['drumroll', [1.6]], ['drumroll', [1]], ['drumroll', [2.6]],
     ['applause', [2.5, 1]], ['applause', [4, 1.2]], ['applause', [2, 0.8]], ['shield', []], ['sadTrombone', []], ['timeUp', []], ['freeze', []]]
      .forEach(([n, a]) => renderFx(n, a));
    ['calm1', 'calm2', 'calm3', 'calm4', 'think', 'lobby2', 'lobby3', 'lobby4', 'wheel', 'tension', 'lightning', 'final', 'victory'].forEach(renderTrack);
  }
  function playBuffer(buf, dest) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(dest); s.start(); return s; }
  const now = () => ctx.currentTime;

  function setVolumes(m, s) {
    musicVol = m; sfxVol = s;
    if (!ctx) return;
    musicBus.gain.setTargetAtTime(m * 0.55, now(), 0.1);
    sfxBus.gain.setTargetAtTime(s, now(), 0.1);
    if (fileMusic) fileMusic.volume = Math.min(1, m * 0.8);
  }
  function duck(on) {
    if (!ctx) return;
    musicDuck.gain.setTargetAtTime(on ? 0.35 : 1, now(), on ? 0.08 : 0.4);
    if (fileMusic) fileMusic.volume = Math.min(1, musicVol * 0.8 * (on ? 0.4 : 1));
  }

  // ---------------------------------------------------------------- voices
  function env(g, t, a, peak, d, sus, r, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + d);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sus), end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + r);
  }
  function osc(type, freq, t, stop, dest, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(stop); return o;
  }
  function noise(t, dur, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    s.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur); return s;
  }
  function filt(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function gn(v = 1) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function panner(p) { if (!ctx.createStereoPanner) return gn(); const s = ctx.createStereoPanner(); s.pan.value = p; return s; }

  const I = {
    strings(t, notes, dur, out, v = 0.07, att = 0.4) {
      const g = gn(); const f = filt('lowpass', 2200, 0.7); f.connect(g); g.connect(out); g.connect(reverbIn);
      notes.forEach((m, i) => { osc('sawtooth', N(m), t, t + dur + 1, f, -9 + i * 6); osc('sawtooth', N(m), t, t + dur + 1, f, 8 - i * 5); });
      env(g, t, att, v, 0.4, 0.85, 0.8, t + dur);
    },
    timp(t, m, out, v = 0.6) {
      const g = gn(); g.connect(out); g.connect(reverbIn);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(N(m) * 1.5, t); o.frequency.exponentialRampToValueAtTime(N(m), t + 0.08);
      o.connect(g); o.start(t); o.stop(t + 1.3);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      const c = gn(); const f = filt('lowpass', 900); f.connect(c); c.connect(out);
      noise(t, 0.08, f); c.gain.setValueAtTime(0.3 * v, t); c.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    },
    kick(t, out, v = 1) {
      const g = gn(); g.connect(out);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      o.connect(g); o.start(t); o.stop(t + 0.45);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      const c = gn(); c.connect(out); const f = filt('highpass', 3000); f.connect(c);
      noise(t, 0.02, f); c.gain.setValueAtTime(0.25 * v, t); c.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    },
    snare(t, out, v = 0.6) {
      const g = gn(); const f = filt('bandpass', 1900, 0.7); f.connect(g); g.connect(out);
      noise(t, 0.25, f); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      const g2 = gn(); g2.connect(out); osc('triangle', 185, t, t + 0.12, g2);
      g2.gain.setValueAtTime(v * 0.7, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      const r = gn(0.25 * v); g.connect(r); r.connect(reverbIn);
    },
    clap(t, out, v = 0.5) {
      const g = gn(); const f = filt('bandpass', 1300, 1.2); f.connect(g); g.connect(out); g.connect(reverbIn);
      noise(t, 0.3, f);
      g.gain.setValueAtTime(0.0001, t);
      [0, 0.011, 0.022].forEach(d => { g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.009); });
      g.gain.setValueAtTime(v * 0.8, t + 0.031); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    },
    hat(t, out, v = 0.18, open = false) {
      const g = gn(); const f = filt('highpass', 7500); f.connect(g); g.connect(out);
      const d = open ? 0.28 : 0.045;
      noise(t, d + 0.02, f); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    },
    crash(t, out, v = 0.35) {
      const g = gn(); const f = filt('highpass', 4500); f.connect(g); g.connect(out); g.connect(reverbIn);
      noise(t, 2.2, f); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
    },
    bass(t, m, dur, out, v = 0.45) {
      const g = gn(); const f = filt('lowpass', 800, 4); f.connect(g); g.connect(out);
      osc('sawtooth', N(m), t, t + dur + 0.1, f); osc('square', N(m - 12), t, t + dur + 0.1, f);
      f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(260, t + Math.min(0.25, dur));
      env(g, t, 0.005, v, 0.1, 0.6, 0.06, t + dur);
    },
    pad(t, notes, dur, out, v = 0.08) {
      const g = gn(); const f = filt('lowpass', 1500, 0.5); f.connect(g); g.connect(out); g.connect(reverbIn);
      notes.forEach((m, i) => osc('sawtooth', N(m), t, t + dur + 0.8, f, i % 2 ? 7 : -7));
      env(g, t, 0.35, v, 0.3, 0.8, 0.7, t + dur);
    },
    pluck(t, m, dur, out, v = 0.14, type = 'square') {
      const g = gn(); const f = filt('lowpass', 3000, 2); f.connect(g); g.connect(out); g.connect(reverbIn);
      osc(type, N(m), t, t + dur + 0.3, f);
      f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.18);
      env(g, t, 0.004, v, 0.12, 0.25, 0.15, t + dur);
    },
    bell(t, m, out, v = 0.18, dur = 1.4) {
      const g = gn(); g.connect(out); g.connect(reverbIn);
      [[1, 1], [2.0, 0.45], [3.01, 0.25], [4.16, 0.12], [5.43, 0.08]].forEach(([r, a]) => {
        const gg = gn(a); gg.connect(g); osc('sine', N(m) * r, t, t + dur, gg);
      });
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    },
    brass(t, notes, dur, out, v = 0.11) {
      const g = gn(); const f = filt('lowpass', 500, 1.5); f.connect(g); g.connect(out); g.connect(reverbIn);
      notes.forEach((m, i) => osc('sawtooth', N(m), t, t + dur + 0.4, f, i % 2 ? 7 : -6));
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.09);
      f.frequency.exponentialRampToValueAtTime(1600, t + dur);
      env(g, t, 0.03, v, 0.2, 0.75, 0.3, t + dur);
    },
    // warm electric-piano chords (soft sine body, a short "tine" on top)
    epiano(t, notes, dur, out, v = 0.09) {
      const g = gn(); const f = filt('lowpass', 2600, 0.5); f.connect(g); g.connect(out); g.connect(reverbIn);
      notes.forEach((m, i) => {
        const p = panner(i % 2 ? 0.28 : -0.28); p.connect(f);
        const a = gn(0.7); a.connect(p); osc('sine', N(m), t, t + dur + 0.6, a);
        const b = gn(0.22); b.connect(p); osc('sine', N(m) * 2, t, t + dur + 0.6, b);
        const tine = gn(0.14); tine.connect(p); osc('sine', N(m) * 7, t, t + 0.25, tine);
        tine.gain.setValueAtTime(0.14, t); tine.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      });
      env(g, t, 0.006, v, 0.5, 0.35, 0.5, t + dur);
    },
    // vibraphone / marimba style melody voice
    vibe(t, m, dur, out, v = 0.12) {
      const g = gn(); g.connect(out); g.connect(reverbIn);
      [[1, 1], [4, 0.14], [10, 0.05]].forEach(([r, a]) => { const gg = gn(a); gg.connect(g); osc('sine', N(m) * r, t, t + dur + 0.9, gg); });
      env(g, t, 0.004, v, Math.min(dur, 0.6), 0.5, 0.7, t + dur);
    },
    // round, soft bass: sine with a little triangle for small speakers
    softbass(t, m, dur, out, v = 0.3) {
      const g = gn(); const f = filt('lowpass', 520, 0.7); f.connect(g); g.connect(out);
      osc('sine', N(m), t, t + dur + 0.1, f); osc('triangle', N(m), t, t + dur + 0.1, f);
      env(g, t, 0.01, v, 0.15, 0.7, 0.12, t + dur);
    },
  };

  // ---------------------------------------------------------------- music
  // Chords as MIDI note arrays (one per bar). Patterns: 16 steps per bar.
  const C = {
    Cmaj7: [48, 55, 59, 64], Am7: [45, 52, 55, 60], Fmaj7: [41, 52, 57, 60], G7: [43, 53, 59, 62],
    Dm7: [50, 53, 57, 60], Em7: [52, 55, 59, 62], Am: [45, 52, 57, 60], F: [41, 53, 57, 60],
    Dm: [50, 53, 57, 62], E: [52, 56, 59, 64], C: [48, 55, 60, 64], G: [43, 55, 59, 62],
    Cm: [48, 55, 60, 63], Ab: [44, 56, 60, 63], Eb: [51, 55, 58, 63], Bb: [46, 53, 58, 62],
    Em: [52, 55, 59, 64], D: [50, 54, 57, 62], Bm: [47, 54, 59, 62], Fsus: [41, 53, 58, 60], Fm: [41, 53, 56, 60],
  };
  // Melody lines are [step in the bar (16ths), MIDI note, length in 16ths], one list per bar of an 8-bar loop.
  const buildMel = bars => {
    const o = {};
    bars.forEach((b, i) => b.forEach(([s, m, l]) => { o[i * 16 + s] = [m, l]; }));
    return o;
  };
  // "Welcome": the opening lobby tune. A singable vibraphone melody over warm electric-piano chords, soft bass and a light groove.
  const WELCOME_MEL = buildMel([
    [[0, 76, 3], [4, 79, 2], [6, 76, 2], [8, 74, 2], [10, 72, 2], [12, 76, 4]],              // Cmaj7
    [[0, 76, 3], [4, 81, 2], [6, 79, 2], [8, 76, 4], [12, 72, 4]],                            // Am7
    [[0, 74, 3], [4, 77, 2], [6, 76, 2], [8, 74, 2], [10, 72, 2], [12, 69, 4]],              // Dm7
    [[0, 71, 4], [4, 74, 4], [8, 77, 3], [12, 76, 2], [14, 74, 2]],                           // G7
    [[0, 72, 3], [4, 77, 2], [6, 81, 2], [8, 79, 4], [12, 77, 4]],                            // Fmaj7
    [[0, 76, 3], [4, 79, 2], [6, 83, 2], [8, 81, 2], [10, 79, 2], [12, 76, 4]],              // Em7
    [[0, 77, 3], [4, 76, 2], [6, 74, 2], [8, 72, 2], [10, 74, 2], [12, 76, 4]],              // Dm7
    [[0, 74, 4], [4, 71, 4], [8, 67, 6]],                                                     // G7, settles back to the start
  ]);
  // Calm in-game tunes: slow, no drums, soft piano chords, a gentle vibraphone tune and a round bass. They take turns during question rounds.
  const CALM1_MEL = buildMel([
    [[0, 74, 6], [8, 71, 4], [12, 69, 4]], [[0, 67, 4], [4, 71, 4], [8, 76, 8]], [[0, 72, 6], [8, 76, 4], [12, 74, 4]], [[0, 74, 8], [8, 78, 4], [12, 74, 4]],
    [[0, 79, 6], [8, 74, 4], [12, 71, 4]], [[0, 71, 4], [4, 67, 4], [8, 71, 8]], [[0, 72, 4], [4, 76, 4], [8, 74, 4], [12, 72, 4]], [[0, 71, 8], [8, 69, 8]],
  ]);
  const CALM2_MEL = buildMel([
    [[0, 81, 8], [8, 79, 4], [12, 77, 4]], [[0, 76, 6], [8, 74, 4], [12, 76, 4]], [[0, 77, 8], [8, 74, 8]], [[0, 72, 4], [4, 76, 4], [8, 79, 8]],
    [[0, 81, 6], [8, 79, 4], [12, 76, 4]], [[0, 77, 4], [4, 74, 4], [8, 69, 8]], [[0, 71, 4], [4, 74, 4], [8, 77, 6], [14, 74, 2]], [[0, 72, 12]],
  ]);
  const CALM3_MEL = buildMel([
    [[0, 76, 4], [4, 72, 4], [8, 69, 8]], [[0, 74, 4], [4, 77, 4], [8, 81, 4], [12, 77, 4]], [[0, 79, 6], [8, 77, 4], [12, 74, 4]], [[0, 76, 8], [8, 72, 8]],
    [[0, 77, 6], [8, 81, 4], [12, 79, 4]], [[0, 77, 4], [4, 74, 4], [8, 72, 4], [12, 69, 4]], [[0, 71, 4], [4, 76, 4], [8, 80, 8]], [[0, 81, 10]],
  ]);
  const CALM4_MEL = buildMel([
    [[0, 76, 6], [8, 79, 4], [12, 76, 4]], [[0, 72, 4], [4, 76, 4], [8, 81, 8]], [[0, 77, 6], [8, 72, 4], [12, 77, 4]], [[0, 74, 8], [8, 79, 4], [12, 74, 4]],
    [[0, 76, 4], [4, 79, 4], [8, 84, 8]], [[0, 83, 6], [8, 79, 4], [12, 76, 4]], [[0, 77, 4], [4, 81, 4], [8, 79, 4], [12, 77, 4]], [[0, 74, 6], [8, 71, 8]],
  ]);
  const calm = o => Object.assign({}, CALM, o);
  const CALM = { h: '..x...x...x...x.', hatVol: 0.18, sb: 'x.......x.......', ep: 'x.......x.....x.', epLen: 5, epVol: 0.07, melVol: 0.11, pad: 0.045 };
  const TRACKS = {
    calm1: calm({ bpm: 84, chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D'], mel: CALM1_MEL }),
    calm2: calm({ bpm: 76, chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7', 'Am7', 'Dm7', 'G7', 'Cmaj7'], mel: CALM2_MEL }),
    calm3: calm({ bpm: 88, chords: ['Am7', 'Dm7', 'G7', 'Cmaj7', 'Fmaj7', 'Dm7', 'E', 'Am7'], mel: CALM3_MEL }),
    calm4: calm({ bpm: 92, chords: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G'], mel: CALM4_MEL }),
    welcome: { bpm: 100, chords: ['Cmaj7', 'Am7', 'Dm7', 'G7', 'Fmaj7', 'Em7', 'Dm7', 'G7'], k: 'x.......x.x.....', kickVol: 0.5, s: '', snap: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', hatVol: 0.4,
      sb: 'x.....x.x...x...', ep: 'x.....x...x.....', epLen: 3, epVol: 0.075, mel: WELCOME_MEL, melVol: 0.13, pad: 0.035 },
    lobby: { bpm: 112, chords: ['Cmaj7', 'Am7', 'Dm7', 'G7'], k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo', bass: 'x..x..x...x.x..x', arp: 'x.xxx.x.x.xx.x.x', arpOct: 24, pad: 0.06, clap: true },
    think: { bpm: 96, chords: ['Am', 'F', 'Dm', 'E'], k: 'x.......x.......', s: '', h: '..x...x...x...x.', bass: 'x.x.x.x.x.x.x.x.', arp: 'x...x...x...x...', arpOct: 24, pad: 0.07, pluckType: 'triangle' },
    tension: { bpm: 84, chords: ['Dm', 'Dm', 'Bb', 'E'], k: 'x..x............', s: '', h: '', bass: 'xxxxxxxxxxxxxxxx', arp: '', pad: 0.09, bassVol: 0.25 },
    wheel: { bpm: 132, chords: ['C', 'F', 'G', 'C'], k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', bass: 'x...x.x.x...x.x.', arp: 'xxxxxxxxxxxxxxxx', arpOct: 24, pad: 0.04, clap: true },
    lightning: { bpm: 150, chords: ['Em', 'C', 'D', 'Bm'], k: 'x...x...x...x...', s: '....x.......x..x', h: 'xxxxxxxxxxxxxxxx', bass: 'x.xx.xx.x.xx.xx.', arp: 'x.x.x.x.x.x.x.x.', arpOct: 24, pad: 0.04 },
    final: { bpm: 92, chords: ['Cm', 'Ab', 'Eb', 'Bb'], k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', bass: 'x.....x.x.......', arp: 'x..x..x..x..x.x.', arpOct: 24, pad: 0.1, brass: true },
    victory: { bpm: 124, chords: ['C', 'G', 'Am', 'F'], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', bass: 'x.x...x.x.x...x.', arp: 'x.xxx.xxx.xxx.xx', arpOct: 24, pad: 0.07, clap: true, brass: true },
    showtime: { bpm: 120, chords: ['Cm', 'Ab', 'Fm', 'G'], k: 'x.....x.x...x...', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.xo', bass: 'x.xxx.xxx.xxx.xx', arp: 'xxxxxxxxxxxxxxxx', arpOct: 24, pad: 0.08, brass: true, clap: true },
    lobby2: { bpm: 128, chords: ['C', 'Am', 'F', 'G'], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', bass: 'x..xx..xx..xx..x', arp: '', stab: 'x..x..x.....x...', stabVol: 0.08, pad: 0.04, clap: true },
    lobby3: { bpm: 104, chords: ['Dm7', 'G7', 'Dm7', 'Am7'], k: 'x..x..x...x..x..', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', bass: 'x.xx..x.x.xx..x.', arp: 'x...x.xx..x.x...', arpOct: 24, pluckType: 'triangle', stab: '..........x..x..', pad: 0.05, clap: true },
    lobby4: { bpm: 120, chords: ['Am', 'F', 'C', 'G'], k: 'x...x...x...x...', s: '....x.......x...', h: '..o...o...o...o.', bass: 'x.x.x.x.x.x.x.x.', arp: 'xxxxxxxxxxxxxxxx', arpOct: 24, bell: 'x.....x.....x...', pad: 0.06, clap: true },
    menu: { bpm: 100, chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7'], k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.', bass: 'x......x..x.....', arp: 'x...x.x...x.x...', arpOct: 24, pad: 0.07, pluckType: 'triangle' },
  };
  let cur = null, timer = null, nextTime = 0, step = 0, trackBus = null, fileMusic = null;
  let stingBus = null;

  // Question-round music is a rotating pool of calm tunes (a different one each round); everything else plays by name.
  const POOLS = { think: ['calm1', 'calm2', 'calm3', 'calm4', 'think'] };
  const poolPos = {};
  function pickTrack(req) {
    const p = POOLS[req]; if (!p) return req;
    poolPos[req] = poolPos[req] === undefined ? Math.floor(Math.random() * p.length) : (poolPos[req] + 1) % p.length;
    return p[poolPos[req]];
  }
  function playMusic(req) {
    if (!ctx) return;
    if (cur && (cur.pool || cur.name) === req) return;
    const name = pickTrack(req), pool = POOLS[req] ? req : null;
    stopMusic(0.8);
    if (custom.music[req] || custom.music[name]) {
      fileMusic = new Audio('../audio/' + (custom.music[req] || custom.music[name]));
      fileMusic.loop = true; fileMusic.volume = Math.min(1, musicVol * 0.8);
      fileMusic.play().catch(() => {});
      cur = { name, pool };
      return;
    }
    const tr = TRACKS[name];
    if (!tr) return;
    const me = cur = { name, tr, pool };
    trackBus = gn(0.0001); trackBus.connect(musicBus);
    const myBus = trackBus;
    const fadeIn = () => { myBus.gain.setValueAtTime(0.0001, now()); myBus.gain.exponentialRampToValueAtTime(1, now() + 1.0); };
    if (OAC) {
      // play the pre-rendered loop (renders it first if it is not ready yet)
      renderTrack(name).then(buf => {
        if (cur !== me || trackBus !== myBus) return;
        if (!buf) return liveMusic(tr, myBus, fadeIn);
        const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(myBus);
        fadeIn(); s.start(now() + 0.05); myBus._src = s;
      });
      return;
    }
    liveMusic(tr, myBus, fadeIn);
  }
  function liveMusic(tr, myBus, fadeIn) {
    fadeIn();
    step = 0; nextTime = now() + 0.08;
    const spb = 60 / tr.bpm / 4;
    timer = setInterval(() => {
      // schedule well ahead so a busy main thread never starves the music
      while (nextTime < now() + 0.6) {
        schedule(tr, step, nextTime, spb, myBus);
        nextTime += spb; step++;
      }
    }, 120);
  }
  function schedule(tr, st, t, spb, out) {
    const s16 = st % 16, bar = Math.floor(st / 16);
    const chord = C[tr.chords[bar % tr.chords.length]];
    const hit = (p) => p && p[s16] === 'x';
    if (hit(tr.k)) I.kick(t, out, tr.kickVol || 0.85);
    if (hit(tr.s)) { I.snare(t, out, 0.45); if (tr.clap) I.clap(t, out, 0.3); }
    if (tr.h && (tr.h[s16] === 'x' || tr.h[s16] === 'o')) I.hat(t, out, (0.1 + (s16 % 4 === 0 ? 0.04 : 0)) * (tr.hatVol || 1), tr.h[s16] === 'o');
    if (hit(tr.snap)) I.clap(t, out, 0.14);
    if (hit(tr.sb)) { let m = chord[0] - 12; if (m < 36) m += 12; I.softbass(t, m, spb * 2.4, out, 0.3); }
    if (hit(tr.ep)) I.epiano(t, chord.slice(1).map(n => n + 12), spb * (tr.epLen || 3), out, tr.epVol || 0.08);
    if (tr.mel) { const ev = tr.mel[st % (16 * Math.max(4, tr.chords.length))]; if (ev) I.vibe(t, ev[0], spb * ev[1], out, tr.melVol || 0.12); }
    if (hit(tr.bass)) {
      const root = chord[0] - 12 + (s16 === 14 && tr.chords.length > 1 ? 7 : 0);
      I.bass(t, root, spb * 1.6, out, tr.bassVol || 0.38);
    }
    if (hit(tr.arp)) {
      const n = chord[(st * 3 + Math.floor(st / 4)) % chord.length] + (tr.arpOct || 12) - (s16 % 8 === 6 ? 12 : 0);
      I.pluck(t, n, spb * 0.9, out, 0.07, tr.pluckType || 'square');
    }
    if (hit(tr.stab)) I.brass(t, chord.slice(1).map(n => n + 12), spb * 1.3, out, tr.stabVol || 0.07);
    if (hit(tr.bell)) I.bell(t, chord[(st + bar) % chord.length] + 24, out, 0.06, 0.9);
    if (s16 === 0 && tr.pad) I.pad(t, chord.map(n => n + 12), spb * 15.5, out, tr.pad);
    if (tr.brass && s16 === 0 && bar % 4 === 3) I.brass(t, chord.slice(1).map(n => n + 12), spb * 6, out, 0.06);
    if (s16 === 0 && bar % 8 === 0 && bar > 0) I.crash(t, out, 0.12);
  }
  function stopMusic(fade = 0.6) {
    if (stingBus) { const b = stingBus; stingBus = null; b.gain.setValueAtTime(b.gain.value, now()); b.gain.exponentialRampToValueAtTime(0.0001, now() + fade); setTimeout(() => { try { b._src.stop(); } catch (e) { } b.disconnect(); }, fade * 1000 + 300); }
    if (fileMusic) {
      const f = fileMusic; fileMusic = null;
      const v0 = f.volume; let k = 0;
      const iv = setInterval(() => { k++; f.volume = Math.max(0, v0 * (1 - k / 10)); if (k >= 10) { clearInterval(iv); f.pause(); } }, fade * 100);
    }
    if (timer) { clearInterval(timer); timer = null; }
    if (trackBus) {
      const b = trackBus; trackBus = null;
      b.gain.cancelScheduledValues(now());
      b.gain.setValueAtTime(b.gain.value || 0.0001, now());
      b.gain.exponentialRampToValueAtTime(0.0001, now() + fade);
      setTimeout(() => { try { if (b._src) b._src.stop(); } catch (e) { } b.disconnect(); }, fade * 1000 + 300);
    }
    cur = null;
  }

  // ---------------------------------------------------------------- effects
  const PLAYER_BUZZ = [72, 76, 79, 67, 74, 81, 69, 77];
  let fileCache = {};
  function playFile(name) {
    const a = fileCache[name] || (fileCache[name] = new Audio('../audio/' + custom.sfx[name]));
    a.volume = Math.min(1, sfxVol); a.currentTime = 0; a.play().catch(() => {});
  }

  const FX = {
    click() { const t = now(); I.pluck(t, 96, 0.03, sfxBus, 0.08, 'triangle'); },
    move() { const t = now(); I.pluck(t, 88, 0.02, sfxBus, 0.05, 'sine'); },
    tick(hi) { const t = now(); const g = gn(); g.connect(sfxBus); osc('sine', hi ? 1500 : 1100, t, t + 0.06, g); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); },
    urgent() { const t = now(); const g = gn(); g.connect(sfxBus); osc('square', 1046, t, t + 0.12, g); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11); },
    timeUp() { const t = now(); I.brass(t, [55, 61], 0.6, sfxBus, 0.14); I.kick(t, sfxBus, 0.8); },
    buzz(i = 0) {
      const t = now(), m = PLAYER_BUZZ[i % PLAYER_BUZZ.length];
      const g = gn(); const f = filt('lowpass', 2600); f.connect(g); g.connect(sfxBus); g.connect(reverbIn);
      [0, 4, 7].forEach(d => osc('square', N(m + d), t, t + 0.5, f));
      osc('sawtooth', N(m - 12), t, t + 0.5, f);
      env(g, t, 0.005, 0.18, 0.1, 0.6, 0.15, t + 0.3);
      I.kick(t, sfxBus, 0.6);
    },
    lock() { const t = now(); I.kick(t, sfxBus, 0.5); I.pluck(t, 64, 0.08, sfxBus, 0.12, 'square'); I.pluck(t + 0.07, 71, 0.12, sfxBus, 0.12, 'square'); },
    reveal() { const t = now(); I.kick(t, sfxBus, 1); I.crash(t, sfxBus, 0.3); I.brass(t, [48, 55, 60, 64], 0.5, sfxBus, 0.09); },
    correct() {
      const t = now();
      [72, 76, 79, 84].forEach((m, i) => I.bell(t + i * 0.08, m, sfxBus, 0.16, 1.6));
      I.brass(t + 0.3, [60, 64, 67, 72], 0.5, sfxBus, 0.08);
      FX.applause(1.8, 0.7);
    },
    wrong() {
      const t = now();
      const g = gn(); const f = filt('lowpass', 900); f.connect(g); g.connect(sfxBus);
      osc('sawtooth', 98, t, t + 0.9, f); osc('sawtooth', 104, t, t + 0.9, f); osc('square', 49, t, t + 0.9, f);
      env(g, t, 0.01, 0.35, 0.2, 0.8, 0.2, t + 0.65);
    },
    sadTrombone() {
      const t = now();
      const notes = [[58, 0, 0.35], [57, 0.4, 0.35], [56, 0.8, 0.35], [55, 1.2, 1.1]];
      notes.forEach(([m, d, len], i) => {
        const g = gn(); const f = filt('lowpass', 1200, 2); f.connect(g); g.connect(sfxBus); g.connect(reverbIn);
        const o = osc('sawtooth', N(m), t + d, t + d + len + 0.2, f);
        if (i === 3) { const l = ctx.createOscillator(); l.frequency.value = 6; const lg = gn(8); l.connect(lg); lg.connect(o.frequency); l.start(t + d); l.stop(t + d + len + 0.2); }
        env(g, t + d, 0.04, 0.16, 0.1, 0.8, 0.12, t + d + len);
      });
    },
    whoosh(up = true) {
      const t = now(); const g = gn(); const f = filt('bandpass', 400, 1.5); f.connect(g); g.connect(sfxBus); g.connect(reverbIn);
      noise(t, 0.8, f);
      f.frequency.setValueAtTime(up ? 300 : 4000, t); f.frequency.exponentialRampToValueAtTime(up ? 4000 : 300, t + 0.55);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    },
    stinger() { const t = now(); I.kick(t, sfxBus, 1); I.crash(t, sfxBus, 0.35); I.brass(t, [48, 55, 60, 67], 0.25, sfxBus, 0.12); I.brass(t + 0.3, [53, 60, 65, 69], 0.25, sfxBus, 0.12); I.brass(t + 0.6, [55, 62, 67, 71], 0.9, sfxBus, 0.13); I.kick(t + 0.6, sfxBus, 1); },
    fanfare() {
      const t = now(), q = 0.16;
      [[0, [60, 64, 67]], [q, [60, 64, 67]], [2 * q, [60, 64, 67]], [3 * q, [65, 69, 72]], [5 * q, [67, 71, 74]], [7 * q, [72, 76, 79, 84]]].forEach(([d, ch], i) =>
        I.brass(t + d, ch, i === 5 ? 1.6 : q * 1.3, sfxBus, 0.1));
      I.kick(t, sfxBus); I.kick(t + 7 * q, sfxBus); I.crash(t + 7 * q, sfxBus, 0.4);
      for (let i = 0; i < 6; i++) I.snare(t + 4 * q + i * q / 2, sfxBus, 0.25 + i * 0.05);
    },
    // Big "here we go" opening theme: heartbeat build, rising strings, snare roll, brass hits, huge final chord.
    opening() {
      const t = now(), b = 2, s = b / 16, o = sfxBus;
      const Cm = [48, 55, 60, 63], Ab = [44, 56, 60, 63], Fm = [41, 56, 60, 65], G = [43, 55, 59, 62], Bb = [46, 58, 62, 65];
      // bar 1-2: low drone + heartbeat timpani that speeds up
      I.strings(t, [36, 43, 48], 4 * b, o, 0.05, 1.5);
      [0, 0.9, 1.6, 2.2, 2.7, 3.1, 3.45, 3.75].forEach((d, i) => I.timp(t + d, i % 2 ? 31 : 36, o, 0.5 + i * 0.04));
      // rising arpeggio, faster each bar
      const arp = (start, ch, step, n, v) => { for (let i = 0; i < n; i++) I.pluck(start + i * step, ch[i % 4] + 12 * (1 + Math.floor(i / 4)), step * 1.5, o, v, 'sawtooth'); };
      arp(t + 0.5, Cm, 2 * s, 12, 0.05);
      arp(t + b, Ab, s, 16, 0.06);
      I.strings(t + b, Ab.map(n => n + 12), b, o, 0.05);
      arp(t + 2 * b, Fm, s, 8, 0.07); arp(t + 2.5 * b, G, s, 8, 0.075);
      I.strings(t + 2 * b, Fm.map(n => n + 12), b / 2, o, 0.06, 0.2); I.strings(t + 2.5 * b, G.map(n => n + 12), b * 1.5, o, 0.07, 0.2);
      for (let k = 0; k < 4; k++) I.kick(t + b + k * b / 4, o, 0.6);
      for (let k = 0; k < 8; k++) I.kick(t + 2 * b + k * b / 8, o, 0.7);
      // bar 4: snare roll + timpani roll + riser
      for (let x = 0; x < b; x += 0.05) { I.snare(t + 3 * b + x, o, 0.06 + 0.32 * (x / b)); if (x % 0.2 < 0.05) I.timp(t + 3 * b + x, 31, o, 0.25 + 0.3 * x / b); }
      const rg = gn(); const rf = filt('bandpass', 300, 1.2); rf.connect(rg); rg.connect(o); rg.connect(reverbIn);
      noise(t + 3 * b, b, rf); rf.frequency.setValueAtTime(300, t + 3 * b); rf.frequency.exponentialRampToValueAtTime(6000, t + 4 * b);
      rg.gain.setValueAtTime(0.0001, t + 3 * b); rg.gain.exponentialRampToValueAtTime(0.35, t + 4 * b - 0.05); rg.gain.exponentialRampToValueAtTime(0.0001, t + 4 * b);
      // HIT! brass motif: DUM ... da-da-DUM
      const h = t + 4 * b;
      const hit = (d, ch, len, v = 0.12) => { I.brass(h + d, ch, len, o, v); I.kick(h + d, o, 1); I.timp(h + d, ch[0] - 12, o, 0.7); I.bass(h + d, ch[0] - 12, len, o, 0.4); };
      hit(0, Cm.map(n => n + 12), 1.1, 0.14); I.crash(h, o, 0.45); I.strings(h, Cm.map(n => n + 12), 2, o, 0.06, 0.05);
      hit(1.25, [63, 67, 70], 0.2); hit(1.5, [62, 65, 70], 0.2); hit(1.75, Ab.map(n => n + 12), 0.9, 0.13);
      hit(2.75, [65, 68, 72], 0.2); hit(3.0, [67, 71, 74], 0.2); hit(3.25, G.map(n => n + 12), 0.65, 0.13);
      for (let x = 3.25; x < 4; x += 0.0625) I.snare(h + x, o, 0.1 + 0.3 * (x - 3.25));
      // final: Ab - Bb - C major, held and ringing
      hit(4, Ab.map(n => n + 12), 0.45, 0.13); hit(4.5, Bb.map(n => n + 12), 0.45, 0.14);
      const end = h + 5;
      I.brass(end, [60, 64, 67, 72, 76], 2.6, o, 0.15); I.strings(end, [72, 76, 79, 84], 2.8, o, 0.07, 0.05);
      I.kick(end, o, 1); I.timp(end, 36, o, 0.9); I.crash(end, o, 0.5); I.bass(end, 36, 2.4, o, 0.45);
      [84, 88, 91, 96].forEach((m, i) => I.bell(end + 0.05 + i * 0.07, m, o, 0.1, 2.2));
      for (let x = 0; x < 1.6; x += 0.05) I.snare(end + 0.4 + x, o, 0.04 + 0.2 * (x / 1.6));
      I.kick(end + 2.05, o, 1); I.crash(end + 2.05, o, 0.4); I.timp(end + 2.05, 36, o, 0.9); I.brass(end + 2.05, [48, 55, 60, 64, 67, 72], 1.8, o, 0.16);
    },
    drumroll(dur = 2) {
      const t = now();
      for (let x = 0; x < dur; x += 0.045) I.snare(t + x, sfxBus, 0.08 + 0.3 * (x / dur));
      I.crash(t + dur, sfxBus, 0.4); I.kick(t + dur, sfxBus, 1);
    },
    heartbeat() { const t = now(); I.kick(t, sfxBus, 0.7); I.kick(t + 0.22, sfxBus, 0.5); },
    applause(dur = 2.5, amount = 1) {
      const t = now(); const out = gn(0.9 * amount); out.connect(sfxBus); out.connect(reverbIn);
      const count = Math.floor(dur * 45 * amount);
      for (let i = 0; i < count; i++) {
        const tt = t + Math.random() * dur, g = gn(), f = filt('bandpass', 900 + Math.random() * 2200, 1.4);
        f.connect(g); g.connect(panner(Math.random() * 1.6 - 0.8)).connect(out);
        noise(tt, 0.05, f);
        const fade = 1 - Math.max(0, (tt - t) / dur - 0.6) / 0.4;
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.22 * fade + 0.001, tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.04);
      }
      // crowd "wash"
      const w = gn(); const wf = filt('bandpass', 1400, 0.4); wf.connect(w); w.connect(out); noise(t, dur, wf);
      w.gain.setValueAtTime(0.0001, t); w.gain.exponentialRampToValueAtTime(0.12, t + 0.3); w.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    },
    coin() { const t = now(); I.pluck(t, 83, 0.07, sfxBus, 0.12, 'square'); I.pluck(t + 0.07, 88, 0.35, sfxBus, 0.12, 'square'); },
    cash() { const t = now(); [0, 0.06, 0.12, 0.18].forEach((d, i) => I.bell(t + d, 84 + i * 2, sfxBus, 0.1, 0.6)); FX.coin(); },
    pop() { const t = now(); const g = gn(); g.connect(sfxBus); const o = osc('sine', 300, t, t + 0.2, g); o.frequency.exponentialRampToValueAtTime(1200, t + 0.12); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); },
    join() { FX.pop(); const t = now(); [76, 79, 84].forEach((m, i) => I.bell(t + 0.05 + i * 0.07, m, sfxBus, 0.1, 0.8)); },
    leave() { const t = now(); [79, 72].forEach((m, i) => I.bell(t + i * 0.1, m, sfxBus, 0.08, 0.6)); },
    wheelTick() { const t = now(); const g = gn(); const f = filt('highpass', 2000); f.connect(g); g.connect(sfxBus); noise(t, 0.02, f); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.018); osc('triangle', 2400, t, t + 0.02, g); },
    freeze() { const t = now(); for (let i = 0; i < 12; i++) I.bell(t + i * 0.04, 96 - i + (i % 3) * 4, sfxBus, 0.05, 0.5); FX.whoosh(false); },
    shield() { const t = now(); I.brass(t, [55, 62, 67], 0.4, sfxBus, 0.1); I.bell(t + 0.1, 91, sfxBus, 0.15, 1.2); },
    zap() { const t = now(); const g = gn(); g.connect(sfxBus); const o = osc('sawtooth', 2000, t, t + 0.25, g); o.frequency.exponentialRampToValueAtTime(80, t + 0.22); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); },
    go() { const t = now(); I.brass(t, [72, 76, 79], 0.25, sfxBus, 0.14); I.kick(t, sfxBus); },
    jackpot() { FX.cash(); setTimeout(FX.cash, 250); setTimeout(FX.fanfare, 450); },
    ladder(stepIdx = 0) { const t = now(); I.bell(t, 72 + stepIdx * 2, sfxBus, 0.16, 1); I.pluck(t, 60 + stepIdx * 2, 0.1, sfxBus, 0.08); },
  };

  // Play a long pre-rendered piece on the music bus (so it follows the music volume and ducks under the host).
  // Resolves with its length in ms, or 0 if it couldn't be played smoothly.
  function sting(name, waitMs = 3000) {
    if (!ctx || !OAC) return Promise.resolve(0);
    if (ctx.state !== 'running') ctx.resume();
    stopMusic(0.3);
    const key = name + '[]';
    renderFx(name, []);
    const ready = fxBufs[key] ? Promise.resolve() : Promise.race([fxJobs[key] || Promise.resolve(), new Promise(r => setTimeout(r, waitMs))]);
    return ready.then(() => {
      const b = fxBufs[key];
      if (!b) return 0;
      const g = gn(1.6); g.connect(musicBus); g._src = playBuffer(b, g); stingBus = g;
      return Math.round(b.duration * 1000);
    });
  }
  function sfx(name, ...args) {
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume();
    try {
      if (custom.sfx[name]) return playFile(name);
      if (HEAVY[name]) {
        const b = fxBufs[name + JSON.stringify(args)];
        if (b) return playBuffer(b, sfxBus);
        renderFx(name, args); // play live this once, cached for next time
      }
      if (FX[name]) FX[name](...args);
    } catch (e) { console.warn('sfx', name, e); }
  }

  // Play a melody string like "C4/1 D#4/.5 R/1" (beats). Returns its length in seconds.
  const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midiOf(n) { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); if (!m) return null; return 12 * (+m[3] + 1) + NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
  function playMelody(notes, bpm = 110) {
    if (!ctx) return 0;
    const beat = 60 / bpm; let t = now() + 0.15;
    const start = t;
    notes.trim().split(/\s+/).forEach(tok => {
      const [n, b] = tok.split('/'); const dur = (+b || 1) * beat;
      const m = midiOf(n);
      if (m != null) {
        I.bell(t, m + 12, sfxBus, 0.12, Math.max(0.4, dur * 1.6));
        I.pluck(t, m, dur * 0.9, sfxBus, 0.1, 'triangle');
      }
      t += dur;
    });
    return t - start + 0.4;
  }

  return { init, sfx, sting, playMusic, playMelody, stopMusic, setVolumes, duck, get ready() { return !!ctx && ctx.state === 'running'; }, get current() { return cur && cur.name; }, get ctx() { return ctx; } };
})();
