// Studio sound engine: procedural music tracks + game-show sound effects (Web Audio API).
// Optional: drop real audio files into web/audio/ and list them in web/audio/custom.json
// e.g. {"music":{"lobby":"lobby.mp3"},"sfx":{"correct":"correct.mp3"}} to override the synths.
const Sound = (() => {
  let ctx, master, comp, musicBus, musicDuck, sfxBus, sfxLevel, sfxDuck, reverbIn, noiseBuf;
  let musicVol = 0.6, sfxVol = 0.8;
  let custom = { music: {}, sfx: {} };
  // How loud the music is at full volume. In a browser it used to be exactly as loud as the host; the TV's own speakers and voice sit differently.
  const MUSIC = window.Native ? 0.25 : 0.19;
  const SFX = window.Native ? 0.2 : 0.17;   // and the effects. Measured on a PC's output: voice -12 dB, effects about -20, effects and music near or under -25 while the host speaks
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    // "playback" asks for a bigger output buffer: far fewer dropouts on slow TV chips
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); }
    comp = ctx.createDynamicsCompressor();
    // only catches peaks: a stronger one lifts quiet sounds again and undoes the dips under the host's voice
    comp.threshold.value = -6; comp.knee.value = 4; comp.ratio.value = 12;
    comp.attack.value = 0.005; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
    musicDuck = ctx.createGain(); musicDuck.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = musicVol * MUSIC; musicBus.connect(musicDuck);
    sfxDuck = ctx.createGain(); sfxDuck.connect(master);
    sfxLevel = ctx.createGain(); sfxLevel.gain.value = sfxVol * SFX; sfxLevel.connect(sfxDuck);
    sfxBus = ctx.createGain(); sfxBus.connect(sfxLevel);
    // live reverb: a cheap filtered echo (the real convolver reverb is only used when pre-rendering)
    reverbIn = ctx.createGain(); reverbIn.gain.value = 0.32;
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.11;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    reverbIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(sfxLevel);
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
  const HEAVY = { opening: 15.5, correct: 3.2, wrong: 2.6, reveal: 2.6, stinger: 3.2, fanfare: 4.4, sadTrombone: 3.6, cash: 2.4, freeze: 2.4, shield: 2.6,
    timeUp: 2.4, whoosh: 1.9, lock: 1.5, buzz: 1.8, go: 2, zap: 1.3, crash: 1.2, heartbeat: 1, urgent: 1.4, coin: 1.5, pop: 1.1, join: 1.6, ladder: 1.8, pad: 1.5,
    drumroll: d => (d || 2) + 2.2, applause: d => (d || 2.5) + 1.2 };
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
    ['menu'].forEach(renderTrack);
    const many = (n, k) => Array.from({ length: k }, (_, i) => [n, [i]]);
    [['lock', []], ['whoosh', []], ['drumroll', [0.7]], ['correct', []], ['wrong', []], ['reveal', []], ['join', []], ['pop', []], ['coin', []], ['urgent', []], ['zap', []], ['go', []],
     ['stinger', []], ['cash', []], ['fanfare', []], ['timeUp', []], ['sadTrombone', []], ['heartbeat', []], ['crash', []], ...many('pad', 4), ...many('buzz', 8), ...many('ladder', 8),
     ['drumroll', [1.2]], ['drumroll', [2]], ['drumroll', [2.6]], ['applause', [2.5, 1]], ['applause', [4, 1.2]], ['applause', [2, 0.8]], ['shield', []], ['freeze', []]]
      .forEach(([n, a]) => renderFx(n, a));
    ['calm1', 'calm2', 'calm3', 'calm4', 'think', 'wheel', 'tension', 'lightning', 'final', 'victory'].forEach(renderTrack);
  }
  function playBuffer(buf, dest) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(dest); s.start(); return s; }
  const now = () => ctx.currentTime;

  function setVolumes(m, s) {
    musicVol = m; sfxVol = s;
    if (!ctx) return;
    musicBus.gain.setTargetAtTime(m * MUSIC, now(), 0.1);
    sfxLevel.gain.setTargetAtTime(s * SFX, now(), 0.1);
  }
  // The effects dip too, a moment later: a hit that starts together with the host's line still lands, then makes room for the words.
  // The music dips while this device's host voice speaks (duck) and while the game is paused (hush).
  let ducked = false, hushed = false;
  function dip() {
    if (!ctx) return;
    const low = ducked || hushed, g = musicDuck.gain, t = now();
    g.cancelScheduledValues(t);
    g.setTargetAtTime(low ? 0.13 : 1, low ? t : t + 0.3, low ? 0.07 : 0.45);   // a short wait on the way up: no pumping between two sentences
  }
  function duck(on) {
    ducked = on; dip();
    if (!ctx) return;
    const g = sfxDuck.gain, t = now();
    g.cancelScheduledValues(t);
    g.setTargetAtTime(on ? 0.16 : 1, on ? t + 0.3 : t, on ? 0.12 : 0.05);
  }
  function hush(on) { hushed = on; dip(); }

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
      const h = gn(0.4); h.connect(g); osc('triangle', N(m) * 3, t, t + 0.5, h); h.gain.exponentialRampToValueAtTime(0.01, t + 0.45);   // overtone: small TV speakers can't play the deep note
      g.gain.setValueAtTime(v * 0.85, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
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
    // --- drama kit: the big quiz-show effects are built from these ---
    boom(t, out, v = 0.8, from = 92, len = 1.1) {        // deep cinematic hit (with a knock, so small TV speakers still hear it)
      const g = gn(); g.connect(out); g.connect(reverbIn);
      const o = osc('sine', from, t, t + len + 0.05, g); o.frequency.exponentialRampToValueAtTime(34, t + len * 0.7);
      const h = gn(0.55); h.connect(g); const o2 = osc('triangle', from * 2.5, t, t + len + 0.05, h); o2.frequency.exponentialRampToValueAtTime(95, t + len * 0.5);
      v *= 0.75; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      const k = gn(); const f = filt('lowpass', 420, 1); f.connect(k); k.connect(out); noise(t, 0.16, f);
      k.gain.setValueAtTime(v * 0.9, t); k.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    },
    stab(t, notes, dur, out, v = 0.1) {                   // short, biting string section
      const g = gn(); const f = filt('lowpass', 2600, 0.9); f.connect(g); g.connect(out); g.connect(reverbIn);
      notes.forEach((m, i) => { osc('sawtooth', N(m), t, t + dur + 0.5, f, -8 + i * 3); osc('sawtooth', N(m), t, t + dur + 0.5, f, 9 - i * 3); });
      f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(900, t + dur);
      env(g, t, 0.012, v, dur * 0.5, 0.45, 0.35, t + dur);
    },
    trem(t, notes, dur, out, v = 0.07) {                  // trembling strings that swell, then stop dead
      const g = gn(); const f = filt('lowpass', 700, 0.8); f.connect(g); g.connect(out); g.connect(reverbIn);
      notes.forEach((m, i) => { osc('sawtooth', N(m), t, t + dur + 0.1, f, -10 + i * 5); osc('sawtooth', N(m), t, t + dur + 0.1, f, 9 - i * 4); });
      f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(3200, t + dur);
      const step = 0.055, n = Math.floor(dur / step); g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < n; i++) { const a = v * (0.2 + 0.8 * i / n); g.gain.linearRampToValueAtTime(a, t + i * step + step * 0.4); g.gain.linearRampToValueAtTime(a * 0.35, t + (i + 1) * step); }
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    },
    fall(t, m0, m1, dur, out, v = 0.1, cut = 1100) {      // low strings sliding down
      const g = gn(); const f = filt('lowpass', cut, 0.8); f.connect(g); g.connect(out); g.connect(reverbIn);
      [0, 3, 6].forEach((d, i) => [-8, 8].forEach(c => { const o = osc('sawtooth', N(m0 + d), t, t + dur + 0.5, f, c + i * 3); o.frequency.setValueAtTime(N(m0 + d), t + dur * 0.25); o.frequency.exponentialRampToValueAtTime(N(m1 + d), t + dur); }));
      env(g, t, 0.02, v, dur * 0.6, 0.6, 0.4, t + dur);
    },
    shimmer(t, notes, out, v = 0.05, gap = 0.035) { notes.forEach((m, i) => I.bell(t + i * gap, m, out, v, 1.1)); },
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
    think: { bpm: 96, chords: ['Am', 'F', 'Dm', 'E'], k: 'x.......x.......', s: '', h: '..x...x...x...x.', bass: 'x.x.x.x.x.x.x.x.', arp: 'x...x...x...x...', arpOct: 24, pad: 0.07, pluckType: 'triangle' },
    tension: { bpm: 84, chords: ['Dm', 'Dm', 'Bb', 'E'], k: 'x..x............', s: '', h: '', bass: 'xxxxxxxxxxxxxxxx', arp: '', pad: 0.09, bassVol: 0.25 },
    wheel: { bpm: 132, chords: ['C', 'F', 'G', 'C'], k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', bass: 'x...x.x.x...x.x.', arp: 'xxxxxxxxxxxxxxxx', arpOct: 24, pad: 0.04, clap: true },
    lightning: { bpm: 150, chords: ['Em', 'C', 'D', 'Bm'], k: 'x...x...x...x...', s: '....x.......x..x', h: 'xxxxxxxxxxxxxxxx', bass: 'x.xx.xx.x.xx.xx.', arp: 'x.x.x.x.x.x.x.x.', arpOct: 24, pad: 0.04 },
    final: { bpm: 92, chords: ['Cm', 'Ab', 'Eb', 'Bb'], k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', bass: 'x.....x.x.......', arp: 'x..x..x..x..x.x.', arpOct: 24, pad: 0.1, brass: true },
    victory: { bpm: 124, chords: ['C', 'G', 'Am', 'F'], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', bass: 'x.x...x.x.x...x.', arp: 'x.xxx.xxx.xxx.xx', arpOct: 24, pad: 0.07, clap: true, brass: true },
    showtime: { bpm: 120, chords: ['Cm', 'Ab', 'Fm', 'G'], k: 'x.....x.x...x...', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.xo', bass: 'x.xxx.xxx.xxx.xx', arp: 'xxxxxxxxxxxxxxxx', arpOct: 24, pad: 0.08, brass: true, clap: true },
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
    const files = custom.music[req] || custom.music[name] || PLAYLISTS[req];
    if (files) { const me = cur = { name, pool }; playFiles(req, [].concat(files), () => cur === me); return; }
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
  // Recorded music: the tracks of a playlist take turns, each from start to end. They run through the music bus, so the
  // volume setting and the dip under the host's voice work as for everything else.
  const PLAYLISTS = { lobby: ['lobby-time.ogg', 'funkorama.ogg', 'c-funk.ogg', 'show-must-be-go.ogg'] };
  const listPos = {};
  function playFiles(req, files, alive) {
    const bus = trackBus = gn(1); bus.connect(musicBus);
    let fails = 0;
    const next = () => {
      if (!alive()) return;
      const i = listPos[req] = listPos[req] === undefined ? Math.floor(Math.random() * files.length) : (listPos[req] + 1) % files.length;
      const a = fileMusic = new Audio('../audio/' + files[i]);
      const src = ctx.createMediaElementSource(a); src.connect(bus);
      let over = false;
      const done = bad => {
        if (over) return; over = true; src.disconnect();
        if (!alive()) return;
        fails = bad ? fails + 1 : 0;
        if (fails < files.length) next();
        else { stopMusic(0.1); playMusic('menu'); }  // no file plays on this device: the built-in tune instead
      };
      a.onended = () => done(false); a.onerror = () => done(true);
      a.play().catch(e => { if (e && e.name === 'NotSupportedError') done(true); });
    };
    next();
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
      const f = fileMusic; fileMusic = null; f.onended = f.onerror = null;
      setTimeout(() => { f.pause(); f.removeAttribute('src'); }, fade * 1000 + 200);   // the bus below fades it out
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
    click() { const t = now(); I.vibe(t, 84, 0.04, sfxBus, 0.07); },
    move() { const t = now(); I.vibe(t, 72, 0.05, sfxBus, 0.07); },
    // a studio clock: a dry knock with a low body
    tick(hi) { const t = now(); const g = gn(); g.connect(sfxBus); const o = osc('triangle', hi ? 620 : 470, t, t + 0.09, g); o.frequency.exponentialRampToValueAtTime(hi ? 380 : 290, t + 0.05); g.gain.setValueAtTime(0.34, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); },
    urgent() { const t = now(); I.timp(t, 38, sfxBus, 0.55); FX.tick(1); },
    timeUp() { const t = now(), o = sfxBus; I.boom(t, o, 0.7, 80, 1.2); I.stab(t, [41, 44, 47, 53], 0.7, o, 0.09); I.fall(t + 0.1, 53, 41, 0.8, o, 0.05); },
    buzz(i = 0) {   // every player has their own note, over a timpani hit
      const t = now(), o = sfxBus, m = PLAYER_BUZZ[i % PLAYER_BUZZ.length];
      I.brass(t, [m - 24, m - 12, m - 5, m], 0.32, o, 0.13); I.timp(t, 40, o, 0.7); I.bell(t, m, o, 0.07, 0.7);
    },
    // answer locked in: a low, serious "dum-dum"
    lock() { const t = now(), o = sfxBus; I.timp(t, 41, o, 0.55); I.stab(t, [41, 48, 53], 0.12, o, 0.05); I.timp(t + 0.13, 36, o, 0.7); I.stab(t + 0.13, [36, 48, 51, 55], 0.3, o, 0.07); },
    reveal() { const t = now(), o = sfxBus; I.boom(t, o, 0.9); I.stab(t, [36, 48, 55, 60, 63], 0.7, o, 0.1); I.brass(t, [48, 55, 60], 0.5, o, 0.07); I.crash(t, o, 0.16); },
    // the winning hit: the suspense chord opens up into a bright major one
    correct() {
      const t = now(), o = sfxBus;
      I.boom(t, o, 0.85); I.timp(t, 43, o, 0.6);
      I.brass(t, [43, 55, 59, 62, 67], 0.14, o, 0.1); I.stab(t, [55, 62, 67, 71], 0.14, o, 0.06);
      I.brass(t + 0.2, [48, 55, 60, 64, 67, 72], 1.1, o, 0.12); I.strings(t + 0.2, [60, 64, 67, 72, 76], 1.0, o, 0.05, 0.04);
      I.timp(t + 0.2, 36, o, 0.8); I.crash(t + 0.2, o, 0.28);
      I.shimmer(t + 0.24, [72, 76, 79, 84, 88, 91], o, 0.06);
      FX.applause(1.6, 0.45);
    },
    // the lights go down: a dark hit, and the strings slide away
    wrong() { const t = now(), o = sfxBus; I.boom(t, o, 0.95, 74, 1.3); I.fall(t, 51, 39, 0.95, o, 0.09); I.brass(t, [39, 45, 51], 0.28, o, 0.08); I.timp(t + 0.5, 31, o, 0.5); },
    // everybody lost: three sinking chords and a last low thud
    sadTrombone() {
      const t = now(), o = sfxBus;
      [[0, [48, 55, 60, 63]], [0.36, [46, 53, 58, 61]], [0.72, [44, 51, 56, 60]]].forEach(([d, ch]) => { I.stab(t + d, ch, 0.3, o, 0.08); I.timp(t + d, ch[0] - 12, o, 0.5); });
      I.fall(t + 1.08, 43, 36, 1.0, o, 0.09, 900); I.boom(t + 1.08, o, 0.9, 70, 1.3); I.brass(t + 1.08, [43, 47, 53], 0.5, o, 0.06);
    },
    whoosh(up = true) {   // a camera sweep with a soft low landing
      const t = now(), g = gn(), f = filt('bandpass', 300, 0.9); f.connect(g); g.connect(sfxBus); g.connect(reverbIn);
      noise(t, 0.7, f);
      f.frequency.setValueAtTime(up ? 180 : 2400, t); f.frequency.exponentialRampToValueAtTime(up ? 2400 : 180, t + 0.42);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      if (up) I.boom(t + 0.36, sfxBus, 0.4, 80, 0.6);
    },
    stinger() {
      const t = now(), o = sfxBus;
      [[0, [36, 48, 51, 55]], [0.18, [36, 48, 51, 55]], [0.36, [44, 51, 56, 60]]].forEach(([d, ch]) => { I.stab(t + d, ch, 0.14, o, 0.1); I.timp(t + d, ch[0], o, 0.6); });
      I.boom(t + 0.72, o, 0.95); I.stab(t + 0.72, [43, 55, 59, 62, 67], 1.1, o, 0.1); I.brass(t + 0.72, [43, 55, 62, 67], 0.9, o, 0.11); I.crash(t + 0.72, o, 0.25);
    },
    fanfare() {
      const t = now(), o = sfxBus;
      [[0, [44, 56, 60, 63, 68], 0.34], [0.38, [46, 58, 62, 65, 70], 0.34], [0.76, [48, 60, 64, 67, 72, 76], 2.0]].forEach(([d, ch, len]) => { I.brass(t + d, ch, len, o, 0.11); I.timp(t + d, ch[0] - 12, o, 0.8); I.boom(t + d, o, 0.5); });
      for (let x = 0; x < 0.36; x += 0.05) I.snare(t + 0.38 + x, o, 0.08 + 0.5 * x);
      I.strings(t + 0.76, [60, 67, 72, 76, 79], 1.9, o, 0.06, 0.05); I.crash(t + 0.76, o, 0.35);
      I.shimmer(t + 0.85, [72, 76, 79, 84, 88, 91, 96], o, 0.06, 0.06);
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
    // suspense before an answer: trembling strings and a timpani roll that swell and stop dead
    drumroll(dur = 2) {
      const t = now(), o = sfxBus;
      I.trem(t, [48, 51, 54, 60, 63], dur, o, 0.11);
      for (let x = 0; x < dur - 0.04; x += 0.085) I.timp(t + x, 31, o, 0.08 + 0.26 * (x / dur));
      if (dur >= 1.2) for (let x = 0; x < dur - 0.5; x += 0.6) { I.boom(t + x, o, 0.5, 70, 0.4); I.boom(t + x + 0.2, o, 0.35, 64, 0.35); }
      if (dur >= 2) { I.boom(t + dur, o, 0.9); I.crash(t + dur, o, 0.25); }
    },
    heartbeat() { const t = now(), o = sfxBus; I.boom(t, o, 0.8, 78, 0.35); I.boom(t + 0.22, o, 0.55, 68, 0.35); },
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
    coin() { const t = now(); I.bell(t, 79, sfxBus, 0.12, 0.5); I.bell(t + 0.07, 84, sfxBus, 0.13, 0.9); },
    cash() { const t = now(), o = sfxBus; I.shimmer(t, [67, 72, 76, 79, 84, 88], o, 0.09, 0.045); I.strings(t, [60, 64, 67], 0.5, o, 0.05, 0.05); I.timp(t, 36, o, 0.5); },
    pop() { const t = now(); I.vibe(t, 76, 0.08, sfxBus, 0.13); I.vibe(t + 0.05, 83, 0.1, sfxBus, 0.1); },
    join() { const t = now(); [67, 72, 76, 79].forEach((m, i) => I.vibe(t + i * 0.07, m, 0.3, sfxBus, 0.11)); I.timp(t, 43, sfxBus, 0.4); },
    leave() { const t = now(); [79, 72].forEach((m, i) => I.bell(t + i * 0.1, m, sfxBus, 0.08, 0.6)); },
    wheelTick() { const t = now(); const g = gn(); const f = filt('highpass', 2000); f.connect(g); g.connect(sfxBus); noise(t, 0.02, f); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.018); osc('triangle', 2400, t, t + 0.02, g); },
    freeze() { const t = now(); I.shimmer(t, [96, 92, 95, 89, 91, 87, 84, 80], sfxBus, 0.06, 0.05); I.trem(t, [72, 75, 78], 0.8, sfxBus, 0.04); I.boom(t + 0.5, sfxBus, 0.6); },
    shield() { const t = now(); I.brass(t, [43, 55, 62, 67], 0.45, sfxBus, 0.1); I.boom(t, sfxBus, 0.6); I.bell(t + 0.08, 79, sfxBus, 0.12, 1.4); },
    zap() { const t = now(); I.stab(t, [47, 48, 53], 0.12, sfxBus, 0.09); I.boom(t, sfxBus, 0.6, 110, 0.35); },
    crash() { const t = now(), g = gn(), f = filt('lowpass', 2400, 0.7); f.connect(g); g.connect(sfxBus); noise(t, 0.5, f); f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.35); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); I.boom(t, sfxBus, 0.8, 130, 0.45); },
    // Simon Sequence: one warm tone for each pad (the phone plays the same four notes)
    pad(i = 0) { const t = now(), m = [60, 64, 67, 72][i] || 60; I.vibe(t, m, 0.3, sfxBus, 0.2); I.pad(t, [m, m + 12], 0.16, sfxBus, 0.05); I.softbass(t, m - 12, 0.25, sfxBus, 0.16); },
    go() { const t = now(), o = sfxBus; I.brass(t, [48, 60, 64, 67, 72], 0.4, o, 0.13); I.boom(t, o, 0.8); I.crash(t, o, 0.15); },
    jackpot() { sfx('fanfare'); setTimeout(() => sfx('cash'), 900); setTimeout(() => sfx('cash'), 1250); },
    ladder(stepIdx = 0) { const t = now(), m = 48 + stepIdx * 2, o = sfxBus; I.stab(t, [m, m + 7, m + 12], 0.16, o, 0.07); I.timp(t, 36 + stepIdx, o, 0.5); I.bell(t, m + 24, o, 0.1, 0.9); },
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

  return { init, sfx, sting, playMusic, playMelody, stopMusic, setVolumes, duck, hush, get ready() { return !!ctx && ctx.state === 'running'; }, get current() { return cur && cur.name; }, get ctx() { return ctx; } };
})();
