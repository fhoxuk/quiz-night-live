'use strict';
/* =====================================================================
   QUIZ NIGHT LIVE - TV host screen + game engine
   The TV page is the "brain": phones only render what the TV tells them.
   ===================================================================== */

// ---------------------------------------------------------------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString(I18N.locale);
const numOf = (n, unit) => unit ? `${fmt(n)} ${unit}` : String(Math.round(n));   // no unit means a year: 1912, not 1,912
const LETTERS = ['A', 'B', 'C', 'D'];
const COLORS = { red: '#ff4d6d', orange: '#ff9f1c', yellow: '#ffd60a', green: '#38d66b', teal: '#22d3ee', blue: '#4d7cff', purple: '#b55cff', pink: '#ff6ec7' };
const LEVEL_NAMES = { 1: 'Little Ones (5-8)', 2: 'Kids (9-12)', 3: 'Teens (13-17)', 4: 'Adults' };
const LEVEL_SHORT = { 1: '🧸 Little Ones', 2: '🎒 Kids', 3: '🎧 Teens', 4: '🎓 Adults' };
const colorHex = c => COLORS[c] || '#888';
const CAT_ICON = { gen: '🧠', ani: '🐾', sci: '🔬', space: '🚀', geo: '🌍', his: '🏛️', ent: '🎬', tech: '🎮', crazy: '🤪', mus: '🎵', spo: '⚽', food: '🍕', words: '🔤', math: '🔢' };
const listNames = names => names.length <= 1 ? (names[0] || '') : names.slice(0, -1).join(', ') + I18N.and + names[names.length - 1];

// ---------------------------------------------------------------- settings
const DEFAULTS = { age: 'mixed', maxPlayers: 6, length: 'standard', speed: 'medium', wheel: true, voice: true, readAnswers: true, music: 6, sfx: 8, voiceName: '', voiceNamePt: '', cats: Object.keys(CATEGORIES) };
const S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('qnl_settings') || '{}'));
// switch on categories added in later versions (settings saved earlier only list the old ones)
if (!Array.isArray(S.catsKnown)) S.catsKnown = Object.keys(CATEGORIES).filter(k => k !== 'tech' && k !== 'crazy');
Object.keys(CATEGORIES).forEach(k => { if (!S.catsKnown.includes(k)) { S.catsKnown.push(k); if (!S.cats.includes(k)) S.cats.push(k); } });
if (!['slow', 'medium', 'fast'].includes(S.speed)) S.speed = ({ relaxed: 'slow', fast: 'fast' }[S.timer] || 'medium');
const VOICE_KEY = I18N.pt ? 'voiceNamePt' : 'voiceName'; // each language remembers its own voice
function saveSettings() { localStorage.setItem('qnl_settings', JSON.stringify(S)); applySettings(); }
function applySettings() { Sound.setVolumes(S.music / 10, S.sfx / 10); Voice.enabled = S.voice; Voice.rate = { slow: 0.95, medium: 1.03, fast: 1.12 }[S.speed] || 1; if (S[VOICE_KEY]) Voice.setVoice(S[VOICE_KEY]); }
// Game speed: answer time, dramatic pauses, and whether the host reads the options aloud
const timeFactor = () => ({ slow: 1.3, medium: 0.75, fast: 0.6 }[S.speed] || 1);
const paceFactor = () => ({ slow: 1, medium: 0.35, fast: 0.2 }[S.speed] || 1);
const isFast = () => S.speed === 'fast';
const readOptions = () => S.readAnswers && S.voice && S.speed === 'slow';

const Used = {
  set: new Set(JSON.parse(localStorage.getItem('qnl_used') || '[]')),
  add(id) { this.set.add(id); localStorage.setItem('qnl_used', JSON.stringify([...this.set].slice(-2500))); },
  clear() { this.set.clear(); localStorage.setItem('qnl_used', '[]'); },
};

// ---------------------------------------------------------------- game state
const SeenRules = new Set(JSON.parse(localStorage.getItem('qnl_seen') || '[]'));
const G = { phase: 'boot', abort: null, segIdx: 0, plan: [], usedNow: new Set(), paused: false };
let handler = null; // current phone-input handler (player, msg)
const players = [];

// ---------------------------------------------------------------- clock (pausable timers)
const Clock = { tasks: new Set(), paused: false, last: performance.now() };
Clock.add = t => Clock.tasks.add(t);
Clock.flush = () => { for (const t of [...Clock.tasks]) { Clock.tasks.delete(t); t.done('abort'); } };
setInterval(() => {
  const n = performance.now(), dt = (n - Clock.last) * (window.QNL_SPEED || 1); Clock.last = n;
  if (Clock.paused) return;
  for (const t of [...Clock.tasks]) {
    t.left -= dt;
    if (t.onTick) t.onTick(Math.max(0, t.left));
    if (t.left <= 0 && Clock.tasks.has(t)) { Clock.tasks.delete(t); t.done('timeout'); }
  }
}, 50);

class Abort { constructor(kind) { this.kind = kind; } }
function checkAbort() { if (G.abort) throw new Abort(G.abort); }
function sleep(ms) { return new Promise(r => Clock.add({ left: ms, done: r })).then(checkAbort); }
function gate(ms, onTick) {
  let task, res;
  const p = new Promise(r => { res = r; task = { left: ms, total: ms, onTick, done: r }; Clock.add(task); });
  return { promise: p.then(v => { checkAbort(); return v; }), open(v) { if (Clock.tasks.delete(task)) res(v === undefined ? 'open' : v); }, get left() { return task.left; }, task };
}
// Host captions: whatever the host says also appears in a lower-third bar (handy for little ones, and when the voice is off)
const Caption = {
  el: null, n: 0,
  show(text) {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'caption'; this.el.innerHTML = '<span class="mic">' + ICON('mic') + 'Host</span><span class="txt"></span>'; $('#stage').appendChild(this.el); }
    this.el.querySelector('.txt').textContent = String(text).replace(/\s+/g, ' ').trim();
    this.el.classList.add('on'); return ++this.n;
  },
  hide(id) { setTimeout(() => { if (id === this.n && this.el) this.el.classList.remove('on'); }, 900); },
  clear() { this.n++; if (this.el) this.el.classList.remove('on'); },
};
// in Portuguese the game's own lines are translated here (questions and host lines already are)
const spoken = t => { t = I18N.tr(t); return I18N.pt && t ? t.charAt(0).toUpperCase() + t.slice(1) : t; };
async function say(text, opts) { text = spoken(text); checkAbort(); const c = Caption.show(text); try { await Voice.say(text, opts); } finally { Caption.hide(c); } checkAbort(); }
function sayBg(text) { text = spoken(text); const c = Caption.show(text); Voice.say(text).then(() => Caption.hide(c)); } // fire and forget
function rest(ms) { return sleep(ms * paceFactor()); } // a pause that shrinks in fast games

// ---------------------------------------------------------------- networking
// online.js (web version only, not loaded in the TV app) adds Online play: mirror, chat, public rooms
const HAS_ONLINE = typeof Online !== 'undefined';
const OnlineMode = () => HAS_ONLINE && Online.mode;
const conns = new Map(); // connection id -> player or null
const Net = {
  ws: null,
  // Web mode: the internet relay (server/RelayServer.java) gives this screen a room code. The TV app's
  // own LAN server never sends one, so room stays null there and nothing changes.
  room: null, key: null,
  connect() {
    if (!this.room) { try { const r = JSON.parse(sessionStorage.getItem('qnl_room') || 'null'); if (r) { this.room = r.code; this.key = r.key; } } catch (e) { } }
    const q = this.room ? `&room=${encodeURIComponent(this.room)}&key=${encodeURIComponent(this.key)}` : '';
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?tv=1${q}`);
    this.ws = ws;
    ws.onmessage = e => { try { onNet(JSON.parse(e.data)); } catch (err) { console.error(err); } };
    ws.onclose = () => { conns.clear(); players.forEach(p => { p.conn = null; p.connected = false; }); setTimeout(() => Net.connect(), 1000); };
  },
  send(ids, obj) {
    if (obj.t === 'view') obj = Object.assign({ lang: I18N.lang }, obj); // phones follow the TV's language
    if (!this.ws || this.ws.readyState !== 1 || !ids || (Array.isArray(ids) && !ids.length)) return;
    this.ws.send((Array.isArray(ids) ? ids.join(',') : ids) + '\n' + JSON.stringify(obj));
  },
};

function onNet(m) {
  if (m.t === '_room') {
    const changed = Net.room !== m.code;
    Net.room = m.code; Net.key = m.key;
    try { sessionStorage.setItem('qnl_room', JSON.stringify({ code: m.code, key: m.key })); } catch (e) { }
    if (changed && G.phase === 'lobby') renderLobby();
    return;
  }
  if (m.t === '_open') { conns.set(m.id, null); Net.send(m.id, { t: 'who' }); return; }
  if (m.t === '_close') {
    const p = conns.get(m.id); conns.delete(m.id);
    if (p && p.conn === m.id) { p.conn = null; p.connected = false; renderScorebar(); if (G.phase === 'lobby') renderLobby(); }
    return;
  }
  if (m.t === '_msg') { let d; try { d = JSON.parse(m.m); } catch (e) { return; } onPhone(m.id, d); }
}

function onPhone(connId, d) {
  if (d.t === 'hello') {
    const p = players.find(x => x.cid === d.cid);
    if (p) {
      if (p.conn && p.conn !== connId) conns.set(p.conn, null);
      p.conn = connId; p.connected = true; conns.set(connId, p);
      if (HAS_ONLINE) Online.hello(connId);
      resendView(p); renderScorebar(); if (G.phase === 'lobby') renderLobby();
    } else {
      conns.set(connId, null);
      if (HAS_ONLINE) Online.hello(connId);
      sendJoin(connId);
    }
    return;
  }
  if (HAS_ONLINE && (d.t === 'voice' || d.t === 'rtc' || d.t === 'talk' || d.t === 'embed')) { const vp = conns.get(connId); if (vp || d.t === 'embed') Online.phoneMsg(vp, d, connId); return; } // online play: open mic
  const p = conns.get(connId);
  if (d.t === 'diag') { console.log(`phone ${p ? p.name : connId}: ${String(d.msg).slice(0, 300)}`); return; }
  if (d.t === 'join') {
    if (p) return;
    if (G.phase !== 'lobby') { Net.send(connId, { t: 'view', screen: 'busy', data: {} }); return; }
    if (players.length >= S.maxPlayers) { Net.send(connId, { t: 'view', screen: 'full', data: {} }); return; }
    addPlayer(connId, d);
    return;
  }
  if (!p) return;
  if (d.t === 'profile' && G.phase === 'lobby') { applyProfile(p, d); lobbyChanged(); return; }
  if (d.t === 'leave' && G.phase === 'lobby') { removePlayer(p); return; }
  if (d.t === 'start' && G.phase === 'lobby' && p === players[0]) { startGame(); return; }
  if (d.t === 'again' && G.phase === 'podium' && p === players[0]) { playAgain(); return; }
  if (handler) { try { handler(p, d); } catch (e) { console.error(e); } }
}

function sendJoin(connId) {
  Net.send(connId, { t: 'view', screen: G.phase === 'lobby' ? (players.length >= S.maxPlayers ? 'full' : 'join') : 'busy', data: joinData() });
}
function joinData() { return { mixed: S.age === 'mixed', taken: players.map(p => p.color), levels: LEVEL_NAMES, cats: CATEGORIES }; }

// ---------------------------------------------------------------- players
function cleanName(n) { return String(n || '').replace(/[<>]/g, '').trim().slice(0, 14) || I18N.tr('Player'); }
function applyProfile(p, d) {
  p.name = cleanName(d.name);
  p.avatar = String(d.avatar || '😀').slice(0, 8);
  // selfie taken on the phone: a small square JPEG sent as a data URL
  if (typeof d.photo === 'string') p.photo = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.photo) && d.photo.length < 300000 ? d.photo : '';
  console.log(`profile ${p.name}: photo ${p.photo ? Math.round(p.photo.length / 1024) + ' KB' : 'none'}${d.photo && !p.photo ? ' (rejected)' : ''}`);
  const taken = players.filter(o => o !== p).map(o => o.color);
  if (d.color && COLORS[d.color] && !taken.includes(d.color)) p.color = d.color;
  if (!p.color || taken.includes(p.color)) p.color = Object.keys(COLORS).find(c => !taken.includes(c));
  p.level = [1, 2, 3, 4].includes(+d.level) ? +d.level : 3;
  p.favs = Array.isArray(d.favs) ? [...new Set(d.favs.filter(c => CATEGORIES[c]))].slice(0, 3) : (p.favs || []);
}
function addPlayer(connId, d) {
  const p = { cid: d.cid, conn: connId, connected: true, score: 0, shown: 0, flags: {}, view: null, idx: players.length, lifelines: {} };
  applyProfile(p, d);
  players.push(p); conns.set(connId, p);
  Sound.sfx('join');
  const lv = playerLevel(p);
  sayBg(Host.line(p.photo ? 'joinPhoto' : Math.random() < 0.35 && lv === 1 ? 'joinYoung' : Math.random() < 0.25 && lv === 4 ? 'joinGrown' : 'join', { name: p.name }));
  lobbyChanged(p);
}
function removePlayer(p) {
  const i = players.indexOf(p); if (i < 0) return;
  players.splice(i, 1);
  if (p.conn) { conns.set(p.conn, null); sendJoin(p.conn); }
  players.forEach((o, k) => o.idx = k);
  Sound.sfx('leave');
  lobbyChanged();
}
function saveRoster() {
  localStorage.setItem('qnl_roster', JSON.stringify({ at: Date.now(), players: players.map(p => ({ cid: p.cid, name: p.name, avatar: p.avatar, photo: p.photo || '', color: p.color, level: p.level, favs: p.favs || [] })) }));
}
function restoreRoster() {
  try {
    const r = JSON.parse(localStorage.getItem('qnl_roster') || 'null');
    if (!r || Date.now() - r.at > 30 * 60 * 1000) return;
    r.players.slice(0, S.maxPlayers).forEach(d => players.push({ cid: d.cid, name: d.name, avatar: d.avatar, photo: d.photo || '', color: d.color, level: d.level, favs: d.favs || [], conn: null, connected: false, score: 0, shown: 0, flags: {}, view: null, idx: players.length }));
  } catch (e) { }
}
function lobbyChanged(newP) {
  saveRoster();
  players.forEach(p => view(p, 'lobby', lobbyData(p)));
  for (const [id, p] of conns) if (!p) sendJoin(id);
  if (G.phase === 'lobby') renderLobby(newP);
}
function lobbyData(p) { return { players: players.map(o => ({ name: o.name, avatar: o.avatar, color: colorHex(o.color) })), captain: p === players[0], mixed: S.age === 'mixed', taken: players.filter(o => o !== p).map(o => o.color), levels: LEVEL_NAMES, cats: CATEGORIES, hasPhoto: !!p.photo, profile: { name: p.name, avatar: p.avatar, color: p.color, level: p.level, favs: p.favs || [] } }; }

const rankOf = p => 1 + players.filter(o => o.score > p.score).length;
function activeFlags(p) {
  const f = [];
  if (p.flags.doubleSeg != null && p.flags.doubleSeg >= G.segIdx) f.push('double');
  if (p.flags.shield) f.push('shield');
  if (p.flags.frozen) f.push('frozen');
  if (p.flags.second) f.push('second');
  return f;
}
const meOf = p => ({ name: p.name, avatar: p.avatar, color: colorHex(p.color), score: p.score, rank: rankOf(p), total: players.length, captain: p === players[0], flags: activeFlags(p) });
function view(p, screen, data = {}) { p.view = { screen, data }; if (p.conn) Net.send(p.conn, { t: 'view', screen, data, me: meOf(p) }); }
function resendView(p) { if (p.view) view(p, p.view.screen, p.view.data); else if (G.phase === 'lobby') view(p, 'lobby', lobbyData(p)); }
function sendMe(p) { if (p.conn) Net.send(p.conn, { t: 'me', me: meOf(p) }); }
function watchAll(title, text, icon, except) { players.forEach(p => { if (p !== except) view(p, 'watch', { title, text, icon }); }); }
const playerLevel = p => S.age === 'mixed' ? p.level : +S.age;
function groupLevel(i) {
  if (S.age !== 'mixed') return +S.age;
  const lv = [...new Set(players.map(p => p.level))].sort();
  return lv.length ? lv[i % lv.length] : 3;
}
function averageLevel() { if (S.age !== 'mixed') return +S.age; return Math.round(players.reduce((a, p) => a + p.level, 0) / Math.max(1, players.length)) || 3; }

// ---------------------------------------------------------------- scoring
function award(p, pts) {
  if (!pts) return 0;
  if (pts > 0 && p.flags.doubleSeg === G.segIdx) { pts *= 2; }
  if (pts < 0 && p.flags.shield) {
    p.flags.shield = false; Sound.sfx('shield'); floatChip(p, '🛡️ Blocked!', 'info'); updateChip(p); sendMe(p); return 0;
  }
  if (pts < 0 && p.flags.doubleSeg === G.segIdx) { /* doubles only boost gains */ }
  p.score += pts;
  floatChip(p, (pts > 0 ? '+' : '') + fmt(pts) + (pts > 0 && p.flags.doubleSeg === G.segIdx ? ' ×2' : ''), pts > 0 ? 'pos' : 'neg');
  countUp(p); sendMe(p);
  return pts;
}

// ---------------------------------------------------------------- screen helpers
// animation frame that still fires (via timer) if the WebView stops painting
function nextFrame(fn) { let done = false; const go = () => { if (!done) { done = true; fn(); } }; requestAnimationFrame(go); setTimeout(go, 60); }
let _fitKey = '';
function fit() {
  const de = document.documentElement;
  // web version: the host's own buzzer panel can take the right side or the bottom (window.QNL_INSET)
  const inset = window.QNL_INSET || {};
  const w = (de.clientWidth || innerWidth) - (inset.r || 0), h = (de.clientHeight || innerHeight) - (inset.b || 0);
  if (!w || !h) return;
  const key = w + 'x' + h;
  if (key === _fitKey) return;
  _fitKey = key;
  const s = Math.min(w / 1920, h / 1080);
  $('#stage').style.transform = `translate(${(w - 1920 * s) / 2}px, ${(h - 1080 * s) / 2}px) scale(${s})`;
  console.log('fit ' + key + ' inner=' + innerWidth + 'x' + innerHeight + ' dpr=' + devicePixelRatio + ' scale=' + s.toFixed(3));
}
addEventListener('resize', fit);
addEventListener('load', fit);
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
setInterval(fit, 1000); // TV WebViews sometimes report the size late without a resize event

function setMain(html, cls = '') {
  const m = $('#main');
  m.className = 'main ' + cls;
  m.innerHTML = html;
  m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter');
  Focus.clear();
}
let bannerTimer;
function banner(text, sub = '', cls = '', ms = 1800) {
  const b = $('#banner');
  b.innerHTML = `<div class="bn ${cls}">${text}${sub ? `<small>${sub}</small>` : ''}</div>`;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { const el = b.firstChild; if (el) { el.classList.add('out'); setTimeout(() => { if (b.firstChild === el) b.innerHTML = ''; }, 400); } }, ms);
}
function toast(text, ms = 2500) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); }
function flash(ok) { const s = $('#stage'); s.classList.remove('flash-ok', 'flash-bad'); void s.offsetWidth; s.classList.add(ok ? 'flash-ok' : 'flash-bad'); }

// player picture: their selfie if they took one, otherwise their emoji avatar
const av = p => p.photo ? `<img class="pav" src="${p.photo}" alt="">` : p.avatar;

// side leaderboard (always visible during a game, re-sorts itself as scores change)
const SIDE_TOP = 222, SIDE_ROW = 134;
function sidebar(show) {
  $('#scorebar').classList.toggle('show', show);
  $('#stage').classList.toggle('ingame', show);
}
function renderScorebar() {
  const bar = $('#scorebar');
  if (G.phase === 'lobby' || G.phase === 'boot' || G.phase === 'podium' || !players.length) { sidebar(false); return; }
  sidebar(true);
  bar.innerHTML = `<img class="sidelogo" src="../img/logo.webp" alt="Quiz Night"><div class="sidehead">Leaderboard</div>` + players.map(p => `<div class="chip ${p.connected ? '' : 'off'}" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}">
      <div class="rk"></div><div class="av">${av(p)}</div><div class="info"><div class="nm${p.name.length > 10 ? ' long' : ''}">${esc(p.name)}</div><div class="sc">${fmt(p.shown)}</div></div>
      <div class="badges">${badgesHtml(p)}</div><div class="st"></div></div>`).join('');
  sortSide();
}
function sortSide() {
  const sorted = players.slice().sort((a, b) => b.score - a.score || a.idx - b.idx);
  sorted.forEach((p, k) => {
    const c = chipOf(p); if (!c) return;
    c.style.top = (SIDE_TOP + k * SIDE_ROW) + 'px';
    c.querySelector('.rk').textContent = rankOf(p);
    c.classList.toggle('lead', k === 0 && p.score > 0);
  });
}
function badgesHtml(p) { return activeFlags(p).map(f => `<span>${{ double: '×2', shield: '🛡️', frozen: '❄️', second: '🍀' }[f]}</span>`).join(''); }
const chipOf = p => $(`#scorebar .chip[data-cid="${CSS.escape(p.cid)}"]`);
function updateChip(p) { const c = chipOf(p); if (!c) return; c.querySelector('.badges').innerHTML = badgesHtml(p); c.querySelector('.sc').textContent = fmt(p.shown); c.classList.toggle('off', !p.connected); }
function countUp(p) {
  const c = chipOf(p); if (!c) { p.shown = p.score; return; }
  sortSide();
  c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  const from = p.shown, to = p.score, t0 = performance.now();
  const step = () => { const k = Math.min(1, (performance.now() - t0) / 900); p.shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); const s = c.querySelector('.sc'); if (s) s.textContent = fmt(p.shown); if (k < 1) requestAnimationFrame(step); };
  step();
}
function floatChip(p, text, cls) { const c = chipOf(p); if (!c) return; const f = document.createElement('div'); f.className = 'floatpts ' + cls; f.textContent = text; c.appendChild(f); setTimeout(() => f.remove(), 1900); }
function setStatus(p, s, txt) { const c = chipOf(p); if (!c) return; const st = c.querySelector('.st'); st.className = 'st' + (s ? ' on ' + s : ''); st.textContent = txt || ({ done: '✓', ok: '✓', bad: '✗', buzz: '🔔' }[s] || ''); }
function clearStatus() { players.forEach(p => setStatus(p, '')); }
function hot(p) { $$('#scorebar .chip').forEach(c => c.classList.remove('hot')); if (p) { const c = chipOf(p); if (c) c.classList.add('hot'); } }

// timer ring
function timerUI(g, total) {
  const el = $('#timer'); if (!el) return;
  el.classList.add('show');
  const ring = el.querySelector('.ring'), num = el.querySelector('span'), C = 2 * Math.PI * 62;
  ring.style.strokeDasharray = C;
  let last = null;
  g.task.onTick = left => {
    const s = Math.ceil(left / 1000);
    ring.style.strokeDashoffset = C * (1 - left / total);
    if (s !== last) {
      last = s; num.textContent = s;
      el.classList.toggle('low', s <= 5);
      if (s <= 5 && s > 0) Sound.sfx('urgent'); else if (s <= 10 && s > 0) Sound.sfx('tick', s % 2);
    }
  };
  g.promise.then(() => el.classList.remove('show', 'low'), () => {});
}
const TIMER_HTML = `<div class="timer" id="timer"><svg viewBox="0 0 150 150"><circle class="track" cx="75" cy="75" r="62"/><circle class="ring" cx="75" cy="75" r="62"/></svg><span></span></div>`;

// confetti
const Confetti = (() => {
  let parts = [], running = false;
  const cv = () => $('#fx'), cols = ['#ffd34d', '#ff4d6d', '#4d7cff', '#38d66b', '#b55cff', '#22d3ee', '#fff'];
  function burst(n = 220) {
    for (let i = 0; i < n; i++) parts.push({ x: Math.random() * 1920, y: -20 - Math.random() * 600, vx: (Math.random() - .5) * 6, vy: 2 + Math.random() * 5, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 10 + Math.random() * 14, h: 6 + Math.random() * 8, c: pick(cols) });
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  function loop() {
    const c = cv().getContext('2d'); c.clearRect(0, 0, 1920, 1080);
    parts = parts.filter(p => p.y < 1120);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += .05; p.r += p.vr; p.vx *= .995; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.h / 2, p.w, Math.abs(Math.cos(p.r * 2)) * p.h + 1); c.restore(); }
    if (parts.length) requestAnimationFrame(loop); else { running = false; c.clearRect(0, 0, 1920, 1080); }
  }
  return { burst };
})();

// ---------------------------------------------------------------- remote-control focus
const Focus = {
  cur: null,
  clear() { this.cur = null; },
  items() { const scope = $('#overlay').classList.contains('show') ? $('#overlay') : $('#main'); return $$('.focusable', scope).filter(e => e.offsetParent !== null); },
  set(el) {
    $$('.focused').forEach(e => e.classList.remove('focused')); this.cur = el; if (!el) return;
    el.classList.add('focused');
    // long lists (settings) scroll to keep the focused item on screen
    const box = el.closest('.scrollbox');
    if (box) { const top = el.offsetTop, bot = top + el.offsetHeight; if (top - 40 < box.scrollTop) box.scrollTop = top - 40; else if (bot + 40 > box.scrollTop + box.clientHeight) box.scrollTop = bot + 40 - box.clientHeight; }
  },
  ensure() { const it = this.items(); if (!this.cur || !it.includes(this.cur)) this.set(it[0] || null); },
  move(dx, dy) {
    this.ensure(); const cur = this.cur; if (!cur) return;
    const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bestD = Infinity;
    for (const el of this.items()) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
      const main = dx ? x * dx : y * dy, side = dx ? Math.abs(y) : Math.abs(x);
      if (main <= 2) continue;
      const d = main + side * 2.2;
      if (d < bestD) { bestD = d; best = el; }
    }
    if (best) { this.set(best); Sound.sfx('move'); }
  },
};
document.addEventListener('keydown', e => {
  Sound.init();
  const k = e.key;
  if (G.phase === 'boot') { if (k === 'Enter' || k === ' ') { e.preventDefault(); goLobby(); } return; }
  if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack') { e.preventDefault(); onTvBack(); return; }
  if (k === 'MediaPlayPause' || k === 'p') { if (G.phase === 'game') togglePause(); return; }
  const cur = (Focus.ensure(), Focus.cur);
  if (k === 'ArrowLeft' || k === 'ArrowRight') {
    e.preventDefault();
    const d = k === 'ArrowLeft' ? -1 : 1;
    if (cur && cur._cycle) { cur._cycle(d); Sound.sfx('move'); } else Focus.move(d, 0);
  } else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); Focus.move(0, k === 'ArrowUp' ? -1 : 1); }
  else if (k === 'Enter' || k === ' ') {
    e.preventDefault();
    if (cur) { Sound.sfx('click'); if (cur._activate) cur._activate(); else if (cur._cycle) cur._cycle(1); }
  }
});
document.addEventListener('click', e => {
  Sound.init();
  if (G.phase === 'boot') { goLobby(); return; }
  const el = e.target.closest('.focusable'); if (!el) return;
  Focus.set(el); if (el._activate) el._activate(); else if (el._cycle) el._cycle(1);
});
function bind(sel, fn, root = document) { const el = typeof sel === 'string' ? $(sel, root) : sel; if (el) el._activate = fn; return el; }

