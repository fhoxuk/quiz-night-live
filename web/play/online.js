'use strict';
/* Quiz Night Live - phone/laptop side of ONLINE play (the host switched the lobby to 🌍 Online).
 * Shows a live mirror of the host's TV screen above the buzzer, plays the show's music, sound
 * effects and host voice on this device, and has an OPEN MIC so players can hear each other.
 * In Local mode nothing here is visible. */
const PlayOnline = (() => {
  // ?embed=1: this buzzer is docked inside the host's own TV screen, which already shows the show and plays its sound
  const EMBED = new URLSearchParams(location.search).get('embed') === '1';
  if (EMBED) document.body.classList.add('embed');
  let on = false, frame = null, ready = false, muted = localStorage.getItem('qnl_muted') === '1';
  const cache = { imgs: new Map(), canv: new Map(), mirror: null };

  // ------------------------------------------------------------ layout
  const wrap = document.createElement('div');
  wrap.id = 'tvmirror'; wrap.className = 'hide';
  wrap.innerHTML = `<div class="tvbox"><iframe title="TV screen" tabindex="-1"></iframe></div>
    <div class="tvtools"><button id="olShare" class="tbtn" title="Invite friends">${ICON('share')}</button><button id="olMute" class="tbtn" title="Show sound on/off"></button><button id="olBig" class="tbtn" title="Bigger TV">${ICON('expand')}</button></div>`;
  document.body.insertBefore(wrap, document.body.firstChild);
  const micBtn = document.createElement('button');
  micBtn.id = 'micbtn'; micBtn.className = 'hide';
  micBtn.innerHTML = '<span class="icw">' + ICON('mic') + '</span><span class="lbl">Join voice</span>';
  document.body.appendChild(micBtn);
  const micTip = document.createElement('div');
  micTip.id = 'mictip'; micTip.className = 'hide';
  document.body.appendChild(micTip);

  const $ = s => document.querySelector(s);
  function muteIcon() { $('#olMute').innerHTML = ICON(muted ? 'mute' : 'sound'); }
  muteIcon();
  $('#olMute').addEventListener('click', () => {
    muted = !muted; localStorage.setItem('qnl_muted', muted ? '1' : '0'); muteIcon();
    if (muted && window.Sound) { try { Sound.stopMusic(0.2); Voice.stop(); } catch (e) { } }
    else if (!muted && window.Sound && lastMusic) { unlock(); Sound.playMusic(lastMusic); }
  });
  $('#olBig').addEventListener('click', () => document.body.classList.toggle('bigtv'));
  // 📤 invite more friends: the phone's share sheet, or copy the link
  $('#olShare').addEventListener('click', () => {
    const url = `${location.origin}/?room=${room}`;
    const copied = () => { const t = $('#mictip'); t.textContent = '🔗 Invite link copied!'; t.classList.remove('hide'); setTimeout(() => t.classList.add('hide'), 2500); };
    if (navigator.share) navigator.share({ title: 'Quiz Night Live', text: `Join my Quiz Night game! Room code ${room}`, url }).catch(() => { });
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(copied, () => prompt('Invite link:', url));
    else prompt('Invite link:', url);
  });

  // ------------------------------------------------------------ open mic
  // Everyone in voice is connected to everyone else directly (WebRTC, audio only). The host's screen
  // passes the connection messages along ({t:'rtc'}) and sends the list of who is in voice.
  const Mic = (() => {
    const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
    let joined = false, micOff = false, stream = null, me = null, others = 0;
    const peers = new Map();   // conn id -> { pc, audio, queue }
    let tipTimer = 0;
    function tip(text, ms = 3500) { micTip.textContent = text; micTip.classList.remove('hide'); clearTimeout(tipTimer); tipTimer = setTimeout(() => micTip.classList.add('hide'), ms); }
    function ui() {
      micBtn.classList.toggle('live', joined && !micOff && !!stream);
      micBtn.classList.toggle('off', joined && (micOff || !stream));
      micBtn.querySelector('.icw').innerHTML = ICON(!joined ? 'mic' : (stream && !micOff ? 'mic' : 'micOff'));
      micBtn.querySelector('.lbl').textContent = !joined ? 'Join voice' : !stream ? `Listening · ${others}` : micOff ? `Muted · ${others}` : `Live · ${others}`;
    }
    async function join() {
      joined = true; ui();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        tip('You\'re live! Tap the mic to mute.');
      } catch (e) {
        stream = null;
        tip('Microphone blocked, so you can listen but not talk. Allow the mic in your browser settings to talk.', 6000);
      }
      micOff = false; applyMute(); level(); voiceAudio();
      send({ t: 'voice', on: true });
      ui();
    }
    function leave() {
      if (!joined) return;
      joined = false;
      peers.forEach((_, id) => close(id));
      if (stream) stream.getTracks().forEach(t => t.stop());
      stream = null; me = null;
      send({ t: 'voice', on: false }); talk(false); ui(); voiceAudio();
    }
    function applyMute() { if (stream) stream.getAudioTracks().forEach(t => { t.enabled = !micOff; }); if (micOff) talk(false); }
    micBtn.addEventListener('click', () => {
      if (!joined) { join(); return; }
      if (!stream) { tip('Allow the microphone for this site in your browser settings, then tap again.'); leave(); return; }
      micOff = !micOff; applyMute(); ui();
    });

    // "who is talking" light on the TV leaderboard
    let talkingNow = false, quietSince = 0, meter = null;
    function talk(v) { if (v === talkingNow) return; talkingNow = v; send({ t: 'talk', on: v }); micBtn.classList.toggle('talking', v); }
    function level() {
      if (!stream || meter) return;
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const an = ctx.createAnalyser(); an.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        meter = setInterval(() => {
          if (!joined || micOff || !stream) { clearInterval(meter); meter = null; talk(false); return; }
          if (ctx.state !== 'running') ctx.resume();
          an.getByteTimeDomainData(buf);
          let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / buf.length), now = Date.now();
          if (rms > 0.045) { quietSince = now; talk(true); } else if (now - quietSince > 700) talk(false);
        }, 120);
      } catch (e) { }
    }

    function peer(id) {
      let p = peers.get(id);
      if (p) return p;
      const pc = new RTCPeerConnection({ iceServers: ICE });
      const audio = new Audio(); audio.autoplay = true; audio.playsInline = true;
      p = { pc, audio, queue: [], remote: false };
      peers.set(id, p);
      pc.onicecandidate = e => { if (e.candidate) send({ t: 'rtc', to: id, data: { c: e.candidate } }); };
      pc.ontrack = e => { audio.srcObject = e.streams[0] || new MediaStream([e.track]); audio.play().catch(() => { }); };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') { close(id); if (joined && me && me < id) setTimeout(() => { if (joined && !peers.has(id)) call(id); }, 3000); }
      };
      return p;
    }
    function close(id) { const p = peers.get(id); if (!p) return; try { p.pc.close(); } catch (e) { } p.audio.srcObject = null; peers.delete(id); }
    async function call(id) {
      const p = peer(id);
      if (stream) stream.getTracks().forEach(t => p.pc.addTrack(t, stream));
      else p.pc.addTransceiver('audio', { direction: 'sendrecv' });
      await p.pc.setLocalDescription(await p.pc.createOffer());
      send({ t: 'rtc', to: id, data: { sdp: p.pc.localDescription } });
    }
    async function onRtc(from, data) {
      if (!joined || !data) return;
      try {
        if (data.sdp) {
          const p = data.sdp.type === 'offer' ? (close(from), peer(from)) : peers.get(from);
          if (!p) return;
          await p.pc.setRemoteDescription(data.sdp);
          p.remote = true;
          for (const c of p.queue.splice(0)) await p.pc.addIceCandidate(c).catch(() => { });
          if (data.sdp.type === 'offer') {
            if (stream) stream.getTracks().forEach(t => p.pc.addTrack(t, stream));
            await p.pc.setLocalDescription(await p.pc.createAnswer());
            send({ t: 'rtc', to: from, data: { sdp: p.pc.localDescription } });
          }
        } else if (data.c) {
          const p = peers.get(from);
          if (!p) return;
          if (p.remote) await p.pc.addIceCandidate(data.c).catch(() => { }); else p.queue.push(data.c);
        }
      } catch (e) { diag('voice: ' + e.message); }
    }
    function onPeers(m) {
      if (!joined) return;
      me = m.you;
      const ids = (m.peers || []).map(p => p.id).filter(id => id !== me);
      others = ids.length;
      peers.forEach((_, id) => { if (!ids.includes(id)) close(id); });
      ids.forEach(id => { if (!peers.has(id) && me < id) call(id); });   // the lower id calls, so each pair connects once
      ui();
    }
    function onCount(n) { if (!joined) { micBtn.querySelector('.lbl').textContent = n ? `Join voice · ${n} in` : 'Join voice'; } }
    const state = () => ({ joined, mic: !!stream, micOff, me, peers: [...peers].map(([id, p]) => id + ":" + p.pc.connectionState) });
    return { onRtc, onPeers, onCount, leave, state, get joined() { return joined; } };
  })();

  // ------------------------------------------------------------ mirror
  function post(m) { if (frame && ready) frame.contentWindow.postMessage(m, location.origin); }
  function ensureFrame() {
    if (frame) return;
    frame = wrap.querySelector('iframe');
    frame.src = '/tv/mirror.html';
  }
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.t !== 'mirrorReady') return;
    ready = true;
    cache.imgs.forEach((src, id) => post({ t: 'mimg', id, src }));
    cache.canv.forEach((src, id) => post({ t: 'mcanvas', id, src }));
    if (cache.mirror) post(cache.mirror);
  });

  // ------------------------------------------------------------ sound + voice
  let loading = null, lastMusic = null, baseVols = [0.6, 0.8];
  function loadAudio() {
    if (window.Sound) return Promise.resolve();
    if (!loading) loading = ['/tv/audio.js', '/shared/spoken.js', '/tv/voice.js'].reduce((p, src) => p.then(() => new Promise(res => {
      const s = document.createElement('script'); s.src = src; s.onload = s.onerror = res; document.head.appendChild(s);
    })), Promise.resolve()).then(() => {
      // audio.js / voice.js declare Sound and Voice as globals; expose them for this file
      try { window.Sound = Sound; window.Voice = Voice; } catch (e) { }
    });
    return loading;
  }
  let unlocked = false;
  function unlock() { if (window.Sound) { try { Sound.init(); unlocked = true; } catch (e) { } } }
  document.addEventListener('pointerdown', () => {
    if (!on || EMBED) return;
    loadAudio().then(unlock);
    // iPhone/iPad: speech only works after it has been started from a tap
    try { if (window.speechSynthesis && !unlocked) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { }
  }, true);
  // voice chat on: no music and quieter effects on this device; off: back to the show's levels
  function voiceAudio() {
    if (!on || EMBED || !window.Sound) return;
    const v = Mic.joined;
    try {
      Sound.setVolumes(v ? 0 : baseVols[0], (baseVols[1] || 0) * (v ? 0.4 : 1));
      if (v) Sound.stopMusic(0.5); else if (lastMusic && !muted) Sound.playMusic(lastMusic);
    } catch (e) { }
  }
  function playSnd(m) {
    if (m.f === 'playMusic') lastMusic = m.a[0];
    if (m.f === 'stopMusic') lastMusic = null;
    if (muted && m.f !== 'stopMusic' && m.f !== 'stop' && m.f !== 'setVolumes') return;
    // in voice chat: no music, quieter effects (so people can hear each other)
    if (m.f === 'setVolumes') { baseVols = m.a; m = Object.assign({}, m, { a: Mic.joined ? [0, (m.a[1] || 0) * 0.4] : m.a }); }
    if (m.f === 'playMusic' && Mic.joined) return;
    loadAudio().then(() => {
      if (!unlocked && m.k === 'sound') unlock();
      const o = m.k === 'voice' ? window.Voice : window.Sound;
      if (o && typeof o[m.f] === 'function') { try { o[m.f](...(m.a || [])); } catch (e) { } }
    });
  }

  function setOn(v) {
    on = v;
    document.body.classList.toggle('online', v && !EMBED);
    if (v && EMBED) send({ t: 'embed' });
    wrap.classList.toggle('hide', !v || EMBED);
    micBtn.classList.toggle('hide', !v || !window.RTCPeerConnection || !navigator.mediaDevices);
    if (!v) { Mic.leave(); if (window.Sound) { try { Sound.stopMusic(0.2); Voice.stop(); } catch (e) { } } return; }
    if (EMBED) return;
    ensureFrame();
    loadAudio();
  }

  function msg(m) {
    switch (m.t) {
      case 'online': setOn(!!m.on); return true;
      case 'mimg': cache.imgs.set(m.id, m.src); post(m); return true;
      case 'mcanvas': cache.canv.set(m.id, m.src); post(m); return true;
      case 'mirror': cache.mirror = m; post(m); return true;
      case 'snd': if (on && !EMBED) playSnd(m); return true;
      case 'rtc': Mic.onRtc(m.from, m.data); return true;
      case 'voicepeers': Mic.onPeers(m); return true;
      case 'voicecount': Mic.onCount(m.n); return true;
    }
    return false;
  }
  // after a reconnect the host forgets who was in voice: rejoin
  return { msg, get on() { return on; }, voiceState: () => Mic.state(), rejoinVoice() { if (Mic.joined) send({ t: 'voice', on: true }); } };
})();
