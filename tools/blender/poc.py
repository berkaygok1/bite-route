"""Proof-of-concept: three ingredients rendered from scratch, to judge quality before full production."""
import sys, os, math, bpy
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa

# ---- mushroom
reset(); lights(); camera(2.9, target=(0, 0, 0.55))
cap = add('uv_sphere', radius=1, location=(0, 0, 0.75), segments=48, ring_count=24)
cap.scale = (1.05, 1.05, 0.62)
import bmesh
bm = bmesh.new(); bm.from_mesh(cap.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.05], context='VERTS')
bm.to_mesh(cap.data); bm.free()
sol = cap.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.18
smooth(cap, 2); assign(cap, mat('cap', hexc('#B9774A'), 0.45, sss=0.05))
gills = add('cylinder', radius=0.98, depth=0.06, location=(0, 0, 0.72), vertices=48)
smooth(gills, 1); assign(gills, mat('gill', hexc('#8A5A3C'), 0.8))
stem = add('cylinder', radius=0.36, depth=1.0, location=(0, 0, 0.25), vertices=32)
for v in stem.data.vertices:
    if v.co.z < 0: v.co.x *= 1.25; v.co.y *= 1.25
smooth(stem, 2, (0.12, 3)); assign(stem, mat('stem', hexc('#F4E6CF'), 0.5, sss=0.15))
render('../../docs/poc/mushroom.png')

# ---- tomato
reset(); lights(); camera(2.9, target=(0, 0, 0.6))
t = add('uv_sphere', radius=1, location=(0, 0, 0.5), segments=48, ring_count=24)
t.scale = (1.05, 1.05, 0.88)
smooth(t, 2); assign(t, mat('tom', hexc('#E8231A'), 0.22, coat=0.6))
for i in range(5):
    a = i * 2 * math.pi / 5
    leaf = add('cone', radius1=0.16, depth=0.7, location=(0.28 * math.cos(a), 0.28 * math.sin(a), 1.32), vertices=12)
    leaf.rotation_euler = (math.radians(75) * -math.sin(a), math.radians(75) * math.cos(a), 0)
    leaf.location.z = 1.28
    leaf.scale = (1, 0.45, 1); smooth(leaf, 1); assign(leaf, mat('leaf', hexc('#2E9E2E'), 0.5))
st = add('cylinder', radius=0.07, depth=0.35, location=(0, 0, 1.5)); smooth(st, 1); assign(st, mat('st', hexc('#3E7D22'), 0.6))
render('../../docs/poc/tomato.png')

# ---- pepperoni
reset(); lights(); camera(2.7, tilt=40, target=(0, 0, 0.2))
p = add('cylinder', radius=1, depth=0.22, location=(0, 0, 0.2), vertices=64)
smooth(p, 1, (0.08, 4)); assign(p, mat('pep', hexc('#C8261C'), 0.35, coat=0.4))
import random
random.seed(3)
fat = mat('fat', hexc('#F6B9A0'), 0.4)
for i in range(9):
    r = random.uniform(0.15, 0.75); a = random.uniform(0, 6.28)
    d = add('cylinder', radius=random.uniform(0.07, 0.13), depth=0.05, location=(r * math.cos(a), r * math.sin(a), 0.31), vertices=16)
    smooth(d, 1); assign(d, fat)
render('../../docs/poc/pepperoni.png')