window.onTvBack = function () {
  if ($('#overlay').classList.contains('show')) { closeMenu(); return true; }
  if (G.phase === 'game') { togglePause(); return true; }
  if (G.phase === 'about') { settingsScreen(); return true; }
  if (G.phase === 'settings' || G.phase === 'howto') { goLobby(); return true; }
  if (G.phase === 'podium') { goLobby(); return true; }
  if (G.phase === 'lobby' && HAS_ONLINE && Net.room) { openMenu('Menu', [[ICON('back') + 'Back to the lobby', closeMenu], [ICON('share') + 'Share invite link', () => { closeMenu(); Online.share(); }], [ICON('exit') + 'Leave room & go home', () => { closeMenu(); Online.leave(); }]]); return true; } // web version
  if (G.phase === 'lobby') { openMenu('Quit Quiz Night?', [['Keep playing', closeMenu], ['Quit', () => { if (window.Native && Native.exitApp) Native.exitApp(); else closeMenu(); }]]); return true; }
  return false;
};

function openMenu(title, items) {
  const o = $('#overlay');
  o.innerHTML = `<div class="menu panel gold"><h2>${title}</h2>${items.map((it, i) => `<div class="btn focusable ${i === 0 ? 'primary' : ''}" data-i="${i}">${it[0]}</div>`).join('')}</div>`;
  o.classList.add('show');
  $$('.btn', o).forEach((b, i) => b._activate = items[i][1]);
  Focus.set($('.btn', o));
}
function closeMenu() { $('#overlay').classList.remove('show'); $('#overlay').innerHTML = ''; Focus.clear(); if (G.paused) resume(); }

function togglePause() { if (G.paused) closeMenu(); else pause(); }
function pause() {
  G.paused = true; Clock.paused = true; Voice.stop(); Sound.hush(true);
  Net.send('*', { t: 'paused', on: true });
  openMenu('Paused', [
    [ICON('play') + 'Resume', closeMenu],
    [ICON('skip') + 'Skip this round', () => { closeMenu(); abortGame('skip'); }],
    [ICON(S.music ? 'sound' : 'mute') + `Music: ${S.music ? 'On' : 'Off'}`, () => { S.music = S.music ? 0 : 6; saveSettings(); closeMenu(); }],
    [ICON('voice') + `Host voice: ${S.voice ? 'On' : 'Off'}`, () => { S.voice = !S.voice; saveSettings(); closeMenu(); }],
    ...(HAS_ONLINE && Net.room ? [[ICON('share') + 'Share invite link', () => { closeMenu(); Online.share(); }]] : []), // web version
    [ICON('stop') + 'End game', () => { closeMenu(); abortGame('end'); }],
  ]);
}
function resume() { G.paused = false; Clock.paused = false; Sound.hush(false); Net.send('*', { t: 'paused', on: false }); }
function abortGame(kind) { G.abort = kind; handler = null; Voice.stop(); Clock.flush(); }

// ================================================================ SCREENS
function bootScreen() {
  G.phase = 'boot';
  setMain(`<div class="splash"><img class="logoimg big" src="../img/logo.webp" alt="Quiz Night"><div class="press">${window.Native ? 'Press OK to start' : matchMedia('(pointer: coarse)').matches ? 'Tap to start' : 'Click or press Enter to start'}</div></div>`, 'full');
  if (window.Native) setTimeout(() => { if (G.phase === 'boot') goLobby(); }, 3500);
}

function joinUrl() {
  if (Net.room) return { room: Net.room, host: location.host, url: `${location.protocol}//${location.host}/?room=${Net.room}` };
  let host = location.hostname, port = location.port || '80';
  if (window.Native && Native.getIp) { const ip = Native.getIp(); if (ip) host = ip; }
  return { host, port, url: `http://${host}${port === '80' ? '' : ':' + port}` };
}

function goLobby() {
  Sound.init(); applySettings();
  G.phase = 'lobby'; G.abort = null; handler = null; Caption.clear();
  Sound.playMusic('lobby');
  renderScorebar();
  renderLobby();
  lobbyChanged();
}

// the game settings at a glance, as separate chips so that no language has to fit them into one line
function settingsChips() {
  return [S.age === 'mixed' ? 'Mixed Family' : LEVEL_NAMES[S.age], { quick: 'Quick game', standard: 'Standard game', marathon: 'Marathon' }[S.length], 'Wheel ' + (S.wheel ? 'on' : 'off')];
}

// Edge has natural voices for both languages, other browsers on Windows do not
const edgeTip = () => !S.voice || !Voice.lack || window.Native || !/Windows/.test(navigator.userAgent) || /Edg\//.test(navigator.userAgent) ? ''
  : `<a class="edgetip" href="microsoft-edge:${esc(location.href.split('#')[0])}">${Voice.lack === 'none' ? 'To hear the host, open in Microsoft Edge' : 'For a natural host voice, open in Microsoft Edge'}</a>`;
Voice.onchange = () => { if (G.phase === 'lobby') renderLobby(); };

function renderLobby(newP) {
  if (G.phase !== 'lobby') return;
  const prevFocus = Focus.cur && Focus.cur.dataset.key;
  const j = joinUrl();
  const slots = [];
  for (let i = 0; i < S.maxPlayers; i++) {
    const p = players[i];
    if (p) slots.push(`<div class="slot focusable ${p === newP ? 'new' : ''} ${p.connected ? '' : 'off'}" data-key="p${i}" style="--c:${colorHex(p.color)}">${i === 0 ? '<div class="cap" title="Captain">' + ICON('crown') + '</div>' : ''}<div class="av">${av(p)}</div><div class="nm">${esc(p.name)}</div><div class="lv">${!p.connected ? 'Reconnecting…' : S.age === 'mixed' ? LEVEL_SHORT[p.level] : 'Ready!'}</div><div class="fv" title="Favourite topics">${(p.favs || []).map(c => `<span>${CAT_ICON[c] || '⭐'}</span>`).join('')}</div></div>`);
    else slots.push(`<div class="slot empty"><div class="av">${ICON('phone')}</div><div class="nm">Player ${i + 1}</div><div class="lv">waiting…</div></div>`);
  }
  const ver = webFilesVersion();
  const code = `<h2>Join on your phone</h2><canvas id="qr"></canvas>`;
  setMain(`<div class="lobby">
      <div class="rail panel"><img class="logoimg" src="../img/logo.webp" alt="Quiz Night">
      ${j.room && OnlineMode() ? Online.joinCard(j)
        : j.room ? `<div class="joincard">${code}<div class="hint">Scan the code, or go to <b>${esc(j.host)}</b></div><div class="url roomcode">${esc(j.room)}</div></div>`
        : `<div class="joincard">${code}<div class="hint">Scan the code, or open your browser and type:</div><div class="url${(j.host + j.port).length > 16 ? ' long' : ''}">${esc(j.host)}${j.port === '80' ? '' : ':' + j.port}</div><div class="hint quiet">Phones must be on the same Wi-Fi as the TV</div></div>`}</div>
      <div class="lobbyhead"><h1>Players</h1><div class="count">${players.length}<i>/${S.maxPlayers}</i></div><div class="chips">${settingsChips().map(c => `<span>${esc(c)}</span>`).join('')}</div></div>
      <div class="slots n${S.maxPlayers}">${slots.join('')}</div>
      <div class="actions">
        <div class="btn primary focusable" id="bStart" data-key="start">${ICON('play')}<span>Start game</span></div>
        <div class="btn focusable" id="bSettings" data-key="settings">${ICON('settings')}<span>Settings</span></div>
        <div class="btn focusable" id="bHow" data-key="how">${ICON('help')}<span>How to play</span></div>${HAS_ONLINE ? Online.lobbyButtons() : ''}
      </div>
      ${edgeTip()}<div class="credit">Quiz Night v${APP_VERSION}${ver === 'built-in' || ver === 'web' ? '' : '.' + esc(ver.slice(0, 6))} · created by ${CREATOR.name} · ${CREATOR.site}</div></div>`, 'full');
  try { QR.draw($('#qr'), j.url, 10); } catch (e) { console.warn(e); }
  bind('#bStart', startGame); bind('#bSettings', settingsScreen); bind('#bHow', howToScreen);
  if (HAS_ONLINE) Online.bindLobby();
  $$('.slot.focusable').forEach((el, i) => {
    el._activate = () => {
      if (el.classList.contains('removing')) removePlayer(players[i]);
      else { $$('.slot.removing').forEach(s => s.classList.remove('removing')); el.classList.add('removing'); }
    };
  });
  const again = prevFocus && $(`[data-key="${prevFocus}"]`);
  Focus.set(again || $('#bStart'));
}

function howToScreen() {
  G.phase = 'howto';
  setMain(I18N.pt ? `<div class="howto panel">${PT_HOWTO}<div style="text-align:center;margin-top:30px"><div class="btn primary focusable" id="bBack">◀ Voltar</div></div></div>` : `<div class="howto panel"><h2>How to play</h2><ul>
    <li>Everyone joins with their own phone. Your phone is your <b>buzzer</b> and answer pad.</li>
    <li>Question rounds (Warm-Up, Buzzer Battle, Closest Wins, The Hot Seat, Name That Tune, Lightning…) take turns with <b>mini-games</b>, picked at random each game: Simon Says, Spot the Difference, Odd One Out, Tap Frenzy, Hot Potato, Stop the Clock, What's That?, Memory Line-up, Higher or Lower, Quick Draw and Quick Count.</li>
    <li>After each mini-game the player in last place <b>spins the wheel</b>: points, Jackpot, Double, Shield, Steal, Swap, Freeze… or Bankrupt! Some prizes let you <b>punish</b> a rival or make you <b>donate</b> points.</li>
    <li>Take a <b>selfie</b> when you join and your face appears on the TV. Set the <b>Game speed</b> in Settings: Fast skips reading the answers aloud.</li>
    <li>In <b>Mixed Family</b> mode everyone picks their own age group, so the questions stay fair for all ages.</li>
    <li>TV remote: <b>OK</b> selects, <b>Back</b> pauses the game (skip a round or end the game from there).</li>
    <li>The first player to join is the <b>Captain 👑</b> and can start the game from their phone.</li>
  </ul><div style="text-align:center;margin-top:30px"><div class="btn primary focusable" id="bBack">◀ Back</div></div></div>`);
  bind('#bBack', goLobby); Focus.set($('#bBack'));
}

// Friendly names for Google's TTS voices (e.g. en-gb-x-rjs-network → "British man 3 · HD")
const VOICE_INFO = { gba: 'woman 1', gbb: 'man 1', gbc: 'woman 2', gbd: 'man 2', gbg: 'woman 3', rjs: 'man 3',
  iob: 'woman 1', iog: 'woman 2', iol: 'man 1', iom: 'man 2', sfg: 'woman 3', tpc: 'woman 4', tpd: 'man 3', tpf: 'woman 5' };
let knownVoices = [];   // the last list that had the chosen voice: the app may be reloading its voices
function voiceLabel(v) {
  if (!v) return 'Automatic';
  const now = Voice.list(); if (now.includes(v)) knownVoices = now;
  if (I18N.pt) { // Google's pt-PT voices have code names (pt-pt-x-sfs-network): number them instead
    const vs = knownVoices.filter(x => /-network$/.test(x) === /-network$/.test(v)), g = /-(network|local)$/.exec(v), n = vs.indexOf(v) + 1;
    return g ? `Voz ${n || ''} · ${g[1] === 'network' ? 'HD' : 'Offline'}` : v.replace(/^Microsoft /, '').replace(/ Online.*| - .*/, '') + (/natural/i.test(v) ? ' · Natural' : '');
  }
  const m = /^en-(\w+)-x-(\w+)-(network|local)$/i.exec(v);
  if (/^Microsoft /.test(v)) return v.replace(/^Microsoft /, '').replace(/ Online.*| - .*/, '') + (/natural/i.test(v) ? ' · Natural' : '');
  if (!m) return v.length > 24 ? v.slice(0, 24) + '…' : v;
  const acc = { gb: 'British', us: 'American', au: 'Australian', in: 'Indian' }[m[1].toLowerCase()] || m[1].toUpperCase();
  return `${acc} ${VOICE_INFO[m[2]] || m[2]} · ${m[3] === 'network' ? 'HD' : 'Offline'}`;
}

const APP_VERSION = '1.7';
const webFilesVersion = () => (window.Native && Native.webVersion ? Native.webVersion() : 'web');
const CREATOR = { name: 'Diogo Spinola', site: 'www.diogospinola.com', url: 'https://www.diogospinola.com' };

function aboutScreen() {
  G.phase = 'about';
  setMain(`<div class="about panel gold"><img class="logoimg" src="../img/logo.webp" alt="Quiz Night">
    <div class="abtext"><h2>Quiz Night</h2><div class="ver">Version ${APP_VERSION} · game files ${esc(webFilesVersion())}</div>
      <p>The family quiz show for your TV. Phones are the buzzers, the TV is the host.</p>
      <div class="by">Created by</div><div class="who">${CREATOR.name}</div><div class="site">${CREATOR.site}</div>
      <div class="credits">Lobby music by Kevin MacLeod (incompetech.com), shortened: “Lobby Time”, “Funkorama”, “C-Funk”, “The Show Must Be Go”. Licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0)</div>
      <div class="abqr"><canvas id="abqr"></canvas><span>Scan to visit the website</span></div>
      <div class="btn primary focusable" id="bBack">◀ Back</div></div></div>`);
  try { QR.draw($('#abqr'), CREATOR.url, 6); } catch (e) { console.warn(e); }
  bind('#bBack', settingsScreen); Focus.set($('#bBack'));
}

function settingsScreen() {
  G.phase = 'settings';
  Sound.playMusic('lobby');
  S.lang = I18N.lang;
  const rows = [
    ['Language', 'lang', Object.keys(I18N.LANGS), v => I18N.LANGS[v]],
    ['Age group', 'age', ['mixed', '1', '2', '3', '4'], v => v === 'mixed' ? 'Mixed Family' : LEVEL_NAMES[v]],
    ['Max players', 'maxPlayers', [1, 2, 3, 4, 5, 6], v => v],
    ['Game length', 'length', ['quick', 'standard', 'marathon'], v => ({ quick: 'Quick (~20 min)', standard: 'Standard (~40 min)', marathon: 'Marathon (~65 min)' }[v])],
    ['Game speed', 'speed', ['slow', 'medium', 'fast'], v => ({ slow: '🐢 Slow', medium: '🚶 Medium', fast: '⚡ Fast' }[v])],
    ['Spin the Wheel', 'wheel', [true, false], v => v ? 'On' : 'Off'],
    ['Host voice', 'voice', [true, false], v => v ? 'On' : 'Off'],
    ['Read answers aloud', 'readAnswers', [true, false], v => S.speed !== 'slow' ? 'Slow games only' : v ? 'On' : 'Off'],
    ['Choose the voice', VOICE_KEY, null, voiceLabel],
    ['Music volume', 'music', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], v => v ? v : 'Off'],
    ['Sound effects', 'sfx', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], v => v ? v : 'Off'],
  ];
  setMain(`<div class="settings"><h1>Settings</h1><div class="scrollbox">
    <div class="setlist">${rows.map((r, i) => `<div class="setrow focusable" data-i="${i}"><span>${r[0]}</span><span class="val"></span></div>`).join('')}</div>
    <div class="sub">Question categories (press OK to toggle)</div>
    <div class="cats">${Object.entries(CATEGORIES).map(([k, n]) => `<div class="cat focusable" data-k="${k}">${n}</div>`).join('')}</div>
    <div class="actions"><div class="btn primary focusable" id="bDone">${ICON('check')}Done</div><div class="btn focusable" id="bReset">${ICON('refresh')}Reset question history (${Used.set.size} seen)</div><div class="btn focusable" id="bAbout">ℹ About</div></div></div></div>`);
  $$('.setrow').forEach((el, i) => {
    const [, key, fixed, label] = rows[i];
    const paint = () => { el.querySelector('.val').textContent = label(S[key]); };
    el._cycle = d => {
      const opts = key === VOICE_KEY ? ['', ...Voice.list()] : fixed;   // voices can arrive after the screen opens
      let idx = opts.findIndex(o => String(o) === String(S[key])); if (idx < 0) idx = 0;
      S[key] = opts[(idx + d + opts.length) % opts.length];
      if (key === 'maxPlayers' && players.length > S.maxPlayers) S.maxPlayers = players.length;
      if (key === 'lang') { // the page starts again in the new language (players stay in)
        I18N.set(S.lang, false); paint(); Voice.stop(); saveRoster();
        try { sessionStorage.setItem('qnl_reopen', 'settings'); } catch (e) { }
        setTimeout(() => location.reload(), 250); return;
      }
      saveSettings(); paint();
      if (key === VOICE_KEY || key === 'voice') { Voice.stop(); if (S.voice) Voice.say(I18N.tr('Hello! I will be your host tonight.')); }
      if (key === 'sfx') Sound.sfx('correct');
    };
    paint();
  });
  $$('.cat').forEach(el => {
    const k = el.dataset.k;
    const paint = () => el.classList.toggle('on', S.cats.includes(k));
    el._activate = () => { if (S.cats.includes(k)) { if (S.cats.length > 1) S.cats = S.cats.filter(c => c !== k); } else S.cats = [...S.cats, k]; saveSettings(); paint(); };
    paint();
  });
  bind('#bDone', goLobby);
  bind('#bReset', () => { Used.clear(); toast('Question history cleared'); settingsScreen(); });
  bind('#bAbout', aboutScreen);
  Focus.set($('.setrow'));
}

// ================================================================ GAME FLOW
const PLANS = {
  // question round → mini-game → wheel, repeated, then the lightning round and the final
  // "mini" slots are filled with a different random mini-game each game (see buildPlan); Logo Lab is in every game
  quick: ['warmup:4', 'mini', 'mini', 'wheel', 'race:5', 'mini', 'mini', 'wheel', 'buzzer:4', 'mini', 'wheel', 'lightning:6', 'final'],
  standard: ['warmup:4', 'mini', 'mini', 'wheel', 'buzzer:5', 'mini', 'mini', 'wheel', 'race:6', 'mini', 'mini', 'wheel', 'hotseat:3', 'mini', 'mini', 'wheel', 'tune:3', 'mini', 'wheel', 'lightning:6', 'final'],
  marathon: ['warmup:5', 'mini', 'mini', 'wheel', 'buzzer:6', 'mini', 'mini', 'wheel', 'closest:3', 'mini', 'mini', 'wheel', 'hotseat:3', 'mini', 'mini', 'wheel', 'emoji:4', 'mini', 'mini', 'wheel', 'tune:4', 'mini', 'mini', 'wheel', 'race:6', 'mini', 'mini', 'wheel', 'lightning:8', 'final'],
};
const INFO = {
  warmup: { title: 'Warm-Up', icon: '🔥', music: 'think', rules: 'Everyone answers on their phone. The faster you get it right, the more points you score!' },
  buzzer: { title: 'Buzzer Battle', icon: '🔔', music: 'think', rules: 'Hit your buzzer as soon as you know the answer! Right wins 200 points. Wrong loses 100, and everyone else can steal!' },
  closest: { title: 'Closest Wins', icon: '🎯', music: 'think', rules: 'Type a number on your phone. Whoever gets closest wins 300 points, and an exact answer earns a bonus!' },
  emoji: { title: 'Emoji Riddles', icon: '🤔', music: 'menu', rules: 'Work out what the emojis are telling you. Everyone answers. Be quick!' },
  hotseat: { title: 'The Hot Seat', icon: '💺', music: 'tension', rules: 'One at a time, climb the ladder with questions picked just for you. Walk away with your points, or risk it all for the next rung!' },
  order: { title: 'Order Up!', icon: '📋', music: 'think', rules: 'Put the four answers in the right order by tapping them on your phone.' },
  tune: { title: 'Name That Tune', icon: '🎵', music: null, rules: 'Listen carefully! Which tune is the TV playing? The faster you answer, the more you score.' },
  simon: { mini: true, title: 'Simon Says', icon: '🙋', music: 'wheel', rules: 'Tap the colour on your phone, but ONLY if Simon says so! Fastest wins the most. Get caught out and you lose points!' },
  spot: { mini: true, title: 'Spot the Difference', icon: '🔍', music: 'think', rules: 'Two pictures, a few sneaky changes. Tap the differences on your phone. Find them all first for a big bonus!' },
  odd: { mini: true, title: 'Odd One Out', icon: '🧐', music: 'lightning', rules: 'One picture does not belong. Be the quickest to tap it on your phone! Wrong taps lose points.' },
  mash: { mini: true, title: 'Tap Frenzy', icon: '👆', music: 'lightning', rules: 'When I say go, tap your phone as fast as you can! The fastest fingers win the most points!' },
  potato: { mini: true, title: 'Hot Potato', icon: '💣', music: null, rules: 'A bomb gets passed around. If it lands on your phone, hit PASS as fast as you can! Whoever is holding it when it explodes loses 150 points!' },
  clock: { mini: true, title: 'Stop the Clock', icon: '⏱️', music: 'tension', rules: 'Stop the clock at exactly the right time. But the clock disappears, so you have to count in your head!' },
  zoom: { mini: true, title: "What's That?", icon: '🔎', music: 'think', rules: 'A picture starts super zoomed in and slowly zooms out. The sooner you guess what it is, the more you score!' },
  logo: { mini: true, title: 'Logo Lab', icon: '🏷️', music: 'think', rules: 'A famous brand appears in its colours with the symbol from its logo. More clues pop up as time runs out. Guess early on your phone for more points!' },
  echo: { mini: true, title: 'Simon Sequence', icon: '🟢', music: null, rules: 'Watch the colours light up on the TV, then repeat them on your phone in the same order. Every round adds one more, and they get faster! You have two hearts.' },
  gp: { mini: true, title: 'Grand Prix', icon: '🏁', music: 'lightning', rules: 'Steer your car with the arrows on your phone! Dodge the traffic and the oil, grab the coins, and drive over the turbo strips. First across the line wins!' },
  clash: { mini: true, title: 'Colour Clash', icon: '🎨', music: 'lightning', rules: 'A colour word appears in a different colour. Tap the colour of the INK on your phone, not what the word says. Fastest wins! Careful: sometimes the rule flips.' },
  turbo: { mini: true, title: 'Turbo Race', icon: '🏎️', music: 'lightning', rules: 'Race your car to the finish! Watch the gauge on your phone and tap BOOST when the marker is in the green. Perfect timing is a huge burst of speed, but miss it and you stall!' },
  hangman: { mini: true, title: 'Hangman', icon: '🔤', music: 'think', rules: 'A secret word is hiding on the TV. Guess letters on your phone: every right letter scores, but every wrong one builds the gallows. Work together to save him before time runs out!' },
  balloon: { mini: true, title: 'Balloon Pump', icon: '🎈', music: 'think', rules: 'Pump your balloon on your phone: every pump is 10 points. Each balloon pops at a secret size, and then you get nothing. Hit BANK to keep your points!' },
  race: { title: 'Category Dash', icon: '🏁', music: 'lightning', rules: 'The player in last place picks a topic. Then it\x27s a race: answer fast to move your runner. The fastest right answer gets a turbo boost, and the winner gets 150 bonus points!' },
  memory: { mini: true, title: 'Memory Line-up', icon: '🧠', music: 'think', rules: 'Remember the pictures on the TV in order. Then put them back in the right order on your phone!' },
  hilo: { mini: true, title: 'Higher or Lower', icon: '🃏', music: 'think', rules: 'Will the next card be higher or lower? Guess on your phone. Keep a streak going for bonus points!' },
  count: { title: 'Quick Count', icon: '👀', mini: true, music: 'think', rules: 'A grid of pictures flashes up for just a few seconds. Count carefully, then answer how many you saw!' },
  reflex: { mini: true, title: 'Quick Draw', icon: '⚡', music: null, rules: 'Watch your phone. When it turns green, tap as fast as you can! Tap too early and you lose 50 points!' },
  lightning: { title: 'Lightning Round', icon: '🌩️', music: 'lightning', rules: 'True or false? Quick-fire statements. Get three in a row for streak bonuses!' },
  final: { title: 'The Final Showdown', icon: '🏆', music: 'final', rules: 'Bet some of your points on one last question. Right, and you win your bet. Wrong, and you lose it!' },
  wheel: { title: 'Spin the Wheel', icon: '🎡', music: 'wheel' },
};

const LINES = {
  correct: ['Correct!', "That's right!", 'Spot on!', 'Brilliant!', 'Yes! Well done!', 'Nailed it!', 'Absolutely right!'],
  nobody: ['Nobody got that one!', 'Ooh, that one stumped everybody!', 'Tricky! Nobody got it.'],
  everyone: ['Everyone got it right!', 'A clean sweep! Well done, everyone!', 'Everybody knew that one!'],
  answerIs: ['The answer is…', "Let's see the answer…", "Here's the answer…", 'And the right answer is…'],
  timeUp: ["Time's up!", "And that's time!", 'Pencils down!'],
};

