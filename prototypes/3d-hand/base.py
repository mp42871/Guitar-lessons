"""Cut a young woman's left hand (quads, UVs, skeleton, weights) out of the MakeHuman body. Units: cm, wrist at origin."""
import json, struct, gzip, numpy as np
D = '/tmp/claude-0/s/939347365559/scratchpad/dl/ara3d-data/package/assets/'
T = {'Uint32Array': np.uint32, 'Uint8Array': np.uint8, 'Float32Array': np.float32, 'Uint16Array': np.uint16}
def pack(fn):
    d = gzip.decompress(open(D + fn, 'rb').read()); n = struct.unpack('<I', d[4:8])[0]; h = json.loads(d[8:8+n]); b = d[8+n:]
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], a['offset']) for a in h['arrays']}
M, A = pack('base.pack'); TM, TA = pack('targets.pack')
pos = A['positions'].reshape(-1, 3).astype(float).copy()
def tgt(name, w):
    o, n, sc = TM['targets'][name]; s = slice(o, o + n); d = np.zeros((n, 3))
    for k, ax in enumerate('xyz'):
        raw = TA[ax + 'lo'][s].astype(np.int64) | (TA[ax + 'hi'][s].astype(np.int64) << 8)
        c = np.cumsum(raw) & 65535; d[:, k] = np.where(c > 32767, c - 65536, c)
    pos[TA['idx'][s].astype(int)] += w * d * sc
for r in ('african', 'asian', 'caucasian'): tgt(f'macrodetails/{r}-female-young', 1/3)
tgt('macrodetails/universal-female-young-averagemuscle-averageweight', 1.0)
print('height dm', np.ptp(pos[:13380, 1]))
bones = M['bones']; names = [b['name'] for b in bones]; J = lambda n: pos[M['joints'][n]].mean(0)
wOff, wB, wV = A['wOff'], A['wBone'], A['wVal']; fv = A['faceVerts'].reshape(-1, 4); fu = A['faceUVs'].reshape(-1, 4); uvs = A['uvs'].reshape(-1, 2)
FN = {2: 'index', 3: 'middle', 4: 'ring', 5: 'pinky'}
BN = ['forearm', 'wrist', 'thumb1', 'thumb2', 'thumb3'] + [f'{f}{k}' for f in FN.values() for k in range(4)]   # k=0 is the palm bone
MAP = {'wrist.L': 'wrist', 'finger1-1.L': 'thumb1', 'finger1-2.L': 'thumb2', 'finger1-3.L': 'thumb3'}
for m, f in FN.items():
    MAP[f'metacarpal{m-1}.L'] = f + '0'
    for k in (1, 2, 3): MAP[f'finger{m}-{k}.L'] = f'{f}{k}'
hj = {'forearm': J('lowerarm01.L____head'), 'wrist': J('wrist.L____head')}
for k in (1, 2, 3): hj[f'thumb{k}'] = J(f'finger1-{k}.L____head')
hj['thumbT'] = J('finger1-3.L____tail')
for m, f in FN.items():
    hj[f + '0'] = J(f'metacarpal{m-1}.L____head')
    for k in (1, 2, 3): hj[f'{f}{k}'] = J(f'finger{m}-{k}.L____head')
    hj[f + 'T'] = J(f'finger{m}-3.L____tail')
wr = hj['wrist'].copy(); ax = wr - hj['forearm']; ax /= np.linalg.norm(ax)
NV = len(pos); W = np.zeros((NV, len(BN))); keep = np.zeros(NV, bool)
for v in range(NV):
    for b, w in zip(wB[wOff[v]:wOff[v+1]], wV[wOff[v]:wOff[v+1]]):
        n = names[b]
        if n in MAP: W[v, BN.index(MAP[n])] += w; keep[v] = True
        elif n.startswith('lowerarm') and n.endswith('.L'):
            W[v, 0] += w
            if (pos[v] - wr) @ ax > -1.75: keep[v] = True
F = [i for i in range(len(fv)) if keep[fv[i]].all()]
used = np.unique(fv[F]); re = -np.ones(NV, int); re[used] = np.arange(len(used))
V = (pos[used] - wr) * 10; Q = re[fv[F]]; UV = uvs[fu[F]]; W = W[used]; W /= W.sum(1, keepdims=True)
JN = list(hj); JP = np.array([(hj[n] - wr) * 10 for n in JN])
np.savez('base.npz', V=V, Q=Q, UV=UV, W=W, BN=BN, JN=JN, JP=JP)
print('verts', len(V), 'quads', len(Q), 'hand length', np.linalg.norm(JP[JN.index('middleT')]))
for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
    p = [JP[JN.index(f + str(k))] for k in (1, 2, 3)] + [JP[JN.index(f + 'T')]]; print(f, [round(float(np.linalg.norm(p[i+1]-p[i])), 2) for i in range(3)])
