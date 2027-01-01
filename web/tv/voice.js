// Host voice: one voice at a time, never a mix. A natural online voice reads every line (see "the natural voice" below).
// Without it, Android TV's own TextToSpeech (via the app bridge) or the browser's speechSynthesis reads every line.
// say() returns a promise that resolves when done.
// The recorded "George" clips (dev/voice-studio, web/voice/) are switched off, see USE_CLIPS.
const Voice = (() => {
  const pending = new Map(), parts = new Map();
  let seq = 0, enabled = true, browserVoice = null, rate = 1.0, pitch = 1.0;
  const hasNative = () => typeof window.Native !== 'undefined' && Native.speak;
  const hasSound = () => typeof Sound !== 'undefined';   // not window.Sound: audio.js declares it with const, which is not a property of window

  // Portuguese has no recorded clips: the TV's (or browser's) own European Portuguese voice reads everything
  const isPT = () => typeof I18N !== 'undefined' && I18N.pt;
  const ours = v => (isPT() ? /^pt[-_]PT/i : /^en/i).test(v.lang);
  if (hasNative() && Native.setLanguage) Native.setLanguage(isPT() ? 'pt' : 'en');
  // an older TV app only has English voices: better silent (with captions) than Portuguese read by an English voice
  const mute = () => isPT() && hasNative() && !Native.setLanguage;

  function pickBrowserVoice(preferred) {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter(ours);
    browserVoice = null;
    if (!vs.length) return;
    const score = v => (preferred && v.name === preferred ? 1000 : 0) + (/natural|neural|online/i.test(v.name) ? 60 : 0) +
      (/en-GB/i.test(v.lang) ? 30 : /en-US/i.test(v.lang) ? 20 : 0) + (/google/i.test(v.name) ? 15 : 0) + (/male/i.test(v.name) ? 3 : 0) + (/duarte/i.test(v.name) ? 5 : 0); // Duarte: Edge's natural pt-PT man
    browserVoice = vs.sort((a, b) => score(b) - score(a))[0];
  }
  if (window.speechSynthesis) {
    pickBrowserVoice();
    speechSynthesis.onvoiceschanged = () => pickBrowserVoice(Voice._preferred);
  }

  function list() {
    if (hasNative()) { try { return JSON.parse(Native.voices()).map(v => v.name); } catch (e) { return []; } }
    if (window.speechSynthesis) return speechSynthesis.getVoices().filter(ours).map(v => v.name);
    return [];
  }
  function setVoice(name) {
    Voice._preferred = name;
    if (hasNative()) Native.setVoice(name || '');
    else pickBrowserVoice(name);
  }

  // Strip emoji / symbols that TTS engines read out awkwardly
  const clean = t => String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

  // ------------------------------------------------------------------------------------------ recorded clips
  const Clips = (() => {
    const BASE = new URL('../voice/', (document.currentScript && document.currentScript.src) || location.href).href;
    // Off: the clips know no names or odd numbers, so the device's voice had to fill the gaps and the host kept changing voice
    const USE_CLIPS = false;
    let keys = null, maxWords = 40, ctx = null, live = new Set();
    const cache = new Map();
    if (USE_CLIPS) fetch(BASE + 'index.json').then(r => r.ok ? r.json() : null).then(j => {
      if (j && j.keys && j.keys.length) { keys = new Set(j.keys); maxWords = j.maxWords || 40; }
    }).catch(() => { });

    // must match dev/voice-studio/studio.js
    const norm = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/&/g, ' and ').replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\.(?=\d)/g, '$1\u0001')
      .replace(/[^a-z0-9'\u0001 ]+/g, ' ').replace(/'(?![a-z])|(?<![a-z])'/g, ' ').replace(/\u0001/g, '.').replace(/\s+/g, ' ').trim();
    function key(s) {
      let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
      for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
    }
    function audio() {
      if (!hasSound() || !Sound.ctx) return null;
      ctx = Sound.ctx;
      return ctx.state === 'running' ? ctx : null;
    }

    // Cuts a line into recorded clips (longest match first) and gaps for the TV voice. null = no clips worth using.
    function plan(text) {
      if (isPT() || !keys || !audio()) return null;
      const w = norm(text).split(' ').filter(Boolean);
      if (!w.length) return null;
      const segs = [];
      for (let i = 0; i < w.length;) {
        let hit = null;
        for (let j = Math.min(w.length, i + maxWords); j > i; j--) {
          const k = key(w.slice(i, j).join(' '));
          if (keys.has(k)) { hit = { clip: k, words: w.slice(i, j), n: j - i }; i = j; break; }
        }
        // a big number with no clip of its own: say it in pieces, "2 thousand" + "350" / "1 thousand" + "and" + "50"
        const n = !hit && /^\d{4,5}$/.test(w[i]) ? +w[i] : 0;
        if (n >= 1000 && n < 100000) {
          const th = Math.floor(n / 1000), r = n % 1000;
          w.splice(i, 1, String(th), 'thousand', ...(r ? (r < 100 ? ['and', String(r)] : [String(r)]) : []));
          continue;
        }
        if (hit) segs.push(hit);
        else { const last = segs[segs.length - 1]; if (last && last.tts) last.words.push(w[i]); else segs.push({ tts: true, words: [w[i]] }); i++; }
      }
      // a lone recorded word stuck between two spoken gaps ("Ana *and* Ben") sounds worse than one voice
      for (let i = 1; i < segs.length - 1; i++) if (segs[i].clip && segs[i].n === 1 && segs[i - 1].tts && segs[i + 1].tts) {
        segs[i - 1].words.push(...segs[i].words, ...segs[i + 1].words); segs.splice(i, 2); i--;
      }
      const covered = segs.reduce((s, g) => s + (g.clip ? g.n : 0), 0);
      if (covered / w.length < 0.4) return null;
      segs.forEach(g => { if (g.clip) load(g.clip); });   // start fetching straight away
      return segs;
    }
    function load(k) {
      if (!cache.has(k)) {
        const p = fetch(BASE + k + '.ogg').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)));
        p.catch(() => cache.delete(k));
        cache.set(k, p);
        if (cache.size > 120) cache.delete(cache.keys().next().value);
      }
      return cache.get(k);
    }
    // plays consecutive clips back to back; resolves when the last one ends
    async function playRun(run, alive) {
      const bufs = await Promise.all(run.map(g => load(g.clip)));
      if (!alive()) return;
      const out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
      let t = ctx.currentTime + 0.03, last = null;
      bufs.forEach((b, i) => {
        const s = ctx.createBufferSource(); s.buffer = b; s.connect(out); s.start(t);
        live.add(s); s.onended = () => live.delete(s);
        t += b.duration + (i < bufs.length - 1 ? 0.07 : 0); last = s;
      });
      await new Promise(res => { last.addEventListener('ended', res); setTimeout(res, (t - ctx.currentTime) * 1000 + 1500); });
    }
    function stop() { live.forEach(s => { try { s.stop(); } catch (e) { } }); live.clear(); }
    // one ready-made sound; resolves when it ends
    function playBuffer(b) {
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start();
      live.add(s);
      return new Promise(res => { s.onended = () => { live.delete(s); res(); }; setTimeout(res, b.duration * 1000 + 1500); });
    }
    return { plan, playRun, playBuffer, audio, stop, get ready() { return !!keys; }, get count() { return keys ? keys.size : 0; } };
  })();

  // ------------------------------------------------------------------------------------------ the natural voice
  // Every line, names included, is read by a neural voice on the game's own server (server/RelayServer.java, /voice).
  // Each line is kept on this device, so next time it plays at once. A line that does not come in time is shown but not
  // spoken: reading it with the device's voice would make the host change voice mid-game. After LOST such lines in a row
  // the online voice is taken for lost, and the device's voice reads everything until the server is asked again.
  const Net = (() => {
    let url = 'https://quiznight.diogospinola.com/voice';
    try { url = localStorage.getItem('qnl_voice_url') || url; } catch (e) { }
    const WAIT = 4000, KEEP = 1500, LOST = 3;
    let on = true, live = false, lost = 0, misses = 0, restUntil = 0;   // live: the voice server has answered. Until then no line is sent anywhere (lines can hold names)
    const mem = new Map();    // line -> promise of its audio file
    // IndexedDB rather than the Cache API: the PC version runs from a plain http address, where that one is missing
    const db = new Promise(res => {
      try {
        const r = indexedDB.open('qnl_voice', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('lines').createIndex('at', 'at');
        r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    const idb = (mode, fn) => db.then(d => d && new Promise(res => {
      try { const t = d.transaction('lines', mode), q = fn(t.objectStore('lines')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); }
    }));
    async function kept(id) {
      const v = await idb('readonly', s => s.get(id));
      if (!v) return null;
      if (Date.now() - v.at > 864e5) idb('readwrite', s => s.put({ b: v.b, at: Date.now() }, id));   // still in use
      return v.b;
    }
    async function keep(id, b) {
      await idb('readwrite', s => s.put({ b, at: Date.now() }, id));
      const n = await idb('readonly', s => s.count());
      if (n > KEEP) { let k = n - KEEP + 50; idb('readwrite', s => { s.index('at').openCursor().onsuccess = e => { const c = e.target.result; if (c && k-- > 0) { c.delete(); c.continue(); } }; }); }
    }
    const idOf = (text, r) => (isPT() ? 'pt' : 'en') + '|' + r + '|' + text;
    const rateOf = opts => (Math.round((opts.rate || 1) * rate * 20) / 20).toFixed(2);
    function file(text, r) {
      const id = idOf(text, r);
      if (!mem.has(id)) {
        const p = (async () => {
          const have = await kept(id);
          if (have) return have;
          if (!live) throw new Error('no server');
          if (Date.now() < restUntil) throw new Error('resting');
          const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 75000);   // a sleeping server needs a minute to wake
          try {
            const a = await fetch(url + '?l=' + (isPT() ? 'pt' : 'en') + '&r=' + r + '&t=' + encodeURIComponent(text), { signal: ctl.signal });
            if (a.status === 429) { restUntil = Date.now() + 4000; misses = 0; throw new Error('busy'); }   // too many lines a minute: only a short break
            if (!a.ok) throw new Error('voice ' + a.status);
            const b = await a.arrayBuffer();
            misses = 0; restUntil = 0; keep(id, b);
            return b;
          } catch (e) { if (e.message !== 'busy' && ++misses >= 2) restUntil = Date.now() + 45000; throw e; }
          finally { clearTimeout(t); }
        })();
        p.catch(() => mem.delete(id));
        mem.set(id, p);
        if (mem.size > 60) mem.delete(mem.keys().next().value);
      }
      return mem.get(id);
    }
    // the free server sleeps when nobody plays: knock as soon as the game opens, so it is awake for the first line
    const knock = () => {
      if (live) return;
      const again = mins => setTimeout(knock, mins * 60000);
      if (!on || !enabled) { again(2); return; }
      // voice switched off there: ask again much later, so an idle TV does not keep the free server awake
      fetch(url + '/ready').then(r => r.ok ? r.text() : '').then(t => { live = t.trim() === 'OK'; if (!live) again(120); }).catch(() => again(10));
    };
    setTimeout(knock, 2500);
    const usable = text => on && text.length <= 400 && !!Clips.audio();
    return {
      /** True while the online voice is the host: no line may then be read by the device's voice. */
      get host() { return on && live && !!Clips.audio(); },
      /** The line's sound if it can be had in time, else null. */
      async line(text, opts) {
        if (!live || !usable(text)) return null;
        try {
          const b = await Promise.race([file(text, rateOf(opts)), new Promise((_, no) => setTimeout(no, WAIT, new Error('slow')))]);
          const c = Clips.audio(); if (!c) return null;
          const snd = await new Promise((res, rej) => c.decodeAudioData(b.slice(0), res, rej));
          lost = 0;
          return snd;
        } catch (e) {
          if (++lost >= LOST && live) { live = false; lost = 0; setTimeout(knock, 20 * 60000); }
          return null;
        }
      },
      /** Fetches a line that will be needed soon. */
      prep(text, opts = {}) { text = clean(text); if (text && enabled && usable(text)) file(text, rateOf(opts)).catch(() => { }); },
      set on(v) { on = v; }, get on() { return on; }, get resting() { return Date.now() < restUntil; },
    };
  })();

  // ------------------------------------------------------------------------------------------ the TV's own voice
  // Expressive delivery: each sentence gets its own speed and pitch so the host sounds excited rather than flat.
  const BASE_PITCH = 1.03, BASE_RATE = 1.04;
  function sentences(text) {
    const out = [], re = /([.!?…]+["')]*)\s+/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m[1] === '.' && /\b(Mr|Mrs|Ms|Dr|St|Mt|vs|No|etc|D)$/i.test(text.slice(last, m.index))) continue;
      out.push(text.slice(last, m.index + m[1].length)); last = re.lastIndex;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }
  function phrases(text) {
    const parts = sentences(text);
    const out = [];
    parts.forEach(p => {
      p = p.trim(); if (!p) return;
      // glue tiny fragments ("Oh." "Wow") onto the next phrase only if they aren't exclamations
      if (out.length && out[out.length - 1].length < 4 && !/!$/.test(out[out.length - 1])) out[out.length - 1] += ' ' + p;
      else out.push(p);
    });
    return out.map(p => {
      const words = p.split(/\s+/).length;
      let r = 1, pi = 1;
      if (/(\.\.\.|…)$/.test(p)) { r = 0.85; pi = 0.94; }              // drama: slow down, go low
      else if (/!$/.test(p)) {
        if (words <= 3) { r = 0.97; pi = 1.13; }                          // "Yes!" "Boom!": big and bright
        else { r = 1.1; pi = 1.07; }                                     // hype: quicker and higher
      } else if (/\?$/.test(p)) { r = 1.02; pi = 1.05; }                // questions lift
      return { text: p, rate: r, pitch: pi };
    });
  }
  // speaks text with the TV voice; resolves when it is done (or after a safety timeout)
  function speakTts(text, opts, flat) {
    const r = (opts.rate || 1) * rate, est = 900 + text.length * (isPT() ? 85 : 62) / r;
    const id = 'p' + (++seq);
    // Edge's natural voices already have good intonation: give them the whole line
    const natural = !hasNative() && browserVoice && /natural/i.test(browserVoice.name);
    const ph = flat || natural ? [{ text, rate: 1, pitch: 1 }] : phrases(text);
    return new Promise(resolve => {
      const done = () => { if (parts.has(id)) { parts.delete(id); resolve(); } };
      parts.set(id, done);
      setTimeout(done, est + 4000);
      try {
        ph.forEach((p, i) => {
          const last = i === ph.length - 1, pid = last ? id : id + '.' + i;
          const pr = r * BASE_RATE * p.rate, pp = (opts.pitch || pitch) * BASE_PITCH * p.pitch;
          if (hasNative()) Native.speak(pid, p.text, pr, pp);
          else if (window.speechSynthesis) {
            const u = new SpeechSynthesisUtterance(p.text);
            if (browserVoice) u.voice = browserVoice;
            u.lang = browserVoice ? browserVoice.lang : isPT() ? 'pt-PT' : 'en-GB';
            u.rate = pr; u.pitch = pp;
            if (last) { u.onend = done; u.onerror = e => (/cancel|interrupt/.test(e.error) ? done() : setTimeout(done, est * 0.5)); }
            speechSynthesis.speak(u);
          } else if (last) setTimeout(done, est);
        });
      } catch (e) { done(); }
    });
  }

  function say(text, opts = {}) {
    text = clean(text);
    if (!enabled || !text || mute()) return new Promise(r => setTimeout(r, (opts.silentMs != null ? opts.silentMs : Math.min(2600, 500 + text.length * 25)) / (window.QNL_SPEED || 1)));
    const id = 'v' + (++seq);
    if (hasSound()) Sound.duck(true);
    return new Promise(resolve => {
      const finish = () => {
        if (!pending.has(id)) return;
        pending.delete(id);
        if (!pending.size && hasSound()) Sound.duck(false);
        resolve();
      };
      pending.set(id, finish);
      const alive = () => pending.has(id);
      (async () => {
        const natural = opts.device || opts.offline ? null : await Net.line(text, opts);
        if (!alive()) return;
        if (natural) { await Clips.playBuffer(natural); return; }
        if (!opts.device && !opts.offline && Net.host) { await new Promise(r => setTimeout(r, Math.min(2600, 500 + text.length * 25))); return; }   // late: captions only
        const plan = opts.device ? null : Clips.plan(text);
        if (!plan) { await speakTts(text, opts, opts.flat); return; }
        for (let i = 0; i < plan.length && alive();) {
          if (plan[i].tts) { await speakTts(plan[i].words.join(' '), opts, true); i++; continue; }
          const run = []; while (i < plan.length && plan[i].clip) run.push(plan[i++]);
          try { await playRun(run, alive); }
          catch (e) { if (alive()) await speakTts(run.map(g => g.words.join(' ')).join(' '), opts, true); }   // a clip would not load
        }
      })().then(finish, finish);
    });
  }
  const playRun = Clips.playRun;
  function stop() {
    try { if (hasNative()) Native.stopSpeaking(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
    Clips.stop();
    [...parts.values()].forEach(f => f());
    [...pending.values()].forEach(f => f());
  }
  return {
    say, stop, list, setVoice,
    _done(id) { const f = parts.get(id) || pending.get(id); if (f) f(); },
    set enabled(v) { enabled = v; if (!v) stop(); }, get enabled() { return enabled; },
    set rate(v) { rate = +v || 1; }, get rate() { return rate; },
    prep: Net.prep,
    set natural(v) { Net.on = v; }, get natural() { return Net.on; },
    get clips() { return Clips.count; },
    _preferred: '',
  };
})();
