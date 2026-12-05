# FINAL CUT · the four 3D weapons from the concept art, modelled in Blender.
# blender -b -P tools/director/weapons.py -- <out_dir>   ->  <out_dir>/weapons.glb + weapons.png (side views)
# Each weapon is one node (ink, reel, spot, portal) with its origin where the hand holds the grip,
# the barrel toward Blender -Y (the way the director faces) and up +Z. Glowing parts carry emission.
import bpy, bmesh, math, sys, os
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

def mat(name, h, glow=0):
    c = tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = c; m.diffuse_color = c
    if glow: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = glow
    return m
M = {k: mat(k, *v) for k, v in {'dark': ('2b2d31',), 'metal': ('6f747c',), 'brass': ('b8892e',), 'gold': ('d9a92c',), 'ivory': ('e6d9b8',), 'black': ('141414',),
     'white': ('ececec',), 'rubber': ('222222',), 'film': ('3b3128',), 'glass': ('9fd3e8',), 'pink': ('e24bff', 1), 'lamp': ('ffd86a', 1), 'ink': ('4fe3ff', 1)}.items()}
P = []
def put(o, m, smooth=True):
    o.data.materials.append(M[m])
    for p in o.data.polygons: p.use_smooth = smooth
    P.append(o); return o
def cyl(m, a, b, r0, r1=None, seg=20):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r0, radius2=r0 if r1 is None else r1, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized()); return put(o, m)
def box(m, c, s, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=c, rotation=rot); o = bpy.context.object; o.scale = (s[0] / 2, s[1] / 2, s[2] / 2)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = min(s) * .18; bv.segments = 2; return put(o, m, False)
def ring(m, c, R, r, axis='Y'):
    rot = {'Y': (math.pi / 2, 0, 0), 'X': (0, math.pi / 2, 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(location=c, rotation=rot, major_radius=R, minor_radius=r, major_segments=32, minor_segments=10); return put(bpy.context.object, m)
def ball(m, c, s):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=c); o = bpy.context.object; o.scale = s; return put(o, m)
def grip(m='rubber', y=0):   # a pistol grip under the hand point, raked back
    box(m, (0, y + .035, -.065), (.04, .05, .13), rot=(-.32, 0, 0)); box('dark', (0, y - .035, -.035), (.012, .06, .045))   # + trigger guard
def stock(y0, m='dark'):
    box(m, (0, y0 + .07, .01), (.045, .14, .05)); box(m, (0, y0 + .16, -.02), (.05, .05, .13)); box('rubber', (0, y0 + .19, -.02), (.055, .02, .14))
def crank(c):
    cyl('metal', c, (c[0] + .03, c[1], c[2]), .012); box('metal', (c[0] + .035, c[1] + .03, c[2] - .03), (.01, .015, .08), rot=(.8, 0, 0)); cyl('rubber', (c[0] + .035, c[1] + .06, c[2] - .06), (c[0] + .07, c[1] + .06, c[2] - .06), .012)

WEAPONS = {}
def done(name, k=1, origin=None):
    global P
    bpy.ops.object.select_all(action='DESELECT')
    for o in P:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for mo in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=mo.name)
    bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.scale = o.scale * k
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)   # origin stays at the grip (world 0)
    if origin: S.cursor.location = origin; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')   # a spinning part pivots on its axle
    WEAPONS[name] = o; P = []

