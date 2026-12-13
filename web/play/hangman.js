'use strict';
/* Hangman (phone): tap letters. The TV holds the shared gallows and sends the word so far. */
let hmCoolUntil = 0;
screens.hangman = d => {
  const rows = ['ABCDEFG', 'HIJKLMN', 'OPQRSTU', 'VWXYZ'];
  html(`<div class="hmphone"><div class="hmtop"><span class="hmcat">${esc(d.icon)} ${esc(d.cat)}</span><span class="hmlives" aria-label="${d.max - d.wrong} lives left">${Array.from({ length: d.max }, (_, i) => `<i class="${i < d.wrong ? 'lost' : ''}"></i>`).join('')}</span></div>
    <div class="hmmask">${d.mask.map(l => `<span class="${l ? 'on' : ''}">${esc(l)}</span>`).join('')}</div>
    <div class="hmpad" id="hmpad">${rows.map(r => `<div class="hmrow">${[...r].map(l => `<button class="hmkey ${d.used[l] || ''}" data-l="${l}" ${d.used[l] ? 'disabled' : ''}>${l}</button>`).join('')}</div>`).join('')}</div></div>`);
  const pad = $('#hmpad');
  const cool = () => pad && pad.classList.toggle('cool', performance.now() < hmCoolUntil);
  cool(); if (performance.now() < hmCoolUntil) setTimeout(cool, hmCoolUntil - performance.now() + 30);
  $$('.hmkey').forEach(b => tap(b, () => {
    if (b.disabled || performance.now() < hmCoolUntil) return;
    hmCoolUntil = performance.now() + 900; pad.classList.add('cool'); setTimeout(cool, 930);
    b.classList.add('sent'); vibe(20); beep(660, 0.05);
    send({ t: 'hm', l: b.dataset.l, r: d.r });
  }));
};
