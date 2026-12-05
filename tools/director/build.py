# FINAL CUT · the director, modelled in Blender from the concept art (front, back, side).
# Run headless:  blender -b -P tools/director/build.py -- <out_dir>
# Writes <out_dir>/director.glb (rigid parts with joint pivots, for the finale) and front/back/side/three_quarter previews.
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp'
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---------- materials: flat base colours (the game shades them as cartoon bands) ----------
PAL = {
    'skin': '#4b2a1b', 'beret': '#c41d17', 'band': '#1b1716', 'badge': '#c9a13a', 'scarf': '#c01c18',
    'leather': '#1c1c1f', 'zip': '#b9bcc2', 'tee': '#ebe8e0', 'olive': '#5f6b3b', 'trouser': '#1e1e1d',
    'shoe': '#b9b9b2', 'sole': '#5f605e', 'metal': '#9ca2aa', 'dark': '#3a3d42', 'red': '#bd1d1b',
    'strap': '#4b3626', 'hair': '#120c09', 'eyew': '#f3f0e8', 'iris': '#3b2111', 'black': '#0b0b0b', 'glow': '#ffb347',
}
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
MATS = {}
for k, h in PAL.items():
    m = bpy.data.materials.new(k); m.diffuse_color = (*[c ** 2.2 for c in hexc(h)], 1)
    m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
    if b: b.inputs['Base Color'].default_value = m.diffuse_color; b.inputs['Roughness'].default_value = 0.3 if k in ('leather', 'metal', 'zip') else 0.8
    MATS[k] = m

PARTS = {}   # part name -> list of objects, joined at the end
def put(obj, part, mat, smooth=True, sub=0, bevel=0):
    obj.data.materials.append(MATS[mat])
    if bevel: mo = obj.modifiers.new('b', 'BEVEL'); mo.width = bevel; mo.segments = 2
    if sub: mo = obj.modifiers.new('s', 'SUBSURF'); mo.levels = sub; mo.render_levels = sub
    if smooth:
        for p in obj.data.polygons: p.use_smooth = True
    PARTS.setdefault(part, []).append(obj); return obj
def sphere(part, mat, loc, scale, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot); o = bpy.context.object; o.scale = scale; return put(o, part, mat)
def box(part, mat, loc, size, rot=(0, 0, 0), bevel=0.01, sub=0):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); return put(o, part, mat, smooth=sub > 0, sub=sub, bevel=bevel)
def cyl(part, mat, a, b, r0, r1=None, seg=20, caps=True):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r0, radius2=r1 if r1 is not None else r0, depth=d.length, location=(a + b) / 2, end_fill_type='NGON' if caps else 'NOTHING')
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized()); return put(o, part, mat)
def torus(part, mat, loc, R, r, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rot, major_radius=R, minor_radius=r, major_segments=32, minor_segments=12); o = bpy.context.object; o.scale = scale; return put(o, part, mat)

# Blender: Z up, he faces -Y; his right side is -X.
# ---------- joints (the pivots the game animates around) ----------
J = {'hips': (0, 0, .80), 'chest': (0, 0, .80), 'neck': (0, 0, 1.30),
     'shoulderR': (-.23, 0, 1.24), 'shoulderL': (.23, 0, 1.24), 'elbowR': (-.30, -.02, 1.00), 'elbowL': (.30, -.02, 1.00),
     'hipR': (-.11, 0, .78), 'hipL': (.11, 0, .78), 'kneeR': (-.15, -.02, .43), 'kneeL': (.15, -.02, .43)}

