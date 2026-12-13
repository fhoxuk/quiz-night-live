// Voice studio: runs the Kokoro neural voice in this browser, turns the host's lines into small Ogg/Opus clips and
// saves them through VoiceStudio.java into web/voice/. Clips are named by a hash of the line's words (see voiceKey in
// web/tv/voice.js, which must stay the same).
import { KokoroTTS } from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';

const $ = s => document.querySelector(s);
const status = t => { $('#status').textContent = t; console.log(t); };

export const VOICES = [
  ['af_heart', 'Heart', 'American woman · warmest, best quality'],
  ['af_bella', 'Bella', 'American woman · bright, lively'],
  ['bf_emma', 'Emma', 'British woman · clear'],
  ['bf_isabella', 'Isabella', 'British woman · softer'],
  ['bm_george', 'George', 'British man · deep'],
  ['bm_fable', 'Fable', 'British man · storyteller'],
  ['am_michael', 'Michael', 'American man · friendly'],
  ['am_fenrir', 'Fenrir', 'American man · big, bold'],
  ['am_puck', 'Puck', 'American man · playful'],
];

// ---------------------------------------------------------------- the same key as web/tv/voice.js
export const norm = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/&/g, ' and ').replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\.(?=\d)/g, '$1\u0001')
  .replace(/[^a-z0-9'\u0001 ]+/g, ' ').replace(/'(?![a-z])|(?<![a-z])'/g, ' ').replace(/\u0001/g, '.').replace(/\s+/g, ' ').trim();
export function voiceKey(t) {   // cyrb53 of the normalised words, base 36
  const s = norm(t); let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// ---------------------------------------------------------------- model
let tts = null, device = 'webgpu';
export async function load() {
  const t0 = performance.now();
  try {
    if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) throw new Error('no WebGPU');
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'webgpu' });
  } catch (e) {
    console.warn('WebGPU failed, using the CPU', e); device = 'wasm';
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'wasm' });
  }
  status(`Voice model ready on ${device} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  return device;
}

// Kokoro reads digits well, but not our symbols
const speakable = t => String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/…/g, '...').replace(/\s+/g, ' ').trim();

export async function synth(text, voice, speed = 1.08) {
  const out = await tts.generate(speakable(text), { voice, speed });
  return tidy(out.audio, out.sampling_rate);
}

// cut the silence Kokoro leaves at both ends (keep 30 ms), and bring every clip to the same loudness
function tidy(a, sr) {
  const thr = 0.012, pad = Math.round(sr * 0.03);
  let s = 0, e = a.length - 1;
  while (s < a.length && Math.abs(a[s]) < thr) s++;
  while (e > s && Math.abs(a[e]) < thr) e--;
  a = a.slice(Math.max(0, s - pad), Math.min(a.length, e + pad));
  let sum = 0, peak = 0; for (const x of a) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
  const rms = Math.sqrt(sum / Math.max(1, a.length));
  const gain = Math.min(0.11 / Math.max(rms, 1e-4), 0.97 / Math.max(peak, 1e-4));
  for (let i = 0; i < a.length; i++) a[i] *= gain;
  const f = Math.round(sr * 0.008); for (let i = 0; i < f && i < a.length; i++) { a[i] *= i / f; a[a.length - 1 - i] *= i / f; }
  return { pcm: a, sr };
}

export function play({ pcm, sr }) {
  const ctx = play.ctx || (play.ctx = new AudioContext());
  const b = ctx.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm, 0);
  const n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); n.start();
  return new Promise(r => n.onended = r);
}

// ---------------------------------------------------------------- Ogg/Opus encoding (WebCodecs + a tiny Ogg muxer)
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; t[i] = r >>> 0; } return t; })();
function crc(b) { let c = 0; for (let i = 0; i < b.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ b[i]) & 255]) >>> 0; return c; }
function oggPage(packets, granule, serial, seq, flags) {
  const lacing = []; packets.forEach(p => { let n = p.length; while (n >= 255) { lacing.push(255); n -= 255; } lacing.push(n); });
  const body = packets.reduce((s, p) => s + p.length, 0);
  const pg = new Uint8Array(27 + lacing.length + body), v = new DataView(pg.buffer);
  pg.set([79, 103, 103, 83], 0); pg[5] = flags;
  v.setUint32(6, granule % 4294967296, true); v.setUint32(10, Math.floor(granule / 4294967296), true);
  v.setUint32(14, serial, true); v.setUint32(18, seq, true); pg[26] = lacing.length; pg.set(lacing, 27);
  let o = 27 + lacing.length; packets.forEach(p => { pg.set(p, o); o += p.length; });
  v.setUint32(22, crc(pg), true);
  return pg;
}
function opusHead(sr, preskip) {
  const h = new Uint8Array(19), v = new DataView(h.buffer);
  h.set([79, 112, 117, 115, 72, 101, 97, 100], 0); h[8] = 1; h[9] = 1; v.setUint16(10, preskip, true); v.setUint32(12, sr, true);
  return h;
}
const opusTags = (() => { const vendor = new TextEncoder().encode('quiznight'); const t = new Uint8Array(8 + 4 + vendor.length + 4); t.set(new TextEncoder().encode('OpusTags')); new DataView(t.buffer).setUint32(8, vendor.length, true); t.set(vendor, 12); return t; })();

export async function encodeOgg({ pcm, sr }, bitrate = 28000) {
  const packets = [];
  let err = null;
  const enc = new AudioEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); packets.push({ b, dur: c.duration }); }, error: e => err = e });
  enc.configure({ codec: 'opus', sampleRate: sr, numberOfChannels: 1, bitrate, opus: { application: 'voip', complexity: 10, frameDuration: 20000 } });
  enc.encode(new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: pcm.length, numberOfChannels: 1, timestamp: 0, data: pcm }));
  await enc.flush(); enc.close();
  if (err) throw err;
  const preskip = 312, serial = (Math.random() * 2 ** 31) | 0, pages = [];
  pages.push(oggPage([opusHead(sr, preskip)], 0, serial, 0, 2));
  pages.push(oggPage([opusTags], 0, serial, 1, 0));
  let granule = preskip, seq = 2, cur = [], curLen = 0;
  const total = preskip + Math.round(pcm.length * 48000 / sr);
  packets.forEach((p, i) => {
    cur.push(p.b); curLen += p.b.length; granule += Math.round((p.dur || 20000) * 48 / 1000);
    const last = i === packets.length - 1;
    if (last || cur.length >= 50 || curLen > 8000) { pages.push(oggPage(cur, last ? total : Math.min(granule, total), serial, seq++, last ? 4 : 0)); cur = []; curLen = 0; }
  });
  return new Blob(pages, { type: 'audio/ogg' });
}

export async function save(name, blob) {
  const r = await fetch('/save?name=' + name, { method: 'POST', body: blob });
  if (!r.ok) throw new Error('save failed: ' + name);
}

// ---------------------------------------------------------------- voice picker
async function samples() {
  await load();
  const box = $('#voices');
  VOICES.forEach(([id, name, desc]) => {
    const d = document.createElement('div'); d.className = 'v';
    d.innerHTML = `<b>${name}</b><small>${desc}</small><button>▶ Play</button>`;
    const btn = d.querySelector('button'); let clip = null;
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = '…';
      try { if (!clip || clip.text !== $('#sample').value) { clip = await synth($('#sample').value, id); clip.text = $('#sample').value; } await play(clip); }
      finally { btn.disabled = false; btn.textContent = '▶ Play'; }
    };
    box.append(d);
  });
}

// ---------------------------------------------------------------- batch: make every clip (resumable)
const HOST_VOICE = 'bm_george', HOST_SPEED = 1.08;
const log = t => { status(t); fetch('/log', { method: 'POST', body: t }).catch(() => { }); };

// the index lists every wanted clip that exists on disk now (several recorders can run at once)
async function writeIndex(wanted, maxWords) {
  const have = (await (await fetch("/have")).text()).split("\n").filter(k => wanted.has(k));
  const body = JSON.stringify({ voice: HOST_VOICE, maxWords, keys: have.sort() });
  await save("index.json", new Blob([body], { type: "application/json" }));
}
const P = new URLSearchParams(location.search), SHARD = +(P.get("shard") || 0), SHARDS = +(P.get("of") || 1);

async function batch() {
  const dev = await load();
  if (dev !== 'webgpu' && !location.search.includes('cpu')) { log('STOP: no graphics card (WebGPU) here; add &cpu to run slowly on the processor'); return; }
  const { harvest, numbers, names } = await import('./harvest.js');
  const lines = await harvest(), rank = { family: -1, host: 0, name: 1, num: 2, q: 3 };   // most-heard lines first
  const seen = new Set();
  const all = [...lines, ...names(), ...numbers()].sort((a, b) => rank[a.group] - rank[b.group]).filter(l => !seen.has(l.key) && seen.add(l.key));
  const have = new Set((await (await fetch('/have')).text()).split('\n').filter(Boolean));
  const maxWords = Math.max(...all.map(l => norm(l.text).split(' ').length));
  const todo = all.filter((l, i) => !have.has(l.key) && i % SHARDS === SHARD);
  const wanted = new Set(all.map(l => l.key));
  const done = new Set([...have].filter(k => wanted.has(k)));
  log(`START ${SHARD + 1}/${SHARDS} on ${dev}: ${all.length} lines, ${done.size} already made, ${todo.length} to make`);
  const t0 = performance.now(); let secs = 0, fails = 0;
  for (let i = 0; i < todo.length; i++) {
    const l = todo[i];
    try {
      const c = await synth(l.text, HOST_VOICE, HOST_SPEED);
      secs += c.pcm.length / c.sr;
      await save(l.key + '.ogg', await encodeOgg(c));
      done.add(l.key);
    } catch (e) { fails++; log(`FAIL "${l.text}": ${e.message}`); }
    if (i % 25 === 24 || i === todo.length - 1) {
      const el = (performance.now() - t0) / 1000, left = el / (i + 1) * (todo.length - i - 1);
      log(`[${SHARD + 1}] ${i + 1}/${todo.length} made (${l.group}) · ${Math.round(secs)} s of speech in ${Math.round(el)} s · about ${Math.round(left / 60)} min left`);
      await writeIndex(wanted, maxWords);
    }
  }
  await writeIndex(wanted, maxWords);
  log(`DONE ${SHARD + 1}/${SHARDS}: ${done.size} clips, ${fails} failed`);
}

window.studio = { load, synth, play, encodeOgg, save, voiceKey, norm, VOICES, get tts() { return tts; }, get device() { return device; } };
if (location.search.includes('auto')) batch().catch(e => log('ERROR ' + e.message));
else if (!location.search.includes('batch')) samples().catch(e => status('Error: ' + e.message));
