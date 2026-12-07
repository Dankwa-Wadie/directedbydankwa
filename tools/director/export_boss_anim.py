# Bake the boss's animation clips for finalcut/finale/index.html.
# Run after export_boss_glb.py, on the same saved blend:
#   blender -b tentacle_man_v4.blend -P tools/director/export_boss_anim.py -- finalcut/finale/boss_anim.bin finalcut/finale/boss.glb
# boss_anim.bin: Float32 header [nBones, nClips, nSamples, nVerts, punchHitSample],
#   then mats[clip][sample][bone][12] (3x4 row-major, bake pose -> clip pose, boss.glb part space),
#   then Uint8 [nVerts][4] = bone1, bone2, weight1*255, weight2*255 for every vertex of the SKIN parts, in glTF node order,
#   then Float32 hand[clip][sample][3]: his right palm (where the grab holds a neck) in part space.
# Clips: 0 Float_Move_Normal, 1 Float_Move_Attack (loops; body bob cancelled), 2 Power_Punch_Knee_Pose, 3 Clone_Grab_Slam (one-shots; sideways drift cancelled).
# Run it in the live Blender too: sys.argv = ['', '--', out, glb]; exec(open(script).read())
# The bake pose is Tentacle_Man_Poses frame 1: the pose export_boss_glb.py bakes the mesh in.
import bpy, json, struct, sys
from mathutils import Matrix, Vector, kdtree

OUT, GLB = sys.argv[sys.argv.index('--') + 1:][:2]
CLIPS = [('Float_Move_Normal', 1, 97, 'loop'), ('Float_Move_Attack', 1, 97, 'loop'), ('Power_Punch_Knee_Pose', 1, 76, 'once'), ('Clone_Grab_Slam', 1, 66, 'once')]
NS = 48                   # samples per clip (loops: 12 per second; punch: one every 1.5 frames)
SKIN = ['torso', 'torsoGhost', 'armsCrossed', 'armsGhost', 'tentNormal']   # the game's separate IK arms and the old tentAttack pose stay rigid
SRC = ['tm_body', 'tm_pants', 'tm_belt', 'tm_gear', 'tm_pockets', 'tm_body_veins', 'tm_veins', 'tm_claws', 'tm_wraps', 'tm_tentacles', 'tm_suckers']
S = bpy.context.scene; rig = bpy.data.objects['mh_body.rig']; P = rig.pose.bones; AD = rig.animation_data
BONES = [b.name for b in rig.data.bones if b.use_deform]; bi = {b: i for i, b in enumerate(BONES)}
assert len(BONES) < 256, len(BONES)

def use(name):
    a = bpy.data.actions[name]; AD.action = a
    if a.slots: AD.action_slot = a.slots[0]
def at(f):
    S.frame_set(int(f), subframe=f - int(f)); bpy.context.view_layer.update()
    W = rig.matrix_world
    return {b: W @ P[b].matrix for b in BONES}, W @ P['spine02'].matrix, W @ P['root'].matrix

use('Tentacle_Man_Poses'); base, A0, R0 = at(1)
dg = bpy.context.evaluated_depsgraph_get()
claws = bpy.data.objects['tm_claws'].evaluated_get(dg)
z0 = min((claws.matrix_world @ v.co).z for v in claws.to_mesh().vertices); claws.to_mesh_clear()
K = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))) @ Matrix.Translation((0, 0, -z0)); Ki = K.inverted()   # Blender world -> boss.glb part space

# skin weights: each source mesh's own vertex groups (top two deform bones), its base vertices posed by the armature alone
kd_pts, wts = [], []
for name in SRC:
    ob = bpy.data.objects[name]; off = [m for m in ob.modifiers if m.type != 'ARMATURE' and m.show_viewport]
    for m in off: m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); me = e.to_mesh()
    assert len(me.vertices) == len(ob.data.vertices), name
    gn = {g.index: g.name for g in ob.vertex_groups}
    for v, v0 in zip(me.vertices, ob.data.vertices):
        g = sorted(((x.weight, bi[gn[x.group]]) for x in v0.groups if gn.get(x.group) in bi and x.weight > 0), reverse=True)[:2] or [(1, bi['spine02'])]
        if len(g) == 1: g.append((0, g[0][1]))
        s = g[0][0] + g[1][0]; kd_pts.append(K @ (ob.matrix_world @ v.co)); wts.append((g[0][1], g[1][1], g[0][0] / s))
    e.to_mesh_clear()
    for m in off: m.show_viewport = True
kd = kdtree.KDTree(len(kd_pts))
for i, p in enumerate(kd_pts): kd.insert(p, i)
kd.balance()

# the skinned parts' vertices as the game loads them: glTF node order, each node's primitives' POSITION arrays in order
b = open(GLB, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
skin = bytearray(); far = 0
for node in J['nodes']:
    if node.get('name') not in SKIN or node.get('mesh') is None: continue
    assert not any(node.get('translation') or [0]), node['name']   # positions are part space
    for pr in J['meshes'][node['mesh']]['primitives']:
        a = J['accessors'][pr['attributes']['POSITION']]; bv = J['bufferViews'][a['bufferView']]; o = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        for k in range(a['count']):
            _, i, d = kd.find(Vector(struct.unpack_from('<3f', b, o + 12 * k))); far = max(far, d)
            j1, j2, w1 = wts[i]; q = round(w1 * 255); skin += bytes((j1, j2, q, 255 - q))

mats = []; hand = []; hit = 0
for name, f0, f1, kind in CLIPS:
    use(name); best = -1e9
    for k in range(NS):
        f = f0 + (f1 - f0) * k / (NS if kind == 'loop' else NS - 1)
        M, A, R = at(f)
        if kind == 'loop': fix = A0 @ A.inverted()   # keep him on the spot: the game bobs him itself
        else: d = R.translation - R0.translation; fix = Matrix.Translation((-d.x, -d.y, 0))   # keep the knee-drop, lose the drift: the game places him
        for bn in BONES:
            D = K @ (fix @ M[bn] @ base[bn].inverted()) @ Ki
            mats += [D[r][c] for r in range(3) for c in range(4)]
        hand += list(K @ ((fix @ M['wrist.R']) @ Vector((0, 0.08, 0))))
        if name == 'Power_Punch_Knee_Pose':   # the hit: the right fist furthest in front of the chest (-Y is his front)
            reach = -((fix @ M['wrist.R']).translation.y - (fix @ M['spine02']).translation.y)
            if reach > best: best, hit = reach, k
use('Tentacle_Man_Poses'); S.frame_set(1)
head = [len(BONES), len(CLIPS), NS, len(skin) // 4, hit]
open(OUT, 'wb').write(struct.pack(f'<{len(head) + len(mats)}f', *head, *mats) + bytes(skin) + struct.pack(f'<{len(hand)}f', *hand))
assert all(abs(sum(x * x for x in mats[i + r * 4:i + r * 4 + 3]) - 1) < 1e-3 for i in range(0, len(mats), 12) for r in range(3)), 'not rigid'
print('wrote', OUT, len(head) * 4 + len(mats) * 4 + len(skin), 'bytes;', len(BONES), 'bones;', len(skin) // 4, 'skinned vertices; furthest weight lookup', round(far, 3), 'm; punch hit sample', hit, '/', NS)
