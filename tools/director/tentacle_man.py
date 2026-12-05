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
SKIN, PANTS, DARK, RED, EYE = mat('skin', (.42, .035, .03), .42, .12), mat('pants', (.075, .075, .055), .85), mat('dark', (.05, .05, .05), .6), mat('panel', (.45, .04, .04), .5), mat('eye', (1., .8, .1), .3)
EYE.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .7, .1, 1); EYE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3

def crease(m, dark):   # creases and joins go dark, as in the reference's painted shading
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .06
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*dark, 1); mx.inputs[7].default_value = b.inputs['Base Color'].default_value
    nt.links.new(ao.outputs['AO'], mx.inputs[0]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
SUCKM = mat('sucker', (.55, .12, .1), .3); crease(SKIN, (.07, .004, .004)); crease(PANTS, (.01, .01, .008))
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
    ell(bm, (0, .005, 1.69), (.112, .128, .142)); ell(bm, (0, -.025, 1.6), (.09, .095, .08))
    ell(bm, (0, -.098, 1.728), (.092, .03, .026)); seg(bm, (0, -.112, 1.7), (0, -.128, 1.655), .019)   # brow ridge, nose
    ell(bm, (0, -.098, 1.565), (.042, .03, .032))                                                     # chin
    for s in (-1, 1): ell(bm, (s * .062, -.088, 1.665), (.036, .026, .024)); ell(bm, (s * .09, -.04, 1.6), (.03, .05, .04))   # cheekbones, jaw muscle           # skull, jaw
    ell(bm, (0, .01, 1.5), (.08, .075, .1))                                                          # neck
    for s in (-1, 1):
        ell(bm, (s * .11, .02, 1.46), (.13, .075, .07))                                              # traps
        ell(bm, (s * .1, -.075, 1.33), (.115, .065, .085))                                           # pecs
        ell(bm, (s * .16, .035, 1.2), (.085, .09, .16))                                              # lats
        ell(bm, (s * .25, 0, 1.4), (.09, .09, .085))                                                 # delts
        seg(bm, (s * .27, 0, 1.38), (s * .33, -.01, 1.13), .078); ell(bm, (s * .3, -.055, 1.26), (.062, .056, .085)); ell(bm, (s * .31, .045, 1.25), (.055, .05, .08))   # upper arm, biceps
        seg(bm, (s * .33, -.01, 1.12), (s * .36, -.08, .91), .066)                                    # forearm
        ell(bm, (s * .365, -.1, .86), (.06, .068, .062))                                              # fist
        for z in (1.17, 1.09, 1.01): ell(bm, (s * .048, -.1, z), (.041, .02, .033))
        for z in (1.23, 1.18, 1.13): ell(bm, (s * .155, -.055, z), (.036, .028, .019))                # serratus, the ribs at the side
        ell(bm, (s * .345, -.045, 1.06), (.056, .052, .075))                                         # forearm muscle              # the six-pack
        ell(bm, (s * .12, -.06, 1.04), (.05, .05, .09))                                              # obliques
    ell(bm, (0, .1, 1.26), (.075, .06, .22))   # the spine ridge the tentacles grow from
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
    for s in (-1, 1): ell(bm, (s * .23, -.05, .022), (.1, .178, .03))   # thick soles
    for s in (-1, 1): ell(bm, (s * .23, -.05, .075), (.09, .16, .08)); seg(bm, (s * .23, 0, .1), (s * .23, 0, .26), .095)
def panels(bm):
    for s in (-1, 1): ell(bm, (s * .32, 0, .17), (.02, .06, .055))   # red panels                                   # red side panels

# tentacles: out of the spine, outward and back, an S-bend, then a hooked tip
SUCK = bmesh.new()
def tentacles():
    curves = []
    for k, (ang, z0) in enumerate([(25, 1.4), (65, 1.32), (110, 1.22), (150, 1.12)]):
        for s in (-1, 1):
            a = math.radians(ang); d = Vector((s * math.cos(a), .55 + .2 * (k % 2), math.sin(a) * (1 if k < 2 else -.6) + (.25 if k < 2 else 0))).normalized()
            p0 = Vector((s * .04, .11, z0)); side = Vector((0, 1, 0)).cross(d).normalized()
            ax = d.cross(Vector((0, 1, 0))).cross(d).normalized() * s; rot = lambda v, t: Matrix.Rotation(t, 3, (Vector((0, 1, 0)) * s + ax * .5).normalized()) @ v
            p1 = p0 + d * .26; d2 = rot(d, .45); p2 = p1 + d2 * .32 + Vector((0, .1 * (1 - 2 * (k % 2)), 0))
            d3 = rot(d2, -.75); p3 = p2 + d3 * .26; d4 = rot(d3, 1.6); p4 = p3 + d4 * .12; p5 = p4 + rot(d4, 1.2) * .07
            P = [p0 - d * .04, p0, p1, p2, p3, p4, p5, p5 + (p5 - p4)]; RR = [1.15, 1.15, .95, .7, .45, .22, .08, .02]; pts, rad = [], []
            for a_ in range(1, 6):
                for st in range(10):
                    u = st / 10; q0, q1, q2, q3 = P[a_ - 1], P[a_], P[a_ + 1], P[a_ + 2]
                    pts.append(.5 * ((2 * q1) + (-q0 + q2) * u + (2 * q0 - 5 * q1 + 4 * q2 - q3) * u * u + (-q0 + 3 * q1 - 3 * q2 + q3) * u ** 3)); rad.append(RR[a_] + (RR[a_ + 1] - RR[a_]) * u)
            pts.append(p5); rad.append(.08)
            cu = bpy.data.curves.new(f't{k}{s}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .062; cu.bevel_resolution = 6; cu.use_fill_caps = True
            sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
            for i_, (p, r) in enumerate(zip(pts, rad)): sp.points[i_].co = (*p, 1); sp.points[i_].radius = r
            for i_ in range(12, len(pts) - 3, 3):   # suckers: little cups down the inside of the curl
                n = (pts[i_ - 2] + pts[i_ + 2] - 2 * pts[i_]); tg = (pts[i_ + 1] - pts[i_ - 1]).normalized()
                if n.length < 1e-5: continue
                n = (n - tg * n.dot(tg)).normalized(); r_ = .062 * rad[i_]; c = pts[i_] + n * r_ * .9
                g = bmesh.ops.create_uvsphere(SUCK, u_segments=10, v_segments=6, radius=1)['verts']; q = Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()
                bmesh.ops.transform(SUCK, matrix=Matrix.Translation(c) @ q @ Matrix.Diagonal(Vector((r_ * .45, r_ * .45, r_ * .22, 1))), verts=g)
            o = bpy.data.objects.new(f'tentacle{k}{"LR"[s > 0]}', cu); S.collection.objects.link(o); cu.materials.append(SKIN); curves.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in curves: o.select_set(True)
    bpy.context.view_layer.objects.active = curves[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); t = bpy.context.active_object; t.name = 'tentacles'
    for p in t.data.polygons: p.use_smooth = True
    me = bpy.data.meshes.new('suckers'); SUCK.to_mesh(me); so = bpy.data.objects.new('suckers', me); S.collection.objects.link(so); me.materials.append(SUCKM)
    for p in me.polygons: p.use_smooth = True
    return t

PNT = obj('pants', pants, PANTS, .012, 3)
tx = bpy.data.textures.new('folds', 'CLOUDS'); tx.noise_scale = .05; dm = PNT.modifiers.new('folds', 'DISPLACE'); dm.texture = tx; dm.strength = .012; dm.mid_level = .5
bpy.context.view_layer.objects.active = PNT; bpy.ops.object.modifier_apply(modifier='folds')
parts = [obj('body', body, SKIN, .009, 4), PNT, obj('gear', pads, DARK), obj('boots', boots, DARK, .012, 2), obj('panels', panels, RED), obj('rips', lambda bm: [ell(bm, c, r) for c, r in (((-.22, -.155, .64), (.028, .012, .045)), ((.25, -.13, .32), (.024, .012, .04)), ((.12, -.12, .8), (.02, .012, .03)))], SKIN), tentacles()]
eyes = obj('eyes', lambda bm: [ell(bm, (s * .04, -.108, 1.69), (.02, .011, .011)) for s in (-1, 1)], EYE)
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
