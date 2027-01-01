'use strict';
/* Grand Prix (phone): two big arrows to change lane. The TV answers bumps, coins and turbos, felt as vibration and sound. */
screens.gp = d => {
  if (d.state === 'done') { html(`<div class="center"><div class="big pop">🏁</div><h1>You crossed the line!</h1><div class="muted">Watch the TV for the result</div></div>`); return; }
  const go = d.state === 'go';
  html(`<div class="gpphone"><div class="gpfeed" id="gf">${go ? 'GO!' : 'Look at your road on the TV'}</div>
    <div class="gpbtns"><button id="gl" aria-label="Left">${'<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg>'}</button><button id="gr" aria-label="Right">${'<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg>'}</button></div></div>`);
  const press = (b, dir) => tap(b, () => { send({ t: 'steer', d: dir, r: d.r }); vibe(10); beep(dir > 0 ? 520 : 440, 0.03, 'triangle', 0.05); });
  press($('#gl'), -1); press($('#gr'), 1);   // they work before the start too, to try them out
};
(() => {
  const before = onMark;
  onMark = m => {
    if (!cur || cur.screen !== 'gp' || cur.data.r !== m.r) return before(m);
    const f = $('#gf'); if (!f) return;
    const [txt, cls] = { crash: ['Crash!', 'miss'], coin: ['+10', 'good'], turbo: ['TURBO!', 'perfect'] }[m.k] || ['', ''];
    f.textContent = txt; f.className = 'gpfeed ' + cls; void f.offsetWidth; f.classList.add('pop');
    if (m.k === 'crash') { vibe([90, 40, 90]); beep(120, 0.25, 'sawtooth', 0.1); } else if (m.k === 'turbo') { vibe([20, 20, 60]); beep(880, 0.18, 'triangle', 0.1); } else { vibe(15); beep(1320, 0.06, 'triangle', 0.08); }
  };
})();
