'use strict';
/* MINI-GAME: Grand Prix. Each player drives down their own three-lane road and steers with two arrows on the phone.
   Everyone gets the same track: traffic and barriers to dodge, oil that slows you, coins, and turbo strips.
   Speed and place are simulated here; each road only moves two layers, which is light work even for slow TVs. */
const GP = { AHEAD: 8.2, LEN: 110, BASE: 4.2, TURBO: 8.4 };    // rows in view, track length, rows per second
const gpCar = (cls) => `<svg class="gcar ${cls || ''}" viewBox="0 0 80 140" aria-hidden="true">
  <rect class="gw" x="4" y="22" width="14" height="30" rx="5"/><rect class="gw" x="62" y="22" width="14" height="30" rx="5"/>
  <rect class="gw" x="4" y="90" width="14" height="32" rx="5"/><rect class="gw" x="62" y="90" width="14" height="32" rx="5"/>
  <path class="gb" d="M22 8Q40 -2 58 8L66 38V120Q64 134 52 136H28Q16 134 14 120V38Z"/>
  <path class="gg" d="M21 46Q40 34 59 46L55 62H25Z"/><path class="gg" d="M26 108H54L58 122H22Z"/>
  <path class="gl" d="M20 14l8-3 1 7-8 4zM60 14l-8-3-1 7 8 4z"/></svg>`;

// One track for everybody: [{row, items: [lane 0..2] -> kind or null}]. There is always a way through.
function gpTrack(lvl) {
  const rows = [], gap = lvl <= 1 ? 5 : lvl === 2 ? 4 : 3.4;
  let free = 1, k = 0;
  for (let r = 7; r < GP.LEN - 4; r += gap, k++) {
    const items = [null, null, null];
    free = Math.max(0, Math.min(2, free + pick([-1, 0, 1, 1, -1])));
    if (k % 5 === 4) items[free] = 'turbo';
    else {
      if (Math.random() < 0.6) items[free] = 'coin';
      const others = shuffle([0, 1, 2].filter(l => l !== free)), two = Math.random() < (lvl <= 1 ? 0.15 : lvl === 2 ? 0.45 : 0.7);
      items[others[0]] = pick(['car', 'car', 'wall', 'oil']);
      if (two) items[others[1]] = pick(['car', 'wall', 'oil']);
    }
    rows.push({ row: r, items });
  }
  return rows;
}