# ---------- INK: the ivory-and-gold fountain-pen pistol, a nib that drips glowing ink ----------
cyl('ivory', (0, -.0, .035), (0, -.25, .035), .03, .034)
bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=.033, radius2=.002, depth=.13, location=(0, -.31, .035), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (1, .55, 1); put(o, 'gold')   # the nib
box('dark', (0, -.3, .043), (.004, .05, .006))                                                     # its slit
ball('ink', (0, -.38, .03), (.009, .009, .012)); ball('ink', (0, -.38, .012), (.006, .006, .008))  # dripping ink
for y in (-.25, -.235, -.06): ring('gold', (0, y, .035), .034, .007)
cyl('metal', (0, -.27, .035), (0, -.255, .035), .036)
cyl('ink', (0, -.02, .0), (0, -.1, .0), .012); ring('gold', (0, -.02, 0), .013, .005); ring('gold', (0, -.1, 0), .013, .005)   # the glowing ink vial under the body
box('gold', (0, -.01, .025), (.05, .07, .05))                                                       # the brass frame
box('gold', (0, .03, .075), (.01, .03, .02), rot=(.5, 0, 0))                                       # hammer
box('gold', (0, -.15, .075), (.008, .16, .01))                                                     # the long top lever
grip('ivory'); box('gold', (0, .075, -.135), (.045, .055, .025), rot=(-.32, 0, 0))                 # ivory grip, gold butt cap
done('ink', 1.0)   # one-handed: small enough for his hand

# ---------- REEL: a heavy launcher with a film reel on top, fed by a strip of film ----------
cyl('dark', (0, -.02, .03), (0, -.5, .03), .055); cyl('dark', (0, -.5, .03), (0, -.56, .03), .062); cyl('black', (0, -.561, .03), (0, -.562, .03), .042)
for y in (-.15, -.3, -.45): ring('dark', (0, y, .03), .057, .008)
box('dark', (0, -.25, .095), (.03, .4, .014)); [box('dark', (0, -.1 - i * .07, .085), (.03, .012, .02)) for i in range(5)]   # top rail
cyl('dark', (0, -.08, -.025), (0, -.48, -.025), .014)                                                                       # under-rod
ring('brass', (0, -.01, .03), .07, .018)
box('metal', (0, .09, .03), (.08, .17, .12)); cyl('brass', (.045, .07, .04), (.06, .07, .04), .025); cyl('glass', (.03, .0, .03), (.07, .0, .03), .015)   # receiver, gauge, scope eye
box('dark', (0, .02, -.06), (.035, .05, .07))                                                                               # magazine
grip(y=.1); box('rubber', (0, -.33, -.06), (.035, .04, .09), rot=(.2, 0, 0)); stock(.17)                                  # pistol grip, fore grip, stock
box('metal', (0, -.06, .12), (.03, .05, .08))                                                                                # the reel's post
for i in range(6): box('film', (0, .02 + i * .022, .13 + math.sin(i * .9) * .05), (.02, .025, .004), rot=(i * .5, 0, 0))     # film strip feeding in
done('reel')
cyl('metal', (-.025, -.06, .25), (.025, -.06, .25), .16, seg=32); cyl('film', (-.02, -.06, .25), (.02, -.06, .25), .145, seg=32)   # the reel, wound film
for i in range(5):
    a = i / 5 * math.tau; cyl('black', (-.027, -.06 + math.cos(a) * .09, .25 + math.sin(a) * .09), (.027, -.06 + math.cos(a) * .09, .25 + math.sin(a) * .09), .035)
cyl('brass', (-.035, -.06, .25), (.035, -.06, .25), .022); crank((.035, -.06, .25))
done('reelWheel', origin=(0, -.06, .25))   # the reel and its crank turn as one

# ---------- SPOT: a stage spotlight cannon, barn doors round a glowing lens ----------
cyl('dark', (0, -.02, .05), (0, -.24, .05), .085); cyl('dark', (0, -.24, .05), (0, -.42, .05), .1, .13); ring('dark', (0, -.43, .05), .13, .018)
cyl('lamp', (0, -.425, .05), (0, -.44, .05), .12)                                                                            # the lens, burning
for i in range(6): box('black', (0, -.08 - i * .025, .05), (.176, .008, .03))                                                # vent slits
for a, (x, z) in enumerate(((0, .2), (0, -.1), (.165, .05), (-.165, .05))):                                                   # four barn doors, hinged open
    if a < 2: box('dark', (0, -.47, .05 + (z - .05) * 1.05), (.25, .07, .008), rot=((.6 if a == 0 else -.6), 0, 0))
    else: box('dark', (x * 1.02, -.47, .05), (.008, .07, .22), rot=(0, 0, (-.6 if x > 0 else .6)))
