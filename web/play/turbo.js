'use strict';
/* Turbo Race (phone): a marker sweeps across a gauge; tap BOOST while it is inside the green zone.
   The phone scores the timing and tells the TV (perfect / good / ok / miss); the TV drives the car. */
screens.turbo = d => {
  if (d.state !== 'go') {
    html(`<div class="center"><div class="big pop">${ICON('clock')}</div><h1>Start your engines…</h1><div class="muted">Tap BOOST when the marker is in the green zone. Perfect timing means a huge burst of speed!</div></div>`);
    return;
  }
  html(`<div class="turbophone"><div class="tgauge" id="tg"><div class="tzone" id="tz"><i></i></div><div class="tmark" id="tm"></div></div>
    <div class="tfeed" id="tf">Tap in the green!</div><button class="boostbtn" id="bb">BOOST</button></div>`);
  const SWEEP = 1150, W = 0.17;               // one sweep takes ~1.1 s; the green zone is 17% of the gauge
  let start = 0, zone = 0.5, tapped = false, gap = 0, alive = true;
  const newSweep = () => {
    zone = 0.22 + Math.random() * 0.56; tapped = false; start = performance.now();
    const z = $('#tz'); if (!z) return;
    z.style.left = ((zone - W / 2) * 100) + '%'; z.style.width = (W * 100) + '%';
  };
  const feed = (txt, cls) => { const f = $('#tf'); if (!f) return; f.textContent = txt; f.className = 'tfeed ' + cls; };
  const frame = () => {
    if (!alive || !document.body.contains($('#tm') || document.body)) return;
    const m = $('#tm'); if (!m) { alive = false; return; }
    const now = performance.now();
    if (gap && now < gap) { requestAnimationFrame(frame); return; }
    if (gap) { gap = 0; newSweep(); }
    const x = (now - start) / SWEEP;
    if (x >= 1) { if (!tapped) feed('Too slow! Tap in the green', 'ok'); gap = now + 200; m.style.left = '100%'; requestAnimationFrame(frame); return; }
    m.style.left = (x * 100) + '%';
    requestAnimationFrame(frame);
  };
  const boost = () => {
    audio();
    if (tapped || gap) return;
    tapped = true;
    const x = (performance.now() - start) / SWEEP, dist = Math.abs(x - zone) / (W / 2);
    const q = dist <= 0.35 ? 'perfect' : dist <= 1 ? 'good' : dist <= 1.9 ? 'ok' : 'miss';
    send({ t: 'boost', q, r: d.r });
    if (q === 'perfect') { feed('PERFECT!', 'perfect'); vibe([30, 20, 50]); beep(880, 0.12, 'triangle', 0.12); }
    else if (q === 'good') { feed('Good boost!', 'good'); vibe(30); beep(660, 0.08, 'triangle', 0.1); }
    else if (q === 'ok') { feed('A little boost', 'ok'); vibe(15); beep(440, 0.06, 'triangle', 0.08); }
    else { feed('Stalled! Wait for the green', 'miss'); vibe(120); beep(160, 0.2, 'sawtooth', 0.08); }
    gap = performance.now() + 450;
  };
  tap($('#bb'), boost);
  newSweep(); requestAnimationFrame(frame);
};
