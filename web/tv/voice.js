// Host voice. Uses Android TV's native TextToSpeech (via the app bridge) when available,
// otherwise the browser's speechSynthesis. say() returns a promise that resolves when done.
const Voice = (() => {
  const pending = new Map();
  let seq = 0, enabled = true, browserVoice = null, rate = 1.0, pitch = 1.0;
  const hasNative = () => typeof window.Native !== 'undefined' && Native.speak;

  function pickBrowserVoice(preferred) {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
    if (!vs.length) return;
    const score = v => (preferred && v.name === preferred ? 1000 : 0) + (/natural|neural|online/i.test(v.name) ? 60 : 0) +
      (/en-GB/i.test(v.lang) ? 30 : /en-US/i.test(v.lang) ? 20 : 0) + (/google/i.test(v.name) ? 15 : 0) + (/male/i.test(v.name) ? 3 : 0);
    browserVoice = vs.sort((a, b) => score(b) - score(a))[0];
  }
  if (window.speechSynthesis) {
    pickBrowserVoice();
    speechSynthesis.onvoiceschanged = () => pickBrowserVoice(Voice._preferred);
  }

  function list() {
    if (hasNative()) { try { return JSON.parse(Native.voices()).map(v => v.name); } catch (e) { return []; } }
    if (window.speechSynthesis) return speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)).map(v => v.name);
    return [];
  }
  function setVoice(name) {
    Voice._preferred = name;
    if (hasNative()) Native.setVoice(name || '');
    else pickBrowserVoice(name);
  }

  // Strip emoji / symbols that TTS engines read out awkwardly
  const clean = t => String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

  // Expressive delivery: each sentence gets its own speed and pitch so the host sounds excited rather than flat.
  const BASE_PITCH = 1.03, BASE_RATE = 1.04;
  function sentences(text) {
    const out = [], re = /([.!?…]+["')]*)\s+/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m[1] === '.' && /\b(Mr|Mrs|Ms|Dr|St|Mt|vs|No|etc)$/i.test(text.slice(last, m.index))) continue;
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
      if (/(\.\.\.|â¦)$/.test(p)) { r = 0.85; pi = 0.94; }              // drama: slow down, go low
      else if (/!$/.test(p)) {
        if (words <= 3) { r = 0.97; pi = 1.13; }                          // "Yes!" "Boom!" â big and bright
        else { r = 1.1; pi = 1.07; }                                     // hype: quicker and higher
      } else if (/\?$/.test(p)) { r = 1.02; pi = 1.05; }                // questions lift
      return { text: p, rate: r, pitch: pi };
    });
  }

  function say(text, opts = {}) {
    text = clean(text);
    const r = (opts.rate || 1) * rate;
    const est = 900 + text.length * 62 / r;
    if (!enabled || !text) return new Promise(r => setTimeout(r, (opts.silentMs != null ? opts.silentMs : Math.min(2600, 500 + text.length * 25)) / (window.QNL_SPEED || 1)));
    const id = 'v' + (++seq);
    if (window.Sound) Sound.duck(true);
    const parts = opts.flat ? [{ text, rate: 1, pitch: 1 }] : phrases(text);
    return new Promise(resolve => {
      const finish = () => {
        if (!pending.has(id)) return;
        pending.delete(id);
        if (!pending.size && window.Sound) Sound.duck(false);
        resolve();
      };
      pending.set(id, finish);
      setTimeout(finish, est + 4000); // safety net if the engine never reports back
      try {
        parts.forEach((ph, i) => {
          const last = i === parts.length - 1, pid = last ? id : id + '.' + i;
          const pr = r * BASE_RATE * ph.rate, pp = (opts.pitch || pitch) * BASE_PITCH * ph.pitch;
          if (hasNative()) Native.speak(pid, ph.text, pr, pp);
          else if (window.speechSynthesis) {
            const u = new SpeechSynthesisUtterance(ph.text);
            if (browserVoice) u.voice = browserVoice;
            u.lang = browserVoice ? browserVoice.lang : 'en-GB';
            u.rate = pr; u.pitch = pp;
            if (last) { u.onend = finish; u.onerror = finish; }
            speechSynthesis.speak(u);
          } else if (last) setTimeout(finish, est);
        });
      } catch (e) { finish(); }
    });
  }
  function stop() {
    try { if (hasNative()) Native.stopSpeaking(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
    [...pending.values()].forEach(f => f());
  }
  return {
    say, stop, list, setVoice,
    _done(id) { const f = pending.get(id); if (f) f(); },
    set enabled(v) { enabled = v; if (!v) stop(); }, get enabled() { return enabled; },
    set rate(v) { rate = +v || 1; }, get rate() { return rate; },
    _preferred: '',
  };
})();
