// Which parts of these spoken lines have no recording? node check.mjs <en|pt> <json list of lines> [voice index.json]
import { readFileSync } from 'node:fs';
const [, , lang, file, index] = process.argv, here = f => new URL(f, import.meta.url), rd = f => JSON.parse(readFileSync(f, 'utf8'));
const Spoken = new Function(readFileSync(here('../../web/shared/spoken.js'), 'utf8') + ';return Spoken')();
const L = Object.fromEntries(['en', 'pt'].map(l => [l, rd(here(`lines-${l}.json`))])), all = [...L[lang], ...L.en.concat(L.pt).filter(x => x.g === 'name')];
const clips = index ? rd(index).clips : Object.fromEntries(all.map(x => [x.id, 1])), has = k => !!clips[Spoken.id(k)];
let units = 0, names = 0; const miss = new Map();
for (const t of rd(file)) for (const u of Spoken.units(t, has, n => { const k = Spoken.nameKey(n); return has(k) ? k : has(k.split(' ')[0]) ? k.split(' ')[0] : null; })) { units++; if (u.names) names++; if (u.missing) miss.set(u.missing, (miss.get(u.missing) || 0) + 1); }
console.log(lang, units, 'parts,', names, 'of them names, not recorded:', miss.size); for (const [t, n] of miss) console.log('  ', n + 'x', t);
