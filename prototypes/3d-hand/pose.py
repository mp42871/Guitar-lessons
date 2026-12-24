"""Place the hand on the neck for a chord. World (cm): nut x=0, body -x, low E +y, fretboard faces +z."""
import sys, json, time; from handlib import *; from scipy.optimize import least_squares
S = 0.97; SL = 64.5; BT = .6
fretX = lambda n: -SL*(1-2**(-n/12)); tt = lambda x: np.maximum(0, -x)/32.25
halfW = lambda x: (4.35+np.minimum(tt(x), 1.4))/2; halfS = lambda x: (3.55+.75*tt(x))/2
strY = lambda s, x: halfS(x)*((s-1)/2.5-1); backD = lambda x: 1.6+.25*np.minimum(tt(x), 1.4)
def sdf(p):
    x, y, z = p.T; hw = halfW(x); top = .2
    dy, dz = abs(y)-hw, z-top; front = np.where((dy > 0) | (dz > 0), np.hypot(np.maximum(dy, 0), np.maximum(dz, 0)), np.maximum(dy, dz))
    d = backD(x); k = np.hypot(y/hw, (z+BT)/d); r = np.where(z >= -BT, front, (k-1)*np.minimum(hw, d)); return np.where(x > .9, 9, r)
CH = {'G': {'middle': (6, 3), 'index': (5, 2), 'ring': (1, 3)}, 'C': {'ring': (5, 3), 'middle': (4, 2), 'index': (2, 1)}, 'D': {'index': (3, 2), 'middle': (1, 2), 'ring': (2, 3)}}
h = Hand(); ix = h.ix; W3 = {f: h.W[:, ix[f+'3']]+h.W[:, ix[f+'3h']]*.5 for f in FING+['thumb']}
rng = np.random.default_rng(1); vis = np.where(h.W[:, ix['forearm']] < .5)[0]; sub = rng.choice(vis, 900, replace=False)
tipi = {f: np.where(W3[f] > .9)[0][::6] for f in FING+['thumb']}
allI = np.concatenate([sub]+[tipi[f] for f in tipi]); off = {}; o = len(sub)
for f in tipi: off[f] = slice(o, o+len(tipi[f])); o += len(tipi[f])
dist = np.zeros(len(sub), bool); subF = {f: W3[f][sub] > .5 for f in W3}
RAD = {'index': (.95, .9, .75, .6), 'middle': (.95, .92, .77, .6), 'ring': (.9, .85, .72, .57), 'pinky': (.8, .7, .6, .48)}
FORE = np.array([-.42, -.8, -.42]); FORE /= np.linalg.norm(FORE)
def softlow(p, v, k=.06): w = np.exp(-(v-v.min())/k); w /= w.sum(); return w@p, w@v
LO, HI, PR, WT = [np.zeros(h.N) for _ in range(4)]
def lim(i, lo, hi, pr, wt): LO[i], HI[i], PR[i], WT[i] = lo, hi, pr, wt
for i in range(3): lim(i, -40, 40, 0, 0); lim(3+i, -2, 2, 0, 0)
SPR = {'index': -.12, 'middle': -.02, 'ring': .09, 'pinky': .2}          # fingers close up as they bend
for f in FING:
    i = h.I[f]; pk = f == 'pinky'
    lim(i, -.42, .42, SPR[f], 2.2 if pk else .8); lim(i+1, -.25, 1.5, .45, .8); lim(i+2, .15, 1.85, 1.0, 1.0 if pk else .35); lim(i+3, .05, 1.15, .6, .8)
