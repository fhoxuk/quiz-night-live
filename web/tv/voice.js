// Host voice: the best voice the device has for the language, and the same one for every line. On the TV that is Google's
// HD voice (Android TextToSpeech), in Microsoft Edge the natural voices (Ryan, Duarte), elsewhere the browser's own.
// Portuguese is only ever read by a voice from Portugal: without one the captions do the talking, never a Brazilian voice.
// say() returns a promise that resolves when done.
const Voice = (() => {
  const pending = new Map(), parts = new Map();
  let seq = 0, enabled = true, browserVoice = null, rate = 1.0, pitch = 1.0;
  const hasNative = () => typeof window.Native !== 'undefined' && Native.speak;
  const hasSound = () => typeof Sound !== 'undefined';   // not window.Sound: audio.js declares it with const, which is not a property of window

  const isPT = () => typeof I18N !== 'undefined' && I18N.pt;
  const ours = v => (isPT() ? /^pt[-_]PT/i : /^en/i).test(v.lang);
  if (hasNative() && Native.setLanguage) Native.setLanguage(isPT() ? 'pt' : 'en');
  // an older TV app only has English voices, and Chrome on Windows has no Portuguese one from Portugal: better silent (with captions) than read with the wrong accent
  const mute = () => hasNative() ? isPT() && !Native.setLanguage : isPT() && !browserVoice;
  // copies of recordings that versions 1.5 and 1.6 kept on the device
  try { ['qnl_voice', 'qnl_host'].forEach(n => indexedDB.deleteDatabase(n)); } catch (e) { }

  const isNatural = v => !!v && /natural|neural/i.test(v.name);
  // Ryan (British) and Duarte (Portugal) are Edge's natural men's voices
  const score = v => (isNatural(v) ? 60 : 0) + (/en[-_]GB/i.test(v.lang) ? 30 : /en[-_]US/i.test(v.lang) ? 20 : 0) +
    (/google/i.test(v.name) ? 15 : 0) + (/\b(ryan|duarte)\b/i.test(v.name) ? 5 : 0);
  const browserVoices = () => window.speechSynthesis ? speechSynthesis.getVoices().filter(v => ours(v) && !(offline && !v.localService)).sort((a, b) => score(b) - score(a)) : [];
  let offline = false, failed = 0;   // online voices that keep failing (no internet) are left alone for the rest of the visit
  function pickBrowserVoice(preferred) {
    const vs = browserVoices();
    browserVoice = vs.find(v => v.name === preferred) || vs[0] || null;
  }
  let loaded = null;   // browsers hand over their voices a moment after the page opens
  if (window.speechSynthesis) {
    pickBrowserVoice();
    loaded = new Promise(res => {
      if (speechSynthesis.getVoices().length) res(); else setTimeout(res, 2500);
      speechSynthesis.onvoiceschanged = () => { const had = browserVoice; pickBrowserVoice(Voice._preferred); res(); if (Voice.onchange && had !== browserVoice) Voice.onchange(); };
    });
  }

  function list() {
    if (hasNative()) { try { return JSON.parse(Native.voices()).map(v => v.name); } catch (e) { return []; } }
    return browserVoices().map(v => v.name);
  }
  function setVoice(name) {
    Voice._preferred = name;
    if (hasNative()) Native.setVoice(name || '');
    else pickBrowserVoice(name);
  }

  // Strip emoji / symbols that TTS engines read out awkwardly
  const clean = t => String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

  // ------------------------------------------------------------------------------------------ the TV's own voice
  // Expressive delivery: each sentence gets its own speed and pitch so the host sounds excited rather than flat.
  // Kept small: a voice pushed far from its own speed and pitch gets hard to understand.
  const BASE_PITCH = 1.02;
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
      if (/(\.\.\.|…)$/.test(p)) { r = 0.9; pi = 0.96; }               // drama: slow down, go low
      else if (/!$/.test(p)) {
        if (words <= 3) { r = 0.97; pi = 1.08; }                          // "Yes!" "Boom!": big and bright
        else { r = 1.04; pi = 1.05; }                                    // hype: quicker and higher
      } else if (/\?$/.test(p)) { r = 1; pi = 1.03; }                   // questions lift
      return { text: p, rate: r, pitch: pi };
    });
  }
  // speaks text with the TV voice; resolves when it is done (or after a safety timeout)
  function speakTts(text, opts) {
    const r = (opts.rate || 1) * rate, est = 900 + text.length * (isPT() ? 85 : 62) / r;
    const id = 'p' + (++seq);
    // Edge's natural voices already have good intonation: give them the whole line, as it is
    const natural = !hasNative() && isNatural(browserVoice);
    const ph = natural ? [{ text, rate: 1, pitch: 1 / BASE_PITCH }] : phrases(text);
    return new Promise(resolve => {
      const done = () => { if (parts.has(id)) { parts.delete(id); resolve(); } };
      parts.set(id, done);
      setTimeout(done, est + 4000);
      try {
        ph.forEach((p, i) => {
          const last = i === ph.length - 1, pid = last ? id : id + '.' + i;
          const pr = r * p.rate, pp = (opts.pitch || pitch) * BASE_PITCH * p.pitch;
          if (hasNative()) Native.speak(pid, p.text, pr, pp);
          else if (window.speechSynthesis) {
            const u = new SpeechSynthesisUtterance(p.text);
            if (browserVoice) u.voice = browserVoice;
            u.lang = browserVoice ? browserVoice.lang : isPT() ? 'pt-PT' : 'en-GB';
            u.rate = pr; u.pitch = pp;
            const online = browserVoice && !browserVoice.localService;
            u.onend = () => { if (online) failed = 0; if (last) done(); };
            u.onerror = e => {
              if (/cancel|interrupt/.test(e.error)) { done(); return; }
              if (online && ++failed >= 2) { offline = true; pickBrowserVoice(Voice._preferred); }
              if (last) setTimeout(done, est * 0.5);
            };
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
        await before;
        if (!hasNative()) await loaded;
        if (!alive()) return;
        if (mute()) { if (hasSound()) Sound.duck(false); await new Promise(r => setTimeout(r, Math.min(2600, 500 + text.length * 25))); }   // the caption stays long enough to be read
        else await speakTts(text, opts);
      })().then(finish, finish);
    });
  }
  function stop() {
    try { if (hasNative()) Native.stopSpeaking(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
    [...parts.values()].forEach(f => f());
    [...pending.values()].forEach(f => f());
  }
  return {
    say, stop, list, setVoice,
    _done(id) { const f = parts.get(id) || pending.get(id); if (f) f(); },
    set enabled(v) { enabled = v; if (!v) stop(); }, get enabled() { return enabled; },
    set rate(v) { rate = +v || 1; }, get rate() { return rate; },
    /** '' when the voice is good; 'none' when this browser has no voice for the language; 'plain' when it only has a basic one. */
    get lack() { if (hasNative()) return ''; return !browserVoice ? 'none' : isNatural(browserVoice) ? '' : 'plain'; },
    get voiceName() { return hasNative() ? '' : browserVoice ? browserVoice.name : ''; },
    onchange: null, _preferred: '',
  };
})();
