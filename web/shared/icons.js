'use strict';
/* Quiz Night Live interface icons: one drawn set (24px grid, 2px round strokes, currentColor), shared by
   the TV screen and the phones. Emoji stay where players choose them (avatars) and in game content. */
const ICON = (() => {
  const P = {
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke-linejoin="round"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 2-2.8 2.6-2.8 4.3"/><path d="M12 17.6v.1"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5c2.6 2.8 3.8 6 3.8 9.5s-1.2 6.7-3.8 9.5c-2.6-2.8-3.8-6-3.8-9.5s1.2-6.7 3.8-9.5z"/>',
    home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11.5h13V9"/><path d="M10 20.5v-6h4v6"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5"/>',
    share: '<path d="M12 3.5v12"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M18.5 10.5a6.5 6.5 0 0 1-13 0"/><path d="M12 17v4.5"/>',
    micOff: '<path d="m3 3 18 18"/><path d="M9 9.5v1a3 3 0 0 0 5 2.2"/><path d="M15 9.6V5.5a3 3 0 0 0-5.6-1.5"/><path d="M18.5 10.5a6.4 6.4 0 0 1-.9 3.3M15.6 16.5A6.5 6.5 0 0 1 5.5 10.5"/><path d="M12 17v4.5"/>',
    headphones: '<path d="M3.5 17.5V12a8.5 8.5 0 0 1 17 0v5.5"/><path d="M20.5 18a2.5 2.5 0 0 1-2.5 2.5h-1.5v-6h4zM3.5 18A2.5 2.5 0 0 0 6 20.5h1.5v-6h-4z"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    expand: '<path d="M8.5 3.5h-3a2 2 0 0 0-2 2v3M20.5 8.5v-3a2 2 0 0 0-2-2h-3M3.5 15.5v3a2 2 0 0 0 2 2h3M15.5 20.5h3a2 2 0 0 0 2-2v-3"/>',
    trophy: '<path d="M8 20.5h8M12 16.5v4"/><path d="M7 3.5h10v5.5a5 5 0 0 1-10 0z"/><path d="M17 5.5h3v1.5a3.5 3.5 0 0 1-3.2 3.5M7 5.5H4v1.5a3.5 3.5 0 0 0 3.2 3.5"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18h3"/>',
    tv: '<rect x="2.5" y="6.5" width="19" height="13.5" rx="2"/><path d="m16.5 2.5-4.5 4-4.5-4"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
    sound: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" stroke-linejoin="round"/><path d="M16 9a4 4 0 0 1 0 6M18.7 6.3a8 8 0 0 1 0 11.4"/>',
    mute: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" stroke-linejoin="round"/><path d="m16.5 9.5 5 5M21.5 9.5l-5 5"/>',
    pause: '<rect x="6.5" y="4.5" width="3.5" height="15" rx="1" fill="currentColor"/><rect x="14" y="4.5" width="3.5" height="15" rx="1" fill="currentColor"/>',
    skip: '<path d="M5.5 5v14l9.5-7z" fill="currentColor" stroke-linejoin="round"/><path d="M18.5 5v14"/>',
    stop: '<rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="currentColor"/>',
    exit: '<path d="M9.5 20.5h-4a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h4"/><path d="m15.5 16.5 4.5-4.5-4.5-4.5"/><path d="M20 12H9.5"/>',
    crown: '<path d="M3.5 7.5 8 11.5l4-6.5 4 6.5 4.5-4-2 11h-13z" stroke-linejoin="round"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14a6.5 6.5 0 0 1 3 6"/>',
    voice: '<path d="M2.5 12h1.5M6.5 8.5v7M10.5 5v14M14.5 8v8M18.5 10v4M21.5 12h0"/>',
    back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    refresh: '<path d="M20 11.5A8 8 0 1 0 17.7 17"/><path d="M20.5 5v6.5H14"/>',
    camera: '<path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5L16 6.5h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.1"/>',
  };
  const icon = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
  icon.has = name => !!P[name];
  return icon;
})();
