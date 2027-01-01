'use strict';
/* How a line the host says is cut into recordings. Every recording is a whole sentence, an answer or a name, so nothing
   is ever joined in the middle of a sentence. Used by the game (tv/voice.js) and by the recorder (dev/voice-maker). */
const Spoken = (() => {
  // the same words get the same recording, whatever the capitals and commas; a question sounds different, so "?" counts
  const norm = t => String(t).normalize('NFC').toLowerCase().replace(/[’‘`]/g, "'").replace(/(\d)[,\s\u00a0\u202f](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)[.,](?=\d)/g, '$1\u0001').replace(/[^\p{L}\p{N}'\u0001+−×÷=%£€$°#&/?-]+/gu, ' ').replace(/(?<![\p{L}\p{N}])'|'(?![\p{L}])/gu, ' ')
    .replace(/\u0001/g, '.').replace(/\s+/g, ' ').trim();
  const key = t => { const s = norm(t).replace(/\?/g, '').replace(/\s+/g, ' ').trim(); return s && /\?["')\s!]*$/.test(String(t)) ? s + '?' : s; };
  // "A: Paris." is the letter, then the answer
  const sentences = t => (String(t).replace(/\s+/g, ' ').replace(/(^|[.!?…]\s)([A-D]): /g, '$1$2. ').match(/.+?(?:[.!?…]+["')]*(?=\s)|$)/g) || []).map(s => s.trim()).filter(s => key(s));
  // has(key) says whether a recording exists. The longest run of sentences wins ("St. Paul's." is one answer).
  // name(text) gives the key of a name's recording, or null.
  // Gives [{ key } or { names: [keys] } or { missing: text }]; names without a recording are simply left out.
  function units(text, has, name) {
    const s = sentences(text), out = [];
    for (let i = 0; i < s.length;) {
      let n = 0, k;
      for (let j = Math.min(s.length, i + 6); j > i && !n; j--) { k = key(s.slice(i, j).join(' ')); if (has(k)) n = j - i; }
      if (n) { out.push({ key: k }); i += n; continue; }
      const who = s[i].replace(/[.!?…]+$/, '').split(/,\s*|\s+(?:and|e)\s+/).map(x => x.split(' ').length <= 4 ? name(x) : null).filter(Boolean);
      out.push(who.length ? { names: who } : { missing: s[i] }); i++;
    }
    return out;
  }
  const nameKey = n => '@' + norm(n).replace(/\?/g, '').trim();   // names are called out, so they have recordings of their own
  // file name of a recording's key
  function id(s) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  return { key, nameKey, sentences, units, id };
})();
