"""Shape detail on the smooth surface, then skin maps (colour, surface detail, shine) painted by position on the resting hand."""
import ctypes, numpy as np, sys; from PIL import Image; from scipy import ndimage; from bl import *
z = np.load('rig.npz', allow_pickle=True); V0, Q0, W0 = z['V0'].copy(), z['Q0'], z['W']; UV0 = np.load('base.npz', allow_pickle=True)['UV']; BN = list(z['BN']); J = {n: p for n, p in zip(z['JN'], z['JP'])}
FING = ['index', 'middle', 'ring', 'pinky']; D = np.array([0, 0, 1.]); nrm = lambda a: a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); ga = lambda x, w: np.exp(-(x/w)**2)
# ---------- nails: round each plate into a proper nail shape ----------
NAIL = {'index': [173, 172, 894, 175, 174, 895], 'middle': [359, 358, 932, 361, 360, 933], 'ring': [970, 547, 546, 971], 'pinky': [731, 730, 1008, 733, 732, 1009], 'thumb': [847, 846, 848, 849]}
nailF = np.zeros(len(Q0), int); frame = {}
for k, (f, F) in enumerate(NAIL.items()):
    nailF[F] = k+1; a, b = J[f+'3'], J[f+'T']; y = nrm(b-a); vs = np.unique(Q0[F]); n = np.cross(V0[Q0[F][:, 2]]-V0[Q0[F][:, 0]], V0[Q0[F][:, 3]]-V0[Q0[F][:, 1]]).sum(0); n = nrm(n-y*(n@y)); x = np.cross(y, n)
    e = {}
    for q in Q0[F]:
        for i in range(4): e.setdefault(tuple(sorted((q[i], q[(i+1) % 4]))), []).append(1)
    rim = np.unique([p for p, c in e.items() if len(c) == 1]); P = V0[vs]; u, v = P@x, P@y; uc, vc = (u.min()+u.max())/2, (v.min()+v.max())/2; hu, hv = (u.max()-u.min())/2, (v.max()-v.min())/2
    if f == 'thumb': hv *= 1.08; vc += .0
    if f == 'ring': hv *= 1.0
    new = {}
    for i in vs:
        p = V0[i]; U, S = (p@x-uc)/hu, (p@y-vc)/hv
        if i in rim:
            m = 3.4 if S > 0 else 2.5; r = (abs(U)**m+abs(S)**m)**(1/m); U, S = U/r, S/r
        new[i] = V0[i]+x*(uc+U*hu*1.03-p@x)+y*(vc+S*hv*1.02-p@y)
    # the two loops of skin around the plate follow it, less and less
    mv = {i: new[i]-V0[i] for i in new}; cur = set(vs); seen = set(vs)
    for w in (.85, .4):
        nb = {}
        for q in Q0:
            for i in range(4):
                a1, b1 = q[i], q[(i+1) % 4]
                for s_, t_ in ((a1, b1), (b1, a1)):
                    if s_ in cur and t_ not in seen: nb.setdefault(t_, []).append(mv[s_])
        for i, l in nb.items(): mv[i] = np.mean(l, 0)*w
        cur = set(nb); seen |= cur
    for i, d in mv.items(): V0[i] = V0[i]+d
    c0 = V0[vs].mean(0); zc = max((V0[i]-c0)@n for i in vs)
    for i in vs: p = V0[i]; U = (p@x-uc)/hu; V0[i] = p+n*((zc-.13*hu/.5*U*U*.9)-(p-c0)@n)*.85      # even sideways curve
    frame[f] = (x, y, n, uc, vc, hu, hv)
# ---------- pack the skin map: hand large, forearm small in the free corner ----------
uv = UV0.reshape(-1, 2); fore = uv[:, 1] > .5; hnd = ~fore; a, b = uv[hnd].min(0), uv[hnd].max(0); s = .985/max(b-a); NU = np.zeros_like(uv); NU[hnd] = (uv[hnd]-a)*s+.0075
c, d = uv[fore].min(0), uv[fore].max(0); NU[fore] = (uv[fore]-c)*s*.42+np.array([.012, .985-(d-c)[1]*s*.42]); UVn = NU.reshape(-1, 4, 2)
# ---------- smooth surface ----------
def subdiv(V, Q, UV, lv, tag=None):
    reset(); o = mesh('h', V, Q, UV); m = o.modifiers.new('s', 'SUBSURF'); m.levels = lv; m.uv_smooth = 'PRESERVE_BOUNDARIES'; me = o.data
    at = me.attributes.new('tag', 'INT', 'FACE'); at.data.foreach_set('value', np.asarray(tag, np.int32))
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='s'); me = o.data
    v = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', v); q = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', q); u = np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv', u); t = np.zeros(len(me.polygons), np.int32); me.attributes['tag'].data.foreach_get('value', t)
    return v.reshape(-1, 3), q.reshape(-1, 4), u.reshape(-1, 4, 2), t
