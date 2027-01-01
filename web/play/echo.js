'use strict';
/* Simon Sequence (phone): four pads in the same places, colours, symbols and tones as on the TV. */
screens.echo = d => {
  const pads = { green: ['▲', 262], red: ['●', 330], yellow: ['★', 392], blue: ['■', 523] }, go = d.state === 'go';
  html(`<h2 class="ehead">${go ? 'Your turn! Repeat the colours' : 'Watch the TV…'}</h2>
    <div class="simonpads epads${go ? '' : ' wait'}">${Object.entries(pads).map(([k, v]) => `<button data-c="${k}" style="--sc:${SIMON_PADS[k]}" ${go ? '' : 'disabled'}>${v[0]}</button>`).join('')}</div>
    <div class="ecount">${Array.from({ length: d.n }, () => '<i></i>').join('')}</div>`);
  if (!go) return;
  let n = 0;
  $$('.epads button').forEach(b => tap(b, () => {
    if (n >= d.n) return;
    send({ t: 'echo', i: n, c: b.dataset.c, r: d.r }); n++;
    const dot = $$('.ecount i')[n - 1]; if (dot) dot.classList.add('on');
    vibe(18); beep(pads[b.dataset.c][1], 0.22, 'triangle', 0.14);
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160);
  }));
};