const NEW_MINIS = ['echo', 'gp'];   // each one is dealt first until it has been played once
const MINIS = ['echo', 'gp', 'simon', 'spot', 'odd', 'reflex', 'count', 'mash', 'potato', 'clock', 'zoom', 'memory', 'hilo', 'logo', 'clash', 'balloon', 'hangman', 'turbo'];
function buildPlan() {
  let plan = PLANS[S.length] || PLANS.standard;
  // deal out mini-games: none twice in a game, and ones you did not play last time come first
  const last = JSON.parse(localStorage.getItem('qnl_lastminis') || '[]');
  const pool = shuffle(MINIS.filter(m => m !== 'logo' && (m !== 'potato' || players.length > 1)));
  pool.sort((a, b) => last.includes(a) - last.includes(b));
  const met = JSON.parse(localStorage.getItem('qnl_metminis') || '[]'), fresh = m => NEW_MINIS.includes(m) && !met.includes(m);
  pool.sort((a, b) => fresh(b) - fresh(a));
  // Logo Lab is a favourite: it gets one of the mini-game slots every game
  const slots = plan.map((s, i) => s === 'mini' ? i : -1).filter(i => i >= 0), star = slots.length ? pick(slots) : -1;
  let k = 0; plan = plan.map((s, i) => i === star ? 'logo' : s === 'mini' ? pool[k++ % pool.length] : s);
  localStorage.setItem('qnl_lastminis', JSON.stringify(plan.filter(s => MINIS.includes(s))));
  if (!S.wheel) plan = plan.filter(s => s !== 'wheel');
  return plan.map(s => { const [name, n] = s.split(':'); return { name, n: +n || 0 }; });
}
function nextScoringSeg() { for (let i = G.segIdx + 1; i < G.plan.length; i++) if (G.plan[i].name !== 'wheel') return i; return G.plan.length - 1; }

// How many games are played: each one started or finished fetches a tiny file whose downloads GitHub counts.
// That is all there is: no names, scores, settings or device ids. Nothing happens without internet.
function countGame(what) {
  try {
    if (navigator.webdriver || /Headless/.test(navigator.userAgent)) return;   // automatic tests
    const where = window.Native ? 'tv' : /(^|\.)(diogospinola|onrender)\.com$/.test(location.hostname) ? 'online' : 'pc';
    fetch(`${COUNTERS}${what}-${where}.txt`, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => { });
  } catch (e) { }
}
const COUNTERS = 'https://github.com/fhoxuk/quiz-night-live/releases/download/counters/';
async function startGame() {
  if (G.phase !== 'lobby') return;
  if (!players.length) { toast('Join on your phone first! Scan the QR code.'); Sound.sfx('wrong'); return; }
  Voice.stop();   // the show does not wait for the last welcomes
  G.phase = 'game'; G.abort = null; G.usedNow = new Set(); G.plan = buildPlan(); G.segIdx = -1; G.lastOrder = null; G.lastLeader = null;
  players.forEach(p => { p.score = 0; p.shown = 0; p.flags = {}; p.view = null; });
  renderScorebar();
  countGame('started');
  dealLuckyTopics();
  players.forEach(p => view(p, 'watch', { title: 'Get ready!', icon: '🎬', text: p.luckyFav ? `Your lucky-dip 4th topic, picked at random: ${CAT_ICON[p.luckyFav] || '🎲'} ${CATEGORIES[p.luckyFav]}` : 'The show is about to begin. Watch the TV!' }));
  try {
    try { await intro(); } catch (e) { if (!(e instanceof Abort) || e.kind === 'end') throw e; }
    for (let i = 0; i < G.plan.length; i++) {
      G.segIdx = i; G.abort = null; handler = null; G.favInfo = null;
      const seg = G.plan[i];
      try {
        await runSegment(seg);
        // the side leaderboard is always visible; the big scoreboard moment only follows question rounds
        if (S.speed === 'slow' && !INFO[seg.name].mini && seg.name !== 'wheel' && seg.name !== 'final') await leaderboard();
        else if (seg.name !== 'wheel' && seg.name !== 'final') await scoreTalk(false); // a quick word when the leader changes
      } catch (e) {
        if (e instanceof Abort) { if (e.kind === 'end') throw e; }
        else console.error('segment failed', seg, e);
      } finally {
        handler = null; clearStatus(); hot(null); $('#banner').innerHTML = '';
      }
    }
    G.abort = null;
    await finale();
  } catch (e) {
    if (!(e instanceof Abort)) console.error(e);
    G.abort = null;
    goLobby();
  }
}

function runSegment(seg) {
  switch (seg.name) {
    case 'warmup': return roundEveryone('warmup', seg.n);
    case 'emoji': return roundEveryone('emoji', seg.n);
    case 'buzzer': return roundBuzzer(seg.n);
    case 'closest': return roundClosest(seg.n);
    case 'hotseat': return roundHotSeat(seg.n);
    case 'order': return roundOrder(seg.n);
    case 'reflex': return roundReflex(seg.n || (isFast() ? 2 : 3));
    case 'tune': return roundTune(seg.n);
    case 'count': return roundCount(seg.n || 2);
    case 'simon': return roundSimon(seg.n);
    case 'spot': return roundSpot(seg.n);
    case 'odd': return roundOdd(seg.n);
    case 'mash': return roundMash(seg.n);
    case 'potato': return roundPotato(seg.n);
    case 'clock': return roundClock(seg.n);
    case 'zoom': return roundZoom(seg.n);
    case 'logo': return roundLogo(seg.n);
    case 'clash': return roundClash(seg.n);
    case 'balloon': return roundBalloon(seg.n);
    case 'hangman': return roundHangman(seg.n);
    case 'turbo': return roundTurbo(seg.n);
    case 'echo': return roundEcho(seg.n);
    case 'gp': return roundGrandPrix(seg.n);
    case 'race': return roundRace(seg.n);
    case 'memory': return roundMemory(seg.n);
    case 'hilo': return roundHilo(seg.n);
    case 'lightning': return roundLightning(seg.n);
    case 'final': return roundFinal();
    case 'wheel': return wheelSpin();
  }
}

async function intro() {
  Sound.stopMusic(0.3);
  setMain(`<div class="roundcard"><img class="logoimg intro" src="../img/logo.webp" alt="Quiz Night"><div class="intro-row" id="introRow"></div></div>`);
  // the big opening theme: the host comes in on the brass hit
  const t0 = Date.now(), ms = await Sound.sting('opening');
  if (ms) await sleep(S.speed === 'slow' ? 8100 : 4000);
  else { Sound.sfx('stinger'); await sleep(600); Sound.playMusic('showtime'); }
  await say(Host.line('welcome'));
  if (ms) { const left = ms - (Date.now() - t0) - 600; if (left > 0) await sleep(Math.min(left, 4000)); Sound.playMusic('showtime'); }
  const row = $('#introRow');
  for (const p of players) {
    row.insertAdjacentHTML('beforeend', `<div class="slot new" style="--c:${colorHex(p.color)}"><div class="av">${av(p)}</div><div class="nm">${esc(p.name)}</div></div>`);
    Sound.sfx('pop');
    await sleep(350);
  }
  Sound.sfx('applause', 2.5, 1);
  if (players.length === 1) await say(Host.line('introSolo', { name: players[0].name }));
  else await say(Host.line('introPlayers', { names: listNames(players.map(p => p.name)) }));
  await say(Host.line('letsGo'));
}

async function roundCard(name) {
  const info = INFO[name];
  const scoring = G.plan.filter(s => s.name !== 'wheel' && !INFO[s.name].mini);
  const num = scoring.indexOf(G.plan[G.segIdx]) + 1;
  const isFinal = name === 'final';
  Sound.stopMusic(0.4);
  setMain(`<div class="roundcard"><div class="num">${isFinal ? 'The last round' : info.mini ? 'Mini-game' : `Round ${num} of ${scoring.length}`}</div><div class="icon">${info.icon}</div><div class="logo">${info.title}</div>${info.rules ? `<div class="rules panel">${info.rules}</div>` : ''}</div>`);
  Sound.sfx('whoosh'); setTimeout(() => Sound.sfx('stinger'), 250);
  watchAll(info.title, 'Get ready…', info.icon);
  await rest(1300);
  const hype = isFinal || isFast() ? '' : Host.line(info.mini ? 'miniHype' : 'roundHype') + ' ';
  await say(isFinal ? `It's time for ${info.title}!` : info.mini ? `${hype}${info.title}!` : `${hype}Round ${num}: ${info.title}!`);
  // only slow games re-explain a round the family has played before
  if (info.rules) { if (S.speed !== 'slow' && SeenRules.has(name)) await sleep(1200); else await say(info.rules); }
  SeenRules.add(name); localStorage.setItem('qnl_seen', JSON.stringify([...SeenRules]));
  if (players.some(p => p.flags.doubleSeg === G.segIdx)) {
    const d = players.filter(p => p.flags.doubleSeg === G.segIdx);
    await say(`Remember, ${listNames(d.map(p => p.name))} ${d.length > 1 ? 'have' : 'has'} double points this round!`);
  }
  await sleep(500);
}

// ---------------------------------------------------------------- question helpers
// Favourite topics: group questions take turns following each player's 3 favourite categories plus a random
// "lucky dip" 4th topic dealt at the start of each game;
// the Hot Seat follows the player in the seat. `who` = a player, or undefined to rotate through everyone.
const FAV_TYPES = ['mc', 'tf', 'num', 'order'];
const topicsOf = p => [...(p.favs || []), ...(p.luckyFav ? [p.luckyFav] : [])];
function dealLuckyTopics() {
  players.forEach(p => {
    const pool = Object.keys(CATEGORIES).filter(c => S.cats.includes(c) && !(p.favs || []).includes(c));
    p.luckyFav = pool.length ? pick(pool) : null;
  });
}
function favSource(type, who) {
  if (!FAV_TYPES.includes(type)) return null;
  if (who) return topicsOf(who).length ? who : null;
  const withFavs = players.filter(p => topicsOf(p).length);
  if (!withFavs.length) return null;
  G.favTurn = (G.favTurn || 0) + 1;
  return withFavs[G.favTurn % withFavs.length];
}
function pickQ(type, level, who) {
  const pool = QBANK[type];
  const src = favSource(type, who), favs = src ? topicsOf(src) : [];
  const catOk = q => type === 'emoji' || S.cats.includes(q.cat);
  const fav = q => favs.includes(q.cat);
  const fresh = q => !Used.set.has(q.id) && !G.usedNow.has(q.id);
  const notNow = q => !G.usedNow.has(q.id);
  const near = q => q.lv.some(l => Math.abs(l - level) <= 1);
  const exact = q => q.lv.includes(level);
  const tries = [q => exact(q) && fav(q) && fresh(q), q => near(q) && fav(q) && fresh(q),
    q => exact(q) && catOk(q) && fresh(q), q => exact(q) && fresh(q), q => near(q) && catOk(q) && fresh(q), q => near(q) && fresh(q), q => exact(q) && notNow(q), q => near(q) && notNow(q), notNow, () => true];
  for (const f of tries) {
    const c = pool.filter(f);
    if (c.length) {
      const q = pick(c); G.usedNow.add(q.id); Used.add(q.id);
      G.pickTag = src && fav(q) ? (q.cat === src.luckyFav ? `🎲 ${src.name}'s lucky dip: ${CATEGORIES[q.cat]}` : `⭐ ${src.name}'s pick: ${CATEGORIES[q.cat]}`) : '';
      G.favInfo = src && fav(q) ? { name: src.name, fav: CATEGORIES[q.cat] } : null;
      return q;
    }
  }
  return pool[0];
}
function prepMC(q, level) {
  const opts = shuffle(q.answers);
  const emojiPrompt = { Film: 'Which film is this?', Story: 'Which story is this?', Phrase: 'Which saying is this?', Place: 'Which place is this?', Thing: 'What is this?' };
  return { text: q.type === 'emoji' ? (emojiPrompt[q.kind] || 'What is this?') : q.q, emoji: q.e || '', options: opts, correct: opts.indexOf(q.answers[0]), level, cat: q.cat };
}
function qHeader(title, counter, level, extra = '') {
  const tag = G.pickTag ? `<div class="lvtag fav">${esc(G.pickTag)}</div>` : ''; G.pickTag = '';
  return `<div class="qhead"><div class="pill">${esc(title)}</div><div class="qcount">${counter}</div>${S.age === 'mixed' && level ? `<div class="lvtag">${LEVEL_SHORT[level]} question</div>` : ''}${tag}${extra}</div>${TIMER_HTML}`;
}
function answersHtml(q) {
  const small = q.options.some(o => o.length > 26);
  return `<div class="answers">${q.options.map((o, i) => `<div class="ans ${small ? 'small' : ''}" data-i="${i}"><div class="l"><b>${LETTERS[i]}</b></div><div class="t">${esc(o)}</div><div class="pickers"></div></div>`).join('')}</div>`;
}
function questionHtml(q, header) {
  const long = q.text.length > 70;
  return `<div class="qs">${header}<div class="qwrap"><div class="qpanel">${q.emoji ? `<div class="qemoji">${q.emoji}</div>` : ''}<div class="qtext ${long ? 'long' : ''}">${esc(q.text)}</div></div></div>${answersHtml(q)}<div class="statusline" id="status"></div></div>`;
}
async function revealOptions(q, read) {
  const plates = $$('.ans');
  for (let i = 0; i < plates.length; i++) { plates[i].classList.add('show'); Sound.sfx('move'); await sleep(S.speed === 'slow' ? 170 : 100); }
  if (read && readOptions()) await say(q.options.map((o, i) => `${LETTERS[i]}: ${o}.`).join(' '), { rate: 1.05 });
}
const plate = i => $(`.ans[data-i="${i}"]`);
function markCorrect(q) { $$('.ans').forEach((el, i) => { el.classList.remove('sel'); el.classList.add(i === q.correct ? 'correct' : 'dim'); }); }
function showPickers(answers) {
  for (const [p, a] of answers) { const pl = plate(a.i); if (pl) pl.querySelector('.pickers').insertAdjacentHTML('beforeend', `<span style="--c:${colorHex(p.color)}">${av(p)}</span>`); }
}
const isFrozen = p => !!p.flags.frozen;
function unfreezeAll() { players.forEach(p => { if (p.flags.frozen) { p.flags.frozen = false; updateChip(p); sendMe(p); } }); }

// Everyone answers the same multiple-choice question on their phone.
async function askEveryone(q, o) {
  setMain(questionHtml(q, qHeader(o.title, o.counter, o.level)));
  Sound.sfx('whoosh');
  await sleep(S.speed === 'slow' ? 500 : 250);
  const active = players.filter(p => !isFrozen(p));
  players.filter(isFrozen).forEach(p => { view(p, 'watch', { icon: '❄️', title: 'You are FROZEN!', text: 'You can\'t answer this one. Brrr!' }); setStatus(p, 'bad', '❄️'); });
  const answers = new Map();
  const total = (o.time || 20) * 1000 * timeFactor();
  let start = 0, g = null;
  const secondUsed = new Set();
  handler = (p, m) => {
    if (m.t !== 'answer' || !active.includes(p) || answers.has(p) || !g) return;
    const i = +m.i; if (!(i >= 0 && i < q.options.length)) return;
    if (o.allowSecond !== false && i !== q.correct && p.flags.second && !secondUsed.has(p)) {
      secondUsed.add(p); p.flags.second = false; updateChip(p); sendMe(p);
      view(p, 'choices', { q: q.text, emoji: q.emoji, options: q.options, removed: [i], note: '🍀 Wrong! Your Second Chance kicks in. Pick again!' });
      return;
    }
    answers.set(p, { i, ms: performance.now() - start });
    Sound.sfx('lock'); setStatus(p, 'done');
    view(p, 'locked', { letter: LETTERS[i], text: q.options[i] });
    if (answers.size >= active.filter(x => x.connected).length) { g.open(); Voice.stop(); } // all in: cut the host off
  };
  // now and then the host gives a shout-out to whoever picked this topic as a favourite
  if (G.favInfo && !isFast() && Math.random() < (S.speed === 'slow' ? 0.55 : 0.2)) await say(Host.line('favQ', G.favInfo));
  G.favInfo = null;
  // open answering while the host reads the question
  const readP = say(q.emoji ? q.text : q.text);
  await sleep(S.speed === 'slow' ? 600 : 300);
  start = performance.now();
  active.forEach(p => view(p, 'choices', { q: q.text, emoji: q.emoji, options: q.options, removed: [], label: o.title }));
  g = gate(total + 60000); // real timer starts after reading
  await readP;
  const allIn = !Clock.tasks.has(g.task); // everyone already answered: skip straight to the reveal
  await revealOptions(q, !o.noRead && !allIn);
  if (o.media) await o.media();
  if (Clock.tasks.has(g.task)) { g.task.left = total; g.task.total = total; timerUI(g, total); }
  const res = await g.promise;
  handler = null;
  if (res === 'timeout' && answers.size < active.length) { Sound.sfx('timeUp'); if (S.speed === 'slow') await say(Host.line('timeUp')); else await sleep(250); }
  players.forEach(p => { if (!answers.has(p) && !isFrozen(p)) view(p, 'watch', { icon: '⌛', title: 'Too late!', text: 'Watch the TV for the answer…' }); });
  return { answers, total };
}

// Short suspense before a reveal. Only slow games get the spoken "The answer is…"; medium is a quick drumroll.
async function suspense() {
  if (isFast()) return;
  if (S.speed === 'slow') { await say(Host.line('answerIs')); Sound.sfx('drumroll', 1.2); await sleep(1300); }
  else { Sound.sfx('drumroll', 0.7); await sleep(650); }
}
async function revealEveryone(q, answers, total, base, speed) {
  // everyone answered: no drumroll, straight to the answer (slow games keep the build-up)
  const allIn = players.filter(p => !isFrozen(p) && p.connected).every(p => answers.has(p));
  if (!allIn || S.speed === 'slow') await suspense();
  Sound.sfx('reveal');
  markCorrect(q);
  showPickers(answers);
  const right = [], wrong = [];
  for (const p of players) {
    const a = answers.get(p);
    if (!a) { if (!isFrozen(p)) setStatus(p, 'bad', '–'); view(p, 'result', { ok: false, points: 0, text: 'No answer', sub: `Answer: ${q.options[q.correct]}` }); continue; }
    if (a.i === q.correct) {
      const bonus = speed ? Math.round(base * 0.5 * Math.max(0, 1 - a.ms / total)) : 0;
      const got = award(p, base + bonus);
      right.push(p); setStatus(p, 'ok');
      view(p, 'result', { ok: true, points: got, text: 'Correct!', sub: bonus ? `Speed bonus +${bonus}` : '' });
    } else {
      wrong.push(p); setStatus(p, 'bad');
      view(p, 'result', { ok: false, points: 0, text: 'Wrong!', sub: `Answer: ${q.options[q.correct]}` });
    }
  }
  if (right.length) { Sound.sfx('correct'); flash(true); } else Sound.sfx('wrong');
  const seenIt = sleep(S.speed === 'slow' ? 2400 : isFast() ? 1100 : 1600);   // however short the host's line is, everyone gets time to read the answer
  seenIt.catch(() => {});
  // the answer is lit up on screen: outside slow games the host only reads it out when nobody knew it
  const ans = right.length && S.speed !== 'slow' ? '' : `${LETTERS[q.correct]}: ${q.options[q.correct]}. `;
  if (!right.length) await say(`${ans}${Host.line('nobody')}`);
  else if (right.length === players.length && players.length > 1) await say(`${ans}${Host.line('everyone')}`);
  else if (right.length === 1) await say(`${ans}${Host.line('correctSolo', { name: right[0].name })}`);
  else {
    const fastest = [...answers].filter(([p, a]) => a.i === q.correct).sort((x, y) => x[1].ms - y[1].ms)[0][0];
    await say(`${ans}${Host.line('correctSome', { names: listNames(right.map(p => p.name)) })}${speed && S.speed === 'slow' ? ' ' + Host.line('fastest', { name: fastest.name }) : ''}`);
  }
  unfreezeAll();
  await seenIt;
  await rest(1100);
  clearStatus();
}

// ---------------------------------------------------------------- ROUND: Warm-up / Emoji (everyone answers)
async function roundEveryone(kind, count) {
  const info = INFO[kind];
  await roundCard(kind);
  Sound.playMusic(info.music);
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i);
    const q = prepMC(pickQ(kind === 'emoji' ? 'emoji' : 'mc', lvl), lvl);
    const { answers, total } = await askEveryone(q, { title: info.title, counter: `Question ${i + 1} of ${count}`, level: lvl, time: kind === 'emoji' ? 20 : 20 });
    await revealEveryone(q, answers, total, 100, true);
  }
}

// ---------------------------------------------------------------- ROUND: Name That Tune
async function roundTune(count) {
  await roundCard('tune');
  Sound.stopMusic(0.5);
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i);
    const t = pickQ('tune', lvl);
    let others = shuffle(QBANK.tune.filter(x => x !== t && x.lv.some(l => Math.abs(l - lvl) <= 1)));
    if (others.length < 3) others = shuffle(QBANK.tune.filter(x => x !== t));
    const opts = shuffle([t.name, ...others.slice(0, 3).map(x => x.name)]);
    const q = { text: 'Which tune is this?', emoji: '🎵', options: opts, correct: opts.indexOf(t.name), level: lvl, cat: 'mus' };
    const { answers, total } = await askEveryone(q, {
      title: 'Name That Tune', counter: `Tune ${i + 1} of ${count}`, level: lvl, time: 12, noRead: true,
      media: async () => {
        const em = $('.qemoji'); if (em) em.classList.add('playing');
        const secs = Sound.playMelody(t.notes, t.bpm);
        await sleep(secs * 1000);
        if (em) em.classList.remove('playing');
      },
    });
    await revealEveryone(q, answers, total, 100, true);
  }
}

// ---------------------------------------------------------------- ROUND: Quick Count (visual memory)
const COUNT_SETS = [
  [['🐶', 'dogs'], ['🐱', 'cats'], ['🐭', 'mice'], ['🐰', 'rabbits']],
  [['🍎', 'apples'], ['🍌', 'bananas'], ['🍇', 'bunches of grapes'], ['🍓', 'strawberries']],
  [['⚽', 'footballs'], ['🏀', 'basketballs'], ['🎾', 'tennis balls'], ['🏈', 'rugby balls']],
  [['🚗', 'cars'], ['🚌', 'buses'], ['🚲', 'bikes'], ['✈️', 'planes']],
  [['⭐', 'stars'], ['🌙', 'moons'], ['☀️', 'suns'], ['☁️', 'clouds']],
  [['🐸', 'frogs'], ['🐢', 'turtles'], ['🐍', 'snakes'], ['🦎', 'lizards']],
  [['🍕', 'pizzas'], ['🍔', 'burgers'], ['🌭', 'hot dogs'], ['🍟', 'fries']],
  [['🎈', 'balloons'], ['🎁', 'presents'], ['🎂', 'cakes'], ['🎉', 'party poppers']],
];
const COUNT_CFG = { 1: { cols: 4, rows: 3, show: 4200, types: 2 }, 2: { cols: 5, rows: 3, show: 3400, types: 3 }, 3: { cols: 6, rows: 4, show: 2900, types: 3 }, 4: { cols: 7, rows: 4, show: 2600, types: 4 } };
async function roundCount(count) {
  await roundCard('count');
  Sound.playMusic('think');
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i), cfg = COUNT_CFG[lvl];
    const set = shuffle(pick(COUNT_SETS)).slice(0, cfg.types), [emo, name] = pick(set);
    const cells = cfg.cols * cfg.rows;
    const n = Math.ceil(cells * 0.12) + Math.floor(Math.random() * Math.ceil(cells * 0.25));
    const others = set.filter(s => s[0] !== emo);
    const grid = shuffle([...Array(n).fill(emo), ...Array.from({ length: cells - n }, () => pick(others)[0])]);
    const tellFirst = lvl <= 2;
    const gridHtml = (show, hit) => `<div class="countgrid" style="--cols:${cfg.cols};--rows:${cfg.rows}">${grid.map(e => `<div class="cell ${show ? '' : 'hidden'} ${hit && e === emo ? 'hit' : ''}">${show ? e : '❓'}</div>`).join('')}</div>`;
    const head = qHeader('Quick Count', `${i + 1} of ${count}`, lvl);
    setMain(`<div class="qs">${head}<div class="statusline" style="font-size:52px">${tellFirst ? `Count the ${emo} ${esc(name)}!` : '👀 Remember everything you see!'}</div><div id="cg">${gridHtml(false)}</div></div>`);
    watchAll('Quick Count', 'Look at the TV! 👀', '👀');
    await say(tellFirst ? `Count the ${name}! Ready?` : 'Look closely and remember everything. Ready?');
    for (const k of [3, 2, 1]) { $(".statusline").textContent = k; Sound.sfx("tick", 1); await sleep(450); }
    $('.statusline').textContent = tellFirst ? `Count the ${emo} ${name}!` : '👀';
    $('#cg').innerHTML = gridHtml(true); Sound.sfx('reveal');
    await sleep(cfg.show);
    $('#cg').innerHTML = gridHtml(false); Sound.sfx('whoosh');
    await sleep(500);
    const opts = new Set([n]);
    while (opts.size < 4) { const d = n + (Math.floor(Math.random() * 7) - 3); if (d > 0) opts.add(d); }
    const options = shuffle([...opts]).map(String);
    const q = { text: `How many ${emo} ${name} were there?`, emoji: '', options, correct: options.indexOf(String(n)), level: lvl };
    const { answers, total } = await askEveryone(q, { title: 'Quick Count', counter: `${i + 1} of ${count}`, level: lvl, time: 15, noRead: true });
    await revealEveryone(q, answers, total, 100, true);
    setMain(`<div class="qs">${head}<div class="statusline" style="font-size:52px">There were ${n} ${emo} ${esc(name)}!</div>${gridHtml(true, true)}</div>`);
    await rest(2500);
  }
}