async function roundGrandPrix() {
  metMini('gp');
  await roundCard('gp');
  Sound.playMusic('lightning');
  const rid = ++miniId, lvl = averageLevel(), track = gpTrack(lvl);
  const TRAFFIC = ['#e9e4f5', '#8f86ad', '#5b6bb5'];
  const thing = (kind, i) => kind === 'car' ? gpCar('traffic').replace('<svg', `<svg style="--c:${TRAFFIC[i % 3]}"`) : `<div class="g${kind}">${kind === 'turbo' ? '<i></i><i></i><i></i>' : ''}</div>`;
  const st = new Map(players.map(p => [p, { pos: 0, v: 0, lane: 1, next: 0, turbo: 0, safe: 0, coins: 0, won: 0, crashes: 0, finished: 0, els: new Map() }]));
  setMain(`<div class="gp n${players.length}"><div class="qhead"><div class="pill">Grand Prix</div><div class="qcount" id="gmsg">Get ready…</div></div>
    <div class="groads">${players.map(p => `<div class="gcol" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}">
      <div class="gtop"><span class="grank">–</span><span class="gname${p.name.length > 8 ? ' long' : ''}">${esc(p.name)}</span></div>
      <div class="groad"><div class="gtar"></div><div class="gthings"></div><div class="gme"><div class="gflame"></div>${gpCar()}<div class="gdriver">${av(p)}</div></div><div class="gbar"><i></i></div></div></div>`).join('')}</div></div>`);
  // everything that moves is looked up once
  for (const p of players) {
    const s = st.get(p), c = $(`.gcol[data-cid="${CSS.escape(p.cid)}"]`);
    Object.assign(s, { col: c, tar: c.querySelector('.gtar'), things: c.querySelector('.gthings'), me: c.querySelector('.gme'), rank: c.querySelector('.grank'), bar: c.querySelector('.gbar i') });
  }
  const H = $('.groad').clientHeight, ROW = H / GP.AHEAD, CAR_Y = 1.5;   // the car sits 1.5 rows above the bottom edge
  const flash = (s, cls) => { s.me.classList.remove('crash', 'spin', 'zoom'); void s.me.offsetWidth; s.me.classList.add(cls); };
  const draw = (p, s) => {
    s.tar.style.transform = `translate3d(0,${(s.pos * ROW) % (ROW * 2)}px,0)`;
    s.things.style.transform = `translate3d(0,${s.pos * ROW}px,0)`;
    for (let i = s.next; i < track.length && track[i].row < s.pos + GP.AHEAD; i++) if (!s.els.has(i)) {
      const d = document.createElement('div'); d.className = 'grow';
      d.style.bottom = `${(track[i].row + CAR_Y) * ROW}px`; d.style.height = ROW + 'px';
      d.innerHTML = track[i].items.map(k => `<div class="gcell">${k ? thing(k, i) : ''}</div>`).join('');
      s.things.appendChild(d); s.els.set(i, d);
    }
    if (!s.line && s.pos + GP.AHEAD > GP.LEN) { s.line = document.createElement('div'); s.line.className = 'gfinish'; s.line.style.bottom = `${(GP.LEN + CAR_Y) * ROW}px`; s.things.appendChild(s.line); }
    for (const [i, el] of s.els) if (track[i].row < s.pos - 3) { el.remove(); s.els.delete(i); }
    s.bar.style.transform = `scaleY(${Math.min(1, s.pos / GP.LEN)})`;
  };
  const steer = s => s.me.style.setProperty('--lane', s.lane - 1);
  players.forEach(p => { const s = st.get(p); steer(s); draw(p, s); view(p, 'gp', { r: rid, state: 'ready' }); });
  handler = (p, m) => {
    if (m.t !== 'steer' || m.r !== rid) return;
    const s = st.get(p); if (!s || s.finished) return;
    const to = Math.max(0, Math.min(2, s.lane + (m.d > 0 ? 1 : -1)));
    if (to !== s.lane) { s.lane = to; steer(s); }
  };
  await say('Steer with the arrows on your phone. Dodge everything! Turbo strips make you fly!');
  await countdown($('#gmsg'));
  $('#gmsg').textContent = 'GO!'; Sound.sfx('go');
  players.forEach(p => view(p, 'gp', { r: rid, state: 'go' }));

  const hit = (p, s, kind, i, now) => {
    const el = s.els.get(i), cell = el && el.children[s.lane];
    if (kind === 'coin') { s.coins++; s.won += award(p, 10); Sound.sfx('coin'); if (cell) cell.classList.add('got'); mark(p, { r: rid, k: 'coin' }); return; }
    if (kind === 'turbo') { s.turbo = now + 1500; flash(s, 'zoom'); Sound.sfx('whoosh'); mark(p, { r: rid, k: 'turbo' }); return; }
    if (now < s.safe) return;
    s.safe = now + 1100; s.turbo = 0; s.crashes++;
    s.v = kind === 'oil' ? s.v * 0.5 : 0.6;
    flash(s, kind === 'oil' ? 'spin' : 'crash'); Sound.sfx(kind === 'oil' ? 'zap' : 'crash'); mark(p, { r: rid, k: 'crash' });
    if (cell && kind !== 'oil') cell.classList.add('bang');
  };
  const finish = [], t0 = performance.now(); let prev = t0, winnerAt = 0, ranksAt = 0;
  await new Promise(res => {
    const step = () => {
      const now = performance.now(), dt = Math.min(0.1, (now - prev) / 1000); prev = now;
      for (const p of players) {
        const s = st.get(p);
        if (!s.finished) {
          const want = now < s.turbo ? GP.TURBO : GP.BASE + Math.min(1.2, (now - t0) / 30000);
          s.v += (want - s.v) * Math.min(1, (want > s.v ? 2.2 : 1.6) * dt);
          s.pos += s.v * dt;
          while (s.next < track.length && track[s.next].row <= s.pos + 0.35) { const i = s.next++, k = track[i].items[s.lane]; if (k) hit(p, s, k, i, now); }
          if (s.pos >= GP.LEN) {
            s.finished = now; finish.push(p); s.col.classList.add('done'); s.rank.textContent = finish.length === 1 ? '🏆' : ordinal(finish.length);
            view(p, 'gp', { r: rid, state: 'done', place: finish.length });
            if (!winnerAt) { winnerAt = now; Sound.sfx('fanfare'); $('#gmsg').textContent = `🏁 ${p.name} wins!`; }
          }
        } else if (s.pos < GP.LEN + 4) s.pos += s.v * dt;      // roll on over the line
        draw(p, s);
      }
      if (now - ranksAt > 250) {
        ranksAt = now;
        const order = players.slice().sort((a, b) => st.get(b).pos - st.get(a).pos);
        players.forEach(p => { const s = st.get(p); if (!s.finished) s.rank.textContent = ordinal(order.indexOf(p) + 1); });
      }
      if (G.abort || players.every(p => st.get(p).finished || !p.connected) || (winnerAt && now - winnerAt > 5000) || now - t0 > 60000) { res(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).then(checkAbort);
  handler = null;
  const ranked = finish.concat(players.filter(p => !st.get(p).finished).sort((a, b) => st.get(b).pos - st.get(a).pos));
  const got = placeAwards(ranked);
  ranked.forEach((p, k) => {
    const s = st.get(p); s.rank.textContent = k === 0 ? '🏆' : ordinal(k + 1);
    setStatus(p, k === 0 ? 'ok' : 'done', String(k + 1));
    view(p, 'result', { ok: k < Math.ceil(ranked.length / 2), points: got[k] + s.won, text: k === 0 ? 'You won the race!' : `${ordinal(k + 1)} place`, sub: s.crashes ? `Coins: ${s.coins} · Crashes: ${s.crashes}` : `Coins: ${s.coins} · no crashes!` });
  });
  $('#gmsg').textContent = `🏁 ${ranked[0].name} wins!`;
  await say(`${ranked[0].name}! You take the chequered flag!${ranked[1] ? ` ${ranked[1].name}! Second place!` : ''}`);
  await rest(1200); clearStatus();
}
