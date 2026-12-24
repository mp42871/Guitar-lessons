"""small Blender helpers shared by the build scripts"""
import bpy, numpy as np, math
from mathutils import Vector, Matrix
def reset(samples=48, res=(1000, 1000)):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100
    s.render.threads_mode = 'FIXED'; s.render.threads = 4
    w = bpy.data.worlds.new('w'); s.world = w; return s
def mesh(name, V, Q, UV=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in q) for q in Q]); me.validate()
    if UV is not None:
        l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.asarray(UV, np.float32).reshape(-1))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def area(loc, target, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def cam(loc, target, up=(0, 0, 1), lens=85, ortho=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o)
    z = (Vector(loc) - Vector(target)).normalized(); x = Vector(up).cross(z).normalized(); y = z.cross(x)
    o.matrix_world = Matrix.Translation(loc) @ Matrix((x, y, z)).transposed().to_4x4()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    c.clip_end = 2000; bpy.context.scene.camera = o; return o
def world(color, strength):
    w = bpy.context.scene.world; w.use_nodes = True; nt = w.node_tree
    b = next((n for n in nt.nodes if n.type == 'BACKGROUND'), None)
    if b is None:
        b = nt.nodes.new('ShaderNodeBackground'); o = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = strength
def principled(name, color=(.8, .8, .8), rough=.5, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
def render(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
