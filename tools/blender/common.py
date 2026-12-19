"""Shared Blender helpers for Bite Route asset renders (run headless: blender -b --factory-startup --python <script>)."""
import bpy, math, os, sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets')


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Punchy'
    except Exception: s.view_settings.look = 'Punchy'
    try:
        s.eevee.taa_render_samples = 64
        s.eevee.use_shadows = True
    except Exception:
        pass
    world = bpy.data.worlds.new('w'); s.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.45, 0.55, 0.8, 1); bg.inputs[1].default_value = 0.35
    return s


def mat(name, color, rough=0.35, metal=0.0, coat=0.0, emit=None, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    for k in ('Coat Weight', 'Clearcoat'):
        if k in p.inputs: p.inputs[k].default_value = coat; break
    if sss and 'Subsurface Weight' in p.inputs:
        p.inputs['Subsurface Weight'].default_value = sss
    if emit:
        p.inputs['Emission Color'].default_value = (*emit[0], 1); p.inputs['Emission Strength'].default_value = emit[1]
    return m


def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)  # sRGB -> linear


def assign(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m)


def smooth(obj, level=2, bevel=None):
    if bevel:
        b = obj.modifiers.new('bevel', 'BEVEL'); b.width = bevel[0]; b.segments = bevel[1]; b.limit_method = 'NONE'
    if level:
        sd = obj.modifiers.new('sub', 'SUBSURF'); sd.levels = level; sd.render_levels = level
    for p in obj.data.polygons: p.use_smooth = True
    return obj


def lights(strength=1.0):
    def area(name, loc, energy, color, size):
        d = bpy.data.lights.new(name, 'AREA'); d.energy = energy * strength; d.color = color; d.size = size
        o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o)
        o.location = loc; o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return o
    area('key', (-3, -4, 6), 260, (1.0, 0.9, 0.78), 3)   # warm sun, top-left (matches references)
    area('fill', (4, -3, 2), 60, (0.75, 0.85, 1.0), 5)
    area('rim', (1, 5, 4), 220, (1.0, 0.97, 0.9), 2)


def camera(ortho=2.4, tilt=22, target=(0, 0, 0.3)):
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = ortho
    c = bpy.data.objects.new('cam', cd); bpy.context.scene.collection.objects.link(c)
    r = 10; t = math.radians(tilt)
    c.location = (target[0], target[1] - r * math.cos(t), target[2] + r * math.sin(t))
    c.rotation_euler = (Vector(target) - c.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = c
    return c


def render(path, w=512, h=512):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = w, h
    full = os.path.join(OUT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    s.render.filepath = full
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def add(kind, **kw):
    getattr(bpy.ops.mesh, f'primitive_{kind}_add')(**kw)
    return bpy.context.active_object
