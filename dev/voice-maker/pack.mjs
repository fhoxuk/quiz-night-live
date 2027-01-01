// Turns the recorded clips into what the game downloads: node pack.mjs <folder with the clips-* folders> <output folder>
// out/<lang>/index.json, out/<lang>/p<n>-<hash>.bin (about 1 MB each) and out/<lang>/c/<id>.mp3 (for phones that only need a few)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, rmSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { join } from 'node:path';
const [, , src, out] = process.argv, here = f => new URL(f, import.meta.url), files = new Map(), best = new Map();
for (const d of readdirSync(src).sort()) {   // later folders (redone lines) win only when they are better
  const rep = readdirSync(join(src, d)).find(f => /^report-.*json$/.test(f)); if (!rep) continue;
  for (const r of JSON.parse(readFileSync(join(src, d, rep), 'utf8'))) { const f = join(src, d, r.id + '.mp3'); if (r.score < 9 && existsSync(f) && !(best.get(r.id) <= r.score)) { best.set(r.id, r.score); files.set(r.id, f); } }
}
const L = Object.fromEntries(['en', 'pt'].map(l => [l, JSON.parse(readFileSync(here(`lines-${l}.json`), 'utf8'))]));
const names = [...L.en, ...L.pt].filter(x => x.g === 'name'), bad = existsSync(here('leave-out.txt')) ? new Set(readFileSync(here('leave-out.txt'), 'utf8').split(/\s+/)) : new Set();
for (const l of ['en', 'pt']) {
  const lines = [...L[l].filter(x => x.g === 'host'), ...names, ...L[l].filter(x => x.g === 'q')], clips = {}, packs = []; let buf = [], at = 0, miss = [];
  rmSync(join(out, l), { recursive: true, force: true }); mkdirSync(join(out, l, 'c'), { recursive: true });
  const close = () => { if (!buf.length) return; const b = Buffer.concat(buf), n = `p${packs.length}-${createHash('sha256').update(b).digest('hex').slice(0, 8)}.bin`; writeFileSync(join(out, l, n), b); packs.push(n); buf = []; at = 0; };
  for (const x of lines) {
    const f = files.get(x.id); if (!f || bad.has(x.id)) { miss.push(x.t); continue; }
    if (clips[x.id]) continue;
    const b = readFileSync(f); clips[x.id] = [packs.length, at, b.length]; buf.push(b); at += b.length; copyFileSync(f, join(out, l, 'c', x.id + '.mp3')); if (at > 1e6) close();
  }
  close(); writeFileSync(join(out, l, 'index.json'), JSON.stringify({ packs, names: names.filter(x => clips[x.id]).map(x => x.k), clips }));
  console.log(l, Object.keys(clips).length, 'clips in', packs.length, 'packs; missing', miss.length, miss.slice(0, 30).join(' | '));
}
