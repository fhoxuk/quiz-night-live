'use strict';
/* Quiz Night Live - ONLINE play (web version only; the Android TV app never turns this on).
 *
 * When this screen is in a room on the web relay (Net.room) the host can switch the lobby between
 *   🏠 Local  - everyone is in the same room as this screen: exactly the classic game.
 *   🌍 Online - players are somewhere else: every phone/laptop gets a live MIRROR of this screen
 *               (plus its music, sound effects and host voice), a chat, and the room can be Public
 *               so strangers can find it in the list of open games.
 * The game itself is untouched: this file only watches the stage and forwards it.
 */
const Online = (() => {
  const st = Object.assign({ on: false, pub: false }, JSON.parse(localStorage.getItem('qnl_online') || '{}'));
  const save = () => { try { localStorage.setItem('qnl_online', JSON.stringify(st)); } catch (e) { } };
  // the home page opens /tv/?mode=local or /tv/?mode=online
  const urlMode = new URLSearchParams(location.search).get('mode');
  if (urlMode === 'local' || urlMode === 'online') { st.on = urlMode === 'online'; save(); }
  const active = () => !!Net.room && st.on;

  // ------------------------------------------------------------ lobby
  function inviteUrl() { return `${location.protocol}//${location.host}/?room=${Net.room}`; }
  function setOn(v) { st.on = v; save(); broadcastMode(); meta(true); if (v) pushAll(); if (G.phase === 'lobby') renderLobby(); hostPanel(); }
  function setPub(v) { st.pub = v; save(); meta(true); if (G.phase === 'lobby') renderLobby(); }
  // 📤 share the invite link: the device's share sheet (WhatsApp, Messages, email…) where there is one, else copy it
  function shareLink() {
    const u = inviteUrl();
    const copy = () => {
      const ok = () => { toast('🔗 Invite link copied! Paste it to your friends.', 4000); Sound.sfx('click'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, () => toast(u, 8000));
      else toast(u, 8000);
    };
    if (navigator.share) navigator.share({ title: 'Quiz Night Live', text: `Join my Quiz Night game! Room code ${Net.room}`, url: u }).catch(e => { if (e && e.name !== 'AbortError') copy(); });
    else copy();
  }
  // 🏠 leave this room and go back to the home page
  function leaveRoom() {
    try { sessionStorage.removeItem('qnl_room'); localStorage.removeItem('qnl_roster'); } catch (e) { }
    if (hp.frame) { try { hp.frame.contentWindow.send({ t: 'leave' }); } catch (e) { } }
    Net.send('*', { t: 'online', on: false });   // players' phones drop the TV copy and voice chat
    Net.send('*', { t: 'view', screen: 'watch', data: { icon: '👋', title: 'The host closed this room', text: 'Thanks for playing Quiz Night! Ask the host for a new link to play again.' } });
    Voice.stop(); Sound.stopMusic(0.2);
    setTimeout(() => { location.href = '/'; }, 150);
  }
  // extra lobby buttons (only on the web)
  function lobbyButtons() {
    if (!Net.room) return '';
    return `<div class="btn focusable" id="bMode" data-key="mode">${st.on ? ICON('globe') + '<span>Online game</span>' : ICON('home') + '<span>Local game</span>'}</div>` +
      (st.on ? `<div class="btn focusable" id="bPub" data-key="pub">${st.pub ? ICON('unlock') + '<span>Public</span>' : ICON('lock') + '<span>Private</span>'}</div>` : '') +
      `<div class="btn focusable" id="bLink" data-key="link">${ICON('share')}<span>Share link</span></div>`;
  }
  function bindLobby() {
    bind('#bMode', () => setOn(!st.on));
    bind('#bPub', () => setPub(!st.pub));
    bind('#bLink', shareLink);
  }
  function joinCard(j) {
    return `<div class="joincard online"><h2>Invite your friends</h2><canvas id="qr"></canvas>
      <div class="hint">Send the link, or go to <b>${esc(j.host)}</b></div><div class="url roomcode">${esc(j.room)}</div></div>`;
  }

  // tell the relay whether to list this room in the public games list
  let lastMeta = '';
  function meta(force) {
    if (!Net.room) return;
    const host = (players[0] && players[0].name ? players[0].name : 'Quiz Night').replace(/\|/g, ' ');
    const m = `${st.on && st.pub ? 1 : 0}|${G.phase === 'lobby' ? 1 : 0}|${players.length}|${S.maxPlayers}|${host}`;
    if (m === lastMeta && !force) return;
    lastMeta = m;
    if (Net.ws && Net.ws.readyState === 1) Net.ws.send('_srv\n' + m); else lastMeta = '';
  }
  setInterval(meta, 2000);

  function broadcastMode() { Net.send('*', { t: 'online', on: active() }); }

  // a phone said hello: tell it the mode, and if online give it the current picture
  function hello(connId) {
    Net.send(connId, { t: 'online', on: active() });
    if (active()) {
      pushAll(connId);
      Net.send(connId, { t: 'snd', k: 'sound', f: 'setVolumes', a: [S.music / 10, S.sfx / 10] });   // the host's volume settings
    }
  }

  // ------------------------------------------------------------ the host plays too
  // Online: whoever created the room gets their own buzzer docked beside the show: the normal phone
  // page in a frame, minus the TV copy and the sound (this screen already has both), plus the open mic.
  const embedded = new Set();                                     // conn ids of buzzers docked in a host screen
  const viewers = () => [...conns.keys()].filter(id => !embedded.has(id));
  const hp = { el: null, frame: null, room: null, shown: st.hostPanel !== false };
  function hostPanel() {
    if (!active() && hp.el && G.phase === 'lobby') {
      // switched to Local: the docked buzzer leaves the game (players use their phones in Local)
      try { hp.frame.contentWindow.send({ t: 'leave' }); } catch (e) { }
      const el = hp.el; hp.el = hp.frame = hp.room = null; setTimeout(() => el.remove(), 300);
    }
    if (!active() || G.phase === 'boot') { if (hp.el) hp.el.classList.add('hide'); setInset(); return; }
    if (!hp.el) {
      hp.el = document.createElement('div');
      hp.el.id = 'hostpanel';
      hp.el.innerHTML = `<div class="hphead"><b>${ICON('phone')}Your buzzer</b><button id="hpToggle"></button></div><iframe title="Your buzzer" allow="microphone; autoplay"></iframe>`;
      document.body.appendChild(hp.el);
      hp.frame = hp.el.querySelector('iframe');
      hp.el.querySelector('#hpToggle').addEventListener('click', e => { e.stopPropagation(); hp.shown = !hp.shown; st.hostPanel = hp.shown; save(); hostPanel(); });
    }
    if (hp.room !== Net.room) { hp.room = Net.room; hp.frame.src = `/?room=${Net.room}&embed=1`; }
    hp.el.classList.remove('hide');
    hp.el.classList.toggle('closed', !hp.shown);
    hp.el.querySelector('#hpToggle').innerHTML = hp.shown ? 'Hide' + ICON('x') : ICON('phone') + 'My buzzer';
    setInset();
  }
  function setInset() {
    const open = !!(hp.el && !hp.el.classList.contains('hide') && hp.shown);
    const portrait = innerHeight > innerWidth;
    const ins = { r: open && !portrait ? hp.el.offsetWidth : 0, b: open && portrait ? hp.el.offsetHeight : 0 };
    document.documentElement.classList.toggle('hostpanel', open);
    const old = window.QNL_INSET || {};
    if (old.r !== ins.r || old.b !== ins.b) { window.QNL_INSET = ins; fit(); }
  }
  setInterval(hostPanel, 1000);
  addEventListener('resize', () => setTimeout(setInset, 50));

  // ------------------------------------------------------------ mirror
  const stage = () => document.getElementById('stage');
  const imgIds = new Map(); let imgSeq = 0;           // data: URL (selfies) -> short id, each sent once
  const canvasSent = new WeakMap();                     // canvas element -> last data URL sent
  let lastHtml = '', lastCls = '';

  function snapshot() {
    const parts = [];
    for (const el of stage().children) if (el.id !== 'bg' && el.id !== 'fx') parts.push(el.outerHTML);
    const fresh = [];
    const html = parts.join('').replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, src => {
      let id = imgIds.get(src);
      if (!id) { id = 'qimg' + (++imgSeq); imgIds.set(src, id); fresh.push([id, src]); }
      return 'qimg:' + id;
    });
    return { html, fresh };
  }
  function canvases(force, to) {
    stage().querySelectorAll('canvas[id]').forEach(cv => {
      if (cv.id === 'fx' || !cv.width) return;
      let src; try { src = cv.toDataURL('image/png'); } catch (e) { return; }
      if (!force && canvasSent.get(cv) === src) return;
      canvasSent.set(cv, src);
      Net.send(to || viewers(), { t: 'mcanvas', id: cv.id, src });
    });
  }
  function tick() {
    if (!active()) return;
    voiceMarks(); // the scoreboard is redrawn often: keep the 🎧 / talking marks on it
    const { html, fresh } = snapshot();
    fresh.forEach(([id, src]) => Net.send(viewers(), { t: 'mimg', id, src }));
    const cls = stage().className + '|' + document.documentElement.className;
    if (html !== lastHtml || cls !== lastCls) { lastHtml = html; lastCls = cls; Net.send(viewers(), { t: 'mirror', html, cls }); }
    canvases(false);
  }
  // full picture for one viewer (or everyone)
  function pushAll(to) {
    const { html } = snapshot();
    imgIds.forEach((id, src) => Net.send(to || viewers(), { t: 'mimg', id, src }));
    lastHtml = html; lastCls = stage().className + '|' + document.documentElement.className;
    Net.send(to || viewers(), { t: 'mirror', html, cls: lastCls });
    canvases(true, to);
  }
  setInterval(tick, 200);

  // music, sound effects and the host's voice play on every device too
  function relay(obj, name, kind) {
    const orig = obj[name];
    if (typeof orig !== 'function') return;
    obj[name] = function (...a) {
      if (active() && (kind !== 'voice' || Voice.enabled)) {
        if (name === 'say' && !Voice.natural) a = [a[0], Object.assign({}, a[1], { offline: true })];   // the host turned the online voice off: for everyone
        try { Net.send(viewers(), { t: 'snd', k: kind, f: name, a: JSON.parse(JSON.stringify(a)) }); } catch (e) { }
      }
      // while people are talking in voice chat this screen plays no music and quieter effects
      if (name === 'setVolumes' && voiceQuiet) return orig.call(this, 0, (a[1] || 0) * VOICE_SFX);
      return orig.apply(this, a);
    };
  }
  const VOICE_SFX = 0.4;
  let voiceQuiet = false;
  function setVoiceQuiet(v) {
    if (v === voiceQuiet) return;
    voiceQuiet = v;
    Sound.setVolumes(S.music / 10, S.sfx / 10);   // re-applied through the wrapper above
  }
  // not 'duck': every device dips its own music for its own voice, as no two voices end a sentence at the same moment
  ['sfx', 'sting', 'playMusic', 'playMelody', 'stopMusic', 'hush', 'setVolumes'].forEach(n => relay(Sound, n, 'sound'));
  ['say', 'stop'].forEach(n => relay(Voice, n, 'voice'));

  // ------------------------------------------------------------ open mic (voice chat)
  // Phones talk to each other directly (WebRTC). This screen only introduces them: it keeps the list
  // of players in voice, passes their connection messages along, and lights up whoever is talking.
  const inVoice = new Map();   // player -> conn id they joined voice with
  const talking = new Set();
  let lastRoster = '';
  function voiceRoster() {
    for (const [p, c] of inVoice) if (!players.includes(p) || p.conn !== c) { inVoice.delete(p); talking.delete(p); }
    if (!active()) { inVoice.clear(); talking.clear(); }
    setVoiceQuiet(inVoice.size > 0);
    const peers = [...inVoice].map(([p, c]) => ({ id: c, name: p.name }));
    const key = JSON.stringify(peers) + '|' + players.map(p => p.conn).join(',');
    if (key === lastRoster) return;
    lastRoster = key;
    for (const [, c] of inVoice) Net.send(c, { t: 'voicepeers', you: c, peers });
    Net.send(players.filter(o => o.conn).map(o => o.conn), { t: 'voicecount', n: inVoice.size });
  }
  setInterval(voiceRoster, 1000);
  function voiceMarks() {
    players.forEach((p, i) => {
      // leaderboard chip during the game, player card in the lobby
      [chipOf(p), G.phase === 'lobby' ? document.querySelector(`.lobby .slot[data-key="p${i}"]`) : null].forEach(c => {
        if (!c) return;
        c.classList.toggle('invoice', inVoice.has(p));
        c.classList.toggle('talking', talking.has(p));
      });
    });
  }
  // messages from phones about voice; returns true when handled
  function phoneMsg(p, d, connId) {
    if (d.t === 'embed') { embedded.add(connId); return true; }   // the host's own docked buzzer: no TV copy or sound needed
    if (!p) return true;
    if (!active()) return d.t === 'voice' || d.t === 'rtc' || d.t === 'talk';
    if (d.t === 'voice') { if (d.on) inVoice.set(p, connId); else { inVoice.delete(p); talking.delete(p); } lastRoster = ''; voiceRoster(); voiceMarks(); return true; }
    if (d.t === 'rtc') {
      const to = String(d.to || '');
      if (inVoice.get(p) === connId && [...inVoice.values()].includes(to)) Net.send(to, { t: 'rtc', from: connId, data: d.data });
      return true;
    }
    if (d.t === 'talk') { if (d.on && inVoice.has(p)) talking.add(p); else talking.delete(p); voiceMarks(); return true; }
    return false;
  }

  // ------------------------------------------------------------ any screen (web only)
  // iPhone/iPad only allow speech after a tap: speak a silent line on the first one
  document.addEventListener('pointerdown', function unlockVoice() {
    document.removeEventListener('pointerdown', unlockVoice, true);
    try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { }
  }, true);
  // full-screen button (laptops plugged into a TV, tablets); phones also turn to landscape where allowed
  const fsBtn = document.createElement('button');
  fsBtn.id = 'fsbtn'; fsBtn.title = 'Full screen'; fsBtn.innerHTML = ICON('expand');
  const root = document.documentElement;
  const canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  fsBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (isFs()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (err) { } }).catch(() => { });
  });
  // ☰ menu button: a mouse/touch way to do what the TV remote's Back button does
  // (pause / end the game, go back from settings, leave the room from the lobby)
  const menuBtn = document.createElement('button');
  menuBtn.id = 'menubtn'; menuBtn.title = 'Menu'; menuBtn.innerHTML = ICON('menu') + '<span>Menu</span>';
  menuBtn.addEventListener('click', e => { e.stopPropagation(); Sound.init(); window.onTvBack(); });
  const tools = document.createElement('div');
  tools.id = 'webtools';
  tools.appendChild(menuBtn);
  if (canFs) tools.appendChild(fsBtn);
  document.body.appendChild(tools);
  // phones held upright: the show is landscape, so suggest turning the phone
  const rot = document.createElement('div');
  rot.id = 'rotatehint'; rot.innerHTML = '📱↻ Turn your screen sideways for the full show';
  document.body.appendChild(rot);
  setInterval(() => {
    tools.classList.toggle('hide', G.phase === 'boot');
    fsBtn.classList.toggle('hide', isFs() && G.phase === 'game');
    menuBtn.querySelector('span').textContent = G.phase === 'game' ? 'Pause' : G.phase === 'lobby' ? 'Menu' : 'Back';
  }, 500);

  return { get on() { return active(); }, get mode() { return st.on; }, lobbyButtons, bindLobby, joinCard, hello, phoneMsg, meta, share: shareLink, leave: leaveRoom };
})();