V, Q, UV, tag = subdiv(V0, Q0, UVn, 2, nailF); assert (Q == z['Q']).all()
def normals(p):
    n = np.cross(p[Q[:, 2]]-p[Q[:, 0]], p[Q[:, 3]]-p[Q[:, 1]]); o = np.zeros_like(p); [np.add.at(o, Q[:, k], n) for k in range(4)]; return nrm(o)
nv = np.zeros(len(V), bool); nv[Q[tag > 0].ravel()] = True
# ---------- where things are: helpers that work for vertices and for skin-map pixels ----------
def jf(f, k):          # frame at joint k of finger f: sideways, along, toward the back
    a = J[f'{f}{k-1}'] if k > 0 else J['wrist']; m = J[f'{f}{k}']; b = J[f'{f}{k+1}' if k < 3 else f+'T']; y = nrm(nrm(m-a)+nrm(b-m)); n = frame[f][2] if (f == 'thumb' and k > 1) else D; n = nrm(n-y*(n@y)); return m, np.cross(y, n), y, n
def local(P, f, k): m, x, y, n = jf(f, k); r = P-m; return r@x, r@y, r@n
own = lambda W, f, ks: W[:, [BN.index(f'{f}{k}') for k in ks]].sum(1)
WR = np.array([.15, .35, 0.])
def path(P, pts):      # distance in the hand plane to a polyline, plus how far along it
    best = np.full(len(P), 9.); at = np.zeros(len(P)); pts = np.asarray(pts, float); n = len(pts)-1
    for i in range(n): a, b = pts[i], pts[i+1]; d = b-a; t = np.clip(((P[:, :2]-a)@d)/(d@d), 0, 1); r = np.linalg.norm(P[:, :2]-a-t[:, None]*d, axis=1); m = r < best; best[m] = r[m]; at[m] = (i+t[m])/n
    return best, at
def smooth_path(pts, k=8):
    pts = np.asarray(pts, float); t = np.arange(len(pts)); from scipy.interpolate import CubicSpline; return CubicSpline(t, pts)(np.linspace(0, len(pts)-1, (len(pts)-1)*k+1))
TEND = {f: smooth_path([J[f+'1'][:2]+[0, .1], J[f+'1'][:2]*.62+WR[:2]*.38, J[f+'1'][:2]*.3+WR[:2]*.7, WR[:2]]) for f in FING}
VEIN = [smooth_path(p) for p in ([(.9, 6.4), (.7, 5.4), (1.15, 4.4), (1.0, 3.2), (1.5, 1.9), (1.75, .4), (1.6, -1.5)], [(-.9, 6.6), (-1.0, 5.6), (-.55, 4.7), (-.75, 3.7), (-.35, 2.6), (.1, 1.3), (.9, .3), (1.5, -.7)], [(-2.0, 5.6), (-1.75, 4.6), (-1.1, 4.0), (-.75, 3.6)], [(1.1, 4.4), (.4, 3.9), (-.4, 3.0)])]
def macro(P, N, W):
    """bumps big enough to change the outline (cm)"""
    dor = sm(.15, .7, N@D); h = np.zeros(len(P)); pal = 1-sum(own(W, f, (1, 2, 3)) for f in FING)
    for f, A in zip(FING, (.075, .095, .075, .06)):
        u, v, w = local(P, f, 1); h += A*ga(u, .48)*ga(v+.05, .55)*dor*(own(W, f, (0, 1)) > .3)
        r, t = path(P, TEND[f]); h += .05*ga(r, .16)*dor*sm(0, .12, t)*(1-sm(.6, .98, t))*sm(-.1, .6, pal)
        for k, B in ((2, .022), (3, .012)): u, v, w = local(P, f, k); h += B*ga(v, .33)*(own(W, f, (1, 2, 3)) > .5)*(.6+.4*dor)
    for a, b in zip(FING[:-1], FING[1:]):
        m = (J[a+'1']+J[b+'1'])/2; r = P-m; h -= .085*ga(r[:, 0], .3)*ga(r[:, 1]+.0, .75)*dor*sm(.2, .8, pal)
    for p, A in zip(VEIN, (.032, .03, .024, .02)): r, t = path(P, p); h += A*ga(r, .13)*dor*sm(0, .15, t)*sm(.3, .9, pal)
    st = np.array([-2.05, -1.1]); h += .16*ga(np.linalg.norm(P[:, :2]-st, axis=1), .75)*sm(-.1, .6, N@D)            # wrist bone on the little-finger side
    return h
