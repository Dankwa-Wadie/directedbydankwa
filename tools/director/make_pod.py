# The boss's flower pod: a fleshy bud the final form blooms out of. Builds and exports finalcut/finale/pod.glb.
#   blender -b --factory-startup -P tools/director/make_pod.py -- finalcut/finale/pod.glb [save.blend]
# Nodes: podBulb, podCore (glowing heart), petal0..5. Each petal's origin is its hinge; its mesh stands upright
# (closed/open tilt is done in the game about the hinge), already turned to its angle i/6 of a turn.
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mat(name, rgb, emit=None, k=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = 0.55
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = k
    return m
M_OUT, M_IN, M_VEIN = mat('pod_out', (0.10, 0.015, 0.025)), mat('pod_in', (0.42, 0.05, 0.06)), mat('pod_vein', (0.85, 0.05, 0.05), (0.8, 0.03, 0.03), 1.0)
M_CORE = mat('pod_core', (1.0, 0.35, 0.15), (1.0, 0.25, 0.08), 3.0)
def obj(name, bm, mats, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = loc; return o
H, R0, NU, NV = 2.3, 0.42, 9, 16
for i in range(6):
    a = i / 6 * 2 * math.pi; rad, tan = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    bm = bmesh.new(); grid = []
    for j in range(NV + 1):
        v = j / NV; w = 0.62 * math.sin(math.pi * min(1, v ** 0.75)) + 0.02; row = []
        for k in range(NU + 1):
            u = -1 + 2 * k / NU
            r_off = 0.28 * math.sin(math.pi * v) - 0.22 * (u * u) * w   # bowed out, cupped in
            row.append(bm.verts.new(rad * r_off + tan * (u * w) + Vector((0, 0, v * H))))
        grid.append(row)
    for j in range(NV):
        for k in range(NU):
            f = bm.faces.new((grid[j][k], grid[j][k + 1], grid[j + 1][k + 1], grid[j + 1][k]))
            f.material_index = 2 if k == NU // 2 else 0   # a glowing vein down the middle
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.035)
    for f in bm.faces:   # inner face is paler flesh
        if f.material_index == 0 and f.normal.dot(rad) < -0.2: f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    obj(f'petal{i}', bm, [M_OUT, M_IN, M_VEIN], tuple(rad * R0))
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1.0)
bmesh.ops.scale(bm, vec=(0.72, 0.72, 0.45), verts=bm.verts); bmesh.ops.triangulate(bm, faces=bm.faces[:]); obj('podBulb', bm, [M_OUT])
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.38); bmesh.ops.translate(bm, vec=(0, 0, 0.75), verts=bm.verts); obj('podCore', bm, [M_CORE])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_animations=False, export_yup=True)
if len(A) > 1: bpy.ops.wm.save_as_mainfile(filepath=A[1])
print('wrote', OUT)