// ---------------------------------------------------------------- ROUND: Buzzer Battle
async function roundBuzzer(count) {
  await roundCard('buzzer');
  Sound.playMusic('think');
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i);
    const q = prepMC(pickQ('mc', lvl), lvl);
    players.forEach(p => view(p, 'buzz', { state: 'wait' })); // buttons stay dead until the question is on the TV
    setMain(questionHtml(q, qHeader('Buzzer Battle', `Question ${i + 1} of ${count}`, lvl)));
    Sound.sfx('whoosh');
    const locked = new Set(players.filter(isFrozen));
    locked.forEach(p => { view(p, 'watch', { icon: '❄️', title: 'You are FROZEN!', text: 'No buzzing for you this time!' }); setStatus(p, 'bad', '❄️'); });
    const eligible0 = () => players.filter(p => !locked.has(p) && p.connected);
    let early = null;
    await sleep(900); // let the question land on screen first
    // buzzers go live once the question is showing on the TV
    eligible0().forEach(p => view(p, 'buzz', { state: 'open' }));
    let g = gate(9e9);
    handler = (p, m) => { if (m.t === 'buzz' && !locked.has(p) && !early) { early = p; g.open(p); } };
    const readP = say(q.text).catch(() => {});
    await Promise.race([readP, g.promise]);
    if (!early) await revealOptions(q, false);
    else $$('.ans').forEach(el => el.classList.add('show'));
    const wrongPicked = [];
    let winner = null, remaining = 15000 * timeFactor(), first = true;
    while (true) {
      const elig = eligible0();
      if (!elig.length) break;
      let who;
      if (first && early) { who = early; Voice.stop(); }
      else {
        if (!first) elig.forEach(p => view(p, 'buzz', { state: 'open' }));
        $('#status').innerHTML = `<span class="buzznow">🔔 BUZZ IN NOW!</span>`;
        if (!first || Clock.tasks.has(g.task)) { Clock.tasks.delete(g.task); }
        g = gate(remaining); timerUI(g, remaining);
        handler = (p, m) => { if (m.t === 'buzz' && elig.includes(p)) g.open(p); };
        who = await g.promise;
        remaining = Math.max(4000, g.left);
      }
      first = false;
      handler = null;
      if (!who || !who.cid) break; // timed out
      const p = who;
      $('#status').innerHTML = '';
      Sound.sfx('buzz', p.idx); hot(p); setStatus(p, 'buzz');
      banner(`${av(p)} ${esc(p.name)}!`, '', '', 1200);
      players.forEach(o => { if (o !== p) view(o, 'buzz', { state: 'wait', who: p.name }); });
      view(p, 'choices', { q: '', options: q.options, removed: wrongPicked, label: 'You buzzed! Answer now!' });
      // listen for the answer straight away: quick players tap while the host is still saying their name
      const answerTime = 10000 * timeFactor();
      const g2 = gate(9e9);
      handler = (pp, m) => { if (pp === p && m.t === 'answer') g2.open({ i: +m.i }); };
      await say(Host.line('buzzWho', { name: p.name }), { rate: 1.1 });
      if (Clock.tasks.has(g2.task)) { g2.task.left = g2.task.total = answerTime; timerUI(g2, answerTime); }
      const r = await g2.promise; handler = null;
      const a = r && typeof r === 'object' && r.i >= 0 && r.i < q.options.length ? r : null; // a time-out is not an answer
      if (a && a.i === q.correct) {
        plate(a.i).classList.add('sel'); Sound.sfx('lock'); await sleep(900);
        markCorrect(q); Sound.sfx('correct'); flash(true); setStatus(p, 'ok');
        const got = award(p, 200); winner = p;
        view(p, 'result', { ok: true, points: got, text: 'Correct!', sub: 'You win the buzzer!' });
        players.forEach(o => { if (o !== p) view(o, 'result', { ok: null, points: 0, text: `${p.name} got it!`, sub: `Answer: ${q.options[q.correct]}` }); });
        await say(Host.line('buzzRight', { name: p.name, ans: q.options[q.correct], pts: got }));
        break;
      } else {
        if (a && a.i >= 0) { plate(a.i).classList.add('wrong', 'removed'); wrongPicked.push(a.i); }
        Sound.sfx('wrong'); flash(false); setStatus(p, 'bad');
        const lost = award(p, -100);
        locked.add(p);
        view(p, 'result', { ok: false, points: lost, text: a ? 'Wrong!' : 'Too slow!', sub: lost ? '' : 'Your shield saved you!' });
        hot(null);
        const left = eligible0();
        await say(`${Host.line(a ? 'buzzWrong' : 'buzzSlow', { name: p.name })} ${left.length ? Host.line('steal') : ''}`);
      }
    }
    handler = null; hot(null);
    if (!winner) {
      $('#status').innerHTML = '';
      Sound.sfx('reveal'); markCorrect(q);
      players.forEach(o => { if (!o.view || o.view.screen !== 'result') view(o, 'result', { ok: null, points: 0, text: 'Nobody got it', sub: `Answer: ${q.options[q.correct]}` }); });
      await say(`${Host.line('nobody')} The answer was ${q.options[q.correct]}.`);
    }
    unfreezeAll();
    await rest(1500);
    clearStatus();
  }
}

// ---------------------------------------------------------------- ROUND: Closest Wins
async function roundClosest(count) {
  await roundCard('closest');
  Sound.playMusic('think');
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i);
    const q = pickQ('num', lvl);
    setMain(`<div class="qs">${qHeader('Closest Wins', `Question ${i + 1} of ${count}`, lvl)}<div class="qwrap"><div class="qpanel"><div class="qtext">${esc(q.q)}</div>${q.unit ? `<div class="qsub">Answer in ${esc(q.unit)}</div>` : ''}</div></div><div class="statusline" id="status">📱 Type your guess on your phone!</div><div id="numres"></div></div>`);
    Sound.sfx('whoosh');
    const active = players.filter(p => !isFrozen(p));
    players.filter(isFrozen).forEach(p => { view(p, 'watch', { icon: '❄️', title: 'You are FROZEN!', text: 'Sit this one out!' }); setStatus(p, 'bad', '❄️'); });
    const guesses = new Map();
    const total = 25000 * timeFactor();
    let g = null;
    handler = (p, m) => {
      if (m.t !== 'num' || !active.includes(p) || guesses.has(p) || !g) return;
      const v = Number(m.v); if (!isFinite(v)) return;
      guesses.set(p, v); Sound.sfx('lock'); setStatus(p, 'done');
      view(p, 'locked', { letter: '#', text: q.unit ? fmt(v) : String(Math.round(v)) });
      if (guesses.size >= active.filter(x => x.connected).length) { g.open(); Voice.stop(); }
    };
    g = gate(9e9);
    active.forEach(p => view(p, 'number', { q: q.q, unit: q.unit }));
    await say(q.q);
    Clock.tasks.delete(g.task);
    if (guesses.size < active.filter(x => x.connected).length) { g = gate(total); timerUI(g, total); await g.promise; }
    handler = null;
    if (guesses.size < active.filter(x => x.connected).length || S.speed === 'slow') await suspense();
    Sound.sfx('reveal');
    $('#status').innerHTML = '';
    $('#numres').innerHTML = `<div class="bignum" id="bn">0</div><div class="guesses" id="gl"></div>`;
    const bn = $('#bn'), t0 = performance.now();
    await new Promise(res => { const st = () => { const k = Math.min(1, (performance.now() - t0) / 900); bn.textContent = numOf(q.a * (1 - Math.pow(1 - k, 3)), q.unit); if (k < 1) nextFrame(st); else res(); }; st(); });
    const list = [...guesses].map(([p, v]) => ({ p, v, d: Math.abs(v - q.a) })).sort((a, b) => a.d - b.d);
    const best = list.length ? list[0].d : null;
    $('#gl').innerHTML = list.map(r => `<div class="guess ${r.d === best ? 'win' : ''}" style="--c:${colorHex(r.p.color)}"><span>${av(r.p)} ${esc(r.p.name)}</span><span class="gv">${q.unit ? fmt(r.v) : Math.round(r.v)}</span><span class="off">${r.d === 0 ? '🎯 EXACT!' : 'off by ' + fmt(r.d)}</span></div>`).join('');
    if (!list.length) { await say(`It was ${numOf(q.a, q.unit)}. Nobody guessed!`); }
    else {
      const winners = list.filter(r => r.d === best);
      winners.forEach(r => { const got = award(r.p, 300 + (r.d === 0 ? 200 : 0)); setStatus(r.p, 'ok'); view(r.p, 'result', { ok: true, points: got, text: r.d === 0 ? 'EXACT!' : 'Closest!', sub: `Answer: ${numOf(q.a, q.unit)}` }); });
      const second = list.find(r => r.d > best);
      if (second && players.length >= 3) { const got = award(second.p, 100); view(second.p, 'result', { ok: true, points: got, text: 'Second closest!', sub: `Answer: ${numOf(q.a, q.unit)}` }); }
      list.forEach(r => { if (!winners.includes(r) && r !== second) view(r.p, 'result', { ok: false, points: 0, text: `Off by ${fmt(r.d)}`, sub: `Answer: ${numOf(q.a, q.unit)}` }); });
      Sound.sfx(winners[0].d === 0 ? 'jackpot' : 'correct');
      await say(`It's ${numOf(q.a, q.unit)}! ${winners[0].d === 0 ? `Exactly right, ${listNames(winners.map(r => r.p.name))}! Amazing!` : `${listNames(winners.map(r => r.p.name))} ${winners.length > 1 ? 'were' : 'was'} closest!`}`);
    }
    unfreezeAll();
    await rest(2200); clearStatus();
  }
}

// ---------------------------------------------------------------- ROUND: Order Up
async function roundOrder(count) {
  await roundCard('order');
  Sound.playMusic('think');
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i);
    const q = pickQ('order', lvl);
    const shown = shuffle(q.items.map((t, k) => ({ t, k })));
    if (shown.every((s, k) => s.k === k)) shown.reverse();
    setMain(`<div class="qs">${qHeader('Order Up!', `Puzzle ${i + 1} of ${count}`, lvl)}<div class="qwrap"><div class="qpanel" style="min-height:160px"><div class="qtext">${esc(q.q)}</div></div></div>
      <div class="orderlist" id="ol">${shown.map((s, k) => `<div class="oitem" data-k="${s.k}"><span class="k">${LETTERS[k]}</span>${esc(s.t)}</div>`).join('')}</div><div class="orderscores" id="os"></div></div>`);
    Sound.sfx('whoosh');
    const active = players.filter(p => !isFrozen(p));
    players.filter(isFrozen).forEach(p => { view(p, 'watch', { icon: '❄️', title: 'You are FROZEN!', text: 'No ordering for you!' }); setStatus(p, 'bad', '❄️'); });
    const subs = new Map(); let g = null;
    handler = (p, m) => {
      if (m.t !== 'order' || !active.includes(p) || subs.has(p) || !g || !Array.isArray(m.seq)) return;
      subs.set(p, m.seq.map(Number)); Sound.sfx('lock'); setStatus(p, 'done');
      view(p, 'locked', { letter: '✓', text: 'Order locked in!' });
      if (subs.size >= active.filter(x => x.connected).length) { g.open(); Voice.stop(); }
    };
    g = gate(9e9);
    active.forEach(p => view(p, 'order', { q: q.q, items: shown.map(s => s.t) }));
    await say(q.q + '.');
    Clock.tasks.delete(g.task);
    const total = 35000 * timeFactor();
    if (subs.size < active.filter(x => x.connected).length) { g = gate(total); timerUI(g, total); await g.promise; }
    handler = null;
    if (!isFast()) { Sound.sfx('drumroll', 0.7); await sleep(650); }
    // animate into correct order
    const rows = $$('#ol .oitem'), h = 122;
    rows.forEach((el, k) => { const target = +el.dataset.k; el.style.transform = `translateY(${(target - k) * h}px)`; });
    Sound.sfx('whoosh');
    await sleep(900);
    rows.forEach((el, n) => setTimeout(() => { el.classList.add('ok'); el.querySelector('.k').textContent = +el.dataset.k + 1; Sound.sfx('ladder', +el.dataset.k); }, 260 * +el.dataset.k));
    await sleep(1200);
    const scores = [];
    for (const p of players) {
      const seq = subs.get(p);
      if (!seq) { view(p, 'result', { ok: false, points: 0, text: 'No answer', sub: '' }); continue; }
      // seq = indexes into the shown list, in the order the player tapped them
      let right = 0; seq.forEach((shownIdx, pos) => { if (shown[shownIdx] && shown[shownIdx].k === pos) right++; });
      const pts = right * 50 + (right === 4 ? 100 : 0);
      const got = award(p, pts);
      setStatus(p, right === 4 ? 'ok' : right ? 'done' : 'bad', right === 4 ? '✓' : String(right));
      scores.push(`<div class="oscore" style="--c:${colorHex(p.color)}">${av(p)} ${esc(p.name)}: ${right}/4</div>`);
      view(p, 'result', { ok: right === 4, points: got, text: right === 4 ? 'Perfect order!' : `${right} of 4 in the right place`, sub: '' });
    }
    $('#os').innerHTML = scores.join('');
    const perfect = players.filter(p => { const s = subs.get(p); return s && s.every((x, pos) => shown[x] && shown[x].k === pos) && s.length === 4; });
    if (perfect.length) { Sound.sfx('correct'); await say(`Perfect order from ${listNames(perfect.map(p => p.name))}!`); }
    else { Sound.sfx('wrong'); await say('Nobody got it perfect, but points for every one in the right place!'); }
    unfreezeAll();
    await rest(1800); clearStatus();
  }
}

// ---------------------------------------------------------------- ROUND: Quick Draw (reflexes)
async function roundReflex(count) {
  await roundCard('reflex');
  Sound.stopMusic(0.5);
  for (let r = 0; r < count; r++) {
    setMain(`<div class="reflex"><div class="pill">Quick Draw · ${r + 1} of ${count}</div><div class="light wait" id="light">WAIT…</div><div class="msg" id="rmsg">👀 Watch your phone! Tap when it turns GREEN!</div><div class="times" id="times"></div></div>`);
    const early = new Set(), times = new Map();
    let goSent = false, g = null;
    handler = (p, m) => {
      if (m.t !== 'tap') return;
      if (!goSent) {
        if (early.has(p)) return;
        early.add(p); award(p, -50); Sound.sfx('wrong'); setStatus(p, 'bad', '✗');
        view(p, 'reflex', { state: 'early' });
        return;
      }
      if (early.has(p) || times.has(p)) return;
      const ms = Math.max(80, Math.min(3000, Number(m.ms) || 3000));
      times.set(p, ms); setStatus(p, 'done'); Sound.sfx('buzz', p.idx);
      view(p, 'reflex', { state: 'done', ms });
      if (times.size + early.size >= players.filter(x => x.connected).length && g) g.open();
    };
    players.forEach(p => view(p, 'reflex', { state: 'wait' }));
    if (r === 0) await say('Fingers ready… wait for green!'); else await say(pick(['Here we go again… wait for it…', 'Ready… steady…', 'Eyes on your phones…']));
    Sound.sfx('heartbeat');
    await sleep(1800 + Math.random() * 3500);
    Sound.sfx('heartbeat');
    await sleep(400 + Math.random() * 1200);
    goSent = true;
    players.forEach(p => { if (!early.has(p)) view(p, 'reflex', { state: 'go', id: Date.now() }); });
    $('#light').className = 'light go'; $('#light').textContent = 'GO!'; Sound.sfx('go');
    g = gate(3500); await g.promise; handler = null;
    const list = [...times].sort((a, b) => a[1] - b[1]);
    $('#times').innerHTML = list.map(([p, ms], k) => `<div class="time ${k === 0 ? 'win' : ''}" style="--c:${colorHex(p.color)}">${av(p)} ${esc(p.name)}<br>${(ms / 1000).toFixed(3)}s</div>`).join('') +
      [...early].map(p => `<div class="time early" style="--c:${colorHex(p.color)}">${av(p)} ${esc(p.name)}<br>Too early!</div>`).join('');
    if (list.length) {
      const [wp, wms] = list[0];
      if (players.length === 1) { const pts = wms < 400 ? 150 : wms < 600 ? 100 : 50; award(wp, pts); }
      else { award(wp, 150); if (list[1] && players.length > 2) award(list[1][0], 75); }
      Sound.sfx('correct');
      $('#rmsg').textContent = `⚡ ${wp.name} was fastest!`;
      await say(Host.line('reflexFast', { name: wp.name, secs: (wms / 1000).toFixed(2) }));
    } else { Sound.sfx('sadTrombone'); await say('Nobody tapped in time!'); }
    await rest(1500); clearStatus();
  }
}

// ---------------------------------------------------------------- ROUND: Lightning (true / false)
async function roundLightning(count) {
  await roundCard('lightning');
  Sound.playMusic('lightning');
  const streak = new Map(players.map(p => [p, 0]));
  for (let i = 0; i < count; i++) {
    const lvl = groupLevel(i);
    const q = pickQ('tf', lvl);
    setMain(`<div class="qs">${qHeader('Lightning Round', `${i + 1} of ${count}`, lvl)}<div class="qwrap"><div class="qpanel"><div class="qtext">${esc(q.q)}</div></div></div>
      <div class="tfrow"><div class="tf t" id="tfT">TRUE</div><div class="tf f" id="tfF">FALSE</div></div><div class="streaks" id="streaks"></div></div>`);
    Sound.sfx('zap');
    const active = players.filter(p => !isFrozen(p));
    players.filter(isFrozen).forEach(p => { view(p, 'watch', { icon: '❄️', title: 'FROZEN!', text: 'Skip this one!' }); setStatus(p, 'bad', '❄️'); });
    const ans = new Map(); let g = gate(9e9);
    handler = (p, m) => {
      if (m.t !== 'tf' || !active.includes(p) || ans.has(p)) return;
      ans.set(p, !!m.v); Sound.sfx('lock'); setStatus(p, 'done');
      view(p, 'locked', { letter: m.v ? '✓' : '✗', text: m.v ? 'TRUE' : 'FALSE' });
      if (ans.size >= active.filter(x => x.connected).length) { g.open(); Voice.stop(); }
    };
    active.forEach(p => view(p, 'tf', { q: q.q }));
    await Promise.race([say(q.q, { rate: 1.08 }), g.promise]);
    if (Clock.tasks.has(g.task)) { Clock.tasks.delete(g.task); const t = 5000 * timeFactor(); g = gate(t); timerUI(g, t); if (ans.size < active.filter(x => x.connected).length) await g.promise; }
    handler = null; Voice.stop();
    $(q.a ? '#tfF' : '#tfT').classList.add('dim'); $(q.a ? '#tfT' : '#tfF').classList.add('win');
    let anyRight = false;
    for (const p of players) {
      if (!ans.has(p)) { streak.set(p, 0); if (!isFrozen(p)) view(p, 'result', { ok: false, points: 0, text: 'Too slow!', sub: `It was ${q.a ? 'TRUE' : 'FALSE'}` }); continue; }
      if (ans.get(p) === q.a) {
        anyRight = true;
        const s = streak.get(p) + 1; streak.set(p, s);
        const got = award(p, 50 + (s >= 3 ? 50 : 0)); setStatus(p, 'ok', s >= 3 ? '🔥' : '✓');
        view(p, 'result', { ok: true, points: got, text: s >= 3 ? `🔥 ${s} in a row!` : 'Correct!', sub: '' });
      } else { streak.set(p, 0); setStatus(p, 'bad'); view(p, 'result', { ok: false, points: 0, text: 'Wrong!', sub: `It was ${q.a ? 'TRUE' : 'FALSE'}` }); }
    }
    const hotOnes = players.filter(p => streak.get(p) >= 3);
    $('#streaks').innerHTML = hotOnes.map(p => `🔥 ${esc(p.name)} ×${streak.get(p)}`).join(' &nbsp; ');
    Sound.sfx(anyRight ? 'coin' : 'wrong');
    await say(Host.line(q.a ? 'tfTrue' : 'tfFalse'), { rate: 1.1 });
    unfreezeAll();
    await rest(1100); clearStatus();
  }
}

// ---------------------------------------------------------------- ROUND: Hot Seat (ladder + lifelines)
const LADDERS = { 3: [100, 250, 500], 4: [100, 200, 400, 800], 5: [100, 200, 300, 500, 1000] };
const HOTSEAT_LIFELINES = false; // the 50:50 / Ask the Family / Swap helps are switched off; set true to bring them back
async function roundHotSeat(n) {
  await roundCard('hotseat');
  const values = LADDERS[n] || LADDERS[3];
  const safeIdx = n >= 4 ? 1 : 0;
  const order = players.slice().sort((a, b) => a.score - b.score);
  for (const p of order) {
    if (!p.connected) continue;
    await hotSeatTurn(p, values, safeIdx);
  }
}

function hotSeatHtml(p, q, values, step, safeIdx, life) {
  return `<div class="hotseat"><div>
      <div class="qhead"><div class="hsplayer" style="--c:${colorHex(p.color)}"><div class="av">${av(p)}</div><div class="nm">${esc(p.name)}</div></div>
      ${HOTSEAT_LIFELINES ? `<div class="lifelines"><div class="life ${life.fifty ? '' : 'used'}">50:50</div><div class="life ${life.family ? '' : 'used'}">👪</div><div class="life ${life.swap ? '' : 'used'}">🔄</div></div>` : ''}</div>${TIMER_HTML}
      <div class="qwrap"><div class="qpanel"><div class="qtext ${q.text.length > 70 ? 'long' : ''}">${esc(q.text)}</div></div></div>${answersHtml(q)}
      <div class="statusline" id="status"></div><div class="votebars hide" id="votes"></div></div>
    <div class="ladder panel">${values.map((v, k) => `<div class="rung ${k === step ? 'cur' : ''} ${k < step ? 'done' : ''} ${k === safeIdx ? 'safe' : ''}"><span class="n">${k + 1}</span><span>${k === safeIdx ? '🛡 ' : ''}${fmt(v)}</span></div>`).join('')}</div></div>`;
}

async function hotSeatTurn(p, values, safeIdx) {
  const others = players.filter(o => o !== p && o.connected);
  const life = HOTSEAT_LIFELINES ? { fifty: true, family: others.length > 0, swap: true } : { fifty: false, family: false, swap: false };
  const lvl = playerLevel(p);
  let banked = 0, climbed = 0, walked = false;
  hot(p);
  Sound.stopMusic(0.4);
  setMain(`<div class="roundcard"><div class="bigface" style="--c:${colorHex(p.color)}">${av(p)}</div><div class="logo" style="font-size:110px">${esc(p.name)}</div><div class="rules panel">takes the Hot Seat!</div></div>`);
  Sound.sfx('stinger');
  watchAll('Hot Seat', `${p.name} is in the Hot Seat! Ssshh…`, '💺', p);
  view(p, 'watch', { icon: '💺', title: "You're in the Hot Seat!", text: 'Look at the TV…' });
  await say(pick([`${p.name}, take the hot seat!`, `Next up in the hot seat, it's ${p.name}!`, `${p.name}, come on down to the hot seat!`]));
  Sound.playMusic('tension');
  for (let step = 0; step < values.length; step++) {
    let q = prepMC(pickQ('mc', lvl, p), lvl); G.pickTag = '';
    let removed = [];
    const render = () => {
      setMain(hotSeatHtml(p, q, values, step, safeIdx, life));
      $$('.ans').forEach(el => el.classList.add('show'));
      removed.forEach(i => plate(i).classList.add('removed'));
    };
    render(); Sound.sfx('ladder', step);
    await say(`For ${fmt(values[step])} points: ${q.text}`);
    if (readOptions()) await say(q.options.map((o, i) => `${LETTERS[i]}: ${o}.`).join(' '), { rate: 1.05 });
    const total = 45000 * timeFactor();
    let g = gate(total); timerUI(g, total);
    let answer = null, secondUsed = false;
    const hsView = (note) => view(p, 'hotseat', { q: q.text, options: q.options, removed, lifelines: life, canWalk: step > 0, value: values[step], banked: climbed, note: note || '' });
    hsView();
    while (true) {
      handler = (pp, m) => {
        if (pp !== p) return;
        if (m.t === 'answer') g.open({ ans: +m.i });
        else if (m.t === 'lifeline' && life[m.k]) g.open({ life: m.k });
        else if (m.t === 'walk' && step > 0) g.open({ walk: true });
      };
      const r = await g.promise; handler = null;
      if (r === 'timeout') { answer = -1; break; }
      if (r.walk) { walked = true; break; }
      if (r.life === 'fifty') {
        life.fifty = false;
        const wrongs = shuffle([0, 1, 2, 3].filter(i => i !== q.correct && !removed.includes(i))).slice(0, 2);
        removed = removed.concat(wrongs);
        wrongs.forEach(i => plate(i).classList.add('removed'));
        $$('.life')[0].classList.add('used');
        Sound.sfx('zap'); banner('50 : 50', '', 'blue', 1300);
        await say('Fifty-fifty! Two wrong answers gone.');
        hsView(); continue;
      }
      if (r.life === 'family') {
        life.family = false; $$('.life')[1].classList.add('used');
        const savedLeft = g.left; Clock.tasks.delete(g.task);
        banner('👪 Ask the Family!', '', 'blue', 1500); Sound.sfx('stinger');
        await say(`${p.name} is asking the family! Everyone else, vote on your phones!`);
        const votes = new Map(); const voters = players.filter(o => o !== p && o.connected);
        voters.forEach(o => view(o, 'vote', { q: q.text, options: q.options, removed, who: p.name }));
        view(p, 'watch', { icon: '👪', title: 'Asking the family…', text: 'Wait for the votes!' });
        const gv = gate(15000 * timeFactor()); timerUI(gv, 15000 * timeFactor());
        handler = (o, m) => { if (m.t === 'vote' && voters.includes(o) && !votes.has(o)) { votes.set(o, +m.i); Sound.sfx('pop'); view(o, 'locked', { letter: LETTERS[+m.i], text: 'Vote sent!' }); if (votes.size >= voters.length) gv.open(); } };
        await gv.promise; handler = null;
        const counts = [0, 0, 0, 0]; votes.forEach(i => { if (i >= 0 && i < 4) counts[i]++; });
        const tot = Math.max(1, votes.size);
        const vb = $('#votes'); vb.classList.remove('hide');
        vb.innerHTML = counts.map((c, i) => removed.includes(i) ? '' : `<div class="vb"><span>${Math.round(c / tot * 100)}%</span><div class="bar" data-h="${Math.max(6, c / tot * 200)}"></div><span>${LETTERS[i]}</span></div>`).join('');
        await sleep(50); $$('.vb .bar').forEach(b => b.style.height = b.dataset.h + 'px');
        Sound.sfx('drumroll', 1.2);
        voters.forEach(o => view(o, 'watch', { icon: '👪', title: 'Thanks for voting!', text: `Will ${p.name} listen to the family?` }));
        const top = counts.indexOf(Math.max(...counts));
        await sleep(1300);
        await say(votes.size ? `The family says ${LETTERS[top]}, with ${Math.round(counts[top] / tot * 100)} percent.` : 'Hmm, the family stayed quiet!');
        g = gate(Math.max(15000, savedLeft)); timerUI(g, Math.max(15000, savedLeft));
        hsView(); continue;
      }
      if (r.life === 'swap') {
        life.swap = false;
        Clock.tasks.delete(g.task);
        q = prepMC(pickQ('mc', lvl, p), lvl); G.pickTag = ''; removed = [];
        Sound.sfx('whoosh'); banner('🔄 New question!', '', 'blue', 1200);
        render();
        await say(`Swap! Here's your new question. ${q.text}`);
        if (readOptions()) await say(q.options.map((o, i) => `${LETTERS[i]}: ${o}.`).join(' '), { rate: 1.05 });
        g = gate(total); timerUI(g, total);
        hsView(); continue;
      }
      if (r.ans != null) {
        const i = r.ans;
        if (i !== q.correct && p.flags.second && !secondUsed) {
          plate(i).classList.add('sel'); Sound.sfx('lock'); await sleep(900);
          plate(i).classList.remove('sel'); plate(i).classList.add('wrong', 'removed'); removed.push(i);
          secondUsed = true; p.flags.second = false; updateChip(p); sendMe(p);
          Sound.sfx('wrong'); banner('🍀 Second Chance!', 'Pick again', 'green', 1500);
          await say('Wrong! But your second chance saves you. Pick again!');
          hsView('🍀 Second Chance! Pick again.'); continue;
        }
        answer = i; break;
      }
    }
    Clock.tasks.delete(g.task); $('#timer') && $('#timer').classList.remove('show');
    if (walked) break;
    if (answer >= 0) {
      plate(answer).classList.add('sel'); Sound.sfx('lock');
      view(p, 'locked', { letter: LETTERS[answer], text: q.options[answer] });
      await say(pick([`${LETTERS[answer]}. Locked in.`, `You've gone with ${LETTERS[answer]}.`, `${q.options[answer]}… locked in!`]));
      Sound.sfx('drumroll', 1.2); await sleep(1300);
    } else { Sound.sfx('timeUp'); await say("Oh no, time's up!"); }
    if (answer === q.correct) {
      markCorrect(q); Sound.sfx('correct'); flash(true);
      climbed = values[step]; if (step >= safeIdx) banked = Math.max(banked, step === safeIdx ? climbed : banked);
      const last = step === values.length - 1;
      view(p, 'result', { ok: true, points: 0, text: last ? 'TOP OF THE LADDER!' : `Correct! ${fmt(climbed)}`, sub: last ? '' : 'Next question coming up…' });
      if (last) { Sound.sfx('jackpot'); Confetti.burst(160); await say(`Yes! ${p.name}, you've reached the top of the ladder! ${fmt(climbed)} points!`); }
      else await say(`${pick(LINES.correct)} ${p.name}, you've got ${fmt(climbed)} points${step === safeIdx ? ', and that is now safe!' : '!'}`);
    } else {
      if (answer >= 0) plate(answer).classList.add('wrong');
      markCorrect(q); Sound.sfx('sadTrombone'); flash(false);
      const keep = step > safeIdx ? values[safeIdx] : 0;
      await say(`Oh no! The answer was ${q.options[q.correct]}. ${keep ? `You fall back to ${fmt(keep)} points.` : 'You leave with nothing this time.'}`);
      climbed = keep; break;
    }
    await sleep(800);
  }
  if (walked) { Sound.sfx('cash'); await say(`${p.name} walks away with ${fmt(climbed)} points! Very sensible.`); }
  Sound.stopMusic(0.4);
  if (climbed) { const got = award(p, climbed); view(p, 'result', { ok: true, points: got, text: `You bank ${fmt(got)}!`, sub: '' }); Sound.sfx('cash'); }
  else view(p, 'result', { ok: false, points: 0, text: 'Better luck next time!', sub: '' });
  watchAll('Hot Seat', `${p.name} banks ${fmt(climbed)} points`, '💺');
  Sound.sfx('applause', 2, 0.8);
  await sleep(2000);
  hot(null);
}

