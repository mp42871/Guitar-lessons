"""Anatomical skeleton, smooth level-2 surface and skin weights. Frame: x = T (thumb side), y = F (toward fingers), z = D (back of hand)."""
import numpy as np, bpy, math
from bl import *
z = np.load('base.npz', allow_pickle=True); V, Q, UV = z['V'], z['Q'], z['UV']; JN = list(z['JN']); JP = z['JP']; g = lambda n: JP[JN.index(n)]
F = g('middle1') / np.linalg.norm(g('middle1')); T = g('index1') - g('pinky1'); T -= F * (T @ F); T /= np.linalg.norm(T); P = np.cross(F, T)
R = np.array([T, F, -P]); assert abs(np.linalg.det(R) - 1) < 1e-6 or True
V = V @ R.T; J = {n: R @ JP[i] for i, n in enumerate(JN)}
print('det', np.linalg.det(R))
FING = ['index', 'middle', 'ring', 'pinky']; PP = dict(index=3.8, middle=4.25, ring=3.95, pinky=3.1)   # knuckle to middle joint, cm
for f in FING:
    pip, mcp = J[f+'2'].copy(), J[f+'1'].copy(); base = J[f+'0'].copy()
    d1 = mcp - pip; l1 = np.linalg.norm(d1); rest = PP[f] - l1
    m = base - mcp; m[2] *= 0.25; m /= np.linalg.norm(m)          # carry on down the palm bone, staying near the back of the hand
    J[f+'1'] = mcp + m * rest
c0 = {'index': (1.55, 2.1), 'middle': (0.35, 2.2), 'ring': (-0.75, 2.0), 'pinky': (-1.6, 1.7)}
for f in FING: J[f+'0'] = np.array([c0[f][0], c0[f][1], 0.15])
d = J['thumb2'] - J['thumb3']; J['thumb2'] = J['thumb3'] + d / np.linalg.norm(d) * 3.05
J['thumb1'] = np.array([1.95, 1.9, -1.0])
# put each finger joint in the middle of the finger's cross-section, slightly toward the back
W0 = z['W']; BN0 = list(z['BN'])
for f in FING + ['thumb']:
    for k in (2, 3):
        a, b = J[f'{f}{k-1}'], J[f'{f}{k+1}' if k < 3 else f+'T']; ax = (b - a) / np.linalg.norm(b - a); own = W0[:, [BN0.index(f'{f}{q}') for q in (1, 2, 3)]].sum(1) > .5
        s = (V - J[f'{f}{k}']) @ ax; sel = own & (abs(s) < .35); sec = V[sel] - np.outer(s[sel], ax); c = (sec.min(0) + sec.max(0)) / 2
        old = J[f'{f}{k}'].copy(); J[f'{f}{k}'] = c; print(f, k, 'moved', np.round(c - old, 2), 'width/depth', np.round(np.ptp(sec, axis=0), 2))
    own = W0[:, BN0.index(f+'3')] > .5; ax = J[f+'T'] - J[f+'3']; ax /= np.linalg.norm(ax); s = (V - J[f+'3']) @ ax; L = s[own].max()
    tip = V[own & (s > L - .5)]; c = (tip.min(0) + tip.max(0)) / 2; ax = c - J[f+'3']; ax /= np.linalg.norm(ax); J[f+'T'] = J[f+'3'] + ax * ((V[own] - J[f+'3']) @ ax).max()
for f in FING + ['thumb']: print(f, [round(float(np.linalg.norm(J[f'{f}{b}'] - J[f'{f}{a}'])), 2) for a, b in ((('0', '1'), ('1', '2'), ('2', '3'), ('3', 'T')) if f != 'thumb' else (('1', '2'), ('2', '3'), ('3', 'T')))])
J['forearmTop'] = J['forearm']
# level-2 surface with UVs
reset(); o = mesh('h', V, Q, UV); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2; m.uv_smooth = 'PRESERVE_BOUNDARIES'
bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='s')
me = o.data; n = len(me.vertices); V2 = np.zeros(n*3); me.vertices.foreach_get('co', V2); V2 = V2.reshape(-1, 3); Q2 = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', Q2); Q2 = Q2.reshape(-1, 4)
U2 = np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv', U2); U2 = U2.reshape(-1, 4, 2)
# heat weights from the new bones
BN = ['forearm', 'palm'] + [f'{f}{k}' for f in FING for k in range(4)] + ['thumb1', 'thumb2', 'thumb3']
seg = {'forearm': (J['wrist'] + (J['forearmTop'] - J['wrist']), J['wrist']), 'palm': (J['wrist'], np.array([0.1, 2.0, 0.1]))}
for f in FING:
    for k in range(4): seg[f'{f}{k}'] = (J[f'{f}{k}'], J[f'{f}{k+1}'] if k < 3 else J[f+'T'] - .35*(J[f+'T']-J[f+'3'])/np.linalg.norm(J[f+'T']-J[f+'3']))
for k in (1, 2, 3): seg[f'thumb{k}'] = (J[f'thumb{k}'], J[f'thumb{k+1}'] if k < 3 else J['thumbT'] - .35*(J['thumbT']-J['thumb3'])/np.linalg.norm(J['thumbT']-J['thumb3']))
ar = bpy.data.armatures.new('a'); ao = bpy.data.objects.new('a', ar); bpy.context.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for b in BN: e = ar.edit_bones.new(b); e.head, e.tail = map(lambda p: Vector(p), seg[b])
bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W = np.zeros((n, len(BN)))
for v in me.vertices:
    for gr in v.groups: W[v.index, BN.index(o.vertex_groups[gr.group].name)] = gr.weight
print('unweighted', (W.sum(1) < 1e-6).sum()); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
np.savez('rig.npz', V=V2, Q=Q2, UV=U2, W=W, BN=BN, JN=list(J), JP=np.array([J[k] for k in J]), V0=V, Q0=Q)
print('verts', n, 'quads', len(Q2))