N = normals(V); h = macro(V, N, W0); h[nv] = 0
V = V+N*h[:, None]; N = normals(V)
np.savez('sculpt.npz', V=V, Q=Q, UV=UV, W=W0, tag=tag, BN=BN, JN=list(J), JP=np.array(list(J.values())), nail=np.array([np.concatenate(frame[f][:3]+(np.array(frame[f][3:]),)) for f in NAIL]))
# ---------- skin maps ----------
S = int(sys.argv[1]) if len(sys.argv) > 1 else 2048; lib = ctypes.CDLL('./tex.so'); fp = lambda a: a.ctypes.data_as(ctypes.c_void_p)
TQ = np.concatenate([np.stack([np.arange(len(Q))]*3, 1)*4+[0, 1, 2], np.stack([np.arange(len(Q))]*3, 1)*4+[0, 2, 3]]); tuv = UV.reshape(-1, 2)[TQ].astype(np.float32).reshape(-1).copy()
tri = -np.ones(S*S, np.int32); bar = np.zeros((S*S, 3), np.float32); lib.raster(len(TQ), fp(tuv), S, S, fp(tri), fp(bar)); ok = tri >= 0; ii = np.where(ok)[0]
vi = Q.reshape(-1)[TQ[tri[ii]]]; B = bar[ii]; lerp = lambda A: np.einsum('ij,ij...->i...', B, A[vi].astype(np.float32)); P, NN, W = lerp(V), nrm(lerp(N)), lerp(W0); nailt = tag[TQ[tri[ii], 0]//4]; print('skin pixels', len(ii))
def fbm(f, o=4, s=0, A=(1, 1, 1)): q = (P*np.array(A, np.float32)).astype(np.float32).copy(); r = np.zeros(len(P), np.float32); lib.fbm(ctypes.c_long(len(P)), fp(q), ctypes.c_float(f), o, s, fp(r)); return r
def cell(X, s): q = X.astype(np.float32).copy(); a, b, c = (np.zeros(len(P), np.float32) for _ in range(3)); lib.worley(ctypes.c_long(len(P)), fp(q), s, fp(a), fp(b), fp(c)); return a, b, c
fing = {f: own(W, f, (1, 2, 3)) for f in FING+['thumb']}; fin = sum(fing.values()); dor = sm(-.1, .5, NN@D); warp = fbm(2.2, 3, 5)
# finger-aligned coordinates so fine lines run across the fingers and diagonally over the back of the hand
ax = np.zeros_like(P); X = P.copy(); red = np.zeros(len(P)); H = np.zeros(len(P)); dark = np.zeros(len(P)); knob = np.zeros(len(P)); tipm = np.zeros(len(P))
for f in FING+['thumb']:
    w = fing[f] > .45; big = {'pinky': .8, 'thumb': 1.15}.get(f, 1.)
    dn = frame[f][2]
    for k in ((2, 3) if f != 'thumb' else (2, 3)):
        u, v, wz = local(P, f, k); m, xx, yy, nn = jf(f, k); up = sm(.0, .55, NN@(dn if f == 'thumb' or k == 3 else D)); dn_ = sm(.25, .75, -(NN@(dn if f == 'thumb' or k == 3 else D)))
        nz = fbm(3.0, 3, 11+k)*.055+fbm(9, 2, 31+k)*.012; top = w & (up > 0)
        lines = [(-.44, .35), (-.31, .7), (-.19, .95), (-.08, 1.), (.03, .8), (.13, 1.), (.25, .85), (.38, .5)] if k == 2 else [(-.17, .5), (-.07, .9), (.03, 1.), (.14, .6)]
        dep = .0120 if k == 2 else .0085
        for c, amp in lines:
            c = c*big; vv = c*np.sqrt(np.clip(1-(u/(.85*big))**2, .05, 1))+nz; g = ga(v-vv, .017+.008*abs(warp)); H -= dep*amp*g*up*ga(u, .55*big)**.7*w; dark += .5*amp*g*up*ga(u, .5*big)*w
        fold = ga(v, .36*big)*ga(u, .6*big)*up*w; knob += fold*(1. if k == 2 else .55)
        for c in ((-.055, .06) if k == 2 else (0.,)):
            g = ga(v-c*big-nz*.7-.08*(u/.8)**2, .02); H -= .016*g*dn_*w; dark += .8*g*dn_*w
    a, b = J[f+'3'], J[f+'T']; t = (P-a)@nrm(b-a)/np.linalg.norm(b-a); tipm += sm(.35, 1.0, t)*(own(W, f, (3,)) > .5)
for f in FING:                                   # base knuckles
    u, v, _ = local(P, f, 1); m = ga(u, .62)*ga(v, .5)*dor*(own(W, f, (0, 1)) > .3); knob += .8*m
    for c in (-.3, -.17, -.05, .08, .2, .33): g = ga(v-c*np.sqrt(np.clip(1-(u/1.1)**2, .05, 1))-fbm(2.5, 3, 70)*.09, .02); H -= .0042*g*m
# palm lines
for p, d_ in ((smooth_path([(2.4, 5.6), (1.2, 5.3), (.1, 4.3), (-.4, 3.0), (-.3, 1.6), (0, .6)]), .02), (smooth_path([(2.4, 5.7), (1., 5.5), (-.6, 4.9), (-1.9, 3.9)]), .016), (smooth_path([(-2.6, 5.5), (-1.3, 6.1), (0., 6.5), (.9, 7.1)]), .018)):
    r, t = path(P, p); g = ga(r+fbm(4, 2, 80)*.03, .03)*(1-dor)*(1-fin); H -= d_*g; dark += .8*g
# fine skin pattern: small diamond cells, long across the finger
q = P.copy(); q[:, 1] *= 1.35; q += .035*np.stack([fbm(7, 2, 41), fbm(7, 2, 42), fbm(7, 2, 43)], 1)
f1, f2, cid = cell(q/.085, 7); edge = np.exp(-((f2-f1)/.16)**2); g1, g2, _ = cell(q/.19+7, 9); edge2 = np.exp(-((g2-g1)/.13)**2)
back = np.clip(dor*1.1, 0, 1); micro = -(edge*.0012+edge2*.0014)*(.35+.65*back)+(cid-.5)*.0005*back
palmr = (1-back)*np.maximum(fin, .4); ridg = np.sin((P[:, 1]*1.0+P[:, 0]*.35+fbm(1.2, 2, 50)*.5)*2*np.pi/.05)*.0005*palmr                                   # fingerprint-like ridges
H += (micro+ridg)*(nailt == 0)+fbm(1.8, 4, 60)*.004*(nailt == 0)+fbm(14, 3, 61)*.0011*(nailt == 0)
# nails: smooth plate with faint lengthwise lines
nu = np.zeros(len(P)); ns = np.zeros(len(P)); lun = np.zeros(len(P)); free = np.zeros(len(P))
for k, f in enumerate(NAIL):
    m = nailt == k+1; x, y, n, uc, vc, hu, hv = frame[f]; U, Sx = (P@x-uc)/hu, (P@y-vc)/hv; nu[m], ns[m] = U[m], Sx[m]; H[m] = (np.sin(U*hu*2*np.pi/.045+warp*2)*.00022)[m]
    cl = np.hypot(U/.62, (Sx+1.02)/.52); lun[m] = (1-sm(.75, 1.05, cl))[m]*(1. if f in ('thumb', 'index', 'middle') else .55); ed = .80+.10*U*U*0; free[m] = sm(ed-.03, ed+.03, Sx-.09*(1-U*U))[m]
# soft groove where the nail meets the skin, from the distance to the nail outline
img = np.zeros(S*S); img[ii] = nailt > 0; img = img.reshape(S, S); inn = ndimage.distance_transform_edt(img); outd = ndimage.distance_transform_edt(1-img); pos = np.zeros((S*S, 3), np.float32); pos[ii] = P; pos = pos.reshape(S, S, 3)
okk = ok.reshape(S, S); du = np.linalg.norm(np.roll(pos, -1, 1)-pos, axis=2); dv = np.linalg.norm(np.roll(pos, -1, 0)-pos, axis=2); ed = okk & np.roll(okk, -1, 0) & np.roll(okk, -1, 1); tx = np.where(ed, np.maximum(np.sqrt(du*dv), 1e-4), np.nan); med = np.nanmedian(tx); print('one pixel is', round(float(med), 4), 'cm'); tx = np.nan_to_num(np.where(tx > .06, med, tx), nan=med)
dist = np.where(img > 0, -inn, outd)*ndimage.gaussian_filter(tx, 2); dq = dist.reshape(-1)[ii]; near = (abs(dq) < .3)
H += np.where(near & (nailt == 0), -.010*ga(dq, .035)+.010*ga(dq-.085, .06), 0)+np.where(nailt > 0, -.007*ga(dq, .03), 0); groove = ga(dq, .032)*near
# ---------- colour ----------
lin = lambda c: np.where(np.array(c)/255. <= .04045, np.array(c)/255./12.92, ((np.array(c)/255.+.055)/1.055)**2.4); srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.clip(c, 0, None)**(1/2.4)-.055)
base = lin((222, 172, 146)); pinkc = lin((216, 138, 118)); pale = lin((233, 192, 163)); C = np.repeat(base[None], len(P), 0); mix = lambda A, c, t: A+(np.asarray(c)-A)*np.clip(t, 0, 1)[:, None]
blood = fbm(.9, 4, 90)*.35+fbm(3.5, 3, 91)*.22; C = mix(C, pale, .28*back*(1-fin)+.25*np.clip(-blood, 0, 1)); C = mix(C, pinkc, np.clip(.10+.30*np.clip(knob, 0, 1)+.38*np.clip(tipm, 0, 1)+.26*(1-back)+.10*np.clip(blood, 0, 1), 0, .85))
for p in VEIN: r, t = path(P, p); C = mix(C, lin((176, 160, 146)), .20*ga(r, .15)*dor*(1-fin)*sm(0, .15, t))
C *= (1+.035*fbm(5, 4, 92)+.035*fbm(22, 2, 93)+.05*(cid-.5)*back)[:, None]; C *= (1-.10*np.clip(edge*.6+edge2*.6, 0, 1)*(.35+.65*back))[:, None]; C = C*(1-np.clip(dark, 0, 1)[:, None]*np.array([.16, .30, .32])); s1, _, sid = cell(P/.33, 23); C = mix(C, lin((170, 110, 82)), .22*sm(.13, .05, s1)*(sid > .72)*back)
bed = lin((226, 160, 146)); C[nailt > 0] = mix(np.repeat(bed[None], len(P), 0), lin((236, 199, 186)), .75*lun+.18*ns*0+.18*np.clip(1-abs(nu), 0, 1))[nailt > 0]; C = np.where((free > 0)[:, None], C+(lin((238, 226, 212))-C)*(free*.85)[:, None], C)
C = C*(1-groove[:, None]*np.array([.20, .36, .38])); R = np.where(nailt > 0, .24, .47-.05*tipm+.05*edge+.06*knob+.05*fbm(6, 3, 95)); R = np.clip(R+groove*.2*(nailt == 0), .2, .95)
# ---------- detail directions from height ----------
Hi = np.full(S*S, np.nan); Hi[ii] = H
def fill(img2, k):
    a = img2.reshape(S, S, -1); idx = ndimage.distance_transform_edt(~okk, return_distances=False, return_indices=True); return a[idx[0], idx[1]]
