'use strict';
/* Quiz Night Live - phone buzzer. Renders whatever screen the TV asks for. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString(I18N.locale);
const LETTERS = ['A', 'B', 'C', 'D'];
const AVATARS = ['😀', '😎', '🤓', '🥳', '🤠', '👻', '🤖', '👽', '🦄', '🐶', '🐱', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐨', '🐷', '🐙', '🦖', '🐝', '⭐', '🍕'];
const COLORS = { red: '#ff4d6d', orange: '#ff9f1c', yellow: '#ffd60a', green: '#38d66b', teal: '#22d3ee', blue: '#4d7cff', purple: '#b55cff', pink: '#ff6ec7' };
const CAT_ICON = { gen: '🧠', ani: '🐾', sci: '🔬', space: '🚀', geo: '🌍', his: '🏛️', ent: '🎬', tech: '🎮', crazy: '🤪', mus: '🎵', spo: '⚽', food: '🍕', words: '🔤', math: '🔢' };

// identity (per device; ?dev=N lets several test players share one browser)
const devTag = new URLSearchParams(location.search).get('dev');
let cid = localStorage.getItem('qnl_cid');
if (!cid) { cid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('qnl_cid', cid); }
if (devTag) cid += '-' + devTag;
const profKey = 'qnl_profile' + (devTag ? '-' + devTag : '');
let profile = Object.assign({ name: '', avatar: pickRandom(AVATARS), color: '', level: 3, favs: [] }, JSON.parse(localStorage.getItem(profKey) || '{}'));
function pickRandom(a) { return a[Math.floor(Math.random() * a.length)]; }
function saveProfile() { try { localStorage.setItem(profKey, JSON.stringify(profile)); } catch (e) { diag('could not save profile: ' + e.message); } }
// tiny diagnostics channel: shows up in the TV log, which helps fix problems on real phones
function diag(msg) { try { send({ t: 'diag', msg: String(msg).slice(0, 300) }); } catch (e) { } }

let me = null, cur = null;

// ---------------------------------------------------------------- sound + haptics
let actx;
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (actx && actx.state !== 'running') actx.resume(); return actx; }
function beep(freq = 660, dur = 0.08, type = 'square', vol = 0.12) {
  const c = audio(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; o.connect(g); g.connect(c.destination);
  const t = c.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.start(t); o.stop(t + dur + 0.02);
}
function buzzSound() { beep(523, 0.25, 'square', 0.15); beep(659, 0.25, 'square', 0.1); beep(784, 0.25, 'sawtooth', 0.08); }
function vibe(p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } }
document.addEventListener('touchstart', audio, { passive: true });
document.addEventListener('mousedown', audio);

// ---------------------------------------------------------------- network
// Web mode: the internet relay puts each TV in a room; the phone joins with ?room=CODE (from the QR code)
// or types the code. The TV app's own LAN server ignores the room and never asks for one.
let room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let ws, retry = 0, halted = false;
function connect() {
  if (halted) return;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws${room ? '?room=' + room : ''}`);
  ws.onopen = () => { retry = 0; $('#net').classList.add('hide'); send({ t: 'hello', cid }); if (typeof PlayOnline !== 'undefined') PlayOnline.rejoinVoice(); diag(`page ready, saved photo: ${profile.photo ? 'yes' : 'no'}, ${navigator.userAgent.slice(0, 120)}`); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } onMsg(m); };
  ws.onclose = () => { if (halted) return; $('#net').classList.remove('hide'); setTimeout(connect, Math.min(4000, 800 + retry++ * 400)); };
}
function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

function onMsg(m) {
  if (typeof PlayOnline !== 'undefined' && PlayOnline.msg(m)) return; // online play: mirror, sound, chat
  if (m.t === 'view') { if (m.lang) I18N.set(m.lang); if (m.me) setMe(m.me); render(m.screen, m.data || {}); }
  else if (m.t === 'me') setMe(m.me);
  else if (m.t === 'paused') $('#pause').classList.toggle('hide', !m.on);
  else if (m.t === 'notv') render('notv', {});
  else if (m.t === 'needroom' || m.t === 'noroom') { halted = true; $('#net').classList.add('hide'); $('#hdr').classList.add('hide'); render('room', { bad: m.t === 'noroom' ? room : '' }); }
  else if (m.t === 'who') { send({ t: 'hello', cid }); if (typeof PlayOnline !== 'undefined') PlayOnline.rejoinVoice(); }
  else if (m.t === 'mark') onMark(m);
}
function setMe(m) {
  me = m;
  const h = $('#hdr'); h.classList.remove('hide');
  document.documentElement.style.setProperty('--c', m.color);
  $('#hAv').innerHTML = myPic(); $('#hName').textContent = m.name;
  $('#hScore').textContent = fmt(m.score);
  $('#hRank').textContent = m.total > 1 ? `Rank ${m.rank} of ${m.total}` : 'Points';
  $('#hRole') && ($('#hRole').textContent = m.captain ? 'Captain' : 'Player');
  $('#hFlags').textContent = (m.flags || []).map(f => ({ double: '×2 Double', shield: '🛡️ Shield', frozen: '❄️ Frozen', second: '🍀 2nd chance' }[f])).join('  ');
}

// ---------------------------------------------------------------- rendering
const app = $('#app');
function html(h) { app.innerHTML = h; app.scrollTop = 0; }
function on(sel, ev, fn) { $$(sel).forEach(el => el.addEventListener(ev, fn)); }
// choice in a scrollable form: only a real tap counts (a scroll that starts on it does not)
function choose(el, fn) { if (el) el.addEventListener('click', e => { audio(); fn(e); }); }
// fast tap (fires on touch/pointer down, avoids click delay)
function tap(el, fn) {
  if (!el) return;
  let fired = false;
  el.addEventListener('pointerdown', e => { if (el.disabled) return; e.preventDefault(); fired = true; audio(); fn(e); });
  el.addEventListener('click', e => { if (fired) { fired = false; return; } if (!el.disabled) fn(e); });
}

const screens = {};
function render(screen, data) {
  cur = { screen, data };
  document.body.dataset.screen = screen;
  (screens[screen] || screens.watch)(data);
}

screens.connecting = () => html(`<div class="center"><img class="logoimg" src="/img/logo.webp" alt="Quiz Night"><div class="muted">Connecting to the TV…</div></div>`);
screens.notv = () => html(`<div class="center"><div class="big">${ICON('tv')}</div><h1>Waiting for the TV</h1><div class="muted">Open Quiz Night Live on the TV.</div></div>`);
// Home page of the web version (no room code yet): big logo, then 🏠 Local or 🌍 Online,
// then Host or Join. The TV app's own LAN server never shows this.
screens.room = data => {
  const kind = data.kind || sessionStorage.getItem('qnl_kind') || '';
  const step = data.bad ? 'join' : (data.step || 'home');
  const pick = (s, k) => () => { if (k) sessionStorage.setItem('qnl_kind', k); clearInterval(screens.room.timer); render('room', { step: s, kind: k || kind }); };
  const back = () => `<button class="btn ghost back" id="back">${ICON('back')}Back</button>`;
  if (step === 'home') {
    html(`<div class="home"><img class="logoimg homelogo" src="/img/logo.webp" alt="Quiz Night">
      <div class="homeq">How are you playing tonight?</div>
      <div class="modes">
        <button class="mode" id="mLocal"><span class="mi">${ICON('home')}</span><b>Local</b><span>Everyone together, looking at the same screen</span></button>
        <button class="mode" id="mOnline"><span class="mi">${ICON('globe')}</span><b>Online</b><span>Play with friends anywhere, each on their own device</span></button>
      </div>
      <a class="getapp" href="/app">${ICON('tv')}Get the Android TV app</a></div>`);
    choose($('#mLocal'), pick('local', 'local'));
    choose($('#mOnline'), pick('online', 'online'));
    return;
  }
  if (step === 'local' || step === 'online') {
    const local = step === 'local';
    html(`<div class="home"><img class="logoimg homelogo small" src="/img/logo.webp" alt="Quiz Night">
      <div class="homeq">${local ? 'Local game' : 'Online game'}</div>
      <div class="modes">
        <a class="mode" href="/tv/?mode=${step}"><span class="mi">${ICON('tv')}</span><b>${local ? 'Host a game' : 'Create a room'}</b><span>${local ? 'Use this screen as the TV: open this on the TV, laptop or a laptop plugged into the TV' : 'This screen becomes the show. You get a link to send to your friends'}</span></a>
        <button class="mode" id="mJoin"><span class="mi">${ICON('phone')}</span><b>${local ? 'Join a game' : 'Join a room'}</b><span>${local ? 'Use this phone as your buzzer. Type the code on the TV' : 'Got a code or want to find a public game? Join here'}</span></button>
      </div>${back()}</div>`);
    choose($('#mJoin'), pick('join', step));
    choose($('#back'), pick('home'));
    return;
  }
  // step 'join': type the code (online also lists public games)
  const online = kind !== 'local';
  html(`<div class="home"><img class="logoimg homelogo small" src="/img/logo.webp" alt="Quiz Night">
    <div class="homeq">Enter the room code</div><div class="muted">${online ? 'Your friend can see it on their screen, or open their invite link.' : 'It\'s on the TV screen, under the QR code.'}</div>
    ${data.bad ? `<div class="muted" style="color:#ff8095;opacity:1">No game found with code <b>${esc(data.bad)}</b>. Check the code and try again.</div>` : ''}
    <input class="name" id="rc" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-align:center;font-size:40px;letter-spacing:12px;text-transform:uppercase">
    <button class="btn gold" id="go">Join game</button>
    ${online ? `<h2 style="margin-top:14px">🌍 Open public games</h2><div id="pubrooms" class="pubrooms"><div class="muted">Looking…</div></div>` : ''}
    ${back()}</div>`);
  choose($('#back'), pick(online ? 'online' : 'local'));
  const inp = $('#rc'), go = code => {
    const c = (typeof code === 'string' ? code : inp.value).toUpperCase().replace(/[^A-Z]/g, '');
    if (c.length !== 4) { inp.focus(); return; }
    clearInterval(screens.room.timer);
    room = c; halted = false; retry = 0;
    const u = new URL(location.href); u.searchParams.set('room', c); history.replaceState(null, '', u);
    render('connecting', {}); connect();
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  tap($('#go'), go);
  const list = () => fetch('/rooms.json', { cache: 'no-store' }).then(r => r.json()).then(rs => {
    const box = $('#pubrooms'); if (!box) return;
    box.innerHTML = rs.length ? rs.map(r => `<button class="btn pubroom" data-code="${esc(r.code)}"><span>🎮 ${esc(r.host)}'s game</span><span class="pc">${r.players}/${r.max} players</span></button>`).join('')
      : '<div class="muted">No public games right now. Host one, or ask a friend for their link!</div>';
    $$('.pubroom').forEach(b => choose(b, () => go(b.dataset.code)));
  }).catch(() => { const box = $('#pubrooms'); if (box) box.innerHTML = '<div class="muted">Public games are not available here.</div>'; });
  clearInterval(screens.room.timer);
  if (online) { list(); screens.room.timer = setInterval(() => { if (cur.screen === 'room' && $('#pubrooms')) list(); else clearInterval(screens.room.timer); }, 4000); }
};
screens.busy = () => { html(`<div class="center"><div class="big">${ICON('clock')}</div><h1>A game is in progress</h1><div class="muted">You can join when the next game starts.</div><button class="btn ghost" id="retry">Try again</button></div>`); tap($('#retry'), () => send({ t: 'hello', cid })); };
screens.full = () => { html(`<div class="center"><div class="big">${ICON('users')}</div><h1>The game is full</h1><div class="muted">Ask someone to raise "Max players" in the TV settings.</div><button class="btn ghost" id="retry">Try again</button></div>`); tap($('#retry'), () => send({ t: 'hello', cid })); };

function profileForm(data, editing) {
  const taken = data.taken || [];
  if (!profile.color || taken.includes(profile.color)) profile.color = Object.keys(COLORS).find(c => !taken.includes(c)) || 'blue';
  const cats = Object.entries(data.cats || {});
  profile.favs = (profile.favs || []).filter(k => !cats.length || (data.cats || {})[k]).slice(0, 3);
  html(`<img class="logoimg" src="/img/logo.webp" alt="Quiz Night">
    <label class="lbl">Your name</label><input class="name" id="nm" maxlength="14" placeholder="Type your name" value="${esc(profile.name)}" autocomplete="off">
    <label class="lbl">Your picture</label>
    <div class="selfie"><div class="selfprev" id="sp">${profile.photo ? `<img src="${profile.photo}" alt="">` : esc(profile.avatar)}</div>
      <div class="selfbtns"><label class="btn gold" for="cam">Take a selfie</label><input type="file" id="cam" accept="image/*" capture="user" hidden>
      <button class="btn ghost ${profile.photo ? '' : 'hide'}" id="nophoto">Use an emoji instead</button></div></div>
    <label class="lbl">Or choose an avatar</label><div class="grid">${AVATARS.map(a => `<div class="opt ${a === profile.avatar && !profile.photo ? 'on' : ''}" data-a="${a}">${a}</div>`).join('')}</div>
    <label class="lbl">Colour</label><div class="colors">${Object.entries(COLORS).map(([k, v]) => `<div class="co ${k === profile.color ? 'on' : ''} ${taken.includes(k) ? 'taken' : ''}" data-c="${k}" style="background:${v}"></div>`).join('')}</div>
    <label class="lbl">Age group</label><div class="levels">${[1, 2, 3, 4].map(l => `<div class="lv ${+profile.level === l ? 'on' : ''}" data-l="${l}">${esc(data.levels[l])}</div>`).join('')}</div>
    ${cats.length ? `<label class="lbl" id="favlbl">Favourite topics <span id="favn"></span><div class="hint">Pick 3. You'll also get a random 4th topic each game.</div></label><div class="favs">${cats.map(([k, n]) => `<div class="fav ${profile.favs.includes(k) ? 'on' : ''}" data-k="${k}">${CAT_ICON[k] || '⭐'} ${esc(n)}</div>`).join('')}</div>` : ''}
    <button class="btn gold" id="go">${editing ? 'Save changes' : 'Join the game'}</button>
    ${editing ? '<button class="btn ghost" id="cancel">Cancel</button>' : ''}`);
  const paintPhoto = () => {
    $('#sp').innerHTML = profile.photo ? `<img src="${profile.photo}" alt="">` : esc(profile.avatar);
    $('#nophoto').classList.toggle('hide', !profile.photo);
    $$('.opt').forEach(o => o.classList.toggle('on', !profile.photo && o.dataset.a === profile.avatar));
  };
  // form choices react to a real tap (click), not a touch: scrolling over them must not change anything
  $$('.opt').forEach(el => choose(el, () => { profile.avatar = el.dataset.a; profile.photo = ''; paintPhoto(); beep(880, 0.04); }));
  $('#cam').addEventListener('click', () => { profile.name = $('#nm').value.trim().slice(0, 14); saveProfile(); diag('camera opened'); });
  $('#cam').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; if (!f) { diag('camera: no picture returned'); return; }
    $('#sp').innerHTML = '⏳';
    try {
      profile.photo = await squarePhoto(f, 192); beep(1200, 0.05, 'triangle'); vibe(30);
      saveProfile(); // keep it straight away, in case the phone reloads this page
      diag(`selfie ok: ${Math.round(profile.photo.length / 1024)} KB from ${f.type || '?'} ${Math.round(f.size / 1024)} KB`);
    } catch (err) { diag('selfie failed: ' + (err && err.message) + ' type=' + f.type); alert("Sorry, that picture didn't work. Try again!"); }
    e.target.value = ''; paintPhoto();
  });
  $('#nophoto').addEventListener('click', () => { profile.photo = ''; paintPhoto(); });
  $$('.co').forEach(el => choose(el, () => { if (el.classList.contains('taken')) return; profile.color = el.dataset.c; $$('.co').forEach(o => o.classList.toggle('on', o === el)); beep(700, 0.04); }));
  $$('.lv').forEach(el => choose(el, () => { profile.level = +el.dataset.l; $$('.lv').forEach(o => o.classList.toggle('on', o === el)); beep(600, 0.04); }));
  const paintFavs = () => {
    $$('.fav').forEach(o => o.classList.toggle('on', profile.favs.includes(o.dataset.k)));
    if ($('#favn')) $('#favn').textContent = `(${profile.favs.length}/3)`;
  };
  $$('.fav').forEach(el => choose(el, () => {
    const k = el.dataset.k;
    if (profile.favs.includes(k)) profile.favs = profile.favs.filter(x => x !== k);
    else { profile.favs.push(k); if (profile.favs.length > 3) profile.favs.shift(); } // a 4th tap replaces the oldest pick
    paintFavs(); beep(640 + profile.favs.length * 120, 0.04);
  }));
  paintFavs();
  const submit = () => {
    profile.name = $('#nm').value.trim().slice(0, 14);
    if (!profile.name) { $('#nm').focus(); $('#nm').style.borderColor = '#ff3b5c'; return; }
    if (cats.length && profile.favs.length < 3) { const l = $('#favlbl'); l.classList.add('need'); l.scrollIntoView({ behavior: 'smooth', block: 'center' }); beep(200, 0.2, 'sawtooth', 0.08); return; }
    saveProfile();
    diag(`sending ${editing ? 'profile' : 'join'} with photo: ${profile.photo ? Math.round(profile.photo.length / 1024) + ' KB' : 'none'}`);
    send(Object.assign({ t: editing ? 'profile' : 'join', cid }, profile));
    beep(880, 0.1, 'triangle'); vibe(30);
    if (!editing) html(`<div class="center"><div class="muted">Joining…</div></div>`);
  };
  $('#go').addEventListener('click', submit);
  $('#nm').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#nm').blur(); } });
  if (editing) $('#cancel').addEventListener('click', () => render('lobby', data));
}
screens.join = data => profileForm(data, false);

// Crop a camera photo to a small centred square JPEG (about 10-20 KB) so it travels to the TV quickly.
// Uses a file input with capture="user" because live camera access needs HTTPS, which a home TV can't offer.
function squarePhoto(file, size) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      const c = cv.getContext('2d');
      c.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2.4, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
const myPic = () => profile.photo ? `<img class="pic" src="${profile.photo}" alt="">` : esc(me ? me.avatar : profile.avatar);

screens.lobby = data => {
  // a selfie saved on this phone but not yet on the TV (e.g. the page reloaded after the camera) is sent automatically
  if (profile.photo && !data.hasPhoto && !window._photoSent) { window._photoSent = true; diag('re-sending saved selfie'); send(Object.assign({ t: 'profile', cid }, profile, { name: profile.name || (me && me.name) })); }
  html(`<div class="center"><div class="bigav pop">${myPic()}</div><h1>You're in, ${esc(me ? me.name : '')}</h1>
    <div class="muted">${data.captain ? "You're the <b>Captain</b>. Start the game once everyone has joined." : 'Waiting for the Captain to start the game.'}</div>
    <div class="plist">${data.players.map(p => `<span style="--pc:${p.color}">${p.avatar} ${esc(p.name)}</span>`).join('')}</div></div>
    ${data.captain ? `<button class="btn gold" id="start">Start game · ${data.players.length} player${data.players.length > 1 ? 's' : ''}</button>` : ''}
    <div class="row"><button class="btn ghost" id="edit">Edit profile</button><button class="btn ghost" id="leave">Leave</button></div>`);
  if (data.captain) tap($('#start'), () => { send({ t: 'start' }); vibe(40); });
  $('#edit').addEventListener('click', () => profileForm(data, true));
  $('#leave').addEventListener('click', () => { if (confirm('Leave the game?')) send({ t: 'leave' }); });
};

screens.watch = d => html(`<div class="center"><div class="big pop">${esc(d.icon || '📺')}</div><h1>${esc(d.title || 'Watch the TV!')}</h1><div class="muted">${esc(d.text || '')}</div></div>`);

function choicesView(d, onPick, header = '') {
  const removed = d.removed || [];
  html(`${header}${d.emoji ? `<div class="qemoji">${d.emoji}</div>` : ''}${d.q ? `<div class="qsmall">${esc(d.q)}</div>` : ''}${d.note ? `<div class="note pop">${esc(d.note)}</div>` : ''}
    <div class="choices">${d.options.map((o, i) => `<button class="choice" data-i="${i}" ${removed.includes(i) ? 'disabled' : ''}><span class="l">${LETTERS[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>`);
  $$('.choice').forEach(b => tap(b, () => onPick(+b.dataset.i, b)));
}
screens.choices = d => {
  let sent = false;
  choicesView(d, (i, b) => {
    if (sent) return; sent = true;
    b.classList.add('sel'); vibe(25); beep(740, 0.06);
    $$('.choice').forEach(x => { if (x !== b) x.disabled = true; });
    send({ t: 'answer', i });
  }, d.label ? `<h2 style="text-align:center">${esc(d.label)}</h2>` : '');
};
screens.vote = d => {
  let sent = false;
  choicesView(d, (i, b) => { if (sent) return; sent = true; b.classList.add('sel'); vibe(25); beep(740, 0.06); send({ t: 'vote', i }); }, `<h2 style="text-align:center">Help ${esc(d.who)}! What's the answer?</h2>`);
};
screens.locked = d => html(`<div class="center"><div class="big pop" style="font-size:110px;color:var(--gold)">${esc(d.letter)}</div><h1>${esc(d.text)}</h1><div class="muted">Answer locked in. Watch the TV.</div></div>`);

screens.buzz = d => {
  if (d.state === 'open') {
    html(`<div class="buzzer"><button class="buzzbtn" id="bz">BUZZ!</button></div><div class="muted" style="text-align:center">Tap when you know the answer!</div>`);
    let done = false;
    tap($('#bz'), () => {
      if (done) return; done = true;
      send({ t: 'buzz' }); buzzSound(); vibe([60, 30, 60]);
      const b = $('#bz'); b.classList.add('hit'); b.textContent = 'BUZZED!';
    });
  } else {
    html(`<div class="buzzer"><button class="buzzbtn off" disabled>${d.who ? esc(d.who) + '<br>is answering' : 'Wait…'}</button></div>`);
  }
};

screens.tf = d => {
  html(`${d.q ? `<div class="qsmall">${esc(d.q)}</div>` : ''}<div class="tfbtns"><button class="t" id="t">TRUE ✓</button><button class="f" id="f">FALSE ✗</button></div>`);
  let sent = false;
  const go = v => { if (sent) return; sent = true; vibe(25); beep(v ? 880 : 330, 0.07); send({ t: 'tf', v }); };
  tap($('#t'), () => go(true)); tap($('#f'), () => go(false));
};

screens.number = d => {
  let val = '';
  html(`${d.q ? `<div class="qsmall">${esc(d.q)}</div>` : ''}<div class="numdisp" id="nd">&nbsp;</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del">⌫</button><button data-k="0">0</button><button data-k="ok" style="background:linear-gradient(180deg,#ffd34d,#ff9f1c);color:#3a1d00">OK</button></div>`);
  const paint = () => { $('#nd').innerHTML = val ? `${fmt(+val)} <span class="u">${esc(d.unit || '')}</span>` : '&nbsp;'; };
  $$('.keypad button').forEach(b => tap(b, () => {
    const k = b.dataset.k; vibe(10); beep(500 + (+k || 0) * 30, 0.03);
    if (k === 'del') val = val.slice(0, -1);
    else if (k === 'ok') { if (!val) return; send({ t: 'num', v: +val }); vibe(40); }
    else if (val.length < 9) val = (val === '0' ? '' : val) + k;
    paint();
  }));
};

screens.order = d => {
  const seq = [];
  html(`${d.q ? `<div class="qsmall">${esc(d.q)}</div>` : ''}<div class="muted" style="text-align:center">Tap them in order: first to last</div>
    <div class="olist ${d.big ? 'big' : ''}">${d.items.map((t, i) => `<div class="oitem" data-i="${i}"><span class="k"></span><span>${esc(t)}</span></div>`).join('')}</div>
    <div class="row"><button class="btn ghost" id="reset">Reset</button><button class="btn gold" id="ok" disabled>Lock in</button></div>`);
  const paint = () => {
    $$('.oitem').forEach(el => { const pos = seq.indexOf(+el.dataset.i); el.classList.toggle('on', pos >= 0); el.querySelector('.k').textContent = pos >= 0 ? pos + 1 : ''; });
    $('#ok').disabled = seq.length !== d.items.length;
  };
  $$('.oitem').forEach(el => tap(el, () => { const i = +el.dataset.i; if (seq.includes(i)) return; seq.push(i); vibe(15); beep(500 + seq.length * 120, 0.05); paint(); }));
  tap($('#reset'), () => { seq.length = 0; paint(); });
  tap($('#ok'), () => { if (seq.length === d.items.length) { send({ t: 'order', seq }); vibe(40); } });
};

screens.reflex = d => {
  if (d.state === 'wait') {
    html(`<div class="reflex wait" id="rx">WAIT…<small>Tap when the screen turns GREEN</small></div>`);
    tap($('#rx'), () => { send({ t: 'tap', early: true }); vibe(200); beep(150, 0.3, 'sawtooth'); });
  } else if (d.state === 'go') {
    const t0 = performance.now(); let sent = false;
    html(`<div class="reflex go" id="rx">TAP!</div>`);
    vibe(50);
    tap($('#rx'), () => { if (sent) return; sent = true; const ms = Math.round(performance.now() - t0); send({ t: 'tap', ms }); buzzSound(); $('#rx').innerHTML = `${(ms / 1000).toFixed(3)}s`; });
  } else if (d.state === 'early') html(`<div class="reflex early">😬 Too early!<small>−50 points. Wait for green next time!</small></div>`);
  else html(`<div class="reflex done">⚡ ${(d.ms / 1000).toFixed(3)}s<small>Watch the TV…</small></div>`);
};

// Simon Says: four big colour pads
const SIMON_PADS = { red: '#ff3b5c', blue: '#3d8bff', green: '#2fd27a', yellow: '#ffd60a' };
screens.simon = d => {
  html(`<h2 style="text-align:center">Only if Simon says</h2><div class="simonpads">${Object.entries(SIMON_PADS).map(([k, v]) => `<button data-c="${k}" style="--sc:${v}"></button>`).join('')}</div>`);
  let sent = false;
  $$('.simonpads button').forEach(b => tap(b, () => {
    if (sent) return; sent = true;
    send({ t: 'simon', c: b.dataset.c, r: d.r }); vibe(30); beep({ red: 440, blue: 554, green: 659, yellow: 784 }[b.dataset.c], 0.12, 'triangle');
    $$('.simonpads button').forEach(x => x.classList.toggle('dim', x !== b)); b.classList.add('hit');
  }));
};

// Spot the Difference / Odd One Out: a grid of pictures to tap
screens.grid = d => {
  html(`<div class="qsmall">${esc(d.prompt)}</div><div class="pgrid" style="grid-template-columns:repeat(${d.cols},1fr)">${d.cells.map((e, i) => `<button data-i="${i}">${esc(e)}</button>`).join('')}</div>
    ${d.mode === 'spot' ? '<div class="muted" style="text-align:center">Tap the pictures that are different on the TV</div>' : ''}`);
  let done = false;
  $$('.pgrid button').forEach(b => tap(b, () => {
    if (done || b.disabled || b.classList.contains('ok')) return;
    if (d.mode === 'odd') { done = true; $$('.pgrid button').forEach(x => { x.disabled = x !== b; }); }
    b.classList.add('wait'); send({ t: 'cell', i: +b.dataset.i, r: d.r }); vibe(15); beep(900, 0.04);
  }));
};
function onMark(m) {
  if (!cur || cur.screen !== 'grid' || cur.data.r !== m.r) return;
  const b = $(`.pgrid button[data-i="${m.i}"]`); if (!b) return;
  b.classList.remove('wait');
  if (m.ok) { b.classList.add('ok'); vibe(30); beep(1320, 0.08, 'triangle'); }
  else { b.classList.add('bad'); vibe(150); beep(180, 0.2, 'sawtooth', 0.08); setTimeout(() => b.classList.remove('bad'), 700); }
  if (m.locked) $$('.pgrid button').forEach(x => { x.disabled = true; });
}

// Tap Frenzy: count taps for a few seconds, report progress so the TV can show the race live
screens.mash = d => {
  if (d.state !== 'go') { html(`<div class="center"><div class="big pop">👆</div><h1>Get ready…</h1><div class="muted">Tap the big button as fast as you can when it says GO!</div></div>`); return; }
  let n = 0; const end = performance.now() + d.ms;
  html(`<button class="mashbtn" id="mb">TAP!<b id="mn">0</b></button>`);
  tap($('#mb'), () => { if (performance.now() > end) return; n++; $('#mn').textContent = n; vibe(6); beep(320 + (n % 12) * 40, 0.025, 'square', 0.05); });
  const iv = setInterval(() => {
    const over = performance.now() > end;
    send({ t: over ? 'mash' : 'mashp', n, r: d.r });
    if (over) { clearInterval(iv); const b = $('#mb'); if (b) { b.disabled = true; b.innerHTML = `⏱ Time!<b>${n}</b>`; } }
  }, 250);
};

// Hot Potato: the player holding the bomb gets a PASS button
screens.potato = d => {
  if (d.hold) {
    html(`<div class="potato"><div class="bomb">💣</div><h1>YOU'VE GOT THE BOMB!</h1><button class="btn red passbtn" id="pass">PASS IT</button></div>`);
    vibe([90, 40, 90]); beep(220, 0.15, 'sawtooth', 0.08);
    const btn = $('#pass');
    tap(btn, () => {
      if (btn.disabled) return;
      send({ t: 'pass', r: d.r }); btn.disabled = true; btn.textContent = 'Passing…'; vibe(20); beep(880, 0.06);
      // if the TV never got it (Wi-Fi hiccup), let them tap again instead of getting stuck
      setTimeout(() => { if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = 'TAP AGAIN! 🔥'; } }, 1200);
    });
  } else html(`<div class="center"><div class="big">💣</div><h1>${esc(d.who)} has the bomb!</h1><div class="muted">Fingers crossed it doesn't come to you…</div></div>`);
};

// Stop the Clock: a running clock that hides itself after a moment
screens.clock = d => {
  if (d.state !== 'go') { html(`<div class="center"><div class="big pop">⏱️</div><h1>Stop at ${(+d.target).toFixed(2)} s</h1><div class="muted">The clock will vanish. Count in your head!</div></div>`); return; }
  const t0 = performance.now(); let done = false;
  html(`<div class="clockpad"><div class="muted">Target: ${(+d.target).toFixed(2)} seconds</div><div class="clk" id="ck">0.00</div><button class="stopbtn" id="st">STOP</button></div>`);
  const iv = setInterval(() => { const s = (performance.now() - t0) / 1000; const c = $('#ck'); if (!c) return clearInterval(iv); c.textContent = s < d.show ? s.toFixed(2) : '?.??'; }, 30);
  tap($('#st'), () => {
    if (done) return; done = true; clearInterval(iv);
    const ms = Math.round(performance.now() - t0);
    send({ t: 'clock', ms, r: d.r }); vibe(40); beep(1000, 0.08, 'triangle');
    $('#ck').textContent = (ms / 1000).toFixed(2); $('#st').disabled = true;
  });
};

// Higher or Lower
screens.hilo = d => {
  html(`<div class="hilo"><div class="pcard ${d.red ? 'red' : ''}">${esc(d.card)}</div><button class="hi" id="hi">⬆ HIGHER</button><button class="lo" id="lo">⬇ LOWER</button></div>`);
  let sent = false;
  const go = v => { if (sent) return; sent = true; send({ t: 'hilo', v, r: d.r }); vibe(25); beep(v === 'hi' ? 880 : 330, 0.07); $('#' + v).classList.add('sel'); $$('.hilo button').forEach(b => { if (b.id !== v) b.disabled = true; }); };
  tap($('#hi'), () => go('hi')); tap($('#lo'), () => go('lo'));
};

// Colour Clash: four colour buttons (shuffled every turn)
screens.clash = d => {
  html(`<h2 style="text-align:center">${d.rule === 'word' ? 'Tap what the word SAYS' : 'Tap the INK colour'}</h2><div class="clashbtns">${d.opts.map(o => `<button style="background:${o.c}" data-n="${o.n}">${o.n}</button>`).join('')}</div>`);
  let sent = false;
  $$('.clashbtns button').forEach(b => tap(b, () => {
    if (sent) return; sent = true; send({ t: 'clash', n: b.dataset.n, r: d.r }); vibe(25); beep(740, 0.05);
    b.classList.add('sel'); $$('.clashbtns button').forEach(x => { if (x !== b) x.disabled = true; });
  }));
};

// Balloon Pump: PUMP grows your balloon, BANK keeps the points (the TV decides when it pops)
screens.balloon = d => {
  if (d.state !== 'go') { html(`<div class="center"><div class="big pop">🎈</div><h1>Balloon Pump</h1><div class="muted">Pump for points, bank before it pops!</div></div>`); return; }
  let n = 0, done = false;
  html(`<div class="balloonpad"><div class="bal" id="bal">🎈</div><div class="bpts" id="bp">0 points</div>
    <button class="btn pumpbtn" id="pump">PUMP</button><button class="btn gold bankbtn" id="bank">BANK</button></div>`);
  tap($('#pump'), () => {
    if (done) return; n++;
    send({ t: 'pump', r: d.r }); vibe(15); beep(300 + n * 25, 0.05, 'triangle', 0.1);
    $('#bal').style.transform = `scale(${0.7 + n * 0.08})`; $('#bp').textContent = `${n * 10} points`;
  });
  tap($('#bank'), () => { if (done) return; done = true; send({ t: 'bank', r: d.r }); vibe([30, 30, 60]); beep(988, 0.1); });
};

screens.spin = () => {
  const lines = ['Feeling lucky?', 'Big money, no bankrupt!', 'Go on, give it a whack!', 'Fortune favours the brave!', 'Come on, jackpot!', 'No pressure… 😬'];
  const bulbs = Array.from({ length: 20 }, (_, i) => `<i style="--a:${i * 18}deg;--d:${(i % 2) * 0.35}s"></i>`).join('');
  html(`<div class="spinwrap"><h1>Your turn to spin</h1><div class="muted" id="spinmsg">${lines[Math.floor(Math.random() * lines.length)]}</div>
    <div class="bigspin" id="spinbtn"><div class="bulbs">${bulbs}</div><div class="face"><span class="w" id="w">🎡</span><b>SPIN!</b></div></div>
    <div class="muted" id="spinhint">Tap the big button</div></div>`);
  let done = false;
  const btn = $('#spinbtn');
  tap(btn, () => {
    if (done) return; done = true; audio();
    const power = 0.45 + Math.random() * 0.55;
    send({ t: 'spin', power });
    vibe([40, 40, 40, 40, 80]);
    btn.classList.add('go'); $('#spinhint').textContent = '👀 Watch the TV!';
    $('#w').style.transform = `rotate(${1080 + power * 1440}deg)`;
    $('#spinmsg').textContent = ['Round and round it goes…', 'Here we go!', 'Spinning!'][Math.floor(Math.random() * 3)];
    beep(523, 0.08, 'triangle', 0.15); setTimeout(() => beep(659, 0.08, 'triangle', 0.15), 90); setTimeout(() => beep(784, 0.14, 'triangle', 0.15), 180);
    for (let i = 0; i < 14; i++) setTimeout(() => beep(1300 - i * 40, 0.02, 'triangle', 0.07), 300 + i * (50 + i * 22));
    const burst = ['⭐', '💰', '✨', '🎉', '💥', '🍀'];
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('span'); s.className = 'spark'; s.textContent = burst[i % burst.length];
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 140;
      s.style.setProperty('--x', Math.cos(a) * d + 'px'); s.style.setProperty('--y', Math.sin(a) * d + 'px');
      btn.appendChild(s); setTimeout(() => s.remove(), 1300);
    }
  });
};

screens.pick = d => {
  html(`<h1 style="text-align:center">${esc(d.title)}</h1><div class="pickgrid">${d.options.map(o => `<button data-id="${esc(o.id)}" style="--pc:${o.color}"><span class="a">${o.avatar}</span>${esc(o.name)}</button>`).join('')}</div>`);
  let sent = false;
  $$('.pickgrid button').forEach(b => tap(b, () => { if (sent) return; sent = true; send({ t: 'pick', id: b.dataset.id }); vibe(40); b.style.background = 'rgba(255,255,255,.35)'; }));
};

screens.wager = d => {
  const step = d.max > 2000 ? 50 : 10;
  html(`<div class="center" style="flex:0"><div class="big">💰</div><h1>Place your bet</h1><div class="muted">Category: <b>${esc(d.cat)}</b><br>You have ${fmt(d.score)} points. You can bet up to ${fmt(d.max)}.</div></div>
    <div class="wager" id="wv">0</div><input type="range" id="wr" min="0" max="${d.max}" step="${step}" value="0">
    <div class="quick"><button class="btn ghost" data-f="0">0</button><button class="btn ghost" data-f=".25">¼</button><button class="btn ghost" data-f=".5">½</button><button class="btn ghost" data-f="1">ALL</button></div>
    <button class="btn gold" id="lock">Lock in my bet</button>`);
  const r = $('#wr'), paint = () => $('#wv').textContent = fmt(+r.value);
  r.addEventListener('input', () => { paint(); vibe(5); });
  $$('.quick button').forEach(b => tap(b, () => { r.value = Math.round(d.max * +b.dataset.f / step) * step; if (b.dataset.f === '1') r.value = d.max; paint(); beep(600, 0.04); }));
  tap($('#lock'), () => { send({ t: 'wager', v: +r.value }); vibe(40); });
};

screens.hotseat = d => {
  let sel = null;
  const removed = d.removed || [];
  html(`<div class="hsval">💺 For ${fmt(d.value)} points${d.banked ? ` · You have ${fmt(d.banked)}` : ''}</div>
    ${d.q ? `<div class="qsmall">${esc(d.q)}</div>` : ''}${d.note ? `<div class="note pop">${esc(d.note)}</div>` : ''}
    <div class="choices">${d.options.map((o, i) => `<button class="choice" data-i="${i}" ${removed.includes(i) ? 'disabled' : ''}><span class="l">${LETTERS[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>
    <button class="btn gold hide" id="lockin">Lock it in</button>
    ${d.lifelines.fifty || d.lifelines.family || d.lifelines.swap ? `<div class="lifes"><button data-k="fifty" ${d.lifelines.fifty ? '' : 'disabled'}>50:50</button><button data-k="family" ${d.lifelines.family ? '' : 'disabled'}>👪 Ask family</button><button data-k="swap" ${d.lifelines.swap ? '' : 'disabled'}>🔄 Swap</button></div>` : ""}
    ${d.canWalk ? `<button class="btn ghost" id="walk">Walk away with ${fmt(d.banked)}</button>` : ''}`);
  $$('.choice').forEach(b => tap(b, () => {
    sel = +b.dataset.i; $$('.choice').forEach(x => x.classList.toggle('sel', x === b));
    $('#lockin').classList.remove('hide'); vibe(15); beep(700, 0.05);
  }));
  tap($('#lockin'), () => { if (sel == null) return; send({ t: 'answer', i: sel }); vibe(60); $('#lockin').disabled = true; });
  $$('.lifes button').forEach(b => tap(b, () => { if (b.disabled) return; b.disabled = true; send({ t: 'lifeline', k: b.dataset.k }); vibe(30); }));
  if (d.canWalk) $('#walk').addEventListener('click', () => { if (confirm(`Walk away with ${fmt(d.banked)} points?`)) send({ t: 'walk' }); });
};

screens.result = d => {
  const cls = d.ok === true ? 'ok' : d.ok === false ? 'bad' : '';
  html(`<div class="result ${cls} pop"><div class="mark">${d.ok === true ? ICON('check') : d.ok === false ? ICON('x') : ICON('info')}</div><h1>${esc(d.text)}</h1>
    ${d.points ? `<div class="pts" style="color:${d.points > 0 ? '#7dffb4' : '#ff8095'}">${d.points > 0 ? '+' : ''}${fmt(d.points)}</div>` : ''}
    ${d.sub ? `<div class="muted">${esc(d.sub)}</div>` : ''}</div>`);
  if (d.ok === true) { vibe([40, 40, 80]); beep(880, 0.08, 'triangle'); setTimeout(() => beep(1175, 0.15, 'triangle'), 90); }
  else if (d.ok === false) { vibe(250); beep(160, 0.3, 'sawtooth', 0.08); }
};

screens.final = d => {
  const medal = ['🏆', '🥈', '🥉'][d.rank - 1] || '🎖️';
  html(`<div class="result ${d.winner ? 'ok' : ''} pop"><div class="big" style="font-size:120px">${medal}</div><h1>${d.winner ? 'You win!' : `You finished #${d.rank}`}</h1><div class="pts" style="color:var(--gold)">${fmt(d.score)} pts</div><div class="muted">Thanks for playing!</div></div>
    ${me && me.captain ? '<button class="btn gold" id="again">Play again</button>' : '<div class="muted" style="text-align:center">The Captain can start a new game.</div>'}`);
  if (d.winner) vibe([100, 50, 100, 50, 300]);
  if ($('#again')) tap($('#again'), () => send({ t: 'again' }));
};

render('connecting', {});
connect();
document.addEventListener('visibilitychange', () => { if (!document.hidden && (!ws || ws.readyState > 1)) connect(); });
