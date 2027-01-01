// Test bot: paste into a phone tab's console. Answers whatever screen the TV sends.
(() => {
  const R = (a, b) => a + Math.random() * (b - a);
  const later = (fn, a = 200, b = 1200) => setTimeout(fn, R(a, b) / (window.BOT_SPEED || 1));
  const log = window.BOT_LOG = [];
  const orig = onMsg;
  window.onMsg = function (m) {
    orig(m);
    if (m.t !== 'view') return;
    const d = m.data || {};
    log.push(m.screen + (d.state ? ':' + d.state : ''));
    switch (m.screen) {
      case 'choices': later(() => { const ok = [0, 1, 2, 3].filter(i => !(d.removed || []).includes(i)); send({ t: 'answer', i: ok[Math.floor(Math.random() * ok.length)] }); }); break;
      case 'vote': later(() => send({ t: 'vote', i: Math.floor(Math.random() * 4) })); break;
      case 'buzz': if (d.state === 'open' && Math.random() < 0.8) later(() => send({ t: 'buzz' }), 300, 3000); break;
      case 'tf': later(() => send({ t: 'tf', v: Math.random() < 0.5 })); break;
      case 'number': later(() => send({ t: 'num', v: Math.round(R(1, 2000)) })); break;
      case 'order': later(() => send({ t: 'order', seq: [0, 1, 2, 3].sort(() => Math.random() - 0.5) })); break;
      case 'reflex':
        if (d.state === 'wait' && Math.random() < 0.1) later(() => send({ t: 'tap', early: true }), 100, 800);
        if (d.state === 'go') later(() => send({ t: 'tap', ms: Math.round(R(180, 600)) }), 50, 400);
        break;
      case 'simon': if (Math.random() < 0.75) later(() => send({ t: 'simon', c: ['red', 'blue', 'green', 'yellow'][Math.floor(Math.random() * 4)], r: d.r }), 300, 2500); break;
      case 'echo': { // plays from what the TV page shows, if it can see it; otherwise guesses
        if (d.state !== 'go') break;
        const seq = (window.parent && parent.QNL_ECHO) || [];
        for (let k = 0; k < d.n; k++) setTimeout(() => send({ t: 'echo', i: k, c: Math.random() < 0.93 && seq[k] ? seq[k] : 'red', r: d.r }), 400 + k * 350);
        break;
      }
      case 'gp': if (d.state === 'go') { const iv = setInterval(() => send({ t: 'steer', d: Math.random() < 0.5 ? -1 : 1, r: d.r }), 700); setTimeout(() => clearInterval(iv), 30000); } break;
      case 'grid':
        if (d.mode === 'odd') later(() => send({ t: 'cell', i: Math.floor(Math.random() * d.cells.length), r: d.r }), 400, 4000);
        else for (let k = 0; k < 6; k++) later(() => send({ t: 'cell', i: Math.floor(Math.random() * d.cells.length), r: d.r }), 1000 + k * 1500, 2000 + k * 2500);
        break;
      case 'mash': if (d.state === 'go') { let n = 0; const iv = setInterval(() => { n += Math.floor(Math.random() * 3); send({ t: 'mashp', n, r: d.r }); }, 250); setTimeout(() => { clearInterval(iv); send({ t: 'mash', n, r: d.r }); }, d.ms); } break;
      case 'potato': if (d.hold) later(() => send({ t: 'pass', r: d.r }), 300, 2500); break;
      case 'clock': if (d.state === 'go') setTimeout(() => send({ t: 'clock', ms: Math.round(d.target * 1000 + R(-900, 900)), r: d.r }), d.target * 1000); break;
      case 'hilo': later(() => send({ t: 'hilo', v: Math.random() < 0.5 ? 'hi' : 'lo', r: d.r })); break;
      case 'clash': later(() => send({ t: 'clash', n: d.opts[Math.floor(Math.random() * 4)].n, r: d.r }), 300, 2500); break;
      case 'balloon': if (d.state === 'go') { const goal = 3 + Math.floor(Math.random() * 14); for (let k = 0; k < goal; k++) setTimeout(() => send({ t: 'pump', r: d.r }), 200 + k * 200); setTimeout(() => send({ t: 'bank', r: d.r }), 400 + goal * 200); } break;
      case 'spin': later(() => send({ t: 'spin', power: Math.random() })); break;
      case 'pick': later(() => send({ t: 'pick', id: d.options[0].id })); break;
      case 'wager': later(() => send({ t: 'wager', v: Math.round(R(0, d.max)) })); break;
      case 'hotseat': {
        const lifes = Object.keys(d.lifelines || {}).filter(k => d.lifelines[k]);
        if (lifes.length && Math.random() < 0.4) later(() => send({ t: 'lifeline', k: lifes[Math.floor(Math.random() * lifes.length)] }));
        else if (d.canWalk && Math.random() < 0.15) later(() => send({ t: 'walk' }));
        else later(() => { const ok = [0, 1, 2, 3].filter(i => !(d.removed || []).includes(i)); send({ t: 'answer', i: ok[Math.floor(Math.random() * ok.length)] }); });
        break;
      }
    }
  };
  return 'bot armed';
})();
