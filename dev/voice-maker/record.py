"""Records the host's lines with Chatterbox (MIT licence) and checks every take by listening back to it.
python record.py --lang en|pt --shard 0 --of 20 --out clips [--sample 12] [--minutes 330]
Needs: the Chatterbox space code on PYTHONPATH, the reference voice, ffmpeg. See README.md in this folder."""
import argparse, json, os, re, subprocess, sys, time, io
import numpy as np, torch, soundfile as sf, librosa
from saytext import say, bare
a = argparse.ArgumentParser(); [a.add_argument(f'--{k}', type=t, default=d) for k, t, d in (('lang', str, 'en'), ('shard', int, 0), ('of', int, 1), ('out', str, 'clips'), ('sample', int, 0), ('minutes', float, 330), ('voice', str, 'ref.wav'), ('tries', int, 4), ('only', str, ''), ('ear', str, 'small'), ('seed', int, 7))]
a = a.parse_args(); here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(a.out, exist_ok=True)
L = json.load(open(f'{here}/lines-{a.lang}.json', encoding='utf8'))
if a.only: want = set(open(os.path.join(here, a.only.replace('LANG', a.lang)), encoding='utf8').read().split('\n')); L = [x for x in L if x['k'] in want]
if a.sample:   # a fair mix: script, questions, names, and the hard ones (single letters and numbers)
    pick = lambda g, n: [x for i, x in enumerate([x for x in L if g(x)]) if i % max(1, len([x for x in L if g(x)]) // n) == 1][:n]
    L = pick(lambda x: x['g'] == 'host', a.sample) + pick(lambda x: x['g'] == 'q' and len(x['t']) > 14, a.sample) + pick(lambda x: x['g'] == 'q' and len(x['t']) <= 8, a.sample) + pick(lambda x: x['g'] == 'name', a.sample) + [x for x in L if x['t'] in ('A.', 'B.', 'C.', 'D.')]
L = sorted(L, key=lambda x: (-len(x['t']), x['k']))[a.shard::a.of]   # every machine gets the same share of long and short lines
t0 = time.time(); torch.set_num_threads(os.cpu_count())
from faster_whisper import WhisperModel
ear = WhisperModel(a.ear, device='cpu', compute_type='int8', cpu_threads=os.cpu_count())
load = torch.load; torch.load = lambda *x, **k: load(*x, **{'map_location': 'cpu', **k})   # the English model was saved on a graphics card
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained('cpu'); m.prepare_conditionals(a.voice, exaggeration=0.7)
inf = m.t3.inference; limit = [1000]
m.t3.inference = lambda **k: inf(**{**k, 'max_new_tokens': limit[0]})   # a take that runs away is cut short
print('loaded in', round(time.time() - t0), 's;', len(L), 'lines', flush=True)

def dist(x, y):
    p = list(range(len(y) + 1))
    for i, c in enumerate(x, 1):
        q = [i]
        for j, d in enumerate(y, 1): q.append(min(p[j] + 1, q[-1] + 1, p[j - 1] + (c != d)))
        p = q
    return p[-1]

def tidy(w, sr):
    """Cuts silence at both ends, sets the same loudness for every clip, softens the edges."""
    f = int(sr * .01); n = len(w) // f
    if n < 8: return None, 0
    r = np.sqrt((w[:n * f].reshape(n, f) ** 2).mean(1) + 1e-12); on = np.where(r > max(r.max() * .03, .002))[0]
    if len(on) < 6: return None, 0
    s, e = max(0, on[0] - 4) * f, min(n, on[-1] + 9) * f; w = w[s:e].copy()
    loud = np.sqrt((r[on] ** 2).mean()); w *= .125 / loud; pk = np.abs(w).max()
    if pk > .97: w = np.tanh(w * 1.0 / .97) * .97 if pk < 1.6 else w * (.97 / pk)
    k = int(sr * .008); w[:k] *= np.linspace(0, 1, k); w[-k * 3:] *= np.linspace(1, 0, k * 3)
    gap = np.diff(on).max() * .01 if len(on) > 1 else 0   # the longest silence inside
    return w, gap

def hear(w, sr, text):
    s, _ = ear.transcribe(librosa.resample(w, orig_sr=sr, target_sr=16000), language=a.lang, beam_size=3, condition_on_previous_text=False, without_timestamps=True)
    return ' '.join(x.text for x in s).strip()

report = []; done = 0
for x in L:
    f = f"{a.out}/{x['id']}.mp3"
    if time.time() - t0 > a.minutes * 60: break
    text = say(x['t'], a.lang); want = bare(x['t'], a.lang); short = len(want) <= 12; best = None; t1 = time.time()
    limit[0] = int(40 + len(text) * 25 / 9); secs = len(text) / 14
    for k in range(a.tries + (2 if short else 0)):
        torch.manual_seed(a.seed + k * 101)
        arg = dict(exaggeration=.7 if k < 2 else .5, cfg_weight=.4 if k < 2 else .5, temperature=.8 if k < 2 else .65)
        if a.lang == 'pt': arg['language_id'] = 'pt'
        try: w = m.generate(text, **arg).squeeze(0).numpy()
        except Exception as e: print('  failed:', text, repr(e)[:160], flush=True); continue
        w, gap = tidy(w, m.sr)
        if w is None: continue
        d = len(w) / m.sr; h = hear(w, m.sr, text); got = bare(h, a.lang); err = dist(want, got) / max(1, len(want))
        odd = max(0, d - (secs * 1.9 + .9)) + max(0, secs * .45 - d) * 3 + max(0, gap - .9)   # too long, too short, or a hole in it
        score = err + odd * .5
        if best is None or score < best[0]: best = (score, err, d, h, w, k)
        if score < (.34 if x['g'] == 'name' and not a.only else .08 if not short else .01): break
    if best is None: report.append({'k': x['k'], 't': x['t'], 'say': text, 'score': 9}); continue
    b = io.BytesIO(); sf.write(b, best[4], m.sr, format='WAV'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', f], input=b.getvalue(), check=True)
    report.append({'k': x['k'], 't': x['t'], 'g': x['g'], 'say': text, 'heard': best[3], 'score': round(best[0], 3), 'err': round(best[1], 3), 'sec': round(best[2], 2), 'take': best[5], 'id': x['id']}); done += 1
    print(f"{done}/{len(L)} {time.time() - t1:.0f}s take {best[5]} score {best[0]:.2f} | {text} | {best[3]}", flush=True)
    json.dump(report, open(f'{a.out}/report-{a.lang}-{a.shard}.json', 'w', encoding='utf8'), ensure_ascii=False)
print('finished', done, 'of', len(L), 'lines,', round(sum(r.get('sec', 0) for r in report)), 's of speech, in', round((time.time() - t0) / 60), 'min')