# ---------- legs: baggy black cargo trousers, rolled cuffs, chunky grey sneakers ----------
for s, side in ((-1, 'R'), (1, 'L')):
    hx, kx, fx = .11 * s, .17 * s, .21 * s   # a wide stance
    cyl('thigh' + side, 'trouser', (hx, 0, .82), (kx, -.01, .42), .105, .1)
    box('thigh' + side, 'trouser', (kx + .085 * s, -.005, .6), (.035, .12, .14), bevel=.012)                  # cargo pocket
    box('thigh' + side, 'black', (kx + .104 * s, -.005, .655), (.006, .125, .025), bevel=0)                   # its flap line
    cyl('shin' + side, 'trouser', (kx, -.01, .45), (fx, 0, .13), .1, .108)
    torus('shin' + side, 'trouser', (fx, 0, .15), .1, .03)                                                    # rolled cuff
    sphere('shin' + side, 'shoe', (fx, -.06, .075), (.08, .155, .07)); sphere('shin' + side, 'shoe', (fx, .0, .1), (.075, .09, .07))   # chunky sneaker
    sphere('shin' + side, 'sole', (fx, -.05, .03), (.085, .17, .03))
    for i in range(3): box('shin' + side, 'dark', (fx, -.12 + i * .045, .13), (.09, .012, .012), bevel=0)    # laces

# ---------- torso: white tee, olive panels, belt, the open leather biker jacket ----------
sphere('chest', 'tee', (0, 0, 1.03), (.16, .13, .26))
sphere('chest', 'olive', (0, -.115, 1.08), (.032, .01, .04)); sphere('chest', 'tee', (0, -.118, 1.08), (.02, .01, .027))   # emblem ring
box('chest', 'olive', (.012, -.125, 1.08), (.008, .004, .06), rot=(0, .5, 0), bevel=0)
torus('chest', 'leather', (0, 0, .80), .15, .028, scale=(1, .85, 1))                                           # belt
box('chest', 'zip', (.03, -.135, .80), (.05, .01, .045), bevel=.005)                                          # buckle
# jacket: a leather shell over the tee (broad shoulders, hem at the belt), cut open down the front in a V that widens to the lapels
jk = sphere('chest', 'leather', (0, .005, 1.05), (.18, .15, .27), seg=32)
sphere('chest', 'leather', (0, .01, 1.2), (.24, .14, .09), seg=24)                                             # shoulders
def cutter(verts):
    o = bpy.data.objects.new('cut', bpy.data.meshes.new('cut')); S.collection.objects.link(o); bm = bmesh.new()
    for v in verts: bm.verts.new(v)
    bmesh.ops.convex_hull(bm, input=bm.verts); bm.to_mesh(o.data); bm.free(); o.hide_render = True; o.display_type = 'WIRE'; return o
CUTS = [cutter([(x, y, z) for z, w in ((.7, .05), (1.19, .055), (1.33, .12)) for x in (-w, w) for y in (-.3, .02)]),   # the open front
        cutter([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (.4, .79)])]                                    # below the hem