Hf = fill(np.nan_to_num(Hi), 0)[..., 0]; Pf = fill(pos, 0); dPu = (np.roll(Pf, -1, 1)-np.roll(Pf, 1, 1))/2; dPv = (np.roll(Pf, -1, 0)-np.roll(Pf, 1, 0))/2; hu_ = (np.roll(Hf, -1, 1)-np.roll(Hf, 1, 1))/2; hv_ = (np.roll(Hf, -1, 0)-np.roll(Hf, 1, 0))/2
E, Fm, Gm = (dPu**2).sum(2), (dPu*dPv).sum(2), (dPv**2).sum(2); det = np.maximum(E*Gm-Fm**2, 1e-12); gu2, gv2 = Gm/det, E/det; g = np.sqrt(np.maximum(gu2, gv2)); jump = (np.sqrt(E) > .08) | (np.sqrt(Gm) > .08)
nx, ny = -hu_*g, -hv_*g; nx[jump] = 0; ny[jump] = 0; L = np.sqrt(nx**2+ny**2+1); T = np.stack([nx/L, ny/L, 1/L], 2)*.5+.5
core = ndimage.binary_erosion(okk, iterations=1); ids, (iy, ix_) = ndimage.distance_transform_edt(~core, return_indices=True); far = ids > 24; T = T[iy, ix_]; T[far] = (.5, .5, 1.)
def pad(a): a = a.reshape(S, S, -1)[iy, ix_]; a[far] = a[core].mean(0); return a
flip = lambda a: a[::-1]; Ci = np.zeros((S*S, 3)); Ci[ii] = np.clip(srgb(C), 0, 1); Ri = np.zeros(S*S); Ri[ii] = R
Image.fromarray((flip(pad(Ci))*255+.5).astype(np.uint8)).save('out/skin-color.png'); Image.fromarray((flip(T)*255+.5).astype(np.uint8)).save('out/skin-normal.png'); Image.fromarray((flip(pad(Ri)[..., 0])*255+.5).astype(np.uint8)).save('out/skin-rough.png')
print('height range cm', np.round(np.percentile(H, [0, 1, 50, 99, 100]), 4))