box('metal', (0, .09, .05), (.1, .18, .13)); cyl('glass', (.05, .04, .08), (.055, .04, .08), .02)                           # body, gauge
box('dark', (0, .03, .145), (.025, .1, .015)); box('dark', (0, -.015, .125), (.02, .012, .04)); box('dark', (0, .075, .125), (.02, .012, .04))   # carry handle
box('dark', (0, -.25, -.06), (.015, .015, .16), rot=(.3, 0, 0)); box('dark', (0, -.15, -.12), (.015, .2, .015))             # the stand frame
crank((.05, .14, .05)); [cyl('brass', (.05, y, .1), (.065, y, .1), .012) for y in (-.03, .0)]
grip(y=.12); stock(.18)
done('spot')

# ---------- PORTAL: a clapperboard gun, a glowing pink ring at the muzzle ----------
cyl('dark', (0, -.02, .03), (0, -.38, .03), .055); for_y = [cyl('brass', (0, y, .03), (0, y - .015, .03), .062) for y in (-.03, -.06)]
cyl('metal', (0, -.38, .03), (0, -.42, .03), .065); cyl('dark', (0, -.42, .03), (0, -.45, .03), .05); cyl('pink', (0, -.451, .03), (0, -.452, .03), .035)   # muzzle and its glow
ring('pink', (0, -.44, .03), .11, .013); [cyl('brass', (0, -.36, .03 + z), (0, -.44, .03 + z), .007) for z in (.085, -.085)]   # the portal ring on brass posts
cyl('pink', (.04, -.1, .05), (.06, -.3, .06), .005)                                                                          # glowing cable
box('dark', (0, -.25, -.03), (.06, .16, .04)); [box('black', (0, -.19 - i * .03, -.052), (.062, .008, .01)) for i in range(5)]   # ribbed underbarrel
box('metal', (0, .08, .03), (.085, .16, .12)); box('white', (.044, .05, .05), (.002, .05, .03))                              # receiver, its meter
crank((.045, .12, .02)); grip(y=.1); stock(.16)
box('black', (0, -.13, .17), (.012, .32, .17))                                                                               # the slate, SCENE / TAKE lines in white
for z in (.13, .19): box('white', (.007, -.13, z), (.002, .3, .004))
box('white', (.007, -.09, .16), (.002, .004, .1))
for side in (0, 1):   # the clapper sticks: one on the slate, one hinged open; black and white stripes
    zz, rx = (.27, 0) if side == 0 else (.31, .3)
    box('white', (0, -.13, zz), (.014, .32, .035), rot=(rx, 0, 0))
    for i in range(5): u = -.12 + i * .06; box('black', (.001, -.13 + u * math.cos(rx), zz + u * math.sin(rx)), (.016, .03, .036), rot=(rx, 0, 0))
done('portal')

# ---------- side-view sheet, then export ----------
S.render.engine = 'BLENDER_WORKBENCH'; S.display.shading.color_type = 'MATERIAL'; S.display.shading.show_object_outline = True
S.render.resolution_x, S.render.resolution_y = 1600, 500; S.world = bpy.data.worlds.new('w'); S.world.color = (.5, .55, .5)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.6
# lay them out in a row for the picture only
home = {n: o.location.copy() for n, o in WEAPONS.items()}
row = {'ink': 0, 'reel': 1, 'reelWheel': 1, 'spot': 2, 'portal': 3}
for n, o in WEAPONS.items(): o.location = home[n] + Vector((0, (row[n] - 1.5) * .9, 0))
cam.location = (5, 0, .05); cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
S.render.filepath = os.path.join(OUT, 'weapons.png'); bpy.ops.render.render(write_still=True)
for n, o in WEAPONS.items(): o.location = home[n]
bpy.data.objects.remove(cam)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'weapons.glb'), export_format='GLB', export_yup=True)
print('DONE', {n: len(o.data.polygons) for n, o in WEAPONS.items()})
