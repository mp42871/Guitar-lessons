"""Pack the hand for the web page: hand-data.js (shape, joints, poses, soft light) and the three skin maps as JPEG/WebP"""
import json, base64, os, sys; from pose import *; from PIL import Image
OUT = H+'site/'; os.makedirs(OUT, exist_ok=True); b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
z = np.load(H+'sculpt.npz', allow_pickle=True)
# one drawn point per (surface point, skin-map position)
key = np.concatenate([h.Q.reshape(-1, 1).astype(float), np.round(h.UV.reshape(-1, 2), 5)], 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
vid = h.Q.reshape(-1)[first]; uv = h.UV.reshape(-1, 2)[first]; q = inv.reshape(-1, 4); assert len(vid) < 65536
# split each four-sided face along its shorter diagonal
V = h.V; d1 = np.linalg.norm(V[h.Q[:, 0]]-V[h.Q[:, 2]], axis=1); d2 = np.linalg.norm(V[h.Q[:, 1]]-V[h.Q[:, 3]], axis=1); idx = np.where((d1 <= d2)[:, None], q[:, [0, 1, 2, 0, 2, 3]], q[:, [0, 1, 3, 1, 2, 3]]).reshape(-1)
W = h.W.copy();
top = np.argsort(-W, axis=1)[:, :4]; w4 = np.take_along_axis(W, top, 1); print('weight lost by keeping 4 joints: worst', round(float((1-w4.sum(1)).max()), 3)); w4 /= w4.sum(1, keepdims=True); w8 = np.round(w4*255).astype(int); w8[:, 0] += 255-w8.sum(1)
W4 = np.zeros_like(W); np.put_along_axis(W4, top, w8/255., 1); keepW = h.W
for t in ('G', 'C', 'D', 'Gup', 'Cup', 'Dup'):
    a = world(np.load(H+f'poses/{t}.npy'))[0]; h.W = W4; b = world(np.load(H+f'poses/{t}.npy'))[0]; h.W = keepW; print(t, 'biggest shift from packing, mm', round(10*float(np.linalg.norm(a-b, axis=1).max()), 3))
lo, hi = V.min(0), V.max(0); p16 = np.round((V-lo)/(hi-lo)*65535).astype(np.uint16); N = h.normals(V); n8 = np.round(N*127).astype(np.int8)
poses = {}; light = {}; LM = 2.0
for c in ('G', 'C', 'D'):
    for t, k in ((c, 'pressed'), (c+'up', 'lifted')):
        poses.setdefault(c, {})[k] = [round(float(a), 5) for a in np.load(H+f'poses/{t}.npy')]
        if os.path.exists(H+f'light/{t}.npy'): L = np.clip(np.load(H+f'light/{t}.npy'), 0, LM); light.setdefault(c, {})[k] = b64(np.round(np.sqrt(L/LM)*255).astype(np.uint8))
r = lambda a: [round(float(x), 5) for x in a]
data = dict(scale=S, count=len(V), lo=r(lo), hi=r(hi), pos=b64(p16), nor=b64(n8), vid=b64(vid.astype(np.uint16)), uv=b64(np.round(np.clip(uv, 0, 1)*65535).astype(np.uint16)), idx=b64(idx.astype(np.uint16)), si=b64(top.astype(np.uint8)), sw=b64(w8.astype(np.uint8)),
  bones=h.bones, base=h.BN, half=h.hb, parent=h.par, joints={k: r(v) for k, v in h.J.items()}, axes={k: [r(v[0]), r(v[1])] for k, v in h.ax.items()}, poses=poses, light=light, lightMax=LM)
open(OUT+'hand-data.js', 'w').write('/* 3D hand: shape from MakeHuman (CC0), re-jointed, sculpted, painted and lit for this app */\nwindow.HAND2 = '+json.dumps(data, separators=(',', ':'))+';\n')
for k, ql in (('color', 90), ('normal', 92), ('rough', 85)): im = Image.open(H+f'out/skin-{k}.png'); im.convert('L' if k == 'rough' else 'RGB').save(H+f'out/skin-{k}.jpg', quality=ql, subsampling=0)
open(OUT+'skin-data.js', 'w').write('/* skin colour, fine relief and shine, painted by code for this app */\nwindow.HAND2_SKIN = '+json.dumps({k: base64.b64encode(open(H+f'out/skin-{k}.jpg', 'rb').read()).decode() for k in ('color', 'normal', 'rough')})+';\n')
for f in sorted(os.listdir(OUT)): print(f, round(os.path.getsize(OUT+f)/1024), 'KB')
json.dump({c+'|'+k: np.round(world(np.load(H+f'poses/{t}.npy'))[0][::200], 4).tolist() for c in 'GCD' for t, k in ((c, 'pressed'), (c+'up', 'lifted'))}, open(H+'check.json', 'w'))
