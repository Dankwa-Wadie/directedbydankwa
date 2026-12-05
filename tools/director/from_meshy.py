# FINAL CUT · turn the Meshy image-to-3D director into the game's jointed model.
# blender -b -P tools/director/from_meshy.py -- <meshy.glb> <out_dir>
# Decimates to ~40k triangles, cuts the mesh into the 10 rigid parts finale/index.html hinges (by face position),
# keeps only the colour texture (1024px; the cel shader ignores the rest) and writes <out_dir>/director.glb.
import bpy, bmesh, sys, os
from mathutils import Vector
src, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
o = [x for x in S.objects if x.type == 'MESH'][0]; bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# measured on the Meshy model (Blender Z up, faces -Y, his right -X): feet at z -.952, height 1.903
Z0, K = -.952, 1.75 / 1.903
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .04; bpy.ops.object.modifier_apply(modifier='d')

def part(c):   # which rigid part a face belongs to, from its centre (pre-scale coords)
    x, y, z = c; s = 'R' if x < 0 else 'L'
    if z > .6: return 'head'
    arm = y < .07 and z > -.2 and z < .56 and (abs(x) > .27 if z < .05 else abs(x) > .19)
    if arm and z < -.03: return 'cut' + s   # the fused fist: replaced by a jointed hand
    if arm: return ('upperArm' if z > .2 else 'foreArm') + s
    if z < -.02: return ('thigh' if z > -.48 else 'shin') + s
    return 'chest'
PIV = {'chest': (0, 0, 0), 'head': (0, 0, .6), 'upperArmR': (-.25, 0, .5), 'upperArmL': (.25, 0, .5), 'foreArmR': (-.3, 0, .2), 'foreArmL': (.3, 0, .2),
       'thighR': (-.1, 0, -.02), 'thighL': (.1, 0, -.02), 'shinR': (-.14, 0, -.48), 'shinL': (.14, 0, -.48)}
names = list(PIV)
bm = bmesh.new(); bm.from_mesh(o.data); cut = {'R': [], 'L': []}, []
cut, dead = cut
for f in bm.faces:
    c = f.calc_center_median(); n = part(c)
    if n.startswith('cut'): cut[n[3]].append(c.copy()); dead.append(f)
    else: f.material_index = names.index(n)
bmesh.ops.delete(bm, geom=dead, context='FACES')
WRIST = {s: Vector((sum(c.x for c in v) / len(v), sum(c.y for c in v) / len(v), max(c.z for c in v))) for s, v in cut.items()}   # where each fist was
bm.to_mesh(o.data); bm.free()
mat = o.data.materials[0]
for n in names[1:]: c = mat.copy(); c.name = 'part:' + n; o.data.materials.append(c)   # a named slot per part, so separate-by-material splits them
o.data.materials[0] = mat.copy(); o.data.materials[0].name = 'part:chest'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
for ob in [x for x in S.objects if x.type == 'MESH']:
    n = ob.data.materials[ob.data.polygons[0].material_index].name[5:] if len(ob.data.polygons) else None
    if n not in PIV: bpy.data.objects.remove(ob); continue
    ob.name = n; ob.data.materials.clear(); ob.data.materials.append(mat)
    for v in ob.data.vertices: v.co = Vector((v.co.x * K, v.co.y * K, (v.co.z - Z0) * K))   # feet on the floor, game height
    px, py, pz = PIV[n]; S.cursor.location = (px * K, py * K, (pz - Z0) * K)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
# ---------- jointed hands: fingerless gloves (palm, cuff, red tab), three-segment fingers and a thumb, each segment hinged ----------
def hexc(h): return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
def flat(name, col):
    m = bpy.data.materials.new(name); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = col; return m
GLOVE, SKIN, RED = flat('glove', hexc('1b1b1d')), flat('skin', hexc('7a4a30')), flat('tab', hexc('b3261e'))
def obj(name, at, build):
    bm = bmesh.new(); build(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); S.collection.objects.link(ob); ob.location = at
    for p in me.polygons: p.use_smooth = True
    return ob
def capsule(bm, a, b, r, mi):   # a rounded segment from a to b (object-local)
    d = Vector(b) - Vector(a)
    m = bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r, radius2=r * .92, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=rot, verts=m['verts']); bmesh.ops.translate(bm, vec=(Vector(a) + Vector(b)) / 2, verts=m['verts'])
    s = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=r * 1.05); bmesh.ops.translate(bm, vec=Vector(b), verts=s['verts'])
    for f in bm.faces:
        if f.material_index == 0 and mi: pass
    return m['verts'] + s['verts']
def setmat(ob, mats, idx=None):
    for m in mats: ob.data.materials.append(m)
    if idx:
        for p in ob.data.polygons: p.material_index = idx(p.center)
for s, k in (('R', -1), ('L', 1)):
    w = WRIST[s]; W = Vector((w.x * K, w.y * K, (w.z - Z0) * K))   # wrist, in game units
    def palm(bm):
        b = bmesh.ops.create_cube(bm, size=1)['verts']; bmesh.ops.scale(bm, vec=(.04, .085, .095), verts=b); bmesh.ops.translate(bm, vec=(0, 0, -.05), verts=b)
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=.012, segments=2, affect='EDGES')
        c = bmesh.ops.create_cone(bm, cap_ends=False, segments=14, radius1=.05, radius2=.05, depth=.03)['verts']; bmesh.ops.scale(bm, vec=(.85, 1.1, 1), verts=c)   # cuff
        t = bmesh.ops.create_cube(bm, size=1)['verts']; bmesh.ops.scale(bm, vec=(.004, .025, .025), verts=t); bmesh.ops.translate(bm, vec=(-k * .022, 0, -.03), verts=t)   # the red tab on the back
    h = obj('hand' + s, W, palm); setmat(h, [GLOVE, RED], lambda c: 1 if abs(c.x + k * .022) < .004 and abs(c.z + .03) < .015 else 0)
    # fingers: index at the front (-Y), pinky at the back; the thumb at the front, set lower; segment 0 is inside the glove
    F = [(-.03, -.098, (.034, .025, .02)), (-.01, -.1, (.036, .027, .021)), (.01, -.098, (.034, .025, .02)), (.029, -.092, (.028, .021, .017))]
    for i, (y, z, L) in enumerate(F + [(-.045, -.035, (.03, .026, .022))]):
        x = k * .006 if i < 4 else k * .01; at = W + Vector((x, y, z))
        for j in range(3):
            ln = L[j]; r = .0105 if i < 4 else .012
            ob = obj(f'f{s}{i}{j}', at, lambda bm: capsule(bm, (0, 0, 0), (0, -.35 * ln, -ln * .94) if i == 4 else (0, 0, -ln), r, 0))
            setmat(ob, [GLOVE if j == 0 else SKIN])
            at = at + (Vector((0, -.35 * ln, -ln * .94)) if i == 4 else Vector((0, 0, -ln)))
# only the colour texture, shrunk
nt = mat.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
for k in ('Metallic', 'Roughness', 'Normal'):
    for l in list(bsdf.inputs[k].links): nt.links.remove(l)
img = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.outputs['Color'].links and n.outputs['Color'].links[0].to_node == bsdf).image
img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'director.glb'), export_format='GLB', export_yup=True, export_image_format='JPEG', export_jpeg_quality=85)
print('DONE', {ob.name: len(ob.data.polygons) for ob in S.objects if ob.type == 'MESH'})
