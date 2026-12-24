"""How deep does any finger go into the finger next to it (mm), in every chord and every lesson move"""
from pose import *
from scipy.spatial import cKDTree
X = {(c, u): np.load(H+f'poses/{c}{"up" if u else ""}.npy') for c in 'GCD' for u in (0, 1)}; ORDER = {'G': ['middle', 'index', 'ring'], 'C': ['ring', 'middle', 'index'], 'D': ['index', 'ring', 'middle']}
own = {f: sum(h.W[:, i] for b, i in h.ix.items() if b in (f+'2', f+'2h', f+'3', f+'3h')) > .6 for f in FING}
def depth(x):
    p = world(x)[0]; n = h.normals(p); out = {}
    for a, b in (('index', 'middle'), ('middle', 'ring'), ('ring', 'pinky')):
        m = 0; w = None
        for s, t in ((a, b), (b, a)):
            P, Q_, N = p[own[s]], p[own[t]], n[own[t]]; d, i = cKDTree(Q_).query(P, k=4); g = np.einsum('ikj,ikj->ik', P[:, None]-Q_[i], N[i]); ins = (g < 0).all(1) & (d[:, 0] < .8); m = max(m, float((-g[ins].max(1)).max()) if ins.any() else 0)
        out[a+'-'+b] = round(m*10, 2)
    return out
def wf(x, c, f): y = x.copy(); y[h.I[f]:h.I[f]+4] = X[c, 0][h.I[f]:h.I[f]+4]; return y
for k in X: print(k[0], 'lifted ' if k[1] else 'pressed', depth(X[k]))
if len(sys.argv) > 1: sys.exit()
mv = []
def build(c, x): s = [x]; [s.append(wf(s[-1], c, f)) for f in ORDER[c]]; return s
for a, b in (('G', 'C'), ('C', 'D'), ('D', 'G')):
    for nm, q in ((f'{a}>{b}', [X[a, 0], X[a, 1]]+build(b, X[b, 1])[1:]), (f'{a}>{b} fast', [X[a, 0], X[a, 1], wf(X[b, 1], b, ORDER[b][0]), X[b, 0]])):
        mv += [(f'{nm} {i+1}', u, v) for i, (u, v) in enumerate(zip(q[:-1], q[1:]))]
for n, a, b in mv:
    r = [depth(a+(b-a)*u) for u in (.25, .5, .75)]; w = {k: max(q[k] for q in r) for k in r[0]}
    if max(w.values()) > .5: print(n, w)
