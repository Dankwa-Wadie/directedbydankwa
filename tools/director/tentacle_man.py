# FINAL CUT · the god's final form, after the user's Tripo turntable: a bald, heavily muscled red man in olive cargo pants and
# red-panelled boots, eight tentacles out of his spine.  blender -b -P tools/director/tentacle_man.py -- <out_dir>
# Built from primitives: muscle ellipsoids fused by a voxel remesh, tentacles as tapered curves. Writes tentacle_man.glb and
# four preview renders (front, side, back, three-quarter).
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix
OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

def mat(name, rgb, rough=.55, sss=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.4, .1, .08)
    return m
SKIN, PANTS, DARK, RED, EYE = mat('skin', (.5, .055, .045), .42, .12), mat('pants', (.075, .075, .055), .85), mat('dark', (.05, .05, .05), .6), mat('panel', (.45, .04, .04), .5), mat('eye', (1., .8, .1), .3)
EYE.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .7, .1, 1); EYE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3

def ell(bm, c, r, rot=None):   # an ellipsoid into bm
    g = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1)['verts']
    M = Matrix.Diagonal((*r, 1)).to_4x4() if False else Matrix.Diagonal(Vector((*r, 1)))
    if rot: M = rot.to_4x4() @ M
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(c)) @ M, verts=g)
def seg(bm, a, b, r):   # an ellipsoid stretched between two points (a limb)
    a, b = Vector(a), Vector(b); d = b - a; q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
    ell(bm, (a + b) / 2, (r, r, d.length / 2 + r * .6), q)

