"""Follow every move the lesson makes and measure how deep any skin goes into the neck, or one finger into another"""
from pose import *
X = {(c, u): np.load(H+f'poses/{c}{"up" if u else ""}.npy') for c in 'GCD' for u in (0, 1)}; ORDER = {'G': ['middle', 'index', 'ring'], 'C': ['ring', 'middle', 'index'], 'D': ['index', 'ring', 'middle']}
def wf(x, c, f): y = x.copy(); y[h.I[f]:h.I[f]+4] = X[c, 0][h.I[f]:h.I[f]+4]; return y
moves = []
def run(name, seq):
    for a, b, l in zip(seq[:-1], seq[1:], range(99)): moves.append((f'{name} step {l+1}', a, b))
def build(c, x): s = [x]; [s.append(wf(s[-1], c, f)) for f in ORDER[c]]; return s
run('make G', build('G', X['G', 1]))
for a, b in (('G', 'C'), ('C', 'D'), ('D', 'G')):
    run(f'{a} to {b}', [X[a, 0], X[a, 1]]+build(b, X[b, 1])[1:]); run(f'{a} to {b} fast', [X[a, 0], X[a, 1], wf(X[b, 1], b, ORDER[b][0]), X[b, 0]])
idx = np.arange(0, len(h.V), 5); Wf = {f: W3[f][idx] for f in W3}; VS = h.V[idx]; keep = h.W; worst = []
tip = sum(Wf[f] > .5 for f in FING) > 0
for n, a, b in moves:
    m1 = m2 = 0
    for u in np.linspace(0, 1, 9):
        h.W = keep[idx]; p = world(a+(b-a)*u, VS)[0]; h.W = keep; d = sdf(p); m1 = max(m1, -float(d[~tip].min())); m2 = max(m2, -float(d[tip].min()))
    worst.append((round(m1*10, 1), round(m2*10, 1), n))
print('move, deepest hand skin in neck (mm), deepest fingertip below string height (mm; 2 is a normal press)'); [print(f'{n:22s} {a:5} {b:5}') for a, b, n in worst]
