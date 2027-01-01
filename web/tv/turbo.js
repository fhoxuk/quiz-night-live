'use strict';
/* MINI-GAME: Turbo Race. Every player's car races down its own lane. On the phone a marker sweeps across a gauge with a
   green zone: tap BOOST when the marker is in the green for a speed burst, miss and the engine stalls.
   Timing, not tapping speed: each sweep allows one boost. Loaded after tv.js (uses its globals). */
const TURBO_LEN = 140;                          // track length in "units"
const TURBO_BASE = 4;                           // cruising speed, units per second
const TURBO_KICK = { perfect: 11, good: 7, ok: 3.5 };
const TURBO_SVG = `<svg class="rbody" viewBox="0 0 210 84" aria-hidden="true">
  <path class="rfin" d="M6 24h34l8 12H10z"/>
  <path class="rshell" d="M10 62Q8 46 30 41L74 35Q96 16 134 23L162 34L196 41Q206 47 204 62Z"/>
  <path class="rstripe" d="M30 52H196" />
  <circle class="rwheel" cx="52" cy="62" r="17"/><circle class="rhub" cx="52" cy="62" r="7"/>
  <circle class="rwheel" cx="158" cy="62" r="17"/><circle class="rhub" cx="158" cy="62" r="7"/>
</svg>`;
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th');

async function roundTurbo(rounds) {
  await roundCard('turbo');
  Sound.playMusic('lightning');
  rounds = rounds || (isFast() ? 1 : 2);
  for (let r = 0; r < rounds; r++) {
    const rid = ++miniId;
    const st = new Map(players.map(p => [p, { pos: 0, v: TURBO_BASE, last: 0, finished: 0, boosts: 0, perfects: 0 }]));
    setMain(`<div class="turbo ${players.length <= 4 ? "few" : ""}"><div class="qhead"><div class="pill">Turbo Race · ${r + 1} of ${rounds}</div><div class="qcount" id="tmsg">Get ready…</div></div>
      <div class="rlanes">${players.map(p => `<div class="rlane" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}">
        <div class="rwho${p.name.length > 10 ? ' long' : ''}">${esc(p.name)}</div>
        <div class="rroad"><div class="rline"></div><div class="rcar"><div class="rdriver">${av(p)}</div>${TURBO_SVG}<div class="rflame"></div></div><div class="rfinish"></div></div>
        <div class="rrank">–</div></div>`).join('')}</div></div>`);
    const road = () => { const el = $('.rroad'); return el ? el.clientWidth : 1400; };
    const carW = () => (($(".rcar") || {}).offsetWidth || 190);
    const place = () => {
      const cw = carW();
      const order = players.slice().sort((a, b) => st.get(b).pos - st.get(a).pos);
      const w = road() - cw;
      players.forEach(p => {
        const s = st.get(p), lane = $(`.rlane[data-cid="${CSS.escape(p.cid)}"]`); if (!lane) return;
        const car = lane.querySelector('.rcar');
        car.style.transform = `translateX(${Math.min(1, s.pos / TURBO_LEN) * w}px)`;
        lane.querySelector('.rrank').textContent = s.finished ? '🏁' : ordinal(order.indexOf(p) + 1);
        lane.classList.toggle('lead', order[0] === p && s.pos > 1);
      });
    };
    place();
    players.forEach(p => view(p, 'turbo', { r: rid, state: 'ready' }));
    await say(r === 0 ? 'Start your engines! Watch the gauge on your phone, and tap BOOST when the marker is in the green. Perfect timing means a big burst of speed!' : 'Back on the grid! Same rules. Time your boosts!');
    await countdown($('#tmsg'));
    $('#tmsg').textContent = 'GO!'; Sound.sfx('go');
    players.forEach(p => view(p, 'turbo', { r: rid, state: 'go' }));
    let winnerAt = 0, finishOrder = [];
    handler = (p, m) => {
      if (m.t !== 'boost' || m.r !== rid) return;
      const s = st.get(p); if (!s || s.finished) return;
      const now = performance.now(); if (now - s.last < 350) return; s.last = now;
      const q = String(m.q);
      const car = $(`.rlane[data-cid="${CSS.escape(p.cid)}"] .rcar`);
      if (TURBO_KICK[q]) {
        s.v += TURBO_KICK[q]; s.boosts++; if (q === 'perfect') s.perfects++;
        if (car) { car.classList.remove('boost'); void car.offsetWidth; car.classList.add('boost'); }
        Sound.sfx(q === 'perfect' ? 'whoosh' : 'pop');
      } else { s.v = Math.max(0.5, s.v * 0.35); Sound.sfx('zap'); if (car) { car.classList.remove('stall'); void car.offsetWidth; car.classList.add('stall'); } }
    };
    // the simulation: real time, 50 ms steps (cars glide between steps)
    const t0 = performance.now(); let tPrev = t0;
    await new Promise(res => {
      const iv = setInterval(() => {
        const now = performance.now(), dt = Math.min(0.25, (now - tPrev) / 1000); tPrev = now;
        for (const p of players) {
          const s = st.get(p); if (s.finished) continue;
          s.v += (TURBO_BASE - s.v) * Math.min(1, 1.3 * dt);
          s.pos += s.v * dt;
          if (s.pos >= TURBO_LEN) { s.pos = TURBO_LEN; s.finished = now; finishOrder.push(p); if (!winnerAt) { winnerAt = now; Sound.sfx('coin'); } }
          const car = $(`.rlane[data-cid="${CSS.escape(p.cid)}"] .rcar`); if (car) car.classList.toggle('fast', s.v > TURBO_BASE + 5);
        }
        place();
        const allDone = players.every(p => st.get(p).finished || !p.connected);
        if (G.abort || allDone || (winnerAt && now - winnerAt > 4000) || now - t0 > 60000) { clearInterval(iv); res(); }
      }, 50);
    }).then(checkAbort);
    handler = null;
    // results: finishers by finish time, then everyone else by distance
    const ranked = finishOrder.concat(players.filter(p => !st.get(p).finished).sort((a, b) => st.get(b).pos - st.get(a).pos));
    const got = placeAwards(ranked);
    place();
    ranked.forEach((p, k) => {
      const s = st.get(p), lane = $(`.rlane[data-cid="${CSS.escape(p.cid)}"] .rrank`); if (lane) lane.textContent = k === 0 ? '🏆' : ordinal(k + 1);
      setStatus(p, k === 0 ? 'ok' : 'done', String(k + 1));
      view(p, 'result', { ok: k < Math.ceil(ranked.length / 2), points: got[k], text: k === 0 ? 'You won the race!' : `${ordinal(k + 1)} place`, sub: `${s.perfects} perfect ${s.perfects === 1 ? 'boost' : 'boosts'}` });
    });
    Sound.sfx('correct');
    $('#tmsg').textContent = `🏁 ${ranked[0].name} wins!`;
    await say(`${ranked[0].name}! You take the chequered flag!${ranked[1] ? ` ${ranked[1].name}! Second place!` : ''}`);
    await rest(1500); clearStatus();
  }
}