def obj(name, build, material, voxel=None, smooth=0):
    bm = bmesh.new(); build(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(material)
    if voxel:
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
        if smooth: s = o.modifiers.new('s', 'SMOOTH'); s.factor = .6; s.iterations = smooth
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    for p in o.data.polygons: p.use_smooth = True
    return o

def body(bm):
    ell(bm, (0, 0, 1.68), (.1, .115, .13)); ell(bm, (0, -.02, 1.6), (.085, .09, .075))           # skull, jaw
    ell(bm, (0, .01, 1.5), (.08, .075, .1))                                                          # neck
    for s in (-1, 1):
        ell(bm, (s * .11, .02, 1.46), (.13, .075, .07))                                              # traps
        ell(bm, (s * .1, -.075, 1.33), (.115, .065, .085))                                           # pecs
        ell(bm, (s * .16, .035, 1.2), (.085, .09, .16))                                              # lats
        ell(bm, (s * .25, 0, 1.4), (.09, .09, .085))                                                 # delts
        seg(bm, (s * .27, 0, 1.38), (s * .33, -.01, 1.13), .078); ell(bm, (s * .3, -.055, 1.26), (.062, .056, .085)); ell(bm, (s * .31, .045, 1.25), (.055, .05, .08))   # upper arm, biceps
        seg(bm, (s * .33, -.01, 1.12), (s * .36, -.08, .91), .066)                                    # forearm
        ell(bm, (s * .365, -.1, .86), (.06, .068, .062))                                              # fist
        for z in (1.17, 1.09, 1.01): ell(bm, (s * .046, -.105, z), (.043, .027, .036))              # the six-pack
        ell(bm, (s * .12, -.06, 1.04), (.05, .05, .09))                                              # obliques
    ell(bm, (0, 0, 1.3), (.21, .13, .17)); ell(bm, (0, -.04, 1.08), (.13, .07, .17)); ell(bm, (0, 0, 1.0), (.15, .1, .1))   # chest, belly, waist

def pants(bm):
    ell(bm, (0, 0, .93), (.17, .12, .1))
    for s in (-1, 1):
        seg(bm, (s * .1, 0, .9), (s * .2, -.06, .5), .115); seg(bm, (s * .2, -.06, .5), (s * .23, 0, .17), .098)   # baggy legs, wide stance
        ell(bm, (s * .25, -.02, .72), (.045, .08, .09))                                                # cargo pocket
def pads(bm):
    for s in (-1, 1): ell(bm, (s * .2, -.165, .5), (.07, .035, .08))                                  # knee pads
    ell(bm, (0, 0, .985), (.168, .122, .024))                                                         # belt
    for s in (-1, 1): ell(bm, (s * .358, -.075, .925), (.072, .072, .05))                              # wrist wraps
def boots(bm):
    for s in (-1, 1): ell(bm, (s * .23, -.05, .075), (.09, .16, .08)); seg(bm, (s * .23, 0, .1), (s * .23, 0, .26), .095)
def panels(bm):
    for s in (-1, 1): ell(bm, (s * .32, 0, .17), (.02, .06, .055))                                   # red side panels

# tentacles: out of the spine, outward and back, an S-bend, then a hooked tip
def tentacles():
    curves = []
    for k, (ang, z0) in enumerate([(25, 1.4), (65, 1.32), (110, 1.22), (150, 1.12)]):
        for s in (-1, 1):
            a = math.radians(ang); d = Vector((s * math.cos(a), .55 + .2 * (k % 2), math.sin(a) * (1 if k < 2 else -.6) + (.25 if k < 2 else 0))).normalized()
            p0 = Vector((s * .04, .11, z0)); side = Vector((0, 1, 0)).cross(d).normalized()
            ax = d.cross(Vector((0, 1, 0))).cross(d).normalized() * s; rot = lambda v, t: Matrix.Rotation(t, 3, (Vector((0, 1, 0)) * s + ax * .5).normalized()) @ v
            p1 = p0 + d * .26; d2 = rot(d, .45); p2 = p1 + d2 * .32 + Vector((0, .1 * (1 - 2 * (k % 2)), 0))
            d3 = rot(d2, -.75); p3 = p2 + d3 * .26; d4 = rot(d3, 1.6); p4 = p3 + d4 * .12; p5 = p4 + rot(d4, 1.2) * .07
            cu = bpy.data.curves.new(f't{k}{s}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .062; cu.bevel_resolution = 6; cu.use_fill_caps = True
            sp = cu.splines.new('NURBS'); pts = [p0, p1, p2, p3, p4, p5]; sp.points.add(len(pts) - 1)
            for i, (p, r) in enumerate(zip(pts, [1.15, .95, .7, .45, .22, .08])): sp.points[i].co = (*p, 1); sp.points[i].radius = r
            sp.order_u = 4; sp.use_endpoint_u = True; sp.resolution_u = 16
            o = bpy.data.objects.new(f'tentacle{k}{"LR"[s > 0]}', cu); S.collection.objects.link(o); cu.materials.append(SKIN); curves.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in curves: o.select_set(True)
    bpy.context.view_layer.objects.active = curves[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); t = bpy.context.active_object; t.name = 'tentacles'
    for p in t.data.polygons: p.use_smooth = True
    return t

parts = [obj('body', body, SKIN, .009, 4), obj('pants', pants, PANTS, .012, 3), obj('gear', pads, DARK), obj('boots', boots, DARK, .012, 2), obj('panels', panels, RED), tentacles()]
eyes = obj('eyes', lambda bm: [ell(bm, (s * .038, -.1, 1.685), (.018, .01, .01)) for s in (-1, 1)], EYE)
for p in parts + [eyes]: print(p.name, len(p.data.polygons))

# preview renders
S.render.engine = next(e for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE') if e in [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
S.render.resolution_x = S.render.resolution_y = 720; S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs[0].default_value = (.02, .02, .022, 1)
for n, e, loc in (('key', 600, (2, -3, 4)), ('rim', 500, (-2, 3, 3)), ('fill', 200, (-3, -2, 1.5))):
    L = bpy.data.lights.new(n, 'AREA'); L.energy = e; L.size = 3; lo = bpy.data.objects.new(n, L); lo.location = loc; S.collection.objects.link(lo)
    lo.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; cam.data.lens = 50
for name, a in (('front', -90), ('three_quarter', -45), ('side', 0), ('back', 90)):
    r = math.radians(a); cam.location = (4.2 * math.cos(r), 4.2 * math.sin(r), 1.1)
    cam.rotation_euler = (Vector((0, 0, 1.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    S.render.filepath = os.path.join(OUT, f'tm_{name}.png'); bpy.ops.render.render(write_still=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'tentacle_man.glb'), export_format='GLB', export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'tentacle_man.blend'))
print('DONE')
