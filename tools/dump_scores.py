# Dump the score of every movie in a folder to JSON. Usage: python tools/dump_scores.py <movies folder> <output folder>
import struct, re, json, sys, os, glob
SRC = sys.argv[1]; OUT = sys.argv[2]

def parse_score(c):
    be = lambda o: struct.unpack(">I", c[o:o+4])[0]
    n = be(12)
    offs = [be(24+4*i) for i in range(n+1)]
    st = 24+4*(n+1)
    fd = c[st+offs[0]:st+offs[1]]
    u32 = lambda o: struct.unpack(">I", fd[o:o+4])[0]
    u16 = lambda o: struct.unpack(">H", fd[o:o+2])[0]
    total = u32(0); pos = u32(4); frames = []
    if pos > total or pos < 20: raise ValueError
    while pos+2 <= total:
        fl = u16(pos)
        if fl == 0: break
        q = pos+2; end = pos+fl; deltas = []
        while q < end:
            cs = u16(q); co = u16(q+2); deltas.append((co, fd[q+4:q+4+cs])); q += 4+cs
        frames.append(deltas); pos = end
    return frames

def states(frames, size=120+24*150):
    buf = bytearray(size); out = []
    for f in frames:
        for o, b in f:
            if o+len(b) > len(buf): buf.extend(bytes(o+len(b)-len(buf)))
            buf[o:o+len(b)] = b
        out.append(bytes(buf))
    return out

def sprite(st, ch):
    o = 120+24*(ch-1)
    r = st[o:o+24]
    if len(r) < 24 or r == bytes(24): return None
    member = struct.unpack(">H", r[6:8])[0]
    if member == 0 or (struct.unpack(">H", r[4:6])[0] == 2 and member == 2 and r[12:20] == bytes(8)): return None
    lib = struct.unpack(">H", r[4:6])[0]
    y, x, h, w = struct.unpack(">hhhh", r[12:20])
    return [lib, member, x, y, w, h]

def labels(c):
    cnt = struct.unpack(">H", c[:2])[0]
    if cnt == 0 or cnt > 200: raise ValueError
    ents = [struct.unpack(">HH", c[2+4*i:6+4*i]) for i in range(cnt)]
    p = 2+4*cnt
    slen = struct.unpack(">I", c[p:p+4])[0]; s = c[p+4:p+4+slen]
    res = {}
    for i in range(cnt):
        a = ents[i][1]; b = ents[i+1][1] if i+1 < cnt else slen
        t = s[a:b].decode('mac_roman').strip('\r\n\x00')
        if not t or any(ord(ch) < 32 for ch in t) or b < a: raise ValueError
        res[t] = ents[i][0]
    return res

def chunks(raw, tag):
    big = raw[:4] == b'RIFX'
    t = tag if big else tag[::-1]
    for m in re.finditer(re.escape(t), raw):
        o = m.start()
        ln = struct.unpack(">I" if big else "<I", raw[o+4:o+8])[0]
        if 0 < ln < len(raw)-o:
            yield raw[o+8:o+8+ln]

for path in sorted(glob.glob(SRC + '/*.DXR') + glob.glob(SRC + '/*.CXT')):
    name = os.path.basename(path)
    raw = open(path, 'rb').read()
    best = None
    for c in chunks(raw, b'VWSC'):
        try:
            fr = parse_score(c)
            if fr and (best is None or len(fr) > len(best)): best = fr
        except Exception: pass
    if not best:
        print(name, 'no score'); continue
    lab = {}
    for c in chunks(raw, b'VWLB'):
        try: lab = labels(c); break
        except Exception: pass
    sts = states(best)
    chans = {}
    main = []
    prevmain = None
    for f, st in enumerate(sts, 1):
        m = st[:24].hex()
        if m != prevmain: main.append([f, m]); prevmain = m
        for ch in range(1, 151):
            s = sprite(st, ch)
            lst = chans.setdefault(ch, [])
            if s is None: continue
            if lst and lst[-1]['to'] == f-1 and lst[-1]['s'][:2] == s[:2] and lst[-1]['s'] == s:
                lst[-1]['to'] = f
            else:
                lst.append({'from': f, 'to': f, 's': s})
    chans = {ch: v for ch, v in chans.items() if v}
    out = {'movie': name, 'frames': len(sts), 'labels': lab,
           'note': 'channels[ch] = intervals; s = [castLib, member, x, y, w, h]; ch is the score channel (Lingo sprite number = ch - 1 for sprite channels... see audit/scores/README.md); main = frame header bytes (hex) when changed',
           'main': main, 'channels': chans}
    json.dump(out, open(os.path.join(OUT, name.replace('.', '_') + '.json'), 'w'), separators=(',', ':'))
    print(name, len(sts), 'frames', len(lab), 'labels', len(chans), 'channels')