// ---------------------------------------------------------------- ROUND: Final Showdown
async function roundFinal() {
  await roundCard('final');
  Sound.playMusic('final');
  const lvl = averageLevel();
  const q = prepMC(pickQ('mc', Math.min(4, lvl)), lvl);
  setMain(`<div class="roundcard"><div class="icon">💰</div><div class="logo" style="font-size:100px">Place your bets!</div><div class="rules panel">Category: <b>${esc(CATEGORIES[q.cat] || 'Mystery')}</b><br>Bet on your phone: how sure are you?</div>${TIMER_HTML.replace('class="timer"', 'class="timer" style="right:60px;top:40px"')}</div>`);
  const wagers = new Map();
  const maxOf = p => Math.max(p.score, 300);
  players.forEach(p => view(p, 'wager', { max: maxOf(p), score: p.score, cat: CATEGORIES[q.cat] || 'Mystery' }));
  let g = gate(9e9);
  handler = (p, m) => { if (m.t === 'wager' && !wagers.has(p)) { const v = Math.max(0, Math.min(maxOf(p), Math.round(Number(m.v) || 0))); wagers.set(p, v); Sound.sfx('coin'); setStatus(p, 'done', '💰'); view(p, 'locked', { letter: '💰', text: `You bet ${fmt(v)}` }); if (wagers.size >= players.filter(x => x.connected).length) g.open(); } };
  await say(`The category is ${CATEGORIES[q.cat] || 'a mystery'}. Make your bets now!`);
  if (wagers.size < players.filter(x => x.connected).length) { Clock.tasks.delete(g.task); const t = 30000 * timeFactor(); g = gate(t); timerUI(g, t); await g.promise; }
  handler = null;
  players.forEach(p => { if (!wagers.has(p)) wagers.set(p, 0); });
  clearStatus();
  await say('Bets are locked. Here is your final question!');
  const { answers } = await askEveryone(q, { title: 'Final Showdown', counter: 'The final question', level: lvl, time: 30, allowSecond: true });
  await say('All answers are in. Let\'s see who wins and who loses!');
  Sound.sfx('drumroll', 2); await sleep(2100);
  Sound.sfx('reveal'); markCorrect(q); showPickers(answers);
  await say(`The answer is ${LETTERS[q.correct]}: ${q.options[q.correct]}!`);
  const order = players.slice().sort((a, b) => a.score - b.score);
  for (const p of order) {
    const w = wagers.get(p) || 0, a = answers.get(p), ok = a && a.i === q.correct;
    hot(p);
    if (ok) { const got = award(p, w); setStatus(p, 'ok'); Sound.sfx(w ? 'cash' : 'coin'); view(p, 'result', { ok: true, points: got, text: 'Correct!', sub: `You won your bet of ${fmt(w)}` }); await say(Host.line(w ? 'finalWin' : 'finalWinZero', { name: p.name, pts: fmt(w) })); }
    else { const lost = award(p, -w); setStatus(p, 'bad'); Sound.sfx(w ? 'wrong' : 'pop'); view(p, 'result', { ok: false, points: lost, text: a ? 'Wrong!' : 'No answer', sub: w ? `You lost your bet of ${fmt(w)}` : 'Good thing you bet nothing!' }); await say(Host.line(w ? 'finalLose' : 'finalLoseZero', { name: p.name, pts: fmt(w) })); }
    await sleep(600);
  }
  hot(null); await rest(1000); clearStatus();
}

// ================================================================ MINI-GAMES
let miniId = 0; // tags every mini-game turn so late taps from a previous turn are ignored
function mark(p, o) { if (p.conn) Net.send(p.conn, Object.assign({ t: 'mark' }, o)); }
const ORDER_PTS = [200, 150, 100, 75, 50, 50];

