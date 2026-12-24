"""Fingers raised off the strings, with the palm and thumb exactly where they are in the pressed pose"""
import sys; from pose import *
c = sys.argv[1]; x0 = np.load(H+f'poses/{c}.npy'); press = CH[c]; GAP = OPT.get(c, {}).get('gap', {}); free = [h.I[f]+k for f in FING for k in range(4)]
P0 = world(x0, None)[1]
def full(q): x = x0.copy(); x[free] = q; return x
def res(q):
    x = full(q); R, P = h.fk(x); G, A, B = h.mats(R, P); t = x[:3]; r = []; P = {k: S*(v-t)+t for k, v in P.items()}
    for f in FING:
        i = tipi[f]; W = h.W[i]; p = S*(np.einsum('vij,vj->vi', np.tensordot(W, G, 1), h.V[i])+W@(B-t-np.einsum('bij,bj->bi', G, A)))+t; cc, zz = softlow(p, p[:, 2])
        if f in press: s, n = press[f]; g = goal(s, n, DX.get(c, {}).get(f, .92)); r += [4*(cc[0]-g[0]), 3*(cc[1]-g[1]+.35), 5*(zz-1.15)]
        else: r += [2*(P[f+'T'][k]-P0[f+'T'][k]-(0, 0, .25)[k]) for k in range(3)]
        ix_ = sub[subF[f]]; W = h.W[ix_]; p = S*(np.einsum('vij,vj->vi', np.tensordot(W, G, 1), h.V[ix_])+W@(B-t-np.einsum('bij,bj->bi', G, A)))+t; r += list(4*np.minimum(sdf(p)-.3, 0)*(sdf(p) < 5))
    r += list(12*(np.minimum(0, x-LO)+np.maximum(0, x-HI))[free])+list((.9*(x-x0))[free])
    r += list(9*apart(P, GAP))
    return np.array(r)
q = least_squares(res, x0[free], x_scale='jac', max_nfev=60); x = full(q.x); np.save(H+f'poses/{c}up.npy', x); v = world(x)[0]
print(c, 'lifted, fingertip heights cm', {f: round(float(v[W3[f] > .9][:, 2].min()), 2) for f in FING}, 'cost', round(q.cost, 2))
