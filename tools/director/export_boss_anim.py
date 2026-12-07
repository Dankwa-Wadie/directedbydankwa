# Bake the boss's tentacle loops (Float_Move_Normal, Float_Move_Attack) for finalcut/finale/index.html.
# Run after export_boss_glb.py, on the same saved blend:
#   blender -b tentacle_man_v4.blend -P tools/director/export_boss_anim.py -- finalcut/finale/boss_anim.bin finalcut/finale/boss.glb
# boss_anim.bin: Float32 header [nBones, nClips, nSamples, nVerts],
#   then mats[clip][sample][bone][12] (3x4 row-major, bake pose -> clip pose, boss.glb part space),
#   then Uint8 [nVerts][4] = bone1, bone2, weight1*255, weight2*255 for tentNormal's vertices in glTF order.
# The bake pose is Tentacle_Man_Poses frame 1: the pose export_boss_glb.py bakes tentNormal in.
import bpy, json, struct, sys
from mathutils import Matrix, Vector, kdtree

OUT, GLB = sys.argv[sys.argv.index('--') + 1:][:2]
CLIPS = ['Float_Move_Normal', 'Float_Move_Attack']
LOOP = (1, 97)            # both loops: frame 97 == frame 1
NS = 48                   # samples per loop (12 per second at 24 fps)
S = bpy.context.scene; rig = bpy.data.objects['mh_body.rig']; P = rig.pose.bones; AD = rig.animation_data
BONES = [f'tent{i}_{j}' for i in range(8) for j in range(7)]

def use(name):
    a = bpy.data.actions[name]; AD.action = a
    if a.slots: AD.action_slot = a.slots[0]
def at(f):
    S.frame_set(int(f), subframe=f - int(f)); bpy.context.view_layer.update()
    W = rig.matrix_world
    return {b: W @ P[b].matrix for b in BONES}, W @ P['spine02'].matrix

use('Tentacle_Man_Poses'); base, A0 = at(1)
dg = bpy.context.evaluated_depsgraph_get()
claws = bpy.data.objects['tm_claws'].evaluated_get(dg)
z0 = min((claws.matrix_world @ v.co).z for v in claws.to_mesh().vertices); claws.to_mesh_clear()
K = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))) @ Matrix.Translation((0, 0, -z0)); Ki = K.inverted()   # Blender world -> boss.glb part space

# skin weights: the tentacle mesh's own vertex groups (top two tentacle bones) at the bake pose
T = bpy.data.objects['tm_tentacles']; sub = [m for m in T.modifiers if m.type == 'SUBSURF' and m.show_viewport]
for m in sub: m.show_viewport = False
dg = bpy.context.evaluated_depsgraph_get(); te = T.evaluated_get(dg); tm = te.to_mesh()
assert len(tm.vertices) == len(T.data.vertices), 'tentacle modifiers change topology'
gname = {g.index: g.name for g in T.vertex_groups}; bi = {b: i for i, b in enumerate(BONES)}
kd = kdtree.KDTree(len(tm.vertices)); wts = []
for i, v in enumerate(tm.vertices):
    kd.insert(K @ (T.matrix_world @ v.co), i)
    g = sorted(((e.weight, bi[gname[e.group]]) for e in T.data.vertices[i].groups if gname.get(e.group) in bi), reverse=True)[:2] or [(1, 0)]
    if len(g) == 1: g.append((0, g[0][1]))
    s = g[0][0] + g[1][0]; wts.append((g[0][1], g[1][1], g[0][0] / s, g[1][0] / s))
kd.balance(); te.to_mesh_clear()
for m in sub: m.show_viewport = True

# tentNormal's vertices as the game loads them: its primitives' POSITION arrays in order (suckers ride the nearest tentacle vertex)
b = open(GLB, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
node = next(n for n in J['nodes'] if n.get('name') == 'tentNormal'); skin = bytearray()
for pr in J['meshes'][node['mesh']]['primitives']:
    a = J['accessors'][pr['attributes']['POSITION']]; bv = J['bufferViews'][a['bufferView']]; o = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    for k in range(a['count']):
        j1, j2, w1, w2 = wts[kd.find(Vector(struct.unpack_from('<3f', b, o + 12 * k)))[1]]
        skin += bytes((j1, j2, round(w1 * 255), 255 - round(w1 * 255)))

mats = []
for c in CLIPS:
    use(c)
    for k in range(NS):
        M, A = at(LOOP[0] + (LOOP[1] - LOOP[0]) * k / NS)
        fix = A0 @ A.inverted()                      # keep tentacles on the body: the game bobs him itself
        for bn in BONES:
            D = K @ (fix @ M[bn] @ base[bn].inverted()) @ Ki
            mats += [D[r][c2] for r in range(3) for c2 in range(4)]
use('Tentacle_Man_Poses'); S.frame_set(1)
head = [len(BONES), len(CLIPS), NS, len(skin) // 4]
open(OUT, 'wb').write(struct.pack(f'<{len(head) + len(mats)}f', *head, *mats) + bytes(skin))
# self-check: every matrix is rigid, every vertex weighted
assert all(abs(sum(x * x for x in mats[i + r * 4:i + r * 4 + 3]) - 1) < 1e-3 for i in range(0, len(mats), 12) for r in range(3)), 'not rigid'
assert len(skin) // 4 == sum(J['accessors'][p['attributes']['POSITION']]['count'] for p in J['meshes'][node['mesh']]['primitives'])
print('wrote', OUT, len(head) * 4 + len(mats) * 4 + len(skin), 'bytes;', len(skin) // 4, 'skinned vertices; z0', round(z0, 4))
