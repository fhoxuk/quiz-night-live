// every piece of text in some code, also inside ${...}; a gap becomes the sign \u00a7
function literals(code) {
  const out = [];
  const read = (i, q) => {   // from just after the opening quote; returns the index after the closing one
    let s = '';
    for (; i < code.length && code[i] !== q; i++) {
      if (code[i] === '\\') { s += code[i] + code[++i]; continue; }
      if (q === '`' && code[i] === '$' && code[i + 1] === '{') { i = skip(i + 2); s += '\u00a7'; continue; }
      s += code[i];
    }
    out.push(s); return i + 1;
  };
  const skip = (i, top) => {   // code up to the closing brace; returns its index
    for (let d = 0; i < code.length; i++) {
      const c = code[i];
      if (c === "'" || c === '"' || c === '`') { i = read(i + 1, c) - 1; continue; }
      if (c === '{') d++; else if (c === '}' && --d < 0 && !top) return i;
    }
    return i;
  };
  skip(0, true); return out;
}
// Runs inside the game's own TV page and lists everything the host can say there, in the page's language.
// Returns [{ k: key, t: text to read, g: group }]. Groups: host, name, q (questions and answers).
async function collectLines(names) {
  const out = new Map(), gaps = new Set();
  const add = (text, g) => { text = spoken(String(text)).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim(); Spoken.sentences(text).forEach(s => put(s, g)); };
  const put = (s, g) => { const k = Spoken.key(s); if (k && !out.has(k)) out.set(k, { k, t: s, g }); };
  const whole = (text, g) => put(spoken(String(text)), g);          // kept in one piece, even "St. Paul's"
  const src = f => fetch(f + '?c').then(r => r.text());
  // 1. the script: every line of every pool. Names and answers are sentences of their own, so they just drop out
  const fixed = t => Spoken.sentences(t).filter(s => !/\{\w+\}/.test(s)).forEach(s => put(s, 'host'));
  const COL = Object.keys(SIMON), TIMES = []; for (let t = 5; t <= 9; t++) TIMES.push(String(t), t + '.5');
  for (const l of Host.all()) {
    if (/\{col\}/.test(l)) COL.forEach(c => fixed(l.replace('{col}', I18N.tr(c))));
    else if (/\{t\}/.test(l)) TIMES.forEach(t => fixed(l.replace('{t}', I18N.decimals(t))));
    else fixed(l);
  }
  // 2. lines in the game code. A ${...} gap must be a sentence of its own; the others are listed by hand below
  for (const f of ['tv.js', 'echo.js', 'gp.js', 'turbo.js']) {
    for (const line of (await src(f)).split('\n')) {
      if (!/\b(say|sayBg|Voice\.say)\(|rules:|correct: \[/.test(line) || /^(async )?function say/.test(line)) continue;
      const at = /rules:/.test(line) ? line.indexOf('rules:') : line.search(/\b(say|sayBg|Voice\.say)\(|correct: \[/);
      literals(line.slice(at)).forEach(raw => {
        if (!/[.!?…]/.test(raw) || /[<>]|=>/.test(raw)) return;
        const t = raw.replace(/\\x27|\\'/g, "'").replace(/\\"/g, '"').trim();
        if (!/\u00a7/.test(t)) { add(t, 'host'); return; }   // translated as a whole
        // a gap next to a whole sentence is a sentence too, or nothing
        Spoken.sentences(t.replace(/([.!?…])\u00a7/g, '$1 ').replace(/(^|[.!?…] )\u00a7 ?(?=\p{Lu})/gu, '$1')).forEach(s => { if (!/\u00a7/.test(s)) add(s, 'host'); else if (/\p{L}{2}/u.test(s)) gaps.add(s); });
      });
    }
  }
  Object.entries(INFO).forEach(([k, i]) => { add(i.title + '!', 'host'); if (i.rules) add(i.rules, 'host'); });
  for (let n = 1; n <= 12; n++) add(`Round ${n}!`, 'host');
  [...new Set(Object.values(LADDERS).flat())].forEach(v => add(`For ${fmt(v)} points!`, 'host'));
  LETTERS.slice ? [...LETTERS].slice(0, 4).forEach(l => { put(l + '.', 'host'); add(`You've gone with ${l}.`, 'host'); add(`The family says ${l}!`, 'host'); }) : 0;
  COUNT_SETS.flat().forEach(([e, n]) => { add(`Count the ${n}!`, 'host'); add(`How many ${e} ${n} were there?`, 'host'); });
  add("It was this one, because it looks different!", 'host'); add('Find the odd one out!', 'host'); add('Which tune is this?', 'host');
  Object.values(INFO).filter(i => /Final/.test(i.title)).forEach(i => add(`It's time for ${i.title}!`, 'host'));
  for (let n = 2; n <= 9; n++) { add(`Spot the ${n} differences!`, 'host'); add(`Find the ${n} differences. Go!`, 'host'); add(`${n} things have changed. Find them!`, 'host'); add(`${n} balloons went pop!`, 'host'); }
  add('One balloon went pop!', 'host');
  Object.values(CATEGORIES).forEach(c => { add(`The category is ${c}. Make your bets now!`, 'host'); add(`${c}! Answer fast to race ahead. Go!`, 'host'); });
  Object.entries(SIMON).forEach(([c, v]) => [c, ...v.hints.map(h => `the colour of ${h}`)].forEach(w => { add(`Simon says, tap ${w}!`, 'host'); add(`tap ${w}!`, 'host'); }));
  ODD_SETS.forEach(o => { add(o.q, 'host'); add(`It was this one, because ${o.why}!`, 'host'); });
  ZOOM_SET.forEach(([, n]) => add(`It's a ${n}!`, 'host'));
  LOGO_SET.forEach(([n]) => add(`It's ${n}!`, 'host'));
  CARD_NAMES.forEach(r => SUITS.forEach(s => add(`the ${r} of ${s[1]}.`, 'host')));
  Object.values(HANGMAN_WORDS).forEach(c => { add(`Time for Hangman! The topic is ${c.title}. Guess a letter on your phone: every right letter scores, but every wrong one builds the gallows!`, 'host'); add(`This time the topic is ${c.title}.`, 'host'); });
  (typeof hangmanAll === 'function' ? hangmanAll() : Object.values(HANGMAN_WORDS).flatMap(c => c.words)).forEach(w => whole(w + '.', 'q'));
  // 3. the questions of this language
  QBANK.mc.forEach(q => { whole(q.q, 'q'); q.answers.forEach(a => whole(a + '.', 'q')); });
  QBANK.tf.forEach(q => whole(q.q, 'q'));
  QBANK.num.forEach(q => { whole(q.q, 'q'); whole(itWas(q), 'q'); });
  QBANK.order.forEach(q => whole(q.q + '.', 'q'));
  QBANK.emoji.forEach(q => q.answers.forEach(a => whole(a + '.', 'q')));
  if (QBANK.tune) QBANK.tune.forEach(q => whole(q.name + '.', 'q'));
  names.forEach(n => { const k = Spoken.nameKey(n); if (!out.has(k)) out.set(k, { k, t: n + '!', g: 'name' }); });
  return { lines: [...out.values()].map(x => ({ id: Spoken.id(x.k), ...x })), gaps: [...gaps] };
}
