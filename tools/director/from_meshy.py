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
    if arm: return ('upperArm' if z > .2 else 'foreArm') + s
    if z < -.02: return ('thigh' if z > -.48 else 'shin') + s
    return 'chest'
PIV = {'chest': (0, 0, 0), 'head': (0, 0, .6), 'upperArmR': (-.25, 0, .5), 'upperArmL': (.25, 0, .5), 'foreArmR': (-.3, 0, .2), 'foreArmL': (.3, 0, .2),
       'thighR': (-.1, 0, -.02), 'thighL': (.1, 0, -.02), 'shinR': (-.14, 0, -.48), 'shinL': (.14, 0, -.48)}
names = list(PIV)
bm = bmesh.new(); bm.from_mesh(o.data)
for f in bm.faces: f.material_index = names.index(part(f.calc_center_median()))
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
# only the colour texture, shrunk
nt = mat.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
for k in ('Metallic', 'Roughness', 'Normal'):
    for l in list(bsdf.inputs[k].links): nt.links.remove(l)
img = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.outputs['Color'].links and n.outputs['Color'].links[0].to_node == bsdf).image
img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'director.glb'), export_format='GLB', export_yup=True, export_image_format='JPEG', export_jpeg_quality=85)
print('DONE', {ob.name: len(ob.data.polygons) for ob in S.objects if ob.type == 'MESH'})
