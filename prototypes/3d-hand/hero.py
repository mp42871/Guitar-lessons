import sys; from scene import *; from pose import world as place, h, CH
tg, vw, out = sys.argv[1:4]; w = int(sys.argv[4]) if len(sys.argv) > 4 else 1000; sp = int(sys.argv[5]) if len(sys.argv) > 5 else 32
v, P, R = place(np.load(f'poses/{tg}.npy')); sc = reset(sp, (w, int(w*.72))); guitar([(a, b) for a, b in CH[tg[0]].values()]); o = mesh('hand', v, h.Q, h.UV); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1
o.data.materials.append(skin_material()); rig(); world_dark = 1; sc.view_settings.view_transform = 'AgX'
a, b = VIEWS[vw]; cam(a, b, up=(0, 1, 0), lens=70 if vw != 'close' else 60); render(f'out/{out}.png')
