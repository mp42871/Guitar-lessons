"""Soft light on the hand for one pose (window-like key light, sky, light passing through skin), stored per point of the surface"""
import sys, time; from scene import *; from pose import world as place, h, CH
tg = sys.argv[1]; sp = int(sys.argv[2]) if len(sys.argv) > 2 else 96; t0 = time.time()
v, P, R = place(np.load(f'poses/{tg}.npy')); sc = reset(sp); sc.render.threads = int(sys.argv[3]) if len(sys.argv) > 3 else 4; ch = tg[0]
guitar([(a, b) for a, b in CH[ch].values()] if 'up' not in tg else [])
ALB = np.array([.72, .40, .29]); o = mesh('hand', v, h.Q); m = bpy.data.materials.new('b'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
b.inputs['Base Color'].default_value = (*ALB, 1); b.inputs['Roughness'].default_value = .6; b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Subsurface Weight'].default_value = 1; b.inputs['Subsurface Radius'].default_value = (1, .35, .18); b.inputs['Subsurface Scale'].default_value = .15; o.data.materials.append(m)
rig()
ca = o.data.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = ca
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.target = 'VERTEX_COLORS'; sc.cycles.use_denoising = False
bpy.ops.object.bake(type='COMBINED', target='VERTEX_COLORS')
c = np.zeros(len(v)*4, np.float32); o.data.color_attributes['light'].data.foreach_get('color', c); L = c.reshape(-1, 4)[:, :3]/ALB
E = np.unique(np.sort(np.concatenate([h.Q[:, [i, (i+1) % 4]] for i in range(4)]), 1), axis=0); dg = np.bincount(E.ravel(), minlength=len(v))
for _ in range(2): s = np.zeros_like(L); np.add.at(s, E[:, 0], L[E[:, 1]]); np.add.at(s, E[:, 1], L[E[:, 0]]); L = .5*L+.5*s/dg[:, None]
np.save(f'light/{tg}.npy', L); print(tg, 'light percentiles', np.round(np.percentile(L, [1, 25, 50, 75, 99], axis=0), 2).tolist(), 'sec', round(time.time()-t0, 1))
