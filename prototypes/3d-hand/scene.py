"""Guitar neck plus posed hand for checking poses and skin in Cycles"""
import sys, json; from bl import *; import numpy as np
SL = 64.5; BT = .6
fretX = lambda n: -SL*(1-2**(-n/12)); tt = lambda x: max(0, -x)/32.25; halfW = lambda x: (4.35+min(tt(x), 1.4))/2; halfS = lambda x: (3.55+.75*tt(x))/2
strY = lambda s, x: halfS(x)*((s-1)/2.5-1); strZ = lambda x: .17+.2*tt(x); backD = lambda x: 1.6+.25*min(tt(x), 1.4)
def tube(name, pts, r, mat, seg=16):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; sp = c.splines.new('POLY'); sp.points.add(len(pts)-1)
    for q, p in zip(sp.points, pts): q.co = (*map(float, p), 1)
    c.bevel_depth = r; c.bevel_resolution = 4; c.use_fill_caps = True; o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(mat); return o
def guitar(press=()):
    rose = principled('rose', (.07, .032, .02), .45); mah = principled('mah', (.2, .07, .03), .3); met = principled('met', (.75, .73, .68), .22, Metallic=1); bone = principled('bone', (.8, .75, .62), .35)
    bronze = principled('bronze', (.75, .45, .2), .3, Metallic=1); blk = principled('blk', (.01, .009, .008), .2)
    X = np.linspace(0, fretX(14), 30); v = []; q = []
    for x in X:
        hw = halfW(x); v += [(x, -hw, 0), (x, hw, 0), (x, hw, -BT), (x, -hw, -BT)]
    for i in range(29):
        for k in range(4): a = 4*i+k; b = 4*i+(k+1) % 4; q.append((a, b, b+4, a+4))
    q += [(0, 1, 2, 3)]; o = mesh('board', v, q, smooth=False); o.data.materials.append(rose)
    v = []; q = []; K = 40
    for x in np.linspace(.6, fretX(14), 40):
        for j in range(K+1): a = math.pi*j/K; v.append((x, halfW(x)*math.cos(a), -BT-backD(x)*math.sin(a)))
    for i in range(39):
        for j in range(K): a = i*(K+1)+j; q.append((a, a+1, a+K+2, a+K+1))
    mesh('neck', v, q).data.materials.append(mah)
    for n in range(1, 14): x = fretX(n); tube('fret', [(x, -halfW(x)+.03, 0), (x, halfW(x)-.03, 0)], .105, met)
    for n in (3, 5, 7, 9): 
        x = (fretX(n-1)+fretX(n))/2; bpy.ops.mesh.primitive_circle_add(vertices=40, radius=.3, fill_type='NGON', location=(x, 0, .004)); bpy.context.object.data.materials.append(bone)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(.25, 0, -.24)); o = bpy.context.object; o.scale = (.5, 4.5, .72); o.data.materials.append(bone)
    v = [(.5, -2.3, -.15), (.5, 2.3, -.15), (4, 3.2, -.9), (7, 4.4, -1.6), (17, 4.5, -4), (17, -4.5, -4), (7, -4.4, -1.6), (4, -3.2, -.9)]; o = mesh('head', v, [tuple(reversed(range(8)))], smooth=False); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = 1.5; o.data.materials.append(blk)
    G = {1: .0165, 2: .022, 3: .033, 4: .044, 5: .058, 6: .072}; P = {s: n for s, n in press}
    for s in range(1, 7):
        a = (0, strY(s, 0), strZ(0)); L = [a]; xe = fretX(14)
        if s in P:       # pressed: the string dips to the board under the fingertip and bends over the fret
            n = P[s]; x = fretX(n)+.92; L += [(x, strY(s, x), .06+G[s]), (fretX(n), strY(s, fretX(n)), .105+G[s])]
        L.append((xe, strY(s, xe), strZ(xe))); hx = {6: 4.2, 5: 8.6, 4: 13, 1: 4.2, 2: 8.6, 3: 13}[s]; L.insert(0, (hx, (3 if s > 3 else -3), -.15-hx*.235+.3)); tube('str', L, G[s], bronze if s >= 3 else met)
VIEWS = {'angle': ((9.5, 5, 33), (-6.2, -1.6, .3)), 'front': ((-6.5, -1.2, 38), (-6.5, -1.6, 0)), 'player': ((-9, 17, 23), (-6.2, -1.2, .5)), 'low': ((-16, -16, 26), (-7, -2, .5)), 'back': ((-4, 8, -30), (-7, -2, 0)), 'close': ((3, 2, 19), (-6.7, -1.0, .8))}
def lights():
    world((.55, .62, .75), .35); c = (-6.5, -1.5, 0)
    area((14, 24, 26), c, 16, 9500, (1, .95, .88)); area((-34, 6, 24), c, 22, 4200, (.86, .92, 1)); area((4, -26, 14), c, 20, 1500, (1, .93, .88)); area((-6, 16, -26), c, 14, 5000, (.9, .95, 1))

def rig(k=1.0):
    '''the same lights the live page uses, as soft boxes'''
    world((.66, .72, .88), .26*k); c = (-7.5, -1.5, 0)
    area((-19, 19, 42), c, 18, 27000*k, (1, .92, .82)); area((26, -8, 30), c, 24, 3000*k, (1, .88, .80)); area((14, 6, -34), c, 14, 9000*k, (.86, .92, 1)); area((-10, -34, 6), c, 20, 900*k, (1, .82, .7))
def skin_material(sss=1.0, nstr=1.0):
    m = bpy.data.materials.new('skin'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); T = {}
    for k, cs in (('color', 'sRGB'), ('normal', 'Non-Color'), ('rough', 'Non-Color')):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'/tmp/claude-0/s/939347365559/scratchpad/hand2/out/skin-{k}.png'); t.image.colorspace_settings.name = cs; t.interpolation = 'Cubic'; T[k] = t
    nt.links.new(T['color'].outputs[0], b.inputs['Base Color']); nt.links.new(T['rough'].outputs[0], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nstr; nt.links.new(T['normal'].outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1, .35, .18); b.inputs['Subsurface Scale'].default_value = .16; b.inputs['Specular IOR Level'].default_value = .42; return m
