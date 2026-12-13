// Collects everything the host can say: the question bank (parsed by the game's own questions.js), plus every spoken
// string in the game's code. Template strings are cut at their ${...} / {token} gaps: the fixed pieces become clips and
// the game fills the gaps (names, numbers) at play time.
import { voiceKey, norm } from './studio.js';

const CODE = ['tv/tv.js', 'tv/host.js', 'tv/turbo.js', 'shared/hangman-words.js'];

// ---------------------------------------------------------------- JS string extractor (strings, template pieces)
export function jsStrings(src) {
  const out = []; let i = 0;
  const prevSig = () => { let k = i - 1; while (k >= 0 && /\s/.test(src[k])) k--; return k < 0 ? '' : src[k]; };
  const word = () => { let k = i - 1; while (k >= 0 && /\s/.test(src[k])) k--; let e = k; while (k >= 0 && /\w/.test(src[k])) k--; return src.slice(k + 1, e + 1); };
  function quoted(q) {           // i is at the opening quote
    let s = ''; i++;
    while (i < src.length && src[i] !== q) { if (src[i] === '\\') { s += esc(src[i + 1]); i += 2; } else s += src[i++]; }
    i++; return s;
  }
  function esc(c) { return c === 'n' ? ' ' : c === 't' ? ' ' : c; }
  function template() {          // i is at the opening backtick; pushes the fixed pieces, scans the ${...} parts too
    i++; let s = '', parts = [];
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { s += esc(src[i + 1]); i += 2; }
      else if (src[i] === '$' && src[i + 1] === '{') { parts.push(s); s = ''; i += 2; scan('}'); i++; }
      else s += src[i++];
    }
    i++; parts.push(s);
    parts.forEach(p => out.push(p));
  }
  function scan(stop) {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (stop && depth === 0 && c === stop) return;
      if (c === '{' || c === '(' || c === '[') { depth++; i++; }
      else if (c === '}' || c === ')' || c === ']') { depth--; i++; }
      else if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; }
      else if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? src.length : i + 2; }
      else if (c === '/' && (/[(,=:[!&|?{};+\-*%<>~^]/.test(prevSig()) || prevSig() === '' || /^(return|typeof|case|of|in)$/.test(word()))) {
        i++; let cls = false;             // regex literal: skip it
        while (i < src.length && (src[i] !== '/' || cls)) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; }
        i++; while (/[a-z]/.test(src[i] || '')) i++;
      }
      else if (c === '"' || c === "'") out.push(quoted(c));
      else if (c === '`') template();
      else i++;
    }
  }
  scan(null);
  return out;
}

