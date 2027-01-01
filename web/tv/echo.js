'use strict';
/* MINI-GAME: Simon Sequence. Four pads light up with a tone each; every player repeats the sequence on their phone.
   Each round adds a colour and plays faster. Two hearts each; the last one standing wins. Loaded after tv.js. */
// the same place, colour, symbol and tone on the TV and on the phone (the symbols help colour-blind players)
const ECHO_PADS = { green: ['▲', 0], red: ['●', 1], yellow: ['★', 2], blue: ['■', 3] };
const metMini = name => { try { const m = JSON.parse(localStorage.getItem('qnl_metminis') || '[]'); if (!m.includes(name)) localStorage.setItem('qnl_metminis', JSON.stringify([...m, name])); } catch (e) { } };

async function roundEcho() {
  metMini('echo');
  await roundCard('echo');
  Sound.stopMusic(0.5);   // the tones are the music here
  const lvl = averageLevel(), keys = Object.keys(ECHO_PADS);
  const first = lvl <= 1 ? 2 : 3, last = first + (isFast() ? 4 : 6);
  const hearts = new Map(players.map(p => [p, 2])), best = new Map(players.map(p => [p, 0])), time = new Map(players.map(p => [p, 0]));
  const seq = [];
  const next = () => { const ok = keys.filter(k => !(seq.length > 1 && seq[seq.length - 1] === k && seq[seq.length - 2] === k)); return pick(ok); };   // never three in a row
  while (seq.length < first - 1) seq.push(next());

  setMain(`<div class="echo"><div class="qhead"><div class="pill">Simon Sequence</div><div class="qcount" id="elen"></div></div>
    <div class="ewrap"><div class="edisc" id="ed">${keys.map(k => `<div class="epad e-${k}" data-k="${k}" style="--sc:${SIMON[k].hex}"><span>${ECHO_PADS[k][0]}</span></div>`).join('')}<div class="ehub"><b id="en"></b><i id="em"></i></div></div>
    <div class="eplayers">${players.map(p => `<div class="eplayer" data-cid="${esc(p.cid)}" style="--c:${colorHex(p.color)}"><div class="eav">${av(p)}</div><div class="einfo"><div class="ename${p.name.length > 10 ? ' long' : ''}">${esc(p.name)}</div><div class="edots"></div></div><div class="ehearts"></div></div>`).join('')}</div></div></div>`);
  const card = p => $(`.eplayer[data-cid="${CSS.escape(p.cid)}"]`);
  const paint = (p, n, state) => {
    const c = card(p); if (!c) return;
    c.className = 'eplayer ' + (hearts.get(p) ? state || '' : 'out');
    c.querySelector('.ehearts').textContent = '♥'.repeat(hearts.get(p)) + '♡'.repeat(2 - hearts.get(p));
    c.querySelector('.edots').innerHTML = seq.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  };
  const hub = (big, small) => { const a = $('#en'), b = $('#em'); if (a) { a.textContent = big; b.textContent = small; } };
  const light = async (k, ms) => {
    const el = $(`.epad[data-k="${k}"]`); if (!el) return;
    el.classList.add('lit'); Sound.sfx('pad', ECHO_PADS[k][1]);
    await realWait(ms); el.classList.remove('lit');
  };

  for (let round = 1; seq.length < last; round++) {
    seq.push(next());
    window.QNL_ECHO = seq;                     // only read by the test players in dev/bot.js
    const n = seq.length, rid = ++miniId, alive = players.filter(p => hearts.get(p) > 0);
    $('#elen').textContent = `Round ${round} · ${n} colours`;
    hub('👀', 'Watch'); clearStatus();
    players.forEach(p => paint(p, 0));
    players.forEach(p => hearts.get(p) ? view(p, 'echo', { r: rid, state: 'watch', n }) : view(p, 'watch', { icon: '💔', title: 'Out of hearts!', text: 'Watch the others. Who will last the longest?' }));
    if (round === 1) await say('Watch the colours, and remember the order!'); else await realWait(500);
    const on = Math.max(210, (lvl <= 1 ? 620 : 520) - round * 45), off = Math.max(90, 190 - round * 15);
    for (const k of seq) { await light(k, on); await realWait(off); }

    // everybody repeats it at the same time
    const at = new Map(alive.map(p => [p, 0])), state = new Map(), t0 = performance.now(), total = (4500 + n * 1300) * timeFactor();
    const g = gate(total);
    const check = () => { if (alive.every(p => state.has(p) || !p.connected)) g.open(); };
    handler = (p, m) => {
      if (m.t !== 'echo' || m.r !== rid || !at.has(p) || state.has(p)) return;
      if (m.i === 0) at.set(p, 0);            // a phone that reconnected starts its answer again
      const i = at.get(p);
      if (m.c === seq[i]) {
        at.set(p, i + 1); paint(p, i + 1, 'go');
        if (i + 1 === n) {
          state.set(p, 'ok'); best.set(p, n); time.set(p, time.get(p) + performance.now() - t0);
          const k = [...state.values()].filter(s => s === 'ok').length, got = award(p, n * 10 + (k === 1 ? 15 : 0));
          setStatus(p, 'ok'); paint(p, n, 'ok'); Sound.sfx('coin');
          view(p, 'result', { ok: true, points: got, text: 'Perfect!', sub: k === 1 && alive.length > 1 ? 'And you were the fastest!' : 'Get ready for the next one…' });
        }
      } else fail(p, 'Wrong colour!');
      check();
    };
    const fail = (p, why) => {
      state.set(p, 'bad'); hearts.set(p, hearts.get(p) - 1); setStatus(p, 'bad'); paint(p, at.get(p), 'bad'); Sound.sfx('zap');
      view(p, 'result', { ok: false, points: 0, text: why, sub: hearts.get(p) ? 'One heart left!' : 'Out of hearts!' });
    };
    hub('👉', 'Your turn'); $('#ed').classList.add('turn');
    alive.forEach(p => view(p, 'echo', { r: rid, state: 'go', n })); timerUI(g, total);
    await g.promise; handler = null; $('#ed').classList.remove('turn');
    alive.forEach(p => { if (!state.has(p)) fail(p, 'Too slow!'); });
    const left = players.filter(p => hearts.get(p) > 0), good = alive.filter(p => state.get(p) === 'ok');
    hub(good.length ? '✓' : '✗', good.length ? 'Well done' : 'Ouch');
    Sound.sfx(good.length ? 'reveal' : 'wrong');
    await rest(1400);
    if (!left.length || (players.length > 1 && left.length === 1 && best.get(left[0]) >= n && round > 2)) break;
  }

  const order = players.slice().sort((a, b) => best.get(b) - best.get(a) || hearts.get(b) - hearts.get(a) || time.get(a) - time.get(b));
  const champ = order[0], top = best.get(champ);
  clearStatus();
  if (top) {
    const got = award(champ, 100); setStatus(champ, 'ok', '🏆');
    players.forEach(p => view(p, 'result', { ok: p === champ, points: p === champ ? got : 0, text: p === champ ? 'Memory champion!' : `Your best: ${best.get(p)} colours`, sub: p === champ ? `${top} colours in a row!` : '' }));
    card(champ).classList.add('champ'); hub('🏆', champ.name); Sound.sfx('correct');
    await say(`${champ.name}! You remembered the longest sequence! What a memory!`);
  } else { Sound.sfx('sadTrombone'); await say('Nobody got them all! Brains a bit scrambled tonight?'); }
  await rest(1200); clearStatus();
}