for o in PARTS['chest'][-2:]:
    for c in CUTS: m = o.modifiers.new('o', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .012
for s in (-1, 1):   # lapels folded back, zips down both edges, a slanted chest-pocket zip
    box('chest', 'leather', (.07 * s, -.145, 1.2), (.03, .012, .16), rot=(0, -.3 * s, .15 * s), bevel=.006)   # a narrow lapel along the opening
    cyl('chest', 'zip', (.058 * s, -.152, .82), (.06 * s, -.158, 1.16), .004)
box('chest', 'zip', (.11, -.155, 1.06), (.07, .004, .006), rot=(0, .45, 0), bevel=0)
box('chest', 'leather', (0, .0, 1.31), (.24, .2, .05), bevel=.02, sub=1)                                      # collar ring
# ---------- the red bandana scarf: wrapped, a triangle down the front, a tail flapping off his left shoulder ----------
torus('chest', 'scarf', (0, -.01, 1.33), .105, .05, scale=(1, .95, .9))
sphere('chest', 'scarf', (0, -.11, 1.26), (.11, .06, .075)); sphere('chest', 'scarf', (.02, -.13, 1.2), (.075, .045, .06))   # bunched folds at the front
box('chest', 'scarf', (.15, .07, 1.3), (.12, .02, .06), rot=(.3, .2, -.5), bevel=.01)
# ---------- the jetpack: a central pack, two rockets with fins, red trim, straps ----------
box('chest', 'metal', (0, .2, 1.08), (.2, .09, .27), bevel=.03)
box('chest', 'red', (0, .2, 1.215), (.09, .092, .025), bevel=.005)                                           # red chevron on top
box('chest', 'dark', (0, .248, .975), (.1, .01, .05), bevel=.005)                                             # vent
box('chest', 'red', (.03, .247, 1.02), (.05, .005, .03), bevel=0)                                             # scuff of red paint
for s in (-1, 1):
    x = .2 * s
    cyl('chest', 'metal', (x, .24, .9), (x, .24, 1.3), .1, .105, seg=24)                                      # big rockets, up past the shoulders
    sphere('chest', 'metal', (x, .24, 1.3), (.105, .105, .06))
    cyl('chest', 'dark', (x, .24, 1.33), (x, .24, 1.39), .075, .07)                                           # intake
    cyl('chest', 'metal', (x, .24, .9), (x, .24, .82), .1, .075)                                              # tapering to the nozzle
    cyl('chest', 'dark', (x, .24, .82), (x, .24, .77), .07, .06)
    for z in (.93, 1.22): torus('chest', 'red', (x, .24, z), .104, .01)                                       # red bands
    box('chest', 'dark', (x - .045 * s, .15, 1.08), (.03, .012, .05), bevel=0)                                # grille
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=.12, depth=.016, location=(x + .1 * s, .24, 1.0), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object; o.rotation_euler = (math.pi / 2, (math.pi / 2 if s > 0 else -math.pi / 2) + .35 * s, 0); o.scale = (1.5, .8, 1); put(o, 'chest', 'metal', smooth=False, bevel=.005)   # fin: a flat plate swept outward
    box('chest', 'red', (x + .19 * s, .24, .93), (.012, .016, .12), rot=(0, .6 * s, 0), bevel=0)               # its red edge
    cyl('chest', 'dark', (x * .55, .2, 1.06), (x * .8, .23, 1.06), .018)                                     # connector
    cyl('chest', 'strap', (.1 * s, .14, 1.27), (.12 * s, -.12, 1.25), .016)                                    # strap over the shoulder
    cyl('chest', 'strap', (.12 * s, -.12, 1.25), (.1 * s, -.14, .95), .016)

# ---------- arms: leather sleeves, cuffs, fingerless gloves ----------
for s, side in ((-1, 'R'), (1, 'L')):
    sh, el = Vector(J['shoulder' + side]), Vector(J['elbow' + side]); hd = el + Vector((.03 * s, -.03, -.24))
    sphere('upperArm' + side, 'leather', sh, (.08, .08, .075))
    cyl('upperArm' + side, 'leather', sh, el, .072, .066)
    cyl('foreArm' + side, 'leather', el, hd + Vector((0, 0, .06)), .066, .062)
    torus('foreArm' + side, 'leather', hd + Vector((0, 0, .07)), .062, .014)                                  # cuff
    box('foreArm' + side, 'black', hd, (.085, .08, .1), bevel=.03, sub=1)                                    # gloved fist
    box('foreArm' + side, 'skin', hd + Vector((0, -.035, -.035)), (.07, .03, .03), bevel=.012)               # fingers out of the glove
    box('foreArm' + side, 'red', hd + Vector((.045 * s, 0, .02)), (.005, .03, .03), bevel=0)                  # tab

# ---------- head: big cartoon head, ears, nose, eyes, brows, mouth, twists, the beret ----------
HC = Vector((0, -.01, 1.52))
sphere('head', 'skin', HC, (.135, .125, .155))
sphere('head', 'skin', HC + Vector((0, -.02, -.1)), (.105, .1, .07))                                           # jaw
for s in (-1, 1): sphere('head', 'skin', HC + Vector((.133 * s, .01, -.01)), (.02, .03, .04))                  # ears
sphere('head', 'skin', HC + Vector((0, -.128, -.035)), (.025, .022, .028))                                     # nose
cyl('head', 'skin', (0, 0, 1.3), (0, -.005, 1.42), .055)                                                       # neck
for s in (-1, 1):
    e = HC + Vector((.052 * s, -.112, .005))
    sphere('head', 'eyew', e, (.028, .012, .022)); sphere('head', 'iris', e + Vector((-.006 * s, -.008, -.002)), (.015, .008, .016))
    sphere('head', 'black', e + Vector((-.006 * s, -.012, -.002)), (.007, .005, .008)); sphere('head', 'eyew', e + Vector((-.002 * s, -.015, .006)), (.004, .003, .004))
    box('head', 'black', e + Vector((0, -.006, .016)), (.06, .01, .007), rot=(0, -.12 * s, 0), bevel=0)        # lash line
    box('head', 'hair', e + Vector((.002 * s, -.01, .045)), (.065, .015, .014), rot=(0, .25 * s, 0), bevel=.004)   # brow, down at the middle
box('head', 'iris', HC + Vector((0, -.122, -.085)), (.04, .01, .007), bevel=0)                                  # mouth
import random; random.seed(13)
sphere('head', 'hair', HC + Vector((0, .04, .04)), (.142, .12, .13))   # the hair cap (the face sits in front of it)
for i in range(46):   # short twists round the back and sides, a fringe at the front under the beret
    a = random.uniform(-math.pi * .95, math.pi * .95); zz = random.uniform(.02, .11)
    back = abs(a) > math.pi * .45
    if not back and zz < .07: continue
    p = HC + Vector((math.sin(a) * .138, math.cos(a) * .128 + (.0 if back else .0), zz))
    sphere('head', 'hair', p, (.016, .016, .026), rot=(random.uniform(-.4, .4), random.uniform(-.4, .4), 0), seg=8)
# the beret: puffy felt, slumped toward his right, dark band, stalk, a gold badge on the side
sphere('head', 'beret', HC + Vector((-.03, -.01, .14)), (.21, .2, .075), rot=(-.08, -.18, 0), seg=32)
torus('head', 'band', HC + Vector((0, 0, .11)), .13, .014, rot=(-.05, -.1, 0), scale=(1.03, 1., 1))
cyl('head', 'beret', HC + Vector((-.02, -.01, .2)), HC + Vector((-.02, -.005, .24)), .012, .008)
box('head', 'badge', HC + Vector((.1, -.14, .14)), (.035, .01, .04), rot=(-.3, .1, -.5), bevel=.006)

# a kid's proportions: the head and everything on it is scaled up around the neck
NECK = Vector(J['neck'])
for o in PARTS['head']:
    o.location = NECK + (o.location - NECK) * 1.15; o.scale = o.scale * 1.15
# ---------- join each part into one mesh with its pivot at the joint ----------
PIV = {'head': J['neck'], 'chest': J['chest'], 'upperArmR': J['shoulderR'], 'upperArmL': J['shoulderL'], 'foreArmR': J['elbowR'], 'foreArmL': J['elbowL'],
       'thighR': J['hipR'], 'thighL': J['hipL'], 'shinR': J['kneeR'], 'shinL': J['kneeL']}
for name, objs in PARTS.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.join(); o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)   # the game reads translation only
    S.cursor.location = PIV[name]; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
for c in CUTS: bpy.data.objects.remove(c)

# ---------- previews: flat colour, cartoon outline, like the concept art ----------
S.render.engine = 'BLENDER_WORKBENCH'; sh = S.display.shading
sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_object_outline = True; sh.object_outline_color = (0, 0, 0); sh.show_cavity = True; sh.cavity_type = 'WORLD'; sh.show_specular_highlight = False
S.render.resolution_x, S.render.resolution_y = 600, 800; S.render.film_transparent = False
S.world = bpy.data.worlds.new('w'); S.world.color = (.55, .6, .55)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.0
for name, d in (('front', (0, -1, .08)), ('back', (0, 1, .08)), ('side', (-1, 0, .05)), ('three_quarter', (-.7, -1, .15))):
    v = Vector(d).normalized(); cam.location = Vector((0, 0, .9)) + v * 6; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    S.render.filepath = os.path.join(OUT, f'{name}.png'); bpy.ops.render.render(write_still=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'director.glb'), export_format='GLB', export_apply=True, export_yup=True)
print('DONE', {k: len(v) for k, v in PARTS.items()})
