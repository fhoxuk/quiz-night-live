'use strict';
/* Online play: shows a live copy of the host's TV screen. The phone page (play.js) passes on the
 * {t:'mirror'|'mimg'|'mcanvas'} messages the host screen sends (see tv/online.js) via postMessage.
 * Updates are patched into the page node by node, so running CSS animations keep going smoothly. */
(() => {
  const stage = document.getElementById('stage');
  const imgs = new Map();      // qimg id -> data URL (selfies, sent once)
  const canv = new Map();      // canvas id -> data URL (wheel, QR...)
  let pending = null;

  function fit() {
    const w = innerWidth, h = innerHeight, s = Math.min(w / 1920, h / 1080);
    stage.style.transform = `translate(${(w - 1920 * s) / 2}px, ${(h - 1080 * s) / 2}px) scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  const unref = html => html.replace(/qimg:(qimg\d+)/g, (m, id) => imgs.get(id) || '');

  function patchAttrs(a, b) {
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of b.attributes) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  }
  function same(a, b) { return a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.tagName === b.tagName && a.id === b.id)); }
  function patchChildren(parent, newKids, skip) {
    const old = [...parent.childNodes].slice(skip);
    newKids.forEach((nb, i) => {
      const oa = old[i];
      if (!oa) { parent.appendChild(nb); return; }
      if (!same(oa, nb)) { parent.replaceChild(nb, oa); return; }
      if (oa.nodeType === 3) { if (oa.data !== nb.data) oa.data = nb.data; return; }
      if (oa.nodeType !== 1) return;
      patchAttrs(oa, nb);
      if (oa.tagName === 'CANVAS') return;  // canvas pictures are kept and redrawn separately
      patchChildren(oa, [...nb.childNodes], 0);
    });
    for (let i = newKids.length; i < old.length; i++) old[i].remove();
  }

  function drawCanvases() {
    stage.querySelectorAll('canvas[id]').forEach(cv => {
      const src = canv.get(cv.id);
      if (!src || cv._src === src) return;
      cv._src = src;
      const im = new Image();
      im.onload = () => { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height); };
      im.src = src;
    });
  }

  function apply(m) {
    const [stageCls, rootCls] = String(m.cls || '').split('|');
    stage.className = stageCls || '';
    document.documentElement.className = rootCls || '';
    const t = document.createElement('template');
    t.innerHTML = unref(m.html || '');
    patchChildren(stage, [...t.content.childNodes], 1); // child 0 is the studio background
    drawCanvases();
  }

  addEventListener('message', e => {
    if (e.origin !== location.origin) return;
    const m = e.data || {};
    if (m.t === 'mimg') imgs.set(m.id, m.src);
    else if (m.t === 'mcanvas') { canv.set(m.id, m.src); drawCanvases(); }
    else if (m.t === 'mirror') {
      // coalesce bursts into one patch per frame
      const first = !pending; pending = m;
      if (first) requestAnimationFrame(() => { const p = pending; pending = null; apply(p); });
    }
  });
  parent.postMessage({ t: 'mirrorReady' }, location.origin);
})();
