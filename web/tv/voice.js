// Host voice: one voice at a time, never a mix. The host is recorded (see "the recorded host" below). Only if the
// recordings cannot be had does the device's own voice (Android TextToSpeech or the browser) read, and then every line.
// say() returns a promise that resolves when done.
const Voice = (() => {
  const pending = new Map(), parts = new Map();
  let seq = 0, enabled = true, browserVoice = null, rate = 1.0, pitch = 1.0;
  const hasNative = () => typeof window.Native !== 'undefined' && Native.speak;
  const hasSound = () => typeof Sound !== 'undefined';   // not window.Sound: audio.js declares it with const, which is not a property of window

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

  // ------------------------------------------------------------------------------------------ the recorded host
  // One person's voice, recorded once for every line, question, answer and common first name (dev/voice-maker), kept on
  // the game's own site and copied to this device. shared/spoken.js cuts a line into recordings. Something that was never
  // recorded, such as a rare name, is only shown: the device's voice never fills a gap, so the host never changes voice.
  // The device's voice reads everything only if the recordings cannot be had at all (no internet and no copy yet).
  const Rec = (() => {
    let base = 'https://fhoxuk.github.io/quiz-night-live/voice/';
    try { base = localStorage.getItem('qnl_voice_url') || base; } catch (e) { }
    const WAIT = 3000, LOST = 3, REST = 15 * 60000;
    let lang = '', index = null, loading = null, names = null, lost = 0, restUntil = 0, full = false, filling = false;
    const mem = new Map(), live = new Set();   // mem: id -> promise of the decoded sound
    // IndexedDB rather than the Cache API: the PC version can run from a plain http address, where that one is missing
    const db = new Promise(res => {
      try {
        const r = indexedDB.open('qnl_host', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('clips');
        r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null);
        indexedDB.deleteDatabase('qnl_voice');   // the online voice of version 1.5
      } catch (e) { res(null); }
    });
    const idb = (mode, fn) => db.then(d => d && new Promise(res => {
      try { const t = d.transaction('clips', mode), q = fn(t.objectStore('clips')); t.oncomplete = () => res(q ? q.result : true); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); }
    }));
    const get = (path, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(base + path, { signal: c.signal }).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); }).finally(() => clearTimeout(t)); };
    const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    // index.json: { clips: { id: [pack, start, length] }, packs: [file names], names: [keys] }
    function open() {
      const l = isPT() ? 'pt' : 'en';
      if (l !== lang) { lang = l; index = null; loading = null; names = null; mem.clear(); lost = 0; restUntil = 0; if (full) setTimeout(fill, 4000); }
      if (!loading) loading = (async () => {
        let j = null;
        try { j = JSON.parse(new TextDecoder().decode(await get(l + '/index.json', 8000))); idb('readwrite', s => s.put(j, l + '/index')); }
        catch (e) { j = await idb('readonly', s => s.get(l + '/index')); }
        if (l !== lang) return;
        if (!j || !j.clips) { setTimeout(() => { if (l === lang && !index) { loading = null; open(); } }, 60000); return; }
        names = new Map(); j.names.forEach(k => { const p = '@' + plain(k.slice(1)); if (!names.has(p)) names.set(p, k); });
        index = j;
      })();
      return loading;
    }
    const has = k => !!index && !!index.clips[Spoken.id(k)];
    // "João", "Joao" and "João Pedro" are all called João
    const nameOf = n => { const k = Spoken.nameKey(n), w = k.split(' '); for (const x of [k, w[0]]) { if (has(x)) return x; const y = names && names.get('@' + plain(x.slice(1))); if (y && has(y)) return y; } return null; };
    function audio() {
      if (!hasSound() || !Sound.ctx) return null;
      return Sound.ctx.state === 'running' ? Sound.ctx : null;
    }
    function clip(id) {
      if (!mem.has(id)) {
        const l = lang, where = index.clips[id], p = (async () => {
          let b = await idb('readonly', s => s.get(l + '/' + id));
          if (!b || b.v !== index.packs[where[0]]) { const d = await get(l + '/c/' + id + '.mp3?' + index.packs[where[0]].slice(-12, -4), 9000); b = { d, v: index.packs[where[0]] }; idb('readwrite', s => s.put(b, l + '/' + id)); }
          return new Promise((res, rej) => Sound.ctx.decodeAudioData(b.d.slice(0), res, rej));
        })();
        p.catch(() => mem.delete(id));
        mem.set(id, p);
        if (mem.size > 90) mem.delete(mem.keys().next().value);
      }
      return mem.get(id);
    }
    /** The recordings that make up a line: [{ id, gap }], gap = the pause before it. */
    function plan(text) {
      const out = [];
      Spoken.units(text, has, nameOf).forEach(u => {
        if (u.key) out.push({ id: Spoken.id(u.key), gap: 0.1, k: u.key });
        else if (u.names) u.names.forEach((k, i) => out.push({ id: Spoken.id(k), gap: i ? 0.02 : 0.1, k }));
      });
      return out;
    }
    // copies all of this language's recordings to this device, a pack at a time, so later games need no internet for them
    async function fill() {
      if (filling || !full) return; filling = true;
      try {
        await open(); const j = index, l = lang; if (!j) return;
        const by = j.packs.map(() => []); Object.keys(j.clips).forEach(id => by[j.clips[id][0]].push(id));
        for (let i = 0; i < j.packs.length && l === lang; i++) {
          const mark = l + '/pack/' + j.packs[i];
          if (await idb('readonly', s => s.get(mark))) continue;
          const b = await get(l + '/' + j.packs[i], 120000);
          const ok = await idb('readwrite', s => { by[i].forEach(id => { const [, at, n] = j.clips[id]; s.put({ d: b.slice(at, at + n), v: j.packs[i] }, l + '/' + id); }); s.put(1, mark); });
          if (!ok) return;   // no room on this device: clips then come one by one
          await new Promise(r => setTimeout(r, 400));
        }
      } catch (e) { setTimeout(fill, 90000); } finally { filling = false; }
    }
    return {
      audio,
      /** Resolves true when the recorded host is the one to read (or to stay silent), false when the device's voice must. */
      async host() {
        if (!audio()) return false;
        open(); if (!index) await Promise.race([loading, new Promise(r => setTimeout(r, 2500))]);
        return !!index && Date.now() > restUntil;
      },
      /** Plays a line. Resolves true at its end, or false if nothing in it could be played. */
      async play(text, alive) {
        const want = plan(text); if (!want.length) return false;
        const late = new Promise(r => setTimeout(r, WAIT, null));
        const got = (await Promise.all(want.map(w => Promise.race([clip(w.id).catch(() => null), late]).then(b => b && { b, gap: w.gap })))).filter(Boolean);
        if (!got.length) { if (++lost >= LOST) { lost = 0; restUntil = Date.now() + REST; } return false; }
        lost = 0;
        const c = audio(); if (!c || !alive()) return true;
        let t = c.currentTime + 0.03, last = null;
        got.forEach((g, i) => {
          const s = c.createBufferSource(); s.buffer = g.b; s.connect(c.destination);
          if (i) t += g.gap; s.start(t); t += g.b.duration; live.add(s); s.onended = () => live.delete(s); last = s;
        });
        await new Promise(res => { last.addEventListener('ended', res); setTimeout(res, (t - c.currentTime) * 1000 + 1500); });
        return true;
      },
      /** Gets a line ready that will be needed in a moment. */
      prep(text) { text = clean(text); if (text && enabled && audio() && index) plan(text).forEach(w => clip(w.id).catch(() => { })); },
      keep() { full = true; setTimeout(fill, 4000); },
      plan, open, stop() { live.forEach(s => { try { s.stop(); } catch (e) { } }); live.clear(); },
      get count() { return index ? Object.keys(index.clips).length : 0; },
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

  let turn = Promise.resolve();   // one line at a time: when several people join at once, each is welcomed in turn
  function say(text, opts = {}) {
    text = clean(text);
    if (!enabled || !text) return new Promise(r => setTimeout(r, (opts.silentMs != null ? opts.silentMs : Math.min(2600, 500 + text.length * 25)) / (window.QNL_SPEED || 1)));
    const id = 'v' + (++seq);
    if (hasSound()) Sound.duck(true);
    const before = turn; let next; turn = new Promise(r => { next = r; });
    return new Promise(resolve => {
      const finish = () => {
        if (!pending.has(id)) return;
        pending.delete(id);
        if (!pending.size && hasSound()) Sound.duck(false);
        next(); resolve();
      };
      pending.set(id, finish);
      const alive = () => pending.has(id);
      (async () => {
        if (!opts.device) await before;
        if (!alive()) return;
        if (opts.device || !(await Rec.host())) { if (alive() && !mute()) await speakTts(text, opts); return; }
        // nothing recorded, or it came too late: the caption stays long enough to be read
        if (alive() && !(await Rec.play(text, alive)) && alive()) await new Promise(r => setTimeout(r, Math.min(2600, 500 + text.length * 25)));
      })().then(finish, finish);
    });
  }
  function stop() {
    try { if (hasNative()) Native.stopSpeaking(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
    Rec.stop();
    [...parts.values()].forEach(f => f());
    [...pending.values()].forEach(f => f());
  }
  return {
    say, stop, list, setVoice,
    _done(id) { const f = parts.get(id) || pending.get(id); if (f) f(); },
    set enabled(v) { enabled = v; if (!v) stop(); }, get enabled() { return enabled; },
    set rate(v) { rate = +v || 1; }, get rate() { return rate; },
    prep: Rec.prep, keep: Rec.keep, plan: Rec.plan, open: Rec.open,
    get clips() { return Rec.count; },
    _preferred: '',
  };
})();
