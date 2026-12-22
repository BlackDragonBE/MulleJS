"""Transcribe the miel2 voice clips with faster-whisper and write site2/data/subtitles/dutch/all.json.

Run with the venv of the Whisper install (T:/AI/whisper-stt/venv):
  T:/AI/whisper-stt/venv/Scripts/python tools/transcribe_miel2.py [--movies 86 83] [--rebuild]

Step 1 (slow, GPU): every voice clip (see NAME_RE) is transcribed once and the words with their times are
cached in RAW (T:/AI/whisper-stt/miel2_raw.json). A clip that is already in the cache is skipped.
Step 2 (fast): the cache is turned into lines (a line ends at a sentence end), then FIXES is applied.
Output format = miel1: { name: { lines: [...], times: [[startMs, endMs]], actor: null } }, times relative to the clip.
"""
import argparse, glob, json, os, re, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'site2', 'assets')
OUT = os.path.join(ROOT, 'site2', 'data', 'subtitles', 'dutch', 'all.json')
RAW = 'T:/AI/whisper-stt/miel2_raw.json'
MODELS = 'T:/AI/whisper-stt/models'
# Voice clips: NNdNNNvN, the intro narration of movie 12 ('sound'), the show boat narration (ShowBOAT_NN)
# and what Miel says when a parcel has arrived in the yard (GiftSndN)
NAME_RE = re.compile(r'^(\d\dd\d+v\d|sound|showboat_\d+|giftsnd\d)$', re.I)

# Whisper spells some game names wrong. Pattern -> replacement, applied to every line.
FIXES = []
try:
    sys.path.insert(0, os.path.join(ROOT, 'tools'))
    from transcribe_miel2_fixes import FIXES  # noqa: F401
except ImportError:
    pass

def load_audio(path):
    import av, numpy as np
    c = av.open(path)
    r = av.AudioResampler(format='s16', layout='mono', rate=16000)
    out = []
    for f in c.decode(audio=0):
        for g in r.resample(f):
            out.append(g.to_ndarray().reshape(-1))
    return np.concatenate(out).astype(np.float32) / 32768

def transcribe(movies, prompt):
    import nvidia.cublas, nvidia.cudnn
    for p in (nvidia.cublas, nvidia.cudnn):
        d = os.path.join(list(p.__path__)[0], 'bin')
        os.add_dll_directory(d)
        os.environ['PATH'] = d + os.pathsep + os.environ['PATH']
    from faster_whisper import WhisperModel
    raw = json.load(open(RAW, encoding='utf-8')) if os.path.exists(RAW) else {}
    model = None
    for jf in sorted(glob.glob(os.path.join(ASSETS, '*-audio.json'))):
        key = os.path.basename(jf)[:-len('-audio.json')]
        if movies and key.lstrip('m') not in movies:
            continue
        sm = json.load(open(jf, encoding='utf-8'))['spritemap']
        todo = [(k, v) for k, v in sm.items()
                if v.get('data', {}).get('dirName') and NAME_RE.match(v['data']['dirName'])
                and v['data']['dirName'].lower() not in raw]
        if not todo:
            continue
        if model is None:
            model = WhisperModel('large-v3', device='cuda', compute_type='float16', download_root=MODELS)
        audio = load_audio(jf[:-len('.json')] + '.ogg')
        t0 = time.time()
        for k, v in todo:
            clip = audio[int(v['start'] * 16000):int(v['end'] * 16000)]
            segs, _ = model.transcribe(clip, language='nl', vad_filter=True, beam_size=5, word_timestamps=True,
                                       initial_prompt=prompt or None, condition_on_previous_text=False)
            words = [[w.word, int(w.start * 1000), int(w.end * 1000)] for s in segs for w in s.words]
            raw[v['data']['dirName'].lower()] = words
        json.dump(raw, open(RAW, 'w', encoding='utf-8'), ensure_ascii=False)
        print(key, len(todo), 'clips', f'{time.time() - t0:.0f}s', flush=True)
    return raw

SENT_END = re.compile(r'[.!?…]$')

def to_lines(words):
    """Words [[text, startMs, endMs]] -> lines at sentence ends; long sentences also split at a comma."""
    lines, cur = [], []
    def flush():
        if cur:
            lines.append((''.join(w[0] for w in cur).strip(), max(0, cur[0][1]), cur[-1][2]))
            cur.clear()
    for w in words:
        cur.append(w)
        text = ''.join(x[0] for x in cur).strip()
        if SENT_END.search(w[0].strip()) and len(text) >= 18:
            flush()
        elif w[0].strip().endswith(',') and len(text) >= 60:
            flush()
    flush()
    return lines

def build(raw):
    out = {}
    for name in sorted(raw):
        lines = to_lines(raw[name])
        if not lines:
            continue
        texts = []
        for text, _, _ in lines:
            for pat, rep in FIXES:
                text = re.sub(pat, rep, text)
            texts.append(text)
        # the previous line stays until the next one starts: no gaps shorter than 400 ms
        times = [[s, e] for _, s, e in lines]
        for i in range(len(times) - 1):
            if times[i + 1][0] - times[i][1] < 400:
                times[i][1] = times[i + 1][0] - 40
        out[name] = {'lines': texts, 'times': times, 'actor': None}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('wrote', OUT, len(out), 'clips,', sum(len(v['lines']) for v in out.values()), 'lines')

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--movies', nargs='*', help='only these movie numbers, e.g. 86 83')
    ap.add_argument('--rebuild', action='store_true', help='only redo step 2 (no GPU)')
    ap.add_argument('--prompt', default='', help='initial prompt with game names')
    a = ap.parse_args()
    raw = json.load(open(RAW, encoding='utf-8')) if a.rebuild else transcribe(a.movies, a.prompt)
    build(raw)