// ---------------------------------------------------------------- MINI-GAME: Simon Says
const SIMON = {
  red: { hex: '#ff3b5c', hints: ['a strawberry', 'a fire engine', 'a ladybird', 'a tomato'] },
  blue: { hex: '#3d8bff', hints: ['the sky', 'the sea', 'a blueberry', 'a smurf'] },
  green: { hex: '#2fd27a', hints: ['grass', 'a frog', 'broccoli', 'a crocodile'] },
  yellow: { hex: '#ffd60a', hints: ['a banana', 'the sun', 'a lemon', 'a rubber duck'] },
};
async function roundSimon(turns) {
  await roundCard('simon');
  Sound.playMusic('wheel');
  turns = turns || (isFast() ? 6 : 8);
  const lvl = averageLevel();
  for (let t = 0; t < turns; t++) {
    const simonSays = t === 0 || Math.random() < 0.62;
    const col = pick(Object.keys(SIMON));
    const riddle = lvl >= 2 && t > 1 && Math.random() < 0.35;
    // older players get a sneaky twist: the word is printed in the wrong colour
    const inkKey = lvl >= 3 && !riddle && Math.random() < 0.5 ? pick(Object.keys(SIMON).filter(k => k !== col)) : col;
    const what = riddle ? `the colour of ${pick(SIMON[col].hints)}` : col.toUpperCase();
    const spoken = `${simonSays ? 'Simon says, ' : ''}tap ${riddle ? what : col}!`;
    const rid = ++miniId;
    setMain(`<div class="simon"><div class="pill">Simon Says · ${t + 1} of ${turns}</div>
      <div class="simoncmd panel gold">${simonSays ? '<div class="ss">Simon says…</div>' : '<div class="ss no">&nbsp;</div>'}
        <div class="sc2">tap <span style="color:${riddle ? '#fff' : SIMON[inkKey].hex}">${esc(what)}</span>!</div></div>
      <div class="simonpads">${Object.entries(SIMON).map(([k, v]) => `<div class="spad" data-k="${k}" style="--sc:${v.hex}"></div>`).join('')}</div>
      <div class="statusline" id="status"></div></div>`, 'full');
    const taps = new Map(), t0 = performance.now();
    const g = gate((riddle ? 5200 : 3800) * timeFactor());
    handler = (p, m) => {
      if (m.t !== 'simon' || m.r !== rid || taps.has(p) || !SIMON[m.c]) return;
      taps.set(p, { c: m.c, ms: performance.now() - t0 }); setStatus(p, 'done'); Sound.sfx('lock');
      if (taps.size >= players.filter(x => x.connected).length) g.open();
    };
    players.forEach(p => view(p, 'simon', { r: rid, state: 'go' }));
    Sound.sfx('pop');
    sayBg(spoken);
    await g.promise; handler = null; Voice.stop();
    // results
    const right = [...taps].filter(([, a]) => a.c === col).sort((a, b) => a[1].ms - b[1].ms).map(([p]) => p);
    $$('.spad').forEach(el => el.classList.toggle('on', simonSays && el.dataset.k === col));
    if (simonSays) {
      right.forEach((p, k) => { const got = award(p, [100, 75, 60, 50, 40, 30][k]); setStatus(p, 'ok'); view(p, 'result', { ok: true, points: got, text: k === 0 ? 'Fastest!' : 'Correct!', sub: '' }); });
      for (const [p, a] of taps) if (a.c !== col) { const got = award(p, -25); setStatus(p, 'bad'); view(p, 'result', { ok: false, points: got, text: 'Wrong colour!', sub: `It was ${col}` }); }
      players.forEach(p => { if (!taps.has(p)) { setStatus(p, 'bad', '–'); view(p, 'result', { ok: false, points: 0, text: 'Too slow!', sub: '' }); } });
      if (right.length) { Sound.sfx('correct'); $('#status').textContent = `⚡ ${right[0].name} was fastest!`; await say(Host.line('fastest', { name: right[0].name })); }
      else { Sound.sfx('wrong'); await say(Host.line('simonMissed', { col })); }
    } else {
      const caught = [...taps.keys()];
      caught.forEach(p => { const got = award(p, -50); setStatus(p, 'bad'); view(p, 'result', { ok: false, points: got, text: "Simon didn't say!", sub: 'Gotcha!' }); });
      players.forEach(p => { if (!taps.has(p)) { const got = award(p, 25); setStatus(p, 'ok'); view(p, 'result', { ok: true, points: got, text: 'Well resisted!', sub: "Simon didn't say!" }); } });
      $('#status').textContent = "🙅 Simon didn't say!";
      if (caught.length) { Sound.sfx('sadTrombone'); await say(Host.line('simonGotcha', { names: listNames(caught.map(p => p.name)) })); }
      else { Sound.sfx('correct'); await say(Host.line('simonNobody')); }
    }
    await rest(900); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Spot the Difference
// pairs that look alike: the second one is swapped in for grown-ups, a totally different picture for little ones
const LOOKALIKE = [['🍎', '🍏'], ['😀', '😃'], ['⭐', '🌟'], ['🚗', '🚙'], ['🐟', '🐠'], ['🌲', '🌳'], ['🙂', '🙃'], ['🌕', '🌝'], ['🐝', '🐞'],
  ['🌸', '🌺'], ['🏀', '⚽'], ['🐳', '🐋'], ['🍊', '🍑'], ['🐥', '🐤'], ['🌙', '🌛'], ['🐶', '🐕'], ['🐱', '🐈'], ['🍩', '🍪'], ['🎈', '🎀'], ['🦋', '🐛'],
  ['🍇', '🍒'], ['🐸', '🐢'], ['🌽', '🥕'], ['🐧', '🐦'], ['🏠', '🏡'], ['🍰', '🎂'], ['🐭', '🐹'], ['🦁', '🐯'], ['🍕', '🍔'], ['🚀', '🛸']];
const SPOT_CFG = { 1: { cols: 3, rows: 3, diffs: 2 }, 2: { cols: 4, rows: 3, diffs: 3 }, 3: { cols: 4, rows: 4, diffs: 3 }, 4: { cols: 5, rows: 4, diffs: 4 } };
function makeSpot(lvl) {
  const cfg = SPOT_CFG[lvl], n = cfg.cols * cfg.rows;
  const pairs = shuffle(LOOKALIKE).slice(0, Math.min(8, Math.ceil(n / 2)));
  const a = Array.from({ length: n }, () => pick(pairs)[0]);
  const b = a.slice();
  const diffs = shuffle([...Array(n).keys()]).slice(0, cfg.diffs);
  diffs.forEach(i => {
    const pair = LOOKALIKE.find(pp => pp[0] === a[i]);
    if (lvl <= 2) b[i] = Math.random() < 0.3 ? '' : pick(LOOKALIKE.filter(pp => pp[0] !== a[i]))[1]; // obvious change or a gap
    else b[i] = Math.random() < 0.15 ? '' : pair[1];
  });
  return { cfg, a, b, diffs };
}
async function roundSpot(pictures) {
  await roundCard('spot');
  Sound.playMusic('think');
  pictures = pictures || (isFast() ? 2 : 3);
  for (let r = 0; r < pictures; r++) {
    const lvl = groupLevel(r), { cfg, a, b, diffs } = makeSpot(lvl);
    const rid = ++miniId;
    const grid = (cells, id, label) => `<div class="spotpic"><div class="spotlbl">${label}</div><div class="spotgrid" id="${id}" style="--cols:${cfg.cols};--rows:${cfg.rows}">${cells.map((e, i) => `<div class="cell" data-i="${i}">${e}</div>`).join('')}</div></div>`;
    setMain(`<div class="qs">${qHeader('Spot the Difference', `Picture ${r + 1} of ${pictures}`, lvl, `<div class="qcount">🔍 ${diffs.length} differences</div>`)}
      <div class="spotwrap">${grid(a, 'sa', 'Picture A')}${grid(b, 'sb', 'Picture B')}</div><div class="statusline" id="status">📱 Tap the differences on your phone!</div></div>`);
    Sound.sfx('reveal');
    const found = new Map(players.map(p => [p, new Set()])), misses = new Map(players.map(p => [p, 0]));
    const finishers = [];
    const total = (lvl <= 1 ? 50000 : 45000) * timeFactor();
    const g = gate(total); timerUI(g, total);
    const allDone = () => players.filter(p => p.connected).every(p => found.get(p).size === diffs.length || misses.get(p) >= 4);
    handler = (p, m) => {
      if (m.t !== 'cell' || m.r !== rid) return;
      const i = +m.i, f = found.get(p);
      if (f.size === diffs.length || misses.get(p) >= 4 || f.has(i)) return;
      if (diffs.includes(i)) {
        f.add(i); award(p, 60); Sound.sfx('coin'); setStatus(p, 'done', `${f.size}/${diffs.length}`);
        mark(p, { r: rid, i, ok: true });
        if (f.size === diffs.length) {
          finishers.push(p); const bonus = finishers.length === 1 ? 150 : finishers.length === 2 ? 75 : 25;
          award(p, bonus); setStatus(p, 'ok', '✓'); Sound.sfx('correct');
          view(p, 'result', { ok: true, points: diffs.length * 60 + bonus, text: finishers.length === 1 ? 'Found them all first!' : 'Found them all!', sub: `Finished #${finishers.length}` });
          if (finishers.length === 1) banner(`${av(p)} ${esc(p.name)}`, 'found them all first!', 'green', 1500);
        }
      } else {
        misses.set(p, misses.get(p) + 1); award(p, -10);
        const locked = misses.get(p) >= 4;
        mark(p, { r: rid, i, ok: false, locked });
        if (locked) { setStatus(p, 'bad', `${f.size}/${diffs.length}`); view(p, 'result', { ok: false, points: 0, text: 'Too many wrong taps!', sub: `You found ${f.size} of ${diffs.length}` }); }
      }
      if (allDone()) g.open();
    };
    players.forEach(p => view(p, 'grid', { r: rid, mode: 'spot', cols: cfg.cols, cells: b, prompt: `Compare the two pictures on the TV and tap the ${diffs.length} differences in Picture B!` }));
    await say(pick([`Spot the ${diffs.length} differences!`, `Find the ${diffs.length} differences. Go!`, `${diffs.length} things have changed. Find them!`]));
    await g.promise; handler = null;
    // reveal
    Sound.sfx('reveal');
    diffs.forEach((i, k) => setTimeout(() => { ['#sa', '#sb'].forEach(s => { const c = $(`${s} .cell[data-i="${i}"]`); if (c) c.classList.add('hit'); }); Sound.sfx('ladder', k); }, 250 * k));
    players.forEach(p => { if (!finishers.includes(p) && misses.get(p) < 4) view(p, 'result', { ok: found.get(p).size > 0, points: found.get(p).size * 60, text: `You found ${found.get(p).size} of ${diffs.length}`, sub: '' }); });
    await sleep(250 * diffs.length + 400);
    if (finishers.length) await say(Host.line('spotFirst', { name: finishers[0].name }));
    else {
      const best = players.slice().sort((x, y) => found.get(y).size - found.get(x).size)[0];
      await say(best && found.get(best).size ? `Tricky! ${best.name} found the most.` : 'Those were sneaky! Here they are.');
    }
    await rest(1800); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Odd One Out
const ODD_SETS = [
  { q: 'Which one is NOT a fruit?', items: ['🍎', '🍌', '🍇', '🍓', '🍒', '🍐', '🍑', '🍍'], odd: ['🥕', '🥦', '🌽'], why: "it's a vegetable" },
  { q: 'Which one is NOT an animal?', items: ['🐶', '🐱', '🐮', '🐷', '🐸', '🐵', '🦁', '🐰'], odd: ['🌵', '🍄', '🌻'], why: "it's a plant" },
  { q: 'Which one can NOT fly?', items: ['🐦', '🦋', '🐝', '🦅', '🦇', '✈️', '🚁', '🦉'], odd: ['🐧', '🐢', '🐌'], why: "it can't fly" },
  { q: 'Which one does NOT live in the sea?', items: ['🐟', '🐙', '🦀', '🐳', '🐬', '🦈', '🐠', '🦑'], odd: ['🐫', '🐘', '🦒'], why: 'it lives on land' },
  { q: 'Which one is NOT a vehicle?', items: ['🚗', '🚌', '🚲', '🚂', '🚀', '🚁', '🛵', '🚜'], odd: ['🏠', '🎸', '⌚'], why: "it isn't a vehicle" },
  { q: 'Which one is NOT a sport ball?', items: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐'], odd: ['🍩', '🌍', '🍊'], why: "it isn't a ball for sport" },
  { q: 'Which one is NOT a musical instrument?', items: ['🎸', '🎹', '🥁', '🎺', '🎻', '🎷'], odd: ['📞', '🔨', '🧲'], why: "it isn't an instrument" },
  { q: 'Which one is NOT weather?', items: ['☀️', '🌧️', '❄️', '🌈', '⛈️', '🌪️'], odd: ['🍦', '🎈', '🧦'], why: "it isn't weather" },
  { q: 'Which one is NOT something to eat?', items: ['🍕', '🍔', '🌭', '🥪', '🍝', '🧁', '🍪', '🥞'], odd: ['🧸', '👟', '🧽'], why: "you can't eat it" },
  { q: 'Which one is NOT a bug?', items: ['🐝', '🐞', '🦋', '🐛', '🐜', '🦗'], odd: ['🐭', '🐟', '🐔'], why: "it isn't a bug" },
  { q: 'Which one is NOT a face?', items: ['😀', '😂', '😎', '😍', '🤓', '😴', '🤔', '😜'], odd: ['🎃', '🌞', '🤖'], why: "it isn't a smiley" },
  { q: 'Which one is NOT cold?', items: ['❄️', '⛄', '🧊', '🐧', '🥶', '🍦'], odd: ['🔥', '🌋', '🌶️'], why: "it's hot" },
];
const ODD_GRID = { 1: [3, 3], 2: [4, 3], 3: [4, 4], 4: [5, 4] };
function makeOdd(lvl, k) {
  if (k % 2 === 0) { // visual: everything identical except one look-alike
    const [cols, rows] = ODD_GRID[lvl], n = cols * rows;
    let [same, odd] = pick(LOOKALIKE); if (Math.random() < 0.5) [same, odd] = [odd, same];
    const cells = Array(n).fill(same), at = Math.floor(Math.random() * n); cells[at] = odd;
    return { cols, cells, at, prompt: 'Find the odd one out!', why: 'it looks different', odd };
  }
  const set = pick(ODD_SETS), n = Math.min(set.items.length, lvl <= 1 ? 4 : lvl === 2 ? 5 : 6) - 1;
  const odd = pick(set.odd), cells = shuffle([...shuffle(set.items).slice(0, n), odd]);
  return { cols: cells.length <= 4 ? 2 : 3, cells, at: cells.indexOf(odd), prompt: set.q, why: set.why, odd };
}
async function roundOdd(count) {
  await roundCard('odd');
  Sound.playMusic('lightning');
  count = count || (isFast() ? 4 : 6);
  for (let k = 0; k < count; k++) {
    const lvl = groupLevel(k), o = makeOdd(lvl, k), rid = ++miniId;
    setMain(`<div class="qs">${qHeader('Odd One Out', `${k + 1} of ${count}`, lvl)}<div class="statusline" style="font-size:56px">${esc(o.prompt)}</div>
      <div class="oddgrid" id="og" style="--cols:${o.cols};--rows:${Math.ceil(o.cells.length / o.cols)}">${o.cells.map((e, i) => `<div class="cell" data-i="${i}">${e}</div>`).join('')}</div><div class="statusline" id="status"></div></div>`);
    Sound.sfx('whoosh');
    const order = [], wrong = new Set(), t0 = performance.now();
    const total = 12000 * timeFactor(), g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'cell' || m.r !== rid || order.includes(p) || wrong.has(p)) return;
      const ok = +m.i === o.at;
      mark(p, { r: rid, i: +m.i, ok, locked: true });
      if (ok) {
        order.push(p); const got = award(p, ORDER_PTS[order.length - 1]); setStatus(p, 'ok', String(order.length)); Sound.sfx('buzz', p.idx);
        view(p, 'result', { ok: true, points: got, text: order.length === 1 ? 'Fastest!' : `#${order.length}!`, sub: `${((performance.now() - t0) / 1000).toFixed(2)}s` });
      } else {
        wrong.add(p); const got = award(p, -50); setStatus(p, 'bad'); Sound.sfx('wrong');
        view(p, 'result', { ok: false, points: got, text: 'Wrong one!', sub: '' });
      }
      if (order.length + wrong.size >= players.filter(x => x.connected).length) g.open();
    };
    players.forEach(p => view(p, 'grid', { r: rid, mode: 'odd', cols: o.cols, cells: o.cells, prompt: o.prompt }));
    sayBg(o.prompt);
    await g.promise; handler = null; Voice.stop();
    const c = $(`#og .cell[data-i="${o.at}"]`); if (c) c.classList.add('hit');
    $$('#og .cell').forEach((el, i) => { if (i !== o.at) el.classList.add('dimcell'); });
    players.forEach(p => { if (!order.includes(p) && !wrong.has(p)) { setStatus(p, 'bad', '–'); view(p, 'result', { ok: false, points: 0, text: 'Too slow!', sub: '' }); } });
    if (order.length) { Sound.sfx('correct'); $('#status').textContent = `⚡ ${order[0].name} was fastest!`; await say(Host.line('oddFirst', { name: order[0].name })); }
    else { Sound.sfx('wrong'); await say(`It was this one, because ${o.why}!`); }
    await rest(1300); clearStatus();
  }
}

// real-time wait (mini-games that run on the phones' own clocks must not be sped up or slowed down)
function realWait(ms, until) {
  return new Promise(res => {
    const t0 = performance.now();
    const iv = setInterval(() => { if (G.abort || performance.now() - t0 >= ms || (until && until())) { clearInterval(iv); res(); } }, 50);
  }).then(checkAbort);
}
async function countdown(el) { for (const k of [3, 2, 1]) { if (el) el.textContent = k; Sound.sfx('tick', 1); await realWait(700); } }
function placeAwards(list, pts = ORDER_PTS) { return list.map((p, k) => award(p, pts[k] || 25)); }

// ---------------------------------------------------------------- MINI-GAME: Tap Frenzy
async function roundMash(rounds) {
  await roundCard('mash');
  Sound.playMusic('lightning');
  rounds = rounds || (isFast() ? 1 : 2);
  for (let r = 0; r < rounds; r++) {
    const rid = ++miniId, counts = new Map(players.map(p => [p, 0])), done = new Set(), ms = 6000;
    setMain(`<div class="mash"><div class="pill">Tap Frenzy · ${r + 1} of ${rounds}</div><div class="mashmsg" id="mm">Get ready…</div>
      <div class="lanes">${players.map(p => `<div class="lane" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}"><div class="who">${av(p)} ${esc(p.name)}</div><div class="track"><div class="bar"></div><div class="runner">${av(p)}</div></div><div class="cnt">0</div></div>`).join('')}</div></div>`);
    const paint = () => {
      const max = Math.max(30, ...counts.values());
      players.forEach(p => { const l = $(`.lane[data-cid="${CSS.escape(p.cid)}"]`); if (!l) return; const w = (100 * counts.get(p) / max); l.querySelector('.bar').style.width = w + '%'; l.querySelector('.runner').style.left = `calc(${w}% - 40px)`; l.querySelector('.cnt').textContent = counts.get(p); });
    };
    players.forEach(p => view(p, 'mash', { state: 'ready' }));
    await say(r === 0 ? Host.line('mashIntro') : Host.line('mashAgain'));
    await countdown($('#mm'));
    $('#mm').textContent = 'TAP! TAP! TAP!'; Sound.sfx('go');
    handler = (p, m) => {
      if (m.r !== rid || (m.t !== 'mashp' && m.t !== 'mash')) return;
      counts.set(p, Math.max(counts.get(p), Math.max(0, Math.min(150, Math.round(+m.n) || 0))));
      if (m.t === 'mash') done.add(p);
      paint();
    };
    players.forEach(p => view(p, 'mash', { state: 'go', r: rid, ms }));
    await realWait(ms + 2500, () => done.size >= players.filter(x => x.connected).length);
    handler = null; paint();
    const ranked = players.slice().filter(p => counts.get(p) > 0).sort((a, b) => counts.get(b) - counts.get(a));
    const got = placeAwards(ranked);
    ranked.forEach((p, k) => { setStatus(p, k === 0 ? 'ok' : 'done', String(k + 1)); view(p, 'result', { ok: true, points: got[k], text: k === 0 ? 'Fastest fingers!' : `#${k + 1} with ${counts.get(p)} taps`, sub: `${counts.get(p)} taps` }); });
    if (ranked.length) { Sound.sfx('correct'); $('#mm').textContent = `👆 ${ranked[0].name}: ${counts.get(ranked[0])} taps!`; await say(Host.line('mashWin', { name: ranked[0].name, n: counts.get(ranked[0]) })); }
    else { Sound.sfx('sadTrombone'); await say('Nobody tapped! Are your fingers asleep?'); }
    await rest(1500); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Hot Potato
async function roundPotato(rounds) {
  await roundCard('potato');
  Sound.stopMusic(0.4);
  rounds = rounds || (isFast() ? 1 : 2);
  for (let r = 0; r < rounds; r++) {
    const live = players.filter(p => p.connected);
    if (live.length < 2) { await say('Hot Potato needs at least two players. Let\'s skip it!'); return; }
    let holder = pick(live), lastPass = 0, passes = 0;
    const rid = ++miniId, fuse = 12000 + Math.random() * 14000;
    setMain(`<div class="potatoscr"><div class="pill">Hot Potato · ${r + 1} of ${rounds}</div><div class="bombwrap"><div class="bomb" id="bomb">💣</div><div class="holder" id="holder"></div></div>
      <div class="statusline" id="status">Got the bomb? Hit PASS on your phone, quick!</div></div>`);
    const show = () => {
      const h = $('#holder'); if (h) h.innerHTML = `${av(holder)} ${esc(holder.name)}`;
      players.forEach(p => view(p, 'potato', { r: rid, hold: p === holder, who: holder.name }));
      hot(holder);
    };
    await say(r === 0 ? Host.line('potatoIntro') : Host.line('potatoAgain'));
    show(); Sound.sfx('whoosh');
    const passOn = p => {
      const others = players.filter(o => o !== p && o.connected); if (!others.length) return;
      holder = pick(others); passes++; lastPass = performance.now(); Sound.sfx('whoosh');
      const b = $('#bomb'); if (b) { b.classList.remove('fly'); void b.offsetWidth; b.classList.add('fly'); }
      show();
    };
    handler = (p, m) => {
      if (m.t !== 'pass' || m.r !== rid || p !== holder) return;
      if (performance.now() - lastPass < 150) return view(p, 'potato', { r: rid, hold: true, who: p.name, n: passes }); // too quick: keep their button alive
      passOn(p);
    };
    // the fuse: ticks get faster and faster…
    const t0 = performance.now();
    await new Promise(res => {
      const step = () => {
        const el = performance.now() - t0; if (G.abort || el >= fuse) return res();
        if (!holder.connected && performance.now() - lastPass > 1500) passOn(holder); // holder's phone dropped off: the bomb moves on
        Sound.sfx('tick', 1);
        const b = $('#bomb'); if (b) { b.classList.remove('tk'); void b.offsetWidth; b.classList.add('tk'); }
        setTimeout(step, Math.max(110, Math.min(650, (fuse - el) / 14)));
      };
      step();
    });
    checkAbort(); handler = null; hot(null);
    // BOOM
    const loser = holder;
    Sound.sfx('zap'); Sound.sfx('wrong'); flash(false);
    const b = $('#bomb'); if (b) { b.textContent = '💥'; b.classList.add('boom'); }
    $('#status').textContent = `💥 BOOM! ${loser.name} was holding it!`;
    const lost = award(loser, -150);
    view(loser, 'result', { ok: false, points: lost, text: '💥 BOOM!', sub: lost ? 'You were holding the bomb!' : 'Your shield saved you!' });
    players.forEach(p => { if (p !== loser) { const got = award(p, 50); view(p, 'result', { ok: true, points: got, text: 'You survived!', sub: `${loser.name} got blown up!` }); } });
    await say(Host.line('boom', { name: loser.name, n: passes }));
    await rest(1500);
  }
}

// ---------------------------------------------------------------- MINI-GAME: Stop the Clock
async function roundClock(rounds) {
  await roundCard('clock');
  Sound.playMusic('tension');
  rounds = rounds || (isFast() ? 1 : 2);
  for (let r = 0; r < rounds; r++) {
    const target = 5 + Math.floor(Math.random() * 5) + (Math.random() < 0.5 ? 0.5 : 0), showFor = 2;
    const rid = ++miniId, taps = new Map();
    setMain(`<div class="clockscr"><div class="pill">Stop the Clock · ${r + 1} of ${rounds}</div><div class="target">Stop at exactly <b>${target.toFixed(2)}</b> seconds</div>
      <div class="bigclock" id="bc">0.00</div><div class="statusline" id="status">The clock vanishes after ${showFor} seconds. Count in your head!</div><div class="times" id="times"></div></div>`);
    players.forEach(p => view(p, 'clock', { state: 'ready', target }));
    await say(Host.line('clockIntro', { t: String(target) }));
    await countdown($('#bc'));
    handler = (p, m) => {
      if (m.t !== 'clock' || m.r !== rid || taps.has(p)) return;
      taps.set(p, Math.max(0, Math.min(30000, +m.ms || 0))); setStatus(p, 'done'); Sound.sfx('lock');
    };
    players.forEach(p => view(p, 'clock', { state: 'go', r: rid, target, show: showFor }));
    Sound.sfx('go');
    const t0 = performance.now(), bc = $('#bc');
    const iv = setInterval(() => { const s = (performance.now() - t0) / 1000; if (bc) bc.textContent = s < showFor ? s.toFixed(2) : '?.??'; }, 40);
    await realWait((target + 6) * 1000, () => taps.size >= players.filter(x => x.connected).length);
    clearInterval(iv); handler = null;
    if (bc) bc.textContent = target.toFixed(2);
    const list = [...taps].map(([p, ms]) => ({ p, s: ms / 1000, off: Math.abs(ms / 1000 - target) })).sort((a, b) => a.off - b.off);
    $('#times').innerHTML = list.map((x, k) => `<div class="time ${k === 0 ? 'win' : ''}" style="--c:${colorHex(x.p.color)}">${av(x.p)} ${esc(x.p.name)}<br>${x.s.toFixed(2)}s <small>(${x.s >= target ? '+' : '−'}${x.off.toFixed(2)})</small></div>`).join('');
    list.forEach((x, k) => {
      const perfect = x.off <= 0.05;
      const got = award(x.p, ([250, 150, 75][k] || 25) + (perfect ? 100 : 0));
      setStatus(x.p, k === 0 ? 'ok' : 'done', String(k + 1));
      view(x.p, 'result', { ok: k === 0, points: got, text: perfect ? '🎯 PERFECT!' : k === 0 ? 'Closest!' : `${x.s.toFixed(2)} seconds`, sub: `Off by ${x.off.toFixed(2)}s` });
    });
    players.forEach(p => { if (!taps.has(p)) view(p, 'result', { ok: false, points: 0, text: 'You never stopped it!', sub: '' }); });
    if (list.length) { Sound.sfx(list[0].off <= 0.05 ? 'jackpot' : 'correct'); await say(Host.line(list[0].off <= 0.05 ? 'clockPerfect' : 'clockWin', { name: list[0].p.name, off: list[0].off.toFixed(2) })); }
    else { Sound.sfx('sadTrombone'); await say('Nobody stopped the clock! It\'s still going, somewhere…'); }
    await rest(1800); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: What's That? (zoom reveal)
const ZOOM_SET = [['🦒', 'Giraffe'], ['🐘', 'Elephant'], ['🦓', 'Zebra'], ['🐙', 'Octopus'], ['🦔', 'Hedgehog'], ['🐢', 'Turtle'], ['🦜', 'Parrot'], ['🐧', 'Penguin'],
  ['🦩', 'Flamingo'], ['🐌', 'Snail'], ['🍍', 'Pineapple'], ['🍉', 'Watermelon'], ['🥥', 'Coconut'], ['🍓', 'Strawberry'], ['🥦', 'Broccoli'], ['🌽', 'Corn'],
  ['🍩', 'Doughnut'], ['🍔', 'Burger'], ['🍕', 'Pizza'], ['🧁', 'Cupcake'], ['🚀', 'Rocket'], ['🚁', 'Helicopter'], ['🚂', 'Train'], ['⛵', 'Sailing boat'],
  ['🚲', 'Bicycle'], ['🎸', 'Guitar'], ['🥁', 'Drum'], ['🎺', 'Trumpet'], ['⚽', 'Football'], ['🏀', 'Basketball'], ['🎈', 'Balloon'], ['🎁', 'Present'],
  ['⏰', 'Alarm clock'], ['🔑', 'Key'], ['☂️', 'Umbrella'], ['🌋', 'Volcano'], ['🌈', 'Rainbow'], ['⛄', 'Snowman'], ['🏰', 'Castle'], ['🎃', 'Pumpkin'],
  ['🦄', 'Unicorn'], ['🐉', 'Dragon'], ['🌵', 'Cactus'], ['🍄', 'Mushroom'], ['🦀', 'Crab'], ['🦋', 'Butterfly'], ['🐝', 'Bee'], ['🦉', 'Owl'],
  ['🐳', 'Whale'], ['🦈', 'Shark'], ['🐊', 'Crocodile'], ['🦘', 'Kangaroo'], ['🐨', 'Koala'], ['🦥', 'Sloth'], ['🍌', 'Banana'], ['🥕', 'Carrot'],
  ['🧀', 'Cheese'], ['🍦', 'Ice cream'], ['🎂', 'Birthday cake'], ['🏆', 'Trophy'], ['👑', 'Crown'], ['🎩', 'Top hat'], ['👓', 'Glasses'], ['🧸', 'Teddy bear'],
  ['🪐', 'Planet'], ['🌍', 'Earth'], ['⚓', 'Anchor'], ['🔦', 'Torch'], ['🧲', 'Magnet'], ['🎲', 'Dice'], ['🧩', 'Jigsaw piece'], ['🎻', 'Violin']];
async function roundZoom(count) {
  await roundCard('zoom');
  Sound.playMusic('think');
  count = count || (isFast() ? 3 : 4);
  const items = shuffle(ZOOM_SET).slice(0, count);
  for (let k = 0; k < count; k++) {
    const [emo, name] = items[k];
    const options = shuffle([name, ...shuffle(ZOOM_SET.filter(z => z[1] !== name)).slice(0, 3).map(z => z[1])]);
    const q = { text: "What's that?", emoji: '', options, correct: options.indexOf(name) };
    const ox = 38 + Math.random() * 24, oy = 38 + Math.random() * 24, total = 14000 * timeFactor();
    setMain(`<div class="qs">${qHeader("What's That?", `${k + 1} of ${count}`, 0)}<div class="zoomwin"><div class="zoomemo" id="ze" style="transform-origin:${ox}% ${oy}%">${emo}</div></div><div class="statusline" id="status">🔎 Zooming out… guess on your phone!</div></div>`);
    const answers = new Map(), t0 = performance.now();
    const g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'answer' || answers.has(p)) return;
      const i = +m.i; if (!(i >= 0 && i < 4)) return;
      answers.set(p, { i, ms: performance.now() - t0 }); setStatus(p, 'done'); Sound.sfx('lock');
      view(p, 'locked', { letter: LETTERS[i], text: options[i] });
      if (answers.size >= players.filter(x => x.connected).length) g.open();
    };
    players.forEach(p => view(p, 'choices', { q: "What's that? 🔎", options, removed: [], label: "What's That?" }));
    nextFrame(() => { const ze = $('#ze'); if (ze) { ze.style.transition = `transform ${total / 1000}s cubic-bezier(.3,.05,.6,1)`; ze.style.transform = 'scale(1)'; } });
    sayBg(k === 0 ? "What's that? The sooner you guess, the more you score!" : pick(["What's that?", 'What could it be?', 'Any ideas?', 'Look closely…']));
    await g.promise; handler = null; Voice.stop();
    const ze = $('#ze'); if (ze) { ze.style.transition = 'transform .6s ease-out'; ze.style.transform = 'scale(1)'; }
    $('#status').textContent = `It's a ${name}!`;
    Sound.sfx('reveal');
    const right = [];
    for (const p of players) {
      const a = answers.get(p);
      if (a && a.i === q.correct) { const pts = 50 + Math.round(200 * Math.max(0, 1 - a.ms / total) / 10) * 10; const got = award(p, pts); right.push(p); setStatus(p, 'ok'); view(p, 'result', { ok: true, points: got, text: 'Correct!', sub: `It's a ${name}` }); }
      else { setStatus(p, 'bad'); view(p, 'result', { ok: false, points: 0, text: a ? 'Wrong!' : 'No guess', sub: `It's a ${name}` }); }
    }
    if (right.length) { Sound.sfx('correct'); const first = right.slice().sort((x, y) => answers.get(x).ms - answers.get(y).ms)[0]; await say(`It's a ${name}! ${Host.line('fastest', { name: first.name })}`); }
    else { Sound.sfx('wrong'); await say(`It's a ${name}! ${Host.line('nobody')}`); }
    await rest(1500); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Logo Lab (guess the brand from its real logo)
// Logos are Simple Icons (CC0) in web/img/logos/<file>.svg, painted in the brand colour. Ones that spell the name were left out.
// [brand, file, logo colour, card colour, kind, difficulty 1-3, hint]
const LOGO_SET = [
  ["McDonald's", 'mcdonalds', '#ffc72c', '#da291c', 'food', 1, 'Burgers, fries and Happy Meals'], ['Starbucks', 'starbucks', '#00704a', '#fff', 'food', 2, 'Coffee shops with a mermaid'],
  ['Pepsi', 'pepsi', '#2151a1', '#fff', 'food', 2, 'A fizzy cola drink'], ['Red Bull', 'redbull', '#db0a40', '#fff', 'food', 2, 'An energy drink that "gives you wings"'],
  ['Apple', 'apple', '#555', '#fff', 'tech', 1, 'iPhones, iPads and Macs'], ['Google', 'google', '#4285f4', '#fff', 'tech', 1, 'The search engine everybody uses'],
  ['Android', 'android', '#3ddc84', '#1b1b3a', 'tech', 2, "Google's phone system"], ['YouTube', 'youtube', '#ff0000', '#fff', 'apps', 1, 'Watch videos'],
  ['Netflix', 'netflix', '#e50914', '#000', 'apps', 1, 'Stream films and series'], ['Spotify', 'spotify', '#1db954', '#191414', 'apps', 2, 'Stream music and podcasts'],
  ['Instagram', 'instagram', '#e4405f', '#fff', 'apps', 1, 'Share photos and reels'], ['WhatsApp', 'whatsapp', '#25d366', '#fff', 'apps', 1, 'Chat with friends and family'],
  ['Snapchat', 'snapchat', '#000', '#fffc00', 'apps', 2, 'Disappearing photos and funny filters'], ['Facebook', 'facebook', '#0866ff', '#fff', 'apps', 1, 'The biggest social network'],
  ['X (Twitter)', 'x', '#000', '#fff', 'apps', 2, 'Short posts, formerly a bird'], ['TikTok', 'tiktok', '#fff', '#000', 'apps', 1, 'Short dance and funny videos'],
  ['Reddit', 'reddit', '#ff4500', '#fff', 'apps', 3, 'The front page of the internet'], ['Pinterest', 'pinterest', '#bd081c', '#fff', 'apps', 3, 'Pin ideas to your boards'],
  ['Discord', 'discord', '#5865f2', '#fff', 'apps', 2, 'Voice chat for gamers'], ['Twitch', 'twitch', '#9146ff', '#fff', 'apps', 2, 'Watch people stream games live'],
  ['Duolingo', 'duolingo', '#58cc02', '#fff', 'apps', 2, 'Learn languages with an owl'], ['Telegram', 'telegram', '#26a5e4', '#fff', 'apps', 3, 'A messaging app with a paper plane'],
  ['Messenger', 'messenger', '#00b2ff', '#fff', 'apps', 3, "Facebook's chat app"], ['Shazam', 'shazam', '#0088ff', '#fff', 'apps', 3, 'Tells you what song is playing'],
  ['Twitter', 'twitter', '#1da1f2', '#fff', 'apps', 2, 'The famous blue bird'], ['Airbnb', 'airbnb', '#ff5a5f', '#fff', 'apps', 3, "Stay in someone else's home on holiday"],
  ['PlayStation', 'playstation', '#003791', '#fff', 'games', 1, "Sony's games console"], ['Nintendo Switch', 'nintendoswitch', '#e60012', '#fff', 'games', 1, 'A console you can take anywhere'],
  ['Xbox', 'xbox', '#107c10', '#fff', 'games', 1, "Microsoft's games console"], ['Steam', 'steam', '#171a21', '#fff', 'games', 3, 'Buy and play PC games'],
  ['Roblox', 'roblox', '#000', '#fff', 'games', 2, 'Play millions of games made by players'], ['Firefox', 'firefoxbrowser', '#ff7139', '#fff', 'tech', 2, 'A web browser with a fiery fox'],
  ['Google Chrome', 'googlechrome', '#4285f4', '#fff', 'tech', 2, "Google's web browser"], ['Safari', 'safari', '#006cff', '#fff', 'tech', 2, "Apple's web browser"],
  ['Dropbox', 'dropbox', '#0061ff', '#fff', 'tech', 3, 'Store files in the cloud'], ['Slack', 'slack', '#4a154b', '#fff', 'tech', 3, 'Chat app for work'],
  ['Amazon', 'amazon', '#ff9900', '#232f3e', 'tech', 1, 'Order anything online'], ['PayPal', 'paypal', '#003087', '#fff', 'tech', 3, 'Pay online safely'],
  ['Microsoft', 'microsoft', '#00a4ef', '#fff', 'tech', 2, 'Windows, Word and Xbox'], ['Linux', 'linux', '#000', '#fcc624', 'tech', 3, 'A free computer system with a penguin'],
  ['Wikipedia', 'wikipedia', '#000', '#fff', 'tech', 2, 'The free online encyclopedia'], ['Bluetooth', 'bluetooth', '#0082fc', '#fff', 'tech', 2, 'Connect your headphones without wires'],
  ['Vodafone', 'vodafone', '#e60000', '#fff', 'tech', 2, 'A mobile phone network'], ['Tesla', 'tesla', '#cc0000', '#fff', 'cars', 2, 'Electric cars'],
  ['Ferrari', 'ferrari', '#000', '#fff200', 'cars', 1, 'Red Italian supercars'], ['Lamborghini', 'lamborghini', '#ddb321', '#000', 'cars', 2, 'Italian supercars with a bull'],
  ['Mercedes-Benz', 'mercedes', '#333', '#fff', 'cars', 2, 'German luxury cars'], ['Audi', 'audi', '#000', '#fff', 'cars', 2, 'German cars with rings'],
  ['Volkswagen', 'volkswagen', '#001e50', '#fff', 'cars', 2, 'German cars, maker of the Beetle'], ['Toyota', 'toyota', '#eb0a1e', '#fff', 'cars', 2, 'The biggest Japanese car maker'],
  ['Renault', 'renault', '#000', '#ffcc33', 'cars', 3, 'French cars with a diamond'], ['Citroën', 'citroen', '#a6192e', '#fff', 'cars', 3, 'French cars with two chevrons'],
  ['Honda', 'honda', '#e40521', '#fff', 'cars', 3, 'Japanese cars and motorbikes'], ['Hyundai', 'hyundai', '#002c5e', '#fff', 'cars', 3, 'Korean car maker'],
  ['Mitsubishi', 'mitsubishi', '#e60012', '#fff', 'cars', 3, 'Japanese company with three diamonds'], ['Subaru', 'subaru', '#fff', '#013c74', 'cars', 3, 'Japanese cars with six stars'],
  ['Mazda', 'mazda', '#101010', '#fff', 'cars', 3, 'Japanese cars, makers of the MX-5'], ['Chevrolet', 'chevrolet', '#cd9834', '#fff', 'cars', 3, 'American cars with a bow tie'],
  ['Opel', 'opel', '#000', '#f7ff14', 'cars', 3, 'German cars with a lightning bolt'], ['Nike', 'nike', '#111', '#fff', 'sport', 1, 'Just do it'],
  ['Adidas', 'adidas', '#000', '#fff', 'sport', 1, 'Three stripes'], ['Puma', 'puma', '#000', '#fff', 'sport', 2, 'A leaping big cat'],
  ['Under Armour', 'underarmour', '#1d1d1d', '#fff', 'sport', 3, 'American sportswear'], ['Jordan', 'jordan', '#000', '#fff', 'sport', 2, 'Basketball trainers named after a legend'],
  ['New Balance', 'newbalance', '#cf0a2c', '#fff', 'sport', 3, 'Trainers with a big N'], ['Reebok', 'reebok', '#e41d1b', '#fff', 'sport', 3, 'Sportswear brand'],
  ['Mastercard', 'mastercard', '#eb001b', '#fff', 'other', 2, 'Two overlapping circles on your bank card'], ['Shell', 'shell', '#dd1d21', '#ffd500', 'other', 2, 'Petrol stations with a sea shell'],
];
async function roundLogo(count) {
  await roundCard('logo');
  Sound.playMusic('think');
  count = count || (isFast() ? 3 : 5);
  // match the logos to the players: little ones get the famous ones
  const maxDiff = Math.min(3, averageLevel());
  let pool = LOGO_SET.filter(z => z[5] <= maxDiff); if (pool.length < count + 4) pool = LOGO_SET.slice();
  const items = shuffle(pool).slice(0, count);
  for (let k = 0; k < count; k++) {
    const [name, file, fg, bgc, kind, , hint] = items[k];
    const same = shuffle(LOGO_SET.filter(z => z[0] !== name && z[4] === kind)), other = shuffle(LOGO_SET.filter(z => z[0] !== name && z[4] !== kind));
    const options = shuffle([name, ...[...same.slice(0, 2), ...other].slice(0, 3).map(z => z[0])]);
    const correct = options.indexOf(name), total = 15000 * timeFactor();
    const url = `../img/logos/${file}.svg`;
    setMain(`<div class="qs">${qHeader('Logo Lab', `${k + 1} of ${count}`, 0)}<div class="logolab">
      <div class="logocard" style="background:${bgc}"><div class="mark" style="background:${fg};-webkit-mask-image:url(${url});mask-image:url(${url})"></div></div>
      <div class="logoclues"><div class="clue" id="c0">🏷️ Which brand is this?</div><div class="clue hide" id="c1">💡 ${esc(hint)}</div><div class="clue hide" id="c2">🔤 Starts with <b>${esc(name[0])}</b></div></div>
      </div><div class="statusline" id="status">Guess early for more points!</div></div>`);
    const answers = new Map(), t0 = performance.now();
    const g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'answer' || answers.has(p)) return;
      const i = +m.i; if (!(i >= 0 && i < 4)) return;
      answers.set(p, { i, ms: performance.now() - t0 }); setStatus(p, 'done'); Sound.sfx('lock');
      view(p, 'locked', { letter: LETTERS[i], text: options[i] });
      if (answers.size >= players.filter(x => x.connected).length) { g.open(); Voice.stop(); }
    };
    players.forEach(p => view(p, 'choices', { q: 'Which brand is it? Look at the TV!', options, removed: [], label: 'Logo Lab' }));
    sayBg(k === 0 ? 'Which brand is this logo? Clues appear as time runs out, but the points go down!' : pick(['Which brand is this?', 'Know this one?', 'Name that logo!', 'Seen this before?']));
    const clue = n => { const c = $('#c' + n); if (c && c.classList.contains('hide')) { c.classList.remove('hide'); Sound.sfx('pop'); } };
    const timers = [setTimeout(() => clue(1), total * 0.33 / (window.QNL_SPEED || 1)), setTimeout(() => clue(2), total * 0.66 / (window.QNL_SPEED || 1))];
    await g.promise; handler = null; timers.forEach(clearTimeout); Voice.stop();
    $$('.logoclues .clue').forEach(c => c.classList.remove('hide'));
    $('#status').innerHTML = `It's <b>${esc(name)}</b>!`;
    const card = $('.logocard'); card.classList.add('solved'); card.insertAdjacentHTML('beforeend', `<div class="brand">${esc(name)}</div>`);
    Sound.sfx('reveal');
    const right = [];
    for (const p of players) {
      const a = answers.get(p);
      if (a && a.i === correct) { const pts = 50 + Math.round(200 * Math.max(0, 1 - a.ms / total) / 10) * 10; const got = award(p, pts); right.push(p); setStatus(p, 'ok'); view(p, 'result', { ok: true, points: got, text: 'Correct!', sub: `It's ${name}` }); }
      else { setStatus(p, 'bad'); view(p, 'result', { ok: false, points: 0, text: a ? 'Wrong!' : 'No guess', sub: `It's ${name}` }); }
    }
    if (right.length) { Sound.sfx('correct'); const first = right.slice().sort((x, y) => answers.get(x).ms - answers.get(y).ms)[0]; await say(`It's ${name}! ${Host.line('fastest', { name: first.name })}`); }
    else { Sound.sfx('wrong'); await say(`It's ${name}! ${Host.line('nobody')}`); }
    await rest(1300); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Colour Clash (tap the INK colour, not the word)
const CLASH_COLS = [['RED', '#ff3b3b'], ['BLUE', '#3b82ff'], ['GREEN', '#22c55e'], ['YELLOW', '#facc15']];
async function roundClash(count) {
  await roundCard('clash');
  Sound.playMusic('lightning');
  count = count || (isFast() ? 5 : 7);
  for (let k = 0; k < count; k++) {
    const rid = ++miniId;
    const word = pick(CLASH_COLS), ink = Math.random() < 0.2 ? word : pick(CLASH_COLS.filter(c => c !== word));
    const rule = k >= 3 && Math.random() < 0.4 ? 'word' : 'ink'; // later on the rule flips now and then!
    const target = rule === 'ink' ? ink[0] : word[0];
    const opts = shuffle(CLASH_COLS.map(([n, c]) => ({ n, c })));
    setMain(`<div class="clash"><div class="pill">Colour Clash · ${k + 1} of ${count}</div>
      <div class="clashrule ${rule}">${rule === 'ink' ? '🎨 Tap the <b>COLOUR</b> of the word' : '🔤 Tap what the word <b>SAYS</b>!'}</div>
      <div class="clashword" id="cw" style="color:${ink[1]}">${word[0]}</div><div class="statusline" id="status"></div></div>`);
    Sound.sfx('whoosh');
    if (k === 0) await say('Tap the colour of the ink, not what the word says. Ready?');
    else if (rule === 'word' && !G.clashFlipSaid) { G.clashFlipSaid = true; await say('Watch out, the rule just flipped!'); }
    const answers = new Map(), t0 = performance.now(), total = 4500 * timeFactor();
    const g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'clash' || m.r !== rid || answers.has(p)) return;
      answers.set(p, { n: String(m.n), ms: performance.now() - t0 }); setStatus(p, 'done'); Sound.sfx('lock');
      if (answers.size >= players.filter(x => x.connected).length) g.open();
    };
    players.forEach(p => view(p, 'clash', { r: rid, opts, rule }));
    await g.promise; handler = null;
    const right = [...answers].filter(([, a]) => a.n === target).sort((x, y) => x[1].ms - y[1].ms).map(([p]) => p);
    $('#status').innerHTML = `The answer was <b style="color:${CLASH_COLS.find(c => c[0] === target)[1]}">${target}</b>`;
    for (const p of players) {
      const a = answers.get(p), ix = right.indexOf(p);
      if (ix >= 0) { const got = award(p, ix === 0 ? 100 : 50); setStatus(p, 'ok', ix === 0 ? '⚡' : '✓'); view(p, 'result', { ok: true, points: got, text: ix === 0 ? 'Fastest!' : 'Correct!', sub: `It was ${target}` }); }
      else { setStatus(p, 'bad'); view(p, 'result', { ok: false, points: 0, text: a ? 'Clash!' : 'Too slow!', sub: `It was ${target}` }); }
    }
    if (right.length) { Sound.sfx('correct'); if (k === count - 1 || Math.random() < 0.35) await say(pick([`${right[0].name} was quickest!`, `Speedy ${right[0].name}!`, `${right[0].name} wins that one!`])); }
    else Sound.sfx('wrong');
    await rest(1200); clearStatus();
  }
  G.clashFlipSaid = false;
}

// ---------------------------------------------------------------- MINI-GAME: Balloon Pump (push your luck: bank before it pops)
async function roundBalloon(rounds) {
  await roundCard('balloon');
  Sound.playMusic('think');
  rounds = rounds || (isFast() ? 1 : 2);
  for (let r = 0; r < rounds; r++) {
    const rid = ++miniId, total = 16000 * timeFactor();
    const st = new Map(players.map(p => [p, { n: 0, pop: 4 + Math.floor(Math.random() * 18), state: 'pump', last: 0 }]));
    setMain(`<div class="balloons"><div class="pill">Balloon Pump · ${r + 1} of ${rounds}</div><div class="bgrid">${players.map(p => `<div class="bl" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}"><div class="bb"><div class="ball">🎈</div></div><div class="nm">${av(p)} ${esc(p.name)}</div><div class="pts">0</div></div>`).join('')}</div>
      <div class="statusline" id="status">Pump for points, BANK before it pops!</div></div>`);
    const paint = p => {
      const s = st.get(p), el = $(`.bl[data-cid="${CSS.escape(p.cid)}"]`); if (!el) return;
      el.querySelector('.ball').style.transform = `scale(${s.state === 'pop' ? 1 : 0.6 + s.n * 0.09})`;
      el.querySelector('.ball').textContent = s.state === 'pop' ? '💥' : '🎈';
      el.querySelector('.pts').textContent = s.state === 'pop' ? 'POP!' : s.state === 'bank' ? `✅ ${s.n * 10}` : s.n * 10;
      el.classList.toggle('banked', s.state === 'bank'); el.classList.toggle('popped', s.state === 'pop');
    };
    players.forEach(p => view(p, 'balloon', { r: rid, state: 'ready' }));
    await say(r === 0 ? 'Pump up your balloon: every pump is ten points. But each balloon pops at a secret size! Hit BANK to keep your points. Go!' : 'New balloons! Same rules. Go!');
    players.forEach(p => view(p, 'balloon', { r: rid, state: 'go' }));
    const g = gate(total); timerUI(g, total);
    const allDone = () => [...st.values()].every(s => s.state !== 'pump');
    handler = (p, m) => {
      if (m.r !== rid) return;
      const s = st.get(p); if (!s || s.state !== 'pump') return;
      if (m.t === 'pump') {
        const now = performance.now(); if (now - s.last < 90) return; s.last = now;
        s.n++;
        if (s.n >= s.pop) { s.state = 'pop'; Sound.sfx('zap'); view(p, 'result', { ok: false, points: 0, text: '💥 POP!', sub: `It burst at ${s.n} pumps` }); setStatus(p, 'bad', '💥'); }
        else if (s.n % 3 === 0) Sound.sfx('pop');
      } else if (m.t === 'bank') {
        s.state = 'bank'; Sound.sfx('cash'); const got = award(p, s.n * 10); setStatus(p, 'ok', '💰');
        view(p, 'result', { ok: true, points: got, text: 'Banked!', sub: `${s.n} pumps, it would have popped at ${s.pop}` });
      }
      paint(p);
      if (allDone()) g.open();
    };
    await g.promise; handler = null;
    // time's up: anything not banked pops
    for (const p of players) { const s = st.get(p); if (s.state === 'pump') { s.state = 'pop'; if (s.n) Sound.sfx('zap'); view(p, 'result', { ok: false, points: 0, text: "⏰ Time's up, POP!", sub: 'Remember to bank!' }); } paint(p); }
    const best = players.filter(p => st.get(p).state === 'bank').sort((a, b) => st.get(b).n - st.get(a).n)[0];
    const pops = players.filter(p => st.get(p).state === 'pop').length;
    if (best) { Sound.sfx('correct'); $('#status').innerHTML = `🏆 ${esc(best.name)} banked ${st.get(best).n * 10}!`; await say(`${best.name} banked the biggest balloon: ${st.get(best).n * 10} points!${pops ? ` ${pops === 1 ? 'One balloon' : pops + ' balloons'} went pop!` : ''}`); }
    else { Sound.sfx('sadTrombone'); await say('Every single balloon popped! Greedy, greedy!'); }
    await rest(1500); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Hangman (everyone guesses letters; the gallows is shared)
const HM_MAX = 6; // wrong guesses before the man is hanged: head, body, two arms, two legs
const HM_SVG = `<svg class="gallows" viewBox="0 0 400 520" aria-hidden="true">
  <g class="frame"><path d="M40 492H300M110 492V44H280M110 104 172 44"/></g>
  <path class="rope on" d="M260 44V100"/>
  <g class="man">
    <circle class="part p0" cx="260" cy="142" r="42"/>
    <path class="part p1" d="M260 184V322"/>
    <path class="part p2" d="M260 222 204 286"/>
    <path class="part p3" d="M260 222 316 286"/>
    <path class="part p4" d="M260 322 214 418"/>
    <path class="part p5" d="M260 322 306 418"/>
    <g class="face faceok"><circle cx="246" cy="134" r="4"/><circle cx="274" cy="134" r="4"/><path class="smile" d="M244 154Q260 168 276 154"/></g>
    <g class="face facedead"><path d="M240 128 252 140M252 128 240 140M268 128 280 140M280 128 268 140"/><path class="smile" d="M246 162Q260 150 274 162"/></g>
  </g></svg>`;
function pickHangmanWord(lvl, usedCats) {
  const recent = JSON.parse(localStorage.getItem('qnl_hmused') || '[]');
  const range = lvl <= 2 ? [4, 7] : lvl === 3 ? [5, 9] : [6, 13];
  const cats = Object.keys(HANGMAN_WORDS);
  const order = shuffle(cats.filter(c => !usedCats.has(c))).concat(shuffle(cats.filter(c => usedCats.has(c))));
  for (const [lo, hi, allowRecent] of [[range[0], range[1], false], [range[0], range[1], true], [3, 14, true]]) {
    for (const c of order) {
      const pool = HANGMAN_WORDS[c].words.filter(w => w.length >= lo && w.length <= hi && (allowRecent || !recent.includes(w)));
      if (pool.length) {
        const word = pick(pool); usedCats.add(c);
        localStorage.setItem('qnl_hmused', JSON.stringify([word, ...recent].slice(0, 60)));
        return { cat: HANGMAN_WORDS[c].title, icon: HANGMAN_WORDS[c].icon, word };
      }
    }
  }
  return { cat: 'Animals', icon: '🐾', word: 'ELEPHANT' };
}
async function roundHangman(rounds) {
  await roundCard('hangman');
  Sound.playMusic('think');
  rounds = rounds || (isFast() ? 1 : 2);
  const lvl = averageLevel(), usedCats = new Set();
  for (let r = 0; r < rounds; r++) {
    const { cat, icon, word } = pickHangmanWord(lvl, usedCats);
    const rid = ++miniId, total = 80000 * timeFactor(), letters = [...word];
    const tried = new Map(), earned = new Map(players.map(p => [p, 0])), lastTap = new Map();
    let wrong = 0, solved = false;
    // little ones get the first letter for free
    if (lvl <= 2) tried.set(letters[0], 'ok');
    const mask = () => letters.map(l => (tried.get(l) === 'ok' ? l : ''));
    const done = () => letters.every(l => tried.get(l) === 'ok');
    const tw = Math.min(96, Math.floor(1060 / letters.length) - 12);
    setMain(`<div class="hang"><div class="qhead"><div class="pill">Hangman · ${r + 1} of ${rounds}</div><div class="lvtag">${icon} ${esc(cat)}</div><div class="qcount">${letters.length} letters</div>${TIMER_HTML}</div>
      <div class="hmbody"><div class="hmleft">${HM_SVG}</div>
      <div class="hmright"><div class="hmword" style="--tw:${tw}px">${letters.map((l, i) => `<div class="hmt" data-i="${i}"><b></b></div>`).join('')}</div>
      <div class="hmkeys">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => `<span class="hmk" data-l="${l}">${l}</span>`).join('')}</div>
      <div class="statusline" id="status">Guess letters on your phone. Wrong ones build the gallows!</div></div></div></div>`);
    const paint = popLetter => {
      $$('.hmt').forEach((t, i) => {
        const l = letters[i], shown = tried.get(l) === 'ok' || t.dataset.lost === '1';
        t.querySelector('b').textContent = shown ? l : '';
        if (shown && !t.classList.contains('on')) { t.classList.add('on'); if (l === popLetter) t.classList.add('pop'); }
      });
      $$('.hmk').forEach(k => { const s = tried.get(k.dataset.l); k.classList.toggle('ok', s === 'ok'); k.classList.toggle('bad', s === 'bad'); });
      for (let i = 0; i < HM_MAX; i++) { const el = $(`.hang .p${i}`); if (el) el.classList.toggle('on', i < wrong); }
      const gl = $('.hang .gallows'); if (gl) { gl.classList.toggle('dead', wrong >= HM_MAX && !solved); gl.classList.toggle('saved', solved); }
    };
    const phoneData = () => ({ r: rid, cat, icon, mask: mask(), used: Object.fromEntries(tried), wrong, max: HM_MAX });
    const sendAll = () => players.forEach(p => view(p, 'hangman', phoneData()));
    paint();
    await say(r === 0 ? `Time for Hangman! The topic is ${cat}. Guess a letter on your phone: every right letter scores, but every wrong one builds the gallows!` : `Another word! This time the topic is ${cat}.`);
    const g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'hm' || m.r !== rid || solved || wrong >= HM_MAX) return;
      const l = String(m.l || '').toUpperCase();
      if (!/^[A-Z]$/.test(l) || tried.has(l)) return;
      const now = performance.now(); if (now - (lastTap.get(p) || 0) < 700) return; lastTap.set(p, now);
      hot(p);
      if (letters.includes(l)) {
        tried.set(l, 'ok');
        const n = letters.filter(x => x === l).length;
        earned.set(p, earned.get(p) + award(p, 20 * n));
        Sound.sfx('coin');
        if (done()) {
          solved = true;
          earned.set(p, earned.get(p) + award(p, 100)); setStatus(p, 'ok', '★');
          const left = HM_MAX - wrong;
          if (left > 0) players.filter(o => o.connected).forEach(o => { earned.set(o, earned.get(o) + award(o, 15 * left)); });
          setTimeout(() => g.open(), 400);
        }
        paint(l);
      } else {
        tried.set(l, 'bad'); wrong++;
        earned.set(p, earned.get(p) + award(p, -20));
        Sound.sfx('wrong');
        paint();
        if (wrong >= HM_MAX) setTimeout(() => g.open(), 400);
      }
      sendAll();
      if (!solved && wrong < HM_MAX) { const left = HM_MAX - wrong; $('#status').textContent = `${p.name} tried ${l}: ${letters.includes(l) ? 'yes!' : 'nope'}  ·  ${left} ${left === 1 ? 'life' : 'lives'} left`; }
    };
    sendAll(); // the keyboard goes live only now that the TV is listening
    await g.promise; handler = null;
    const out = !solved && wrong < HM_MAX; // time ran out
    if (!solved) { wrong = HM_MAX; letters.forEach((l, i) => { const t = $(`.hmt[data-i="${i}"]`); if (t && tried.get(l) !== 'ok') { t.dataset.lost = '1'; t.classList.add('lost'); } }); }
    paint();
    players.forEach(p => { const e = earned.get(p); view(p, 'result', { ok: solved, points: e, text: solved ? 'You saved him!' : out ? "Time's up!" : 'Oh no, he got hung up!', sub: `The word was ${word}` }); });
    if (solved) { Sound.sfx('correct'); $('#status').innerHTML = `🎉 ${esc(word)}!`; await say(`${word}! You saved him, brilliant teamwork!`); }
    else { Sound.sfx('sadTrombone'); $('#status').innerHTML = `The word was <b>${esc(word)}</b>`; await say(out ? `Time's up! The word was ${word}.` : `Oh no! The word was ${word}. Better luck next time!`); }
    await rest(1500); clearStatus(); hot(null);
  }
}

// ---------------------------------------------------------------- ROUND: Category Dash (last place picks a topic, then a quick-fire race)
function pickByCat(cat, level) {
  const near = q => q.lv.some(l => Math.abs(l - level) <= 1);
  const fresh = q => !Used.set.has(q.id) && !G.usedNow.has(q.id);
  const pool = QBANK.mc.filter(q => q.cat === cat);
  for (const f of [q => near(q) && fresh(q), q => near(q) && !G.usedNow.has(q.id), q => !G.usedNow.has(q.id)]) {
    const c = pool.filter(f); if (c.length) { const q = pick(c); G.usedNow.add(q.id); Used.add(q.id); return q; }
  }
  return null;
}
async function roundRace(count) {
  await roundCard('race');
  count = count || 6;
  const lvl = averageLevel();
  const cats = shuffle(Object.keys(CATEGORIES).filter(c => S.cats.includes(c) && QBANK.mc.filter(q => q.cat === c && q.lv.some(l => Math.abs(l - lvl) <= 1)).length >= count)).slice(0, 4);
  if (!cats.length) cats.push('gen');
  const lowest = Math.min(...players.map(p => p.score));
  const chooser = pick(players.filter(p => p.score === lowest && p.connected).length ? players.filter(p => p.score === lowest && p.connected) : players);
  Sound.playMusic('think');
  setMain(`<div class="roundcard"><div class="logo" style="font-size:80px">${av(chooser)} ${esc(chooser.name)} picks!</div><div class="catpick">${cats.map(c => `<div class="cp" data-c="${c}"><span>${CAT_ICON[c] || '⭐'}</span>${esc(CATEGORIES[c])}</div>`).join('')}</div></div>`);
  watchAll('Category Dash', `${chooser.name} is picking the topic…`, '🏁', chooser);
  hot(chooser);
  sayBg(players.length > 1 ? `${chooser.name}, you're in last place, so you choose the topic!` : `${chooser.name}, pick a topic!`);
  const cat = (await choosePlayer(chooser, cats.map(c => ({ cid: c, name: CATEGORIES[c], avatar: CAT_ICON[c] || '⭐', color: 'gold' })), 'Pick a topic for the race!', null) || {}).cid || pick(cats);
  Voice.stop(); hot(null);
  $$('.cp').forEach(el => el.classList.toggle('chosen', el.dataset.c === cat));
  Sound.sfx('stinger');
  await say(`${CATEGORIES[cat]}! Answer fast to race ahead. Go!`);
  Sound.playMusic('lightning');
  const steps = new Map(players.map(p => [p, 0]));
  const lanes = () => players.map(p => `<div class="lane" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}"><div class="who">${av(p)} ${esc(p.name)}</div><div class="track"><div class="bar"></div><div class="runner">${av(p)}</div><div class="flag">🏁</div></div><div class="cnt">0</div></div>`).join('');
  const paint = () => players.forEach(p => { const l = $(`.lane[data-cid="${CSS.escape(p.cid)}"]`); if (!l) return; const w = Math.min(100, 100 * steps.get(p) / (count + 1)); l.querySelector('.bar').style.width = w + '%'; l.querySelector('.runner').style.left = `calc(${w}% - 40px)`; l.querySelector('.cnt').textContent = steps.get(p); });
  for (let i = 0; i < count; i++) {
    const raw = pickByCat(cat, lvl); if (!raw) break;
    const q = prepMC(raw, lvl);
    setMain(`<div class="dash"><div class="pill">${CAT_ICON[cat] || '⭐'} Category Dash: ${esc(CATEGORIES[cat])} · ${i + 1} of ${count}</div><div class="lanes small">${lanes()}</div>
      <div class="dq">${esc(q.text)}</div><div class="dopts">${q.options.map((o, k) => `<div class="do" data-i="${k}"><b>${LETTERS[k]}</b> ${esc(o)}</div>`).join('')}</div>${TIMER_HTML}</div>`);
    paint(); Sound.sfx('whoosh');
    const answers = new Map(), t0 = performance.now(), total = 9000 * timeFactor();
    const g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'answer' || answers.has(p)) return;
      const k = +m.i; if (!(k >= 0 && k < 4)) return;
      answers.set(p, { i: k, ms: performance.now() - t0 }); setStatus(p, 'done'); Sound.sfx('lock');
      view(p, 'locked', { letter: LETTERS[k], text: q.options[k] });
      if (answers.size >= players.filter(x => x.connected).length) { g.open(); Voice.stop(); }
    };
    players.forEach(p => view(p, 'choices', { q: '', options: q.options, removed: [], label: `🏁 ${CATEGORIES[cat]} · ${i + 1}/${count}` }));
    sayBg(q.text);
    await g.promise; handler = null; Voice.stop();
    $$('.do').forEach(el => el.classList.add(+el.dataset.i === q.correct ? 'right' : 'dim'));
    const right = [...answers].filter(([, a]) => a.i === q.correct).sort((x, y) => x[1].ms - y[1].ms).map(([p]) => p);
    right.forEach((p, k) => { steps.set(p, steps.get(p) + (k === 0 && right.length > 1 ? 2 : 1)); });
    for (const p of players) {
      const ix = right.indexOf(p);
      if (ix >= 0) { const got = award(p, 50 + Math.round(50 * Math.max(0, 1 - answers.get(p).ms / total))); setStatus(p, 'ok', ix === 0 && right.length > 1 ? '🚀' : '✓'); view(p, 'result', { ok: true, points: got, text: ix === 0 && right.length > 1 ? '🚀 Turbo boost!' : 'Correct!', sub: q.options[q.correct] }); }
      else { setStatus(p, 'bad'); view(p, 'result', { ok: false, points: 0, text: answers.has(p) ? 'Wrong!' : 'Too slow!', sub: q.options[q.correct] }); }
    }
    paint(); Sound.sfx(right.length ? 'correct' : 'wrong');
    await rest(1300); clearStatus();
  }
  // finish line
  const best = Math.max(...steps.values());
  const winners = players.filter(p => steps.get(p) === best && best > 0);
  if (winners.length) {
    winners.forEach(p => { const got = award(p, 150); floatChip(p, `🏁 +${got}`, 'info'); });
    Sound.sfx('fanfare'); flash(true);
    await say(winners.length === 1 ? `${winners[0].name} wins the Category Dash! 150 bonus points!` : `It's a photo finish! ${listNames(winners.map(p => p.name))} share the win!`);
  } else await say('Nobody crossed the line! Tough topic!');
  await rest(800);
}

// ---------------------------------------------------------------- MINI-GAME: Memory Line-up
async function roundMemory(rounds) {
  await roundCard('memory');
  Sound.playMusic('think');
  rounds = rounds || (isFast() ? 2 : 3);
  for (let r = 0; r < rounds; r++) {
    const lvl = averageLevel(), n = lvl <= 1 ? 4 : lvl === 2 ? 5 : 6;
    const seq = shuffle(ZOOM_SET).slice(0, n).map(z => z[0]);
    let shown = shuffle(seq); if (shown.join() === seq.join()) shown = shown.slice().reverse();
    const rid = ++miniId;
    const row = (open, ok) => `<div class="memrow">${seq.map((e, i) => `<div class="memcard ${open ? '' : 'shut'} ${ok ? 'ok' : ''}"><span class="mn">${i + 1}</span>${open ? e : '❓'}</div>`).join('')}</div>`;
    setMain(`<div class="qs">${qHeader('Memory Line-up', `${r + 1} of ${rounds}`, 0)}<div class="statusline" id="ms" style="font-size:56px">👀 Remember the order!</div><div id="mr">${row(true)}</div><div class="orderscores" id="os"></div></div>`);
    watchAll('Memory Line-up', 'Look at the TV and remember the order!', '🧠');
    Sound.sfx('reveal');
    await say(r === 0 ? 'Remember these, in order!' : pick(['Here\'s the next lot!', 'Memorise these!', 'Eyes on the TV!']));
    await realWait((1500 + n * 650) * timeFactor());
    $('#mr').innerHTML = row(false); Sound.sfx('whoosh');
    $('#ms').textContent = '📱 Now put them in order on your phone!';
    const subs = new Map(), t0 = performance.now();
    handler = (p, m) => {
      if (m.t !== 'order' || subs.has(p) || !Array.isArray(m.seq)) return;
      subs.set(p, { seq: m.seq.map(Number), ms: performance.now() - t0 }); setStatus(p, 'done'); Sound.sfx('lock');
      view(p, 'locked', { letter: '🧠', text: 'Locked in!' });
      if (subs.size >= players.filter(x => x.connected).length) g.open();
    };
    players.forEach(p => view(p, 'order', { q: 'Tap them in the order you saw them!', items: shown, big: true }));
    const total = 30000 * timeFactor(), g = gate(total); timerUI(g, total);
    await g.promise; handler = null;
    $('#mr').innerHTML = row(true, true); $('#ms').textContent = '✅ The right order was…'; Sound.sfx('reveal');
    const perfect = [], scores = [];
    for (const p of players) {
      const s = subs.get(p);
      if (!s) { view(p, 'result', { ok: false, points: 0, text: 'No answer', sub: '' }); continue; }
      const right = s.seq.filter((idx, pos) => shown[idx] === seq[pos]).length;
      if (right === n) perfect.push(p);
      scores.push(`<div class="oscore" style="--c:${colorHex(p.color)}">${av(p)} ${esc(p.name)}: ${right}/${n}</div>`);
      p._mem = right;
    }
    perfect.sort((a, b) => subs.get(a).ms - subs.get(b).ms);
    for (const p of players) {
      if (!subs.has(p)) continue;
      const right = p._mem, bonus = perfect[0] === p ? 150 : perfect.includes(p) ? 100 : 0;
      const got = award(p, right * 30 + bonus);
      setStatus(p, right === n ? 'ok' : right ? 'done' : 'bad', right === n ? '✓' : String(right));
      view(p, 'result', { ok: right === n, points: got, text: right === n ? 'Perfect memory!' : `${right} of ${n} right`, sub: perfect[0] === p ? 'And you were the fastest!' : '' });
    }
    $('#os').innerHTML = scores.join('');
    if (perfect.length) { Sound.sfx('correct'); await say(Host.line('memoryWin', { name: perfect[0].name })); }
    else { Sound.sfx('wrong'); await say('Nobody got them all! Brains a bit scrambled tonight?'); }
    await rest(1800); clearStatus();
  }
}

// ---------------------------------------------------------------- MINI-GAME: Higher or Lower
const CARD_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const CARD_NAMES = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
const SUITS = [['♠', 'Spades'], ['♥', 'Hearts'], ['♦', 'Diamonds'], ['♣', 'Clubs']];
async function roundHilo(cards) {
  await roundCard('hilo');
  Sound.playMusic('think');
  cards = cards || (isFast() ? 5 : 7);
  const deck = shuffle([].concat(...CARD_RANKS.map((r, i) => SUITS.map(s => ({ r: i, s })))));
  const label = c => `${CARD_RANKS[c.r]}${c.s[0]}`, spoken = c => `the ${CARD_NAMES[c.r]} of ${c.s[1]}`;
  const cardHtml = (c, cls = '') => `<div class="pcard ${cls} ${c && (c.s[0] === '♥' || c.s[0] === '♦') ? 'red' : ''}">${c ? `<span>${CARD_RANKS[c.r]}</span><b>${c.s[0]}</b>` : '?'}</div>`;
  let cur = deck.pop();
  const streak = new Map(players.map(p => [p, 0]));
  const hist = [cur];
  for (let k = 0; k < cards; k++) {
    const rid = ++miniId, guesses = new Map();
    setMain(`<div class="qs">${qHeader('Higher or Lower', `Card ${k + 1} of ${cards}`, 0)}<div class="hilotable"><div>${cardHtml(cur)}</div><div class="vs">➜</div><div id="nextc">${cardHtml(null, 'back')}</div></div>
      <div class="hist">${hist.map(c => `<span class="${c.s[0] === '♥' || c.s[0] === '♦' ? 'red' : ''}">${label(c)}</span>`).join('')}</div><div class="statusline" id="status">⬆ Higher or lower? ⬇</div></div>`);
    const total = 8000 * timeFactor(), g = gate(total); timerUI(g, total);
    handler = (p, m) => {
      if (m.t !== 'hilo' || m.r !== rid || guesses.has(p) || (m.v !== 'hi' && m.v !== 'lo')) return;
      guesses.set(p, m.v); setStatus(p, 'done', m.v === 'hi' ? '⬆' : '⬇'); Sound.sfx('lock');
      if (guesses.size >= players.filter(x => x.connected).length) g.open();
    };
    players.forEach(p => view(p, 'hilo', { r: rid, card: label(cur), red: cur.s[0] === '♥' || cur.s[0] === '♦' }));
    sayBg(k === 0 ? `The first card is ${spoken(cur)}. Will the next one be higher or lower?` : pick([`${spoken(cur)}. Higher or lower?`, 'Higher or lower?', 'What do you reckon? Higher or lower?', `From ${spoken(cur)}… higher or lower?`]));
    await g.promise; handler = null; Voice.stop();
    const next = deck.pop(); hist.push(next);
    $('#nextc').innerHTML = cardHtml(next, 'flip'); Sound.sfx('whoosh');
    const res = next.r > cur.r ? 'hi' : next.r < cur.r ? 'lo' : 'same';
    await realWait(500);
    for (const p of players) {
      const gss = guesses.get(p);
      if (res === 'same') { const got = award(p, 20); setStatus(p, 'done', '='); view(p, 'result', { ok: null, points: got, text: 'Same value!', sub: 'Everyone gets 20' }); continue; }
      if (gss === res) { streak.set(p, streak.get(p) + 1); const s = streak.get(p); const got = award(p, 40 + Math.min(5, s - 1) * 20); setStatus(p, 'ok', s > 1 ? `🔥${s}` : '✓'); view(p, 'result', { ok: true, points: got, text: s > 2 ? `${s} in a row!` : 'Correct!', sub: `It was ${label(next)}` }); }
      else { streak.set(p, 0); setStatus(p, 'bad'); view(p, 'result', { ok: false, points: 0, text: gss ? 'Wrong!' : 'Too slow!', sub: `It was ${label(next)}` }); }
    }
    Sound.sfx(res === 'same' ? 'pop' : players.some(p => guesses.get(p) === res) ? 'coin' : 'wrong');
    const hot3 = players.filter(p => streak.get(p) >= 3).sort((a, b) => streak.get(b) - streak.get(a))[0];
    await say(res === 'same' ? `It's ${spoken(next)}! The same! Everybody gets 20 points.` : `${spoken(next)}! ${res === 'hi' ? 'Higher!' : 'Lower!'}${hot3 && !isFast() ? ' ' + Host.line('streak', { name: hot3.name, n: streak.get(hot3) }) : ''}`);
    cur = next;
    await rest(900); clearStatus();
  }
}

// ---------------------------------------------------------------- WHEEL
const WHEEL = [
  { id: 'p100', label: '+100', icon: '🎁', color: '#3d6bff', desc: 'A gift of 100 points!' },
  { id: 'punish', label: 'PUNISH', icon: '👿', color: '#c4153a', desc: 'Choose someone to lose 200 points!' },
  { id: 'p250', label: '+250', icon: '💰', color: '#38d66b', desc: '250 points!' },
  { id: 'm100', label: '−100', icon: '💸', color: '#ff3b5c', desc: 'Oops! Lose 100 points.' },
  { id: 'double', label: 'DOUBLE', icon: '🔥', color: '#b55cff', desc: 'Double points for the whole next round!' },
  { id: 'bankrupt', label: 'BANKRUPT', icon: '💀', color: '#22232e', desc: 'BANKRUPT! You lose ALL your points!' },
  { id: 'shield', label: 'SHIELD', icon: '🛡️', color: '#4d7cff', desc: 'Your next penalty is blocked.' },
  { id: 'jackpot', label: 'JACKPOT', icon: '💎', color: '#ffd60a', desc: 'JACKPOT! 500 points!' },
  { id: 'donate', label: 'DONATE', icon: '🤝', color: '#2fbf71', desc: 'Be kind! Give 150 of your points to someone.' },
  { id: 'steal', label: 'STEAL', icon: '🦹', color: '#ff9f1c', desc: 'Steal 150 points from the leader!' },
  { id: 'freeze', label: 'FREEZE', icon: '❄️', color: '#22d3ee', desc: 'Freeze a rival: they miss the next question!' },
  { id: 'm250', label: '−250', icon: '😱', color: '#e0306a', desc: 'Ouch! Lose 250 points.' },
  { id: 'swap', label: 'SWAP', icon: '🔄', color: '#ff6ec7', desc: 'Swap scores with the player just above you!' },
  { id: 'party', label: 'PARTY', icon: '🎉', color: '#ff7b3d', desc: 'Everyone gets 50 points!' },
];

function drawWheel(cv, rot) {
  const c = cv.getContext('2d'), R = cv.width / 2, n = WHEEL.length, seg = Math.PI * 2 / n;
  c.clearRect(0, 0, cv.width, cv.height);
  c.save(); c.translate(R, R);
  // rim
  c.beginPath(); c.arc(0, 0, R - 4, 0, Math.PI * 2); c.fillStyle = '#1a1446'; c.fill();
  const g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#fff3b0'); g.addColorStop(.5, '#e0a020'); g.addColorStop(1, '#ffe080');
  c.lineWidth = 26; c.strokeStyle = g; c.beginPath(); c.arc(0, 0, R - 18, 0, Math.PI * 2); c.stroke();
  c.rotate(rot);
  for (let i = 0; i < n; i++) {
    const s = WHEEL[i];
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 32, i * seg, (i + 1) * seg); c.closePath();
    const sg = c.createRadialGradient(0, 0, 40, 0, 0, R); sg.addColorStop(0, shade(s.color, -30)); sg.addColorStop(.6, s.color); sg.addColorStop(1, shade(s.color, 25));
    c.fillStyle = sg; c.fill();
    c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke();
    c.save(); c.rotate(i * seg + seg / 2);
    c.textAlign = 'right'; c.textBaseline = 'middle';
    c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
    c.font = '50px sans-serif'; c.textAlign = 'center'; c.fillText(s.icon, R - 82, 2);
    c.font = '900 30px Segoe UI, Roboto, sans-serif'; c.textAlign = 'right'; c.fillText(I18N.tr(s.label), R - 122, 2);
    c.restore();
  }
  // pegs
  for (let i = 0; i < n; i++) { c.save(); c.rotate(i * seg); c.beginPath(); c.arc(R - 22, 0, 9, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.restore(); }
  c.restore();
  // hub
  c.save(); c.translate(R, R);
  const hg = c.createRadialGradient(-20, -20, 10, 0, 0, 110); hg.addColorStop(0, '#fff6c9'); hg.addColorStop(.6, '#ffb020'); hg.addColorStop(1, '#a35a00');
  c.beginPath(); c.arc(0, 0, 105, 0, Math.PI * 2); c.fillStyle = hg; c.fill(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = '#3a1d00'; c.font = '900 40px Segoe UI, Roboto, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(I18N.tr('SPIN'), 0, -12); c.font = '900 28px Segoe UI, Roboto, sans-serif'; c.fillText('★ ★ ★', 0, 26);
  c.restore();
}
function shade(hex, amt) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, v + amt)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

async function wheelSpin(spinner, depth = 0) {
  const lowest = Math.min(...players.map(p => p.score));
  const bottom = players.filter(x => x.score === lowest);
  const p = spinner || pick(bottom.filter(x => x.connected).length ? bottom.filter(x => x.connected) : bottom);
  if (!p) return;
  if (!depth) { Sound.stopMusic(0.3); Sound.sfx('whoosh'); }
  Sound.playMusic('wheel');
  setMain(`<div class="wheelscreen"><div class="wheelwrap"><div class="pointer" id="ptr"></div><canvas id="wheel" width="860" height="860"></canvas></div>
    <div class="wheelside" id="wside"><div class="logo" style="font-size:96px">Spin the Wheel!</div><div class="who" style="--c:${colorHex(p.color)};color:${colorHex(p.color)}"><span class="whoav">${av(p)}</span><span>${esc(p.name)}</span></div><div class="inst">📱 Hit the big SPIN button on your phone!</div></div></div>`);
  const cv = $('#wheel'); let rot = Math.random() * Math.PI * 2; drawWheel(cv, rot);
  hot(p);
  watchAll('Spin the Wheel', `${p.name} is spinning the wheel!`, '🎡', p);
  // listen from the moment the button is on the phone, even while the host is still talking
  const g = gate(9e9);
  handler = (pp, m) => { if (pp === p && m.t === 'spin') { g.open({ power: Math.max(0.2, Math.min(1, Number(m.power) || 0.6)) }); Voice.stop(); } };
  view(p, 'spin', {});
  if (!depth && Clock.tasks.has(g.task)) {
    if (players.length > 1) await say(Host.line('wheelSpinner', { name: p.name }));
    else await say(`${p.name}, spin the wheel!`);
  }
  if (Clock.tasks.has(g.task)) { g.task.left = g.task.total = 20000; }
  const r = await g.promise; handler = null;
  if (!(r && r.power)) view(p, 'watch', { icon: '🎡', title: 'Too slow!', text: 'The wheel spun itself. Watch the TV!' });
  const power = r && r.power ? r.power : 0.5 + Math.random() * 0.3;
  view(p, 'watch', { icon: '🎡', title: 'Spinning!', text: 'Watch the TV!' });
  // choose landing spot
  const n = WHEEL.length, seg = Math.PI * 2 / n;
  const target = Math.floor(Math.random() * n), f = 0.15 + Math.random() * 0.7;
  const pointerAng = -Math.PI / 2;
  let end = pointerAng - (target + f) * seg;
  const turns = 4 + Math.round(power * 4);
  while (end < rot + turns * Math.PI * 2) end += Math.PI * 2;
  const dur = 4500 + power * 2500, start = rot, t0 = performance.now();
  Sound.sfx('whoosh');
  let lastIdx = Math.floor((rot) / seg);
  await new Promise(res => {
    const frame = () => {
      const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      rot = start + (end - start) * e; drawWheel(cv, rot);
      const idx = Math.floor(rot / seg);
      if (idx !== lastIdx) { lastIdx = idx; Sound.sfx('wheelTick'); const pt = $('#ptr'); if (pt) { pt.classList.remove('tick'); void pt.offsetWidth; pt.classList.add('tick'); } }
      if (k < 1) nextFrame(frame); else res();
    };
    nextFrame(frame);
  });
  checkAbort();
  const s = WHEEL[target];
  await sleep(300);
  $('#wside').innerHTML = `<div class="prize panel gold"><div class="pi">${s.icon}</div><div class="pt">${s.label}</div><div class="pd">${s.desc}</div></div><div class="who" style="--c:${colorHex(p.color)};color:${colorHex(p.color)}"><span class="whoav">${av(p)}</span><span>${esc(p.name)}</span></div>`;
  await applyPrize(p, s, depth);
  await sleep(1500);
  hot(null);
}

// Let the spinner choose another player on their phone (falls back to a sensible pick if they don't).
async function choosePlayer(p, others, title, fallback) {
  view(p, 'pick', { title, options: others.map(o => ({ id: o.cid, name: o.name, avatar: o.avatar, color: colorHex(o.color) })) });
  const g = gate(15000 * timeFactor());
  handler = (pp, m) => { if (pp === p && m.t === 'pick') g.open(m.id); };
  const id = await g.promise; handler = null;
  return others.find(o => o.cid === id) || fallback;
}
function useShield(t) { if (!t.flags.shield) return false; t.flags.shield = false; updateChip(t); sendMe(t); Sound.sfx('shield'); floatChip(t, '🛡️ Blocked!', 'info'); return true; }

async function applyPrize(p, s, depth) {
  const others = players.filter(o => o !== p);
  const nextSeg = nextScoringSeg();
  const res = (ok, text) => view(p, 'result', { ok, points: 0, text, sub: s.desc });
  const leader = () => others.slice().sort((a, b) => b.score - a.score)[0];
  switch (s.id) {
    case 'p100': Sound.sfx('cash'); award(p, 100); res(true, '+100!'); await say(`A gift! 100 points for ${p.name}!`); break;
    case 'p250': Sound.sfx('cash'); award(p, 250); res(true, '+250!'); await say(`Lovely! 250 points for ${p.name}!`); break;
    case 'jackpot': Sound.sfx('jackpot'); Confetti.burst(200); award(p, 500); res(true, 'JACKPOT!'); await say(`JACKPOT! ${p.name} wins 500 points!`); break;
    case 'm100': case 'm250': {
      const amt = s.id === 'm100' ? 100 : 250;
      Sound.sfx('sadTrombone'); const l = award(p, -amt); res(false, l ? `−${amt}` : 'Shield saved you!');
      await say(l ? `Oh dear! ${p.name} loses ${amt} points.` : `${p.name} loses ${amt} points… but the shield blocks it!`); break;
    }
    case 'bankrupt': {
      Sound.sfx('wrong'); setTimeout(() => Sound.sfx('sadTrombone'), 500); flash(false);
      if (p.score <= 0) { res(null, 'Bankrupt… with nothing to lose!'); await say(`Bankrupt! But ${p.name} had nothing to lose. Phew!`); break; }
      if (useShield(p)) { res(true, 'Shield saved you!'); await say(`BANKRUPT! But ${p.name}'s shield saves every single point!`); break; }
      const lost = p.score; p.score = 0; countUp(p); sendMe(p); floatChip(p, '💀 BANKRUPT', 'neg');
      res(false, 'BANKRUPT!'); await say(`Oh no! BANKRUPT! ${p.name} loses all ${fmt(lost)} points!`); break;
    }
    case 'party': Sound.sfx('fanfare'); Confetti.burst(150); players.forEach(o => award(o, 50)); res(true, 'Party time!'); await say("It's a party! Everyone gets 50 points!"); break;
    case 'shield': Sound.sfx('shield'); p.flags.shield = true; updateChip(p); sendMe(p); res(true, 'Shield up!'); await say(`${p.name} gets a shield! The next penalty will bounce right off.`); break;
    case 'double':
      if (nextSeg <= G.segIdx || G.plan[nextSeg].name === 'final') { Sound.sfx('cash'); award(p, 200); res(true, '+200 instead'); await say(`No rounds left to double, so have 200 points instead!`); break; }
      Sound.sfx('fanfare'); p.flags.doubleSeg = nextSeg; updateChip(p); sendMe(p); res(true, 'Double points!'); await say(`Double points! Everything ${p.name} wins next round counts twice!`); break;
    case 'punish': {
      if (!others.length) { Sound.sfx('cash'); award(p, 100); res(true, '+100'); await say('Nobody to punish! Have 100 points instead.'); break; }
      await say(`${p.name}, who deserves a punishment? Choose on your phone!`);
      const t = await choosePlayer(p, others, 'Who loses 200 points? 👿', leader());
      Sound.sfx('zap');
      const lost = award(t, -200);
      res(true, lost ? `${t.name} loses 200!` : 'Blocked by a shield!');
      view(t, 'result', { ok: false, points: lost, text: lost ? `${p.name} punished you!` : 'Your shield blocked the punishment!', sub: '' });
      await say(lost ? `Ooh! ${p.name} punishes ${t.name}! Minus 200 points!` : `${p.name} punishes ${t.name}… but the shield blocks it!`); break;
    }
    case 'donate': {
      if (!others.length) { Sound.sfx('cash'); award(p, 100); res(true, '+100'); await say('Nobody to donate to! Keep 100 points instead.'); break; }
      await say(`${p.name}, time to be generous! Who gets 150 of your points?`);
      const poorest = others.slice().sort((a, b) => a.score - b.score)[0];
      const t = await choosePlayer(p, others, 'Who gets 150 of your points? 🤝', poorest);
      const amt = 150;
      p.score -= amt; countUp(p); floatChip(p, `−${amt} 🤝`, 'neg'); sendMe(p);
      award(t, amt); Sound.sfx('cash');
      res(false, `You gave ${amt} to ${t.name}`);
      view(t, 'result', { ok: true, points: amt, text: `${p.name} gave you ${amt} points!`, sub: 'How kind!' });
      await say(`How kind! ${p.name} gives ${amt} points to ${t.name}!`); break;
    }
    case 'steal': {
      const top = leader();
      if (!top || top.score <= p.score) { Sound.sfx('cash'); award(p, 150); res(true, '+150'); await say(`Nobody to steal from, so ${p.name} takes 150 points from the bank!`); break; }
      Sound.sfx('zap');
      const lost = -award(top, -150);
      award(p, 150); res(true, 'Stolen!');
      view(top, 'result', { ok: false, points: -lost, text: lost ? `${p.name} stole from you!` : 'Your shield blocked the theft!', sub: '' });
      await say(lost ? `Sneaky! ${p.name} steals 150 points from ${top.name}!` : `${p.name} tries to steal from ${top.name}, but the shield blocks it! ${p.name} still gets 150 from the bank.`); break;
    }
    case 'swap': {
      const above = others.filter(o => o.score > p.score).sort((a, b) => a.score - b.score)[0];
      if (!above) { Sound.sfx('cash'); award(p, 100); res(true, '+100'); await say(`Nobody above you to swap with! Have 100 points instead.`); break; }
      Sound.sfx('whoosh'); Sound.sfx('zap');
      if (useShield(above)) { award(p, 100); res(true, 'Blocked! +100'); await say(`${p.name} tries to swap with ${above.name}, but the shield blocks it! Have 100 points instead.`); break; }
      const a = p.score, b = above.score;
      p.score = b; above.score = a; countUp(p); countUp(above); sendMe(p); sendMe(above);
      floatChip(p, '🔄 SWAP!', 'info'); floatChip(above, '🔄 SWAP!', 'info');
      res(true, 'Scores swapped!');
      view(above, 'result', { ok: false, points: 0, text: `${p.name} swapped scores with you!`, sub: '' });
      await say(`Swap! ${p.name} and ${above.name} trade scores!`); break;
    }
    case 'freeze': {
      if (!others.length) { Sound.sfx('cash'); award(p, 100); res(true, '+100'); await say('Nobody to freeze! Have 100 points instead.'); break; }
      await say(`${p.name}, who do you want to freeze? Pick on your phone!`);
      const t = await choosePlayer(p, others, 'Who do you want to freeze? ❄️', leader());
      if (useShield(t)) { res(true, 'Blocked!'); await say(`${t.name}'s shield blocks the freeze!`); break; }
      t.flags.frozen = true; updateChip(t); sendMe(t);
      Sound.sfx('freeze'); res(true, `${t.name} is frozen!`);
      view(t, 'watch', { icon: '❄️', title: 'You have been FROZEN!', text: `${p.name} froze you. You'll miss the next question!` });
      await say(`Brrr! ${t.name} is frozen and will miss the next question!`); break;
    }
  }
}

// ---------------------------------------------------------------- LEADERBOARD
async function leaderboard() {
  if (players.length < 1) return;
  Sound.playMusic('menu');
  const sorted = players.slice().sort((a, b) => b.score - a.score);
  const prev = G.lastOrder && G.lastOrder.length === players.length ? G.lastOrder : sorted;
  const rowH = Math.min(220, Math.floor(860 / Math.max(1, players.length))); // fewer players, bigger faces
  const top = Math.max(0, (6 - players.length) * 20);
  setMain(`<div class="lb"><h1 class="logo">Scoreboard</h1><div class="lbrows" style="--rh:${rowH}px;height:${players.length * rowH}px;margin-top:${top}px">${prev.map((p, k) => `<div class="lbrow" data-cid="${esc(p.cid)}" style="top:${k * rowH}px;--c:${colorHex(p.color)}"><span class="rk">${k + 1}</span><span class="av">${av(p)}</span><span>${esc(p.name)}</span><span class="sc">${fmt(p.score)}</span></div>`).join('')}</div></div>`);
  watchAll('Scoreboard', 'Check the TV!', '📊');
  players.forEach(p => sendMe(p));
  await sleep(700);
  sorted.forEach((p, k) => { const el = $(`.lbrow[data-cid="${CSS.escape(p.cid)}"]`); if (el) { el.style.top = (k * rowH) + 'px'; el.querySelector('.rk').textContent = rankOf(p); el.classList.toggle('first', k === 0); } });
  Sound.sfx('whoosh');
  G.lastOrder = sorted;
  const lead = sorted[0];
  const tied = sorted.filter(p => p.score === lead.score);
  await sleep(700);
  await scoreTalk(true);
  if (!isFast() && Math.random() < 0.4 && G.segIdx < G.plan.length - 2) await tellJoke();
  await sleep(1400);
}

// Host commentary on the scores. full = the big scoreboard moment; otherwise only speak up when the leader changes.
async function scoreTalk(full) {
  const sorted = players.slice().sort((a, b) => b.score - a.score);
  const lead = sorted[0], second = sorted[1], last = sorted[sorted.length - 1];
  if (!lead) return;
  const tied = sorted.filter(p => p.score === lead.score);
  const prev = G.lastLeader; G.lastLeader = tied.length > 1 ? prev : lead;
  const changed = prev && tied.length === 1 && prev !== lead && players.includes(prev);
  if (!full) { if (changed) { banner(`${av(lead)} ${esc(lead.name)}`, 'takes the lead!', 'blue', 1800); Sound.sfx('fanfare'); await say(Host.line('newLeader', { name: lead.name, old: prev.name })); } return; }
  const pts = fmt(lead.score), gap = second ? lead.score - second.score : 0;
  if (players.length === 1) await say(Host.line('leaderSolo', { name: lead.name, pts }));
  else if (tied.length > 1) await say(Host.line('tie', { names: listNames(tied.map(p => p.name)), pts }));
  else if (changed) await say(Host.line('newLeader', { name: lead.name, old: prev.name }));
  else if (second && lead.score > 0 && gap <= 150) await say(Host.line('close', { name: lead.name, second: second.name, gap: fmt(gap) }));
  else if (second && gap >= 600) await say(Host.line('bigLead', { name: lead.name }));
  else await say(Host.line('leader', { name: lead.name, pts }));
  if (players.length > 2 && last.score < lead.score && Math.random() < 0.45) await say(Host.line('cheerLast', { name: last.name }));
}

// a joke between rounds: the question, a pause, the punchline, a little laugh from the crowd
async function tellJoke() {
  const [q, a] = Host.joke();
  toast(`😂 ${q}`, 7000);
  await say(pick(['Time for a joke!', "Here's one for you.", 'Quick joke before we carry on.', "I've been saving this one."]) + ' ' + q);
  await sleep(1300);
  toast(`😂 ${a}`, 4500);
  await say(a);
  Sound.sfx('applause', 2, 0.8);
  await sleep(500);
}

// ---------------------------------------------------------------- FINALE
async function finale() {
  G.phase = 'podium'; handler = null; countGame('finished');
  const sorted = players.slice().sort((a, b) => b.score - a.score);
  Sound.stopMusic(0.5);
  setMain(`<div class="roundcard"><div class="icon">🏆</div><div class="logo">And the winner is…</div></div>`);
  watchAll('And the winner is…', 'Look at the TV!', '🥁');
  await Voice.say(Host.line('finaleIntro'));
  Sound.sfx('drumroll', 2.6);
  await new Promise(r => setTimeout(r, 2700));
  const winners = sorted.filter(p => p.score === sorted[0].score);
  const podium = [sorted[1], sorted[0], sorted[2]];
  setMain(`<div class="podium"><h1 class="logo">🏆 ${esc(listNames(winners.map(p => p.name)))}! 🏆</h1>
    <div class="stands">${podium.map((p, k) => p ? `<div class="stand p${[2, 1, 3][k]}" style="--c:${colorHex(p.color)}"><div class="av">${av(p)}</div><div class="nm">${esc(p.name)}</div><div class="sc">${fmt(p.score)}</div><div class="block">${rankOf(p)}</div></div>` : '').join('')}</div>
    ${sorted.length > 3 ? `<div class="others">${sorted.slice(3).map(p => `${rankOf(p)}. ${av(p)} ${esc(p.name)} ${fmt(p.score)}`).join(' &nbsp;·&nbsp; ')}</div>` : ''}
    <div class="actions"><div class="btn primary focusable" id="bAgain">${ICON('refresh')}Play again</div><div class="btn focusable" id="bLobby">${ICON('users')}New players</div></div></div>`, 'full');
  sidebar(false);
  Sound.sfx('fanfare'); Sound.sfx('applause', 4, 1.2); Confetti.burst(300);
  setTimeout(() => Confetti.burst(200), 1500);
  Sound.playMusic('victory');
  players.forEach(p => view(p, 'final', { rank: rankOf(p), total: players.length, score: p.score, winner: winners.includes(p) }));
  bind('#bAgain', playAgain);
  bind('#bLobby', () => { players.slice().forEach(removePlayer); goLobby(); });
  Focus.set($('#bAgain'));
  Voice.say(winners.length > 1 ? Host.line('winners', { names: listNames(winners.map(p => p.name)) }) : Host.line('winner', { name: winners[0].name, pts: fmt(winners[0].score) }))
    .then(() => Voice.say(Host.line('goodbye')));
}
function playAgain() { G.phase = 'lobby'; goLobby(); }

// ---------------------------------------------------------------- boot
if (window.Native || /[?&]lite\b/.test(location.search)) document.documentElement.classList.add('lite');
fit();
applySettings();
restoreRoster();
Net.connect();
bootScreen();
// just changed language in Settings: go straight back there
try { if (sessionStorage.getItem('qnl_reopen')) { sessionStorage.removeItem('qnl_reopen'); goLobby(); settingsScreen(); } } catch (e) { console.error(e); }
window.addEventListener('beforeunload', () => Voice.stop());
// expose for debugging in a desktop browser
window.QNL = { G, S, players, startGame, abortGame };

// ---------------------------------------------------------------- TV app updates (see WebUpdater.java)
// The app downloads newer game files in the background. It switches to them only at a quiet moment:
// the start screen, or a lobby with nobody connected. Then it reloads the page.
const quietNow = () => G.phase === 'boot' || (G.phase === 'lobby' && !players.some(p => p.connected));
window.onUpdateReady = () => quietNow();
if (window.Native && Native.bootOk) {
  // tell the app this version started properly (otherwise it rolls back to the previous files)
  setTimeout(() => { try { Native.bootOk(); } catch (e) { } }, 4000);
  setInterval(() => { if (quietNow() && Native.quietMoment) Native.quietMoment(); }, 60000);
}
