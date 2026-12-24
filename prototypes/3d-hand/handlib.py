"""Hand bending: joint angles in, bone turns and skinned points out. Rest turns are all identity, so a bone is just (R, position)."""
import numpy as np, os
from scipy.spatial.transform import Rotation as Ro
H = '/tmp/claude-0/s/939347365559/scratchpad/hand2/'
FING = ['index', 'middle', 'ring', 'pinky']
class Hand:
    def __init__(s, fn=H+('sculpt.npz' if os.path.exists(H+'sculpt.npz') else 'rig.npz')):
        z = np.load(fn, allow_pickle=True); s.V, s.Q, s.UV, W = z['V'], z['Q'], z['UV'], z['W']; s.BN = list(z['BN']); s.J = {n: p for n, p in zip(z['JN'], z['JP'])}
        s.D = np.array([0, 0, 1.0]); s.ax = {}
        for f in FING:
            for k in (0, 1, 2, 3):
                a = s.J[f'{f}{k}']; b = s.J[f'{f}{k+1}' if k < 3 else f+'T']; d = (b-a)/np.linalg.norm(b-a); fl = np.cross(s.D, d); s.ax[f'{f}{k}'] = (d, fl/np.linalg.norm(fl))
        # thumb: bends toward the index fingertip
        t = [s.J['thumb1'], s.J['thumb2'], s.J['thumb3'], s.J['thumbT']]
        dt = (t[3]-t[2])/np.linalg.norm(t[3]-t[2]); s.thumbPad = s._thumb_pad(dt)
        for k in (1, 2, 3):
            d = t[k]-t[k-1]; d /= np.linalg.norm(d); fl = np.cross(-s.thumbPad, d); s.ax[f'thumb{k}'] = (d, fl/np.linalg.norm(fl))
        s.setW(W)
    def _thumb_pad(s, dt):
        # the nail faces away from the pad: use the flattest side of the thumb tip (the nail) to find it
        from numpy.linalg import norm
        p = s.V; c = s.J['thumb3']; sel = ((p-c)@dt > 1.0) & (norm(np.cross(p-c, dt), axis=1) < 1.5) & ((p-c)@dt < 3)
        N = s.normals(p); best = None
        q = N[sel]; q = q - np.outer(q@dt, dt); q /= np.maximum(norm(q, axis=1, keepdims=True), 1e-6)
        rel = p[sel]-c; r = np.einsum('ij,ij->i', rel, q)
        u = np.cross(dt, [0, 0, 1.0]); u /= norm(u); v = np.cross(dt, u); th = np.arctan2(q@v, q@u); hist = np.histogram(th, 36, (-np.pi, np.pi))[0]
        sm = sum(np.roll(hist, k) for k in (-1, 0, 1)); a = (np.argmax(sm)+.5)/36*2*np.pi-np.pi; nail = np.cos(a)*u+np.sin(a)*v
        return -nail
    def normals(s, p, Q=None):
        Q = s.Q if Q is None else Q; n = np.cross(p[Q[:, 2]]-p[Q[:, 0]], p[Q[:, 3]]-p[Q[:, 1]]); o = np.zeros_like(p)
        for k in range(4): np.add.at(o, Q[:, k], n)
        return o/np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
    def setW(s, W):
        """split every joint's blend three ways: before, half-turned, after. That keeps knuckles from collapsing"""
        W = W.copy(); a = s.J['forearm']-s.J['wrist']; a = a/np.linalg.norm(a); d = (s.V-s.J['wrist'])@a            # a wrist bends over about 5 cm of skin, not in one fold
        ip, jf = s.BN.index('palm'), s.BN.index('forearm'); S = W[:, ip]+W[:, jf]; t = np.clip((d+2.3)/5.2, 0, 1); t = t*t*(3-2*t); W[:, jf] = S*t; W[:, ip] = S*(1-t)
        s.W0 = W; par = {}
        for f in FING:
            par[f+'0'] = 'palm'
            for k in (1, 2, 3): par[f'{f}{k}'] = f'{f}{k-1}'
        par.update(thumb1='palm', thumb2='thumb1', thumb3='thumb2', palm='forearm'); s.par = par
        hb = ['palm'] + [f'{f}{k}' for f in FING for k in (1, 2, 3)] + ['thumb1', 'thumb2', 'thumb3']; s.hb = hb
        s.bones = s.BN + [b+'h' for b in hb]; ix = {b: i for i, b in enumerate(s.bones)}; O = np.zeros((len(W), len(s.bones))); O[:, :len(s.BN)] = W
        prod = np.stack([W[:, ix[b]]*W[:, ix[par[b]]] for b in hb], 1); best = prod.argmax(1); r = np.arange(len(W))
        for j, b in enumerate(hb):
            m = best == j; a, c = W[m, ix[par[b]]], W[m, ix[b]]; t = c/np.maximum(a+c, 1e-9); S = a+c
            O[m, ix[par[b]]] = S*(1-t)**2; O[m, ix[b]] = S*t**2; O[m, ix[b+'h']] = S*2*t*(1-t)
        for b in ('index0', 'middle0'): O[:, ix['palm']] += O[:, ix[b]]; O[:, ix[b]] = 0            # rigid with the palm
        fifth = -np.sort(-O, axis=1)[:, 4:5]; O = np.maximum(O-fifth, 0); O /= O.sum(1, keepdims=True)   # at most 4 joints per point, fading out smoothly
        s.W = O; s.ix = ix
    N = 32
    # parameter layout
    I = {'t': slice(0, 3), 'r': slice(3, 6), 'index': 6, 'middle': 10, 'ring': 14, 'pinky': 18, 'cmcR': 22, 'cmcP': 23, 'thumb': 24, 'fa': slice(29, 32)}
    def fk(s, x, base=np.eye(3)):
        rv = Ro.from_rotvec; R = {}; P = {}; J = s.J
        R['palm'] = rv(x[3:6]).as_matrix()@base; P['palm'] = x[:3].copy()                     # palm bone starts at the wrist
        R['forearm'] = R['palm']@rv(x[29:32]).as_matrix().T; P['forearm'] = P['palm']
        rel = lambda b, p: P[p] + R[p]@(J[b]-(J['wrist'] if p == 'palm' else J[p]))
        for f in FING:
            i = s.I[f]; b = f+'0'; P[b] = rel(b, 'palm'); c = {'ring': x[22], 'pinky': x[23]}.get(f, 0); R[b] = R['palm']@rv(c*s.ax[b][1]).as_matrix() if c else R['palm']
            ab, m, p, d = x[i:i+4]
            for k, a in ((1, m), (2, p), (3, d)):
                b2, pr = f'{f}{k}', f'{f}{k-1}'; P[b2] = rel(b2, pr); r = rv(a*s.ax[b2][1]).as_matrix()
                if k == 1: r = rv(ab*s.D).as_matrix()@r
                R[b2] = R[pr]@r
            P[f+'T'] = rel(f+'T', f+'3')
        t = x[24:29]; b = 'thumb1'; P[b] = rel(b, 'palm'); d, fl = s.ax[b]; n = np.cross(d, fl)
        R[b] = R['palm']@rv(t[0]*fl+t[1]*n+t[2]*d).as_matrix()
        for k, a in ((2, t[3]), (3, t[4])): b2, pr = f'thumb{k}', f'thumb{k-1}'; P[b2] = rel(b2, pr); R[b2] = R[pr]@rv(a*s.ax[b2][1]).as_matrix()
        P['thumbT'] = rel('thumbT', 'thumb3'); return R, P
    def mats(s, R, P):
        """(R, rest origin, world origin) for every bone including the half-turned ones"""
        G = np.zeros((len(s.bones), 3, 3)); A = np.zeros((len(s.bones), 3)); B = np.zeros((len(s.bones), 3))
        for i, b in enumerate(s.BN): G[i] = R[b]; A[i] = s.J['wrist'] if b in ('palm', 'forearm') else s.J[b]; B[i] = P[b]
        a = Ro.from_matrix(np.array([R[s.par[b]] for b in s.hb])); c = Ro.from_matrix(np.array([R[b] for b in s.hb])); h = (a*Ro.from_rotvec((a.inv()*c).as_rotvec()*.5)).as_matrix()
        for k, b in enumerate(s.hb): i = len(s.BN)+k; j = s.ix[b]; G[i] = h[k]; A[i] = A[j]; B[i] = B[j]
        return G, A, B
    def skin(s, x, base=np.eye(3), idx=None, V=None):
        R, P = s.fk(x, base); G, A, B = s.mats(R, P); V = s.V if V is None else V; W = s.W
        if idx is not None: V, W = V[idx], W[idx]
        M = np.tensordot(W, G, 1); off = W@(B-np.einsum('bij,bj->bi', G, A)); return np.einsum('vij,vj->vi', M, V)+off
    def rest(s): return np.zeros(s.N)
