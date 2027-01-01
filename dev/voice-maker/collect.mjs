// Lists every line the host can say, in both languages: node dev/voice-maker/collect.mjs <game address> <output folder>
// (start the game first, e.g. with dev/DevServer.java). Writes lines-en.json and lines-pt.json.
import { open } from './browser.mjs'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [, , base = 'http://localhost:8080', out = '.'] = process.argv, here = f => new URL(f, import.meta.url);
let sec = 'en'; const names = { en: [], pt: [] };
for (const l of readFileSync(here('names.txt'), 'utf8').split(/\r?\n/)) { const s = l.match(/^\[(en|pt)\]/); if (s) sec = s[1]; else if (!l.startsWith('#')) names[sec].push(...l.split(',').map(x => x.trim()).filter(Boolean)); }
mkdirSync(out, { recursive: true }); const b = await open(9700 + Math.floor(Math.random() * 200));
try {
  for (const lang of ['en', 'pt']) {
    await b.go(base + '/tv/?a' + lang, 1000); await b.js(`localStorage.setItem('qnl_lang','${lang}')`); await b.go(base + '/tv/?b' + lang, 1500);
    for (let i = 0; i < 40 && !await b.js("return typeof QBANK!=='undefined'&&typeof INFO!=='undefined'&&typeof Spoken!=='undefined'").catch(() => 0); i++) await new Promise(r => setTimeout(r, 250));
    const r = await b.js(readFileSync(here('collect.js'), 'utf8') + `\nif (I18N.lang !== '${lang}') throw new Error('language is ' + I18N.lang); return collectLines(${JSON.stringify(names[lang])});`);
    writeFileSync(`${out}/lines-${lang}.json`, JSON.stringify(r.lines, null, 0));
    const c = g => { const a = r.lines.filter(x => !g || x.g === g); return `${a.length} (${a.reduce((s, x) => s + x.t.length, 0)} letters)`; };
    console.log(lang, 'all', c(), '| host', c('host'), '| questions', c('q'), '| names', c('name')); console.log(' gaps, must be listed by hand:\n  ' + r.gaps.join('\n  '));
  }
} finally { await b.close(); }