lim(22, 0, .2, .08, 2); lim(23, 0, .4, .15, 2)
lim(24, -.6, .7, 0, .7); lim(25, -.7, .7, 0, .7); lim(26, -.6, .6, 0, 1.0); lim(27, -.25, .9, .15, .6); lim(28, -.35, 1.1, .2, .6)
lim(29, -.9, .9, .25, .8); lim(30, -.45, .45, 0, 1.2); lim(31, -.9, .9, 0, .5)
DX = {'D': {'index': 1.45, 'middle': .7}}      # two fingers in one fret: stagger them
def goal(s, n, dx=.92): x = fretX(n)+dx; return np.array([x, strY(s, x), 0.0])
US = np.linspace(.1, 1, 6)
def apart(P, gap={}):
    """overlap (cm, negative) between neighbouring fingers, sampled along their whole length; the first bones share a web, so they count less"""
    def line(f): return np.concatenate([P[f'{f}{k}']+np.outer(US, P[f'{f}{k+1}' if k < 3 else f+'T']-P[f'{f}{k}']) for k in (1, 2, 3)]), S*np.concatenate([RAD[f][k-1]+US*(RAD[f][min(k, 3)]-RAD[f][k-1]) for k in (1, 2, 3)]), np.repeat((1, 2, 3), len(US))
    r = []
    for a, b in (('index', 'middle'), ('middle', 'ring'), ('ring', 'pinky')):
        A, ra, ka = line(a); B, rb, kb = line(b); D = np.linalg.norm(A[:, None]-B[None], axis=2); both = (ka[:, None]+kb[None]) <= 2
        v = np.minimum(0, D-(ra[:, None]+rb[None])*np.where(both, .93, 1.0)-gap.get(a+'-'+b, 0))*np.where(both, .3, 1); r += [v.min(1), v.min(0)]
    return np.concatenate(r)
def resid(x, chord, o):
    R, P = h.fk(x); G, A, B = h.mats(R, P); t = x[:3]; W = h.W[allI]
    p = S*(np.einsum('vij,vj->vi', np.tensordot(W, G, 1), h.V[allI])+W@(B-t-np.einsum('bij,bj->bi', G, A)))+t
    P = {k: S*(v-t)+t for k, v in P.items()}; r = []; ps = p[:len(sub)]; d = sdf(ps); press = CH[chord]
    for f, (s, n) in press.items():
        g = goal(s, n, DX.get(chord, {}).get(f, .92)); q = p[off[f]]; c, zz = softlow(q, q[:, 2]); k = o['wc']; r += [k*(c[0]-g[0]), k*(c[1]-g[1]), k*(zz-0.0)]
        ax = P[f+'T']-P[f+'3']; ax /= np.linalg.norm(ax); lean = o['lean'].get(f, .42); w = np.array([o['side'].get(f, 0), lean, -1]); w /= np.linalg.norm(w); r += list(o['wl']*(ax-w))
        d = np.where(subF[f], np.maximum(d, 0), d)
    r += list(o['wh']*np.minimum(d-.02, 0)*(d < 5))
    # fingers that aren't pressing float clear of the strings
    for f in FING:
        if f in press: continue
        q = p[off[f]]; m = q[:, 2].min(); r += [4*min(0, m-1.3), 1.0*(P[f+'T'][1]-o.get('py', -1.6)), .8*(m-1.9)]
    # thumb pad on the back of the neck
    q = p[off['thumb']]; c, dd = softlow(q, sdf(q)); mid = (P['index1'][0]+P['middle1'][0])/2+o['tx']-.6
    r += [12*dd, 2.2*(c[0]-mid), 2.2*(c[1]-o['ty'])]; ta = P['thumbT']-P['thumb3']; ta /= np.linalg.norm(ta); u = np.array([.25, 1, .1]); r += list(1.6*(ta-u/np.linalg.norm(u)))
    pad = R['thumb3']@h.thumbPad; r += [2*min(0, pad[2]-.75)]
    # neighbours don't pass through each other
    r += list(o['ws']*apart(P, o.get('gap', {})))
    # palm, wrist and forearm
    r += list(o['wk']*(P['middle1']-np.array(o['kn']))); r += list(o['wt']*(R['palm'][:, 0]-np.array(o['tdir']))); r += [o['wf']*(R['palm'][0, 1]-o['fx'])]
    r += list(2.5*(-R['forearm'][:, 1]-FORE))
    r += list(12*(np.minimum(0, x-LO)+np.maximum(0, x-HI))); r += list(WT*(x-PR))
    for f in FING: i = h.I[f]; r += [1.1*(x[i+3]-(.12+.5*x[i+2]))]
    # bending is shared between neighbouring fingers
    for a, b in (('index', 'middle'), ('middle', 'ring'), ('ring', 'pinky')): r += [o.get('wn', .5)*(x[h.I[a]+k]-x[h.I[b]+k]) for k in (1, 2)]
    return np.array(r)