// is this string something the host could say (and not a CSS class, an id, HTML, ...)?
function speechy(s) {
  s = s.trim();
  if (!/[a-z]/i.test(s)) return false;
  if (/[<>{}=#;\\|@$^*_~`()\[\]]/.test(s)) return false;
  if (/^[a-z0-9.-]+$/.test(s) && !/[.!?]$/.test(s)) return false;   // ids, class names, event names
  if (/^[A-Za-z]+$/.test(s) && /[a-z][A-Z]/.test(s)) return false;   // camelCase identifiers
  if (/\w:\w/.test(s)) return false;                               // keys like closest:3
  if (/\d(px|ms|s|em|rem|vh|vw|%)\b/.test(s)) return false;
  if (/https?:|www\.|\.(js|css|png|svg|json|ogg|html)\b/.test(s)) return false;
  return true;
}

// one clip per sentence; fragments cut at {tokens}
function pieces(s) {
  return String(s).split(/\{\w+\}/).flatMap(f => f.split(/(?<=[.!?…])\s+/))
    .map(f => f.replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, '').trim())
    .filter(f => norm(f));
}

async function loadScripts(paths) {
  for (const p of paths) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/web/' + p; s.onload = res; s.onerror = rej; document.head.append(s); });
}

export async function harvest() {
  const lines = new Map();   // key -> { text, group }
  const add = (text, group) => pieces(text).forEach(t => { const k = voiceKey(t); if (!lines.has(k)) lines.set(k, { text: t, group, key: k }); });

  // 1. the host's script and every spoken string in the game code
  for (const f of CODE) {
    const src = await (await fetch('/web/' + f)).text();
    jsStrings(src).filter(speechy).forEach(s => add(s, 'host'));
  }
  // 2. the question bank, parsed by the game itself
  await loadScripts(['shared/questions-more.js', 'shared/questions.js']);
  const Q = (0, eval)('QBANK'), fmt = n => Math.round(n).toLocaleString('en-GB');
  Object.values((0, eval)('CATEGORIES')).forEach(c => add(c, 'host'));
  Q.mc.forEach(q => { add(q.q, 'q'); q.answers.forEach(a => add(a, 'q')); });
  Q.tf.forEach(q => add(q.q, 'q'));
  Q.num.forEach(q => { add(q.q, 'q'); add(`It's ${fmt(q.a)} ${q.unit}!`, 'q'); add(`It was ${fmt(q.a)} ${q.unit}.`, 'q'); });
  Q.order.forEach(q => { add(q.q, 'q'); q.items.forEach(a => add(a, 'q')); });
  Q.emoji.forEach(q => q.answers.forEach(a => add(a, 'q')));
  ['A', 'B', 'C', 'D'].forEach(l => add(l, 'host'));
  return [...lines.values()];
}

// numbers the host reads out (scores, points, guesses)
export function numbers() {
  const out = [], fmt = n => n.toLocaleString('en-GB');
  // 0-999 whole; bigger numbers are spoken in pieces by the game ("2 thousand" + "350", "1 thousand" + "and" + "50")
  for (let n = 0; n <= 999; n++) out.push({ text: String(n) });
  for (let n = 1; n <= 99; n++) out.push({ text: n + " thousand" });
  out.push({ text: "and" });
  return out.map(o => ({ text: o.text, key: voiceKey(o.text), group: "num" }));
}

// common first names (English-speaking and Portuguese families), so most players are greeted in the same voice.
// Add your family's names here and run the studio again: only new clips are made.
// our family: recorded before everything else
const FAMILY = ["Diogo", "Filipe", "Andre", "Sancho", "Lenny", "Carina", "Graciela", "Beatriz"];
// the pieces heard most often around players' names and scores, also recorded first
const FIRST = ["Welcome,", "Tonight's players are", "and", "you've got", "points", "Give it up for", "Say hello to", "has joined the game!",
  "is in the building!", "Great to have you,", "Look who it is!", "A big studio welcome to", "Ooh, here comes", "takes the lead!", "Correct!",
  "Our brave contestants tonight are", "Battling for glory tonight:", "Let's meet tonight's players:", "is in the lead with", "100", "150", "200", "250", "500"];
const NAMES = `Diogo Ana Maria Joao Pedro Tiago Rui Rita Sofia Ines Beatriz Leonor Matilde Carolina Mariana Francisca Lara Alice Clara Laura
Joana Catarina Marta Sara Raquel Teresa Helena Isabel Filipa Patricia Sandra Paula Susana Cristina Daniela Andreia Vanessa Margarida Madalena Luisa
Francisco Santiago Afonso Duarte Tomas Rodrigo Martim Lourenco Gabriel Miguel Goncalo Guilherme Salvador Vicente Bernardo Gustavo Henrique Lucas Rafael Simao
Antonio Manuel Jose Carlos Paulo Luis Jorge Nuno Ricardo Bruno Andre Hugo Sergio Fernando Mario Vitor Filipe Fabio Marco Ivo Hélder Vasco Dinis Xavier
Oliver George Harry Noah Jack Leo Arthur Muhammad Oscar Charlie Jacob Thomas Henry William Freddie Alfie Theo Archie Joshua James Alexander Isaac Edward
Max Logan Ethan Mason Finley Sebastian Teddy Daniel Samuel Adam Reggie Benjamin Joseph Albie Rory Ronnie Tommy Elijah Toby Hugo Luca Louie Ryan Dylan
Olivia Amelia Isla Ava Ivy Freya Lily Florence Mia Willow Rosie Sophia Isabella Grace Daisy Sienna Poppy Elsie Emily Ella Evelyn Phoebe Sophie Evie Harper
Millie Ruby Matilda Chloe Lucy Emma Charlotte Ellie Jessica Hannah Holly Megan Amy Lauren Katie Rachel Rebecca Sarah Laura Gemma Zoe Molly Layla Esme
John David Michael Paul Mark Andrew Richard Robert Peter Stephen Simon Chris Christopher Matthew Steve Tony Ian Gary Kevin Neil Martin Ben Sam Tom Joe Dan Nick
Jane Susan Karen Helen Claire Nicola Julie Lisa Kate Anna Mary Elizabeth Jennifer Linda Angela Louise Victoria Natalie Jo Liz Beth Abi Abigail Eva Nora
Mum Mummy Dad Daddy Grandma Grandad Granny Grandpa Nana Papa Mamã Papá Avó Avô Tia Tio Mae Pai Vovó Vovô Bob Ted Fred Alf Kim Lee Jay Ray Roy Zara Maya Leah`;
export function names() {
  return [...[...FAMILY, ...FIRST].map(n => ({ text: n, key: voiceKey(n), group: 'family' })),
    ...[...new Set(NAMES.split(/\s+/).filter(Boolean))].map(n => ({ text: n, key: voiceKey(n), group: 'name' }))];
}
