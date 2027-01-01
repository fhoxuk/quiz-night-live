'use strict';
/* Languages. The game is written in English; in Portuguese every text is translated at the last moment, where it is
   shown (a watcher on the page) or spoken (say() in tv.js), using the list in pt-text.js. Text without a translation
   simply stays as it is, so a new screen still works before it has been translated.
   The TV decides the language of the game (Settings > Language) and tells the phones with every screen it sends. */
const I18N = (() => {
  const LANGS = { en: 'English', pt: 'Português' };
  let lang = 'en';
  try { lang = localStorage.getItem('qnl_lang') || ''; } catch (e) { lang = ''; }
  if (!LANGS[lang]) lang = /^pt/i.test(navigator.language || '') ? 'pt' : 'en';

  // ------------------------------------------------------------ the dictionary
  const RAW_TOKENS = 'name names old q a l word e icon v'.split(' ');   // copied as they are
  const NUM_TOKENS = 'n m pts'.split(' ');
  const ANY_TOKENS = 'q a'.split(' ');                                   // may contain ! and ?
  const exact = new Map(), patterns = [], cache = new Map(), missing = new Set();
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function build() {
    if (exact.size || typeof PT_TEXT === 'undefined') return;
    PT_TEXT.split('\n').forEach(line => {
      const k = line.indexOf(' => ');
      if (k < 0 || line.startsWith('//')) return;
      const en = line.slice(0, k).trim(), pt = line.slice(k + 4).trim();
      if (!/\{\w+\}/.test(en)) { exact.set(en, pt); return; }
      const names = [];
      const src = en.split(/(\{\w+\})/).map(p => {
        const t = /^\{(\w+)\}$/.exec(p);
        if (!t) return reEsc(p);
        names.push(t[1]);
        return NUM_TOKENS.includes(t[1]) ? '(\\d[\\d.,\\s\\u00a0\\u202f]*?)' : ANY_TOKENS.includes(t[1]) ? '([\\s\\S]+?)' : '((?:[^!?.]|\\.(?!\\s))+?)';   // a gap never runs on into the next sentence
      }).join('');
      patterns.push({ re: new RegExp('^' + src + '$'), names, pt, weight: en.replace(/\{\w+\}/g, '').length });
    });
    patterns.sort((a, b) => b.weight - a.weight);   // the most specific sentence wins
  }

  // ------------------------------------------------------------ Portuguese articles
  const FEM = new Set('chave nuvens dama'.split(' ')), MASC = new Set('planeta coala'.split(' '));
  function feminine(s) {
    const w = s.toLowerCase().split(/[\s-]/)[0];
    return FEM.has(w) || (!MASC.has(w) && !/^(guarda|bicho)$/.test(w) && /(a|ã|as|ãs)$/.test(w));
  }
  const FILTERS = {
    um: s => (feminine(s) ? 'uma ' : 'um ') + s.charAt(0).toLowerCase() + s.slice(1),
    o: s => (feminine(s) ? 'a ' : 'o ') + s,
    os: s => (feminine(s) ? 'as ' : 'os ') + s,
    quantos: s => (feminine(s) ? 'Quantas ' : 'Quantos ') + s,
  };
  const decimals = s => s.replace(/^(\d+)\.(\d+)$/, '$1,$2');   // 5.50 -> 5,50

  // ------------------------------------------------------------ translating
  function fill(p, m) {
    const v = {};
    p.names.forEach((n, i) => { const s = m[i + 1].trim(); v[n] = NUM_TOKENS.includes(n) ? decimals(s) : RAW_TOKENS.includes(n) ? s : tr(decimals(s)); });
    return p.pt.replace(/\{(\w+)(?:\|(\w+))?\}/g, (_, n, f) => (f ? FILTERS[f](v[n]) : v[n]));
  }
  // one phrase: exact line, the same without its final punctuation, or a line with gaps
  function phrase(s) {
    if (exact.has(s)) return exact.get(s);
    const m = /^([\s\S]*?)([.!?…:]+)$/.exec(s);
    if (m && exact.has(m[1])) return exact.get(m[1]).replace(/[.!?…:]+$/, '') + m[2];
    for (const p of patterns) { const r = p.re.exec(s); if (r) return fill(p, r); }
    if (m) for (const p of patterns) { const r = p.re.exec(m[1]); if (r) return fill(p, r) + m[2]; }
    return null;
  }
  function translate(s) {
    let r = phrase(s);
    if (r != null) return r;
    if (s.includes(' · ')) return s.split(' · ').map(tr).join(' · ');
    const parts = s.match(/[\s\S]+?(?:[.!?…]+["')]*(?=\s)|$)/g);   // several sentences: one at a time
    if (parts && parts.length > 1) {
      const out = parts.map(p => { const t = p.trim(); return t ? tr(t) : ''; }).filter(Boolean).join(' ');
      return out;
    }
    if (window.QNL_I18N_LOG) missing.add(s);
    return s;
  }
  // text -> text in the current language (emoji and symbols around it are kept)
  function tr(text) {
    if (lang === 'en' || text == null) return text;
    text = String(text);
    if (!/[A-Za-z]/.test(text)) return /^\s*\d+\.\d{2,3}\s*$/.test(text) ? text.replace('.', ',') : text;
    const hit = cache.get(text); if (hit !== undefined) return hit;
    build();
    const flat = text.replace(/\s+/g, ' ');
    const m = /^([^A-Za-zÀ-ÿ0-9]*)([\s\S]*?)((?:\s|\p{Extended_Pictographic}|\uFE0F|\u200D)*)$/u.exec(flat);
    const core = m[2] !== flat.trim() ? phrase(m[2]) : null;   // without the emoji around it first
    const whole = core == null ? phrase(flat.trim()) : null;
    const out = whole != null ? (/^\s/.test(flat) ? ' ' : '') + whole + (/\s$/.test(flat) ? ' ' : '') : m[1] + (core != null ? core : translate(m[2])) + m[3];
    if (cache.size > 4000) cache.clear();
    cache.set(text, out);
    return out;
  }

  // ------------------------------------------------------------ the page
  const seen = new WeakMap();   // text node -> { src, out }
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function node(n) {
    const rec = seen.get(n), now = n.data;
    if (rec && rec.out === now) return;
    const out = tr(now);
    if (out !== now) { seen.set(n, { src: now, out }); n.data = out; }
  }
  function walk(root) {
    if (root.nodeType === 3) { if (!root.parentNode || !/^(SCRIPT|STYLE)$/.test(root.parentNode.nodeName)) node(root); return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME)$/.test(root.nodeName)) return;
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (it.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(it.currentNode.parentNode.nodeName)) node(it.currentNode);
    ATTRS.forEach(a => [root, ...root.querySelectorAll(`[${a}]`)].forEach(e => { const v = e.getAttribute && e.getAttribute(a); if (v) { const t = tr(v); if (t !== v) e.setAttribute(a, t); } }));
  }
  const watcher = new MutationObserver(list => list.forEach(m => {
    if (m.type === 'characterData') node(m.target); else m.addedNodes.forEach(walk);
  }));
  function start() {
    document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en';
    if (lang === 'en' || !document.body) return;
    walk(document.body);
    watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function restore() {   // back to English: put the original text back
    watcher.disconnect();
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (it.nextNode()) { const r = seen.get(it.currentNode); if (r && r.out === it.currentNode.data) it.currentNode.data = r.src; }
  }
  // change language. Phones switch on the spot; the TV page reloads afterwards (it also swaps the question bank)
  function set(l, live = true) {
    if (!LANGS[l]) return;
    try { localStorage.setItem('qnl_lang', l); } catch (e) { }
    if (l === lang || !live) return;
    if (lang !== 'en') restore();
    lang = l; cache.clear(); start();
  }
  ['confirm', 'alert', 'prompt'].forEach(f => { const orig = window[f]; window[f] = (t, ...r) => orig.call(window, tr(t), ...r); });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  return {
    LANGS, tr, set, missing,
    get lang() { return lang; },
    get pt() { return lang === 'pt'; },
    get locale() { return lang === 'pt' ? 'pt-PT' : 'en-GB'; },
    get and() { return lang === 'pt' ? ' e ' : ' and '; },
    decimals: s => (lang === 'pt' ? decimals(String(s)) : s),
  };
})();