BASE = dict(lean={}, side={}, wl=1.4, tx=.6, ty=.3, kn=(-7.4, -3.5, 1.1), wk=1.2, wc=25, wh=9, ws=7, wf=3, fx=0.0, wt=1.5, tdir=(.96, .0, -.2))
def start(k=0):
    x = np.zeros(h.N); x[:3] = [-9.5+k, -11.5, -1.5]; x[3:6] = [.25, -.1, 0]
    for f in FING: i = h.I[f]; x[i:i+4] = [SPR[f], .5, 1.1, .6]
    x[24:29] = [.2, 0, 0, .2, .2]; x[29] = .2; return x
def solve(chord, opt=None, x0=None):
    o = {**BASE, **(opt or {})}; best = None
    lsq = lambda x, oo, n: least_squares(resid, x, args=(chord, oo), method='trf', x_scale='jac', max_nfev=n)
    for k in ((0, 1.2) if x0 is None else (0,)):
        x = start(k) if x0 is None else x0
        if x0 is None:
            for wc, wh, ws in ((3, 0, 1), (8, 2, 3)): x = lsq(x, {**o, 'wc': wc, 'wh': wh, 'ws': ws}, 14).x
        q = lsq(x, o, 40)
        if best is None or q.cost < best.cost: best = q
    return best.x, best.cost, o
def world(x, V=None):
    R, P = h.fk(x); G, A, B = h.mats(R, P); t = x[:3]; V = h.V if V is None else V; W = h.W
    return S*(np.einsum('vij,vj->vi', np.tensordot(W, G, 1), V)+W@(B-t-np.einsum('bij,bj->bi', G, A)))+t, {k: S*(v-t)+t for k, v in P.items()}, R
def report(chord, x):
    p, P, R = world(x); e = {}
    for f, (s, n) in CH[chord].items(): q = p[W3[f] > .9]; c, zz = softlow(q, q[:, 2]); g = goal(s, n, DX.get(chord, {}).get(f, .92)); e[f] = round(float(np.hypot(*(c[:2]-g[:2])))*10, 2), round(float(zz)*10, 2)
    dd = sdf(p); q = np.ones(len(p), bool)
    for f in CH[chord]: q &= W3[f] < .5
    print(chord, 'tip error mm / depth mm', e, 'deepest skin in neck mm', round(-10*float(min(0, dd[q].min())), 2), 'thumb gap mm', round(10*float(dd[W3['thumb'] > .9].min()), 2))
    dg = np.degrees
    for f in FING: i = h.I[f]; print(f'   {f:7s} spread {dg(x[i]):5.0f}  knuckle {dg(x[i+1]):4.0f}  middle {dg(x[i+2]):4.0f}  tip {dg(x[i+3]):4.0f}')
    print('   thumb', np.round(dg(x[24:29])), 'wrist bend', np.round(dg(x[29:32])), 'middle knuckle at', np.round(P['middle1'], 1))
OPT = json.load(open(H+'opt.json')) if os.path.exists(H+'opt.json') else {}
if __name__ == '__main__':
    c = sys.argv[1]; tag = sys.argv[2] if len(sys.argv) > 2 else c; opt = {**OPT.get(c, {}), **(json.loads(sys.argv[3]) if len(sys.argv) > 3 else {})}
    t = time.time(); x0 = opt.pop('from', None); x, cost, o = solve(c, opt, np.load(H+f'poses/{x0}.npy') if x0 else None); print(tag); report(c, x); print('   cost', round(cost, 2), 'sec', round(time.time()-t, 1)); np.save(H+f'poses/{tag}.npy', x)
