# Export multi-part cel-shader-ready boss.glb from tentacle_man_v4.blend for finalcut/finale/index.html.
# Run: blender -b -P tools/director/export_boss_glb.py -- <blend_path> <out_glb> [preview_png]
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix, Euler

argv = sys.argv[sys.argv.index('--') + 1:]
BLEND_PATH = argv[0]
OUT_GLB = argv[1]
PREVIEW_PNG = argv[2] if len(argv) > 2 else None

bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
sc = bpy.context.scene

def flatten_mat(name, base_rgb, emissive_rgb=None, emissive_strength=0.0, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    for inp_name in ('Base Color', 'Roughness', 'Metallic', 'Emission Color', 'Emission Strength'):
        if inp_name in bsdf.inputs:
            for l in list(bsdf.inputs[inp_name].links):
                nt.links.remove(l)
    bsdf.inputs['Base Color'].default_value = (*base_rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = 0.0
    if emissive_rgb and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*emissive_rgb, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emissive_strength
    return m

M_BLACK = flatten_mat('body_black', (0.024, 0.024, 0.030), rough=0.60)
M_BVEIN = flatten_mat('body_vein', (0.85, 0.03, 0.04), emissive_rgb=(0.85, 0.03, 0.03), emissive_strength=0.95, rough=0.25)
M_SKIN  = flatten_mat('skin', (0.34, 0.032, 0.028), rough=0.45)
M_SUCK  = flatten_mat('sucker', (0.58, 0.13, 0.10), rough=0.35)
M_PANTS = flatten_mat('pants', (0.28, 0.042, 0.042), rough=0.50)
M_PVEIN = flatten_mat('vein', (0.11, 0.008, 0.015), rough=0.25)
M_DARK  = flatten_mat('dark', (0.06, 0.06, 0.065), rough=0.58)
M_EYE   = flatten_mat('eye', (1.0, 0.72, 0.08), emissive_rgb=(1.0, 0.65, 0.06), emissive_strength=1.2, rough=0.20)
M_SLIT  = flatten_mat('eye_slit', (0.008, 0.008, 0.010), rough=0.15)

bpy.data.objects['tm_body'].data.materials.clear()
bpy.data.objects['tm_body'].data.materials.append(M_BLACK)

rig = bpy.data.objects['mh_body.rig']
pose_act = bpy.data.actions['Tentacle_Man_Poses']
rig.animation_data.action = pose_act
if hasattr(pose_act, 'slots') and pose_act.slots:
    rig.animation_data.action_slot = pose_act.slots[0]

sc.frame_set(1)
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()

def eval_to_world_mesh(obj):
    orig_hv = obj.hide_viewport
    obj.hide_viewport = False
    bpy.context.view_layer.update()
    d_cur = bpy.context.evaluated_depsgraph_get()
    eo = obj.evaluated_get(d_cur)
    me = eo.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(obj.matrix_world)
    eo.to_mesh_clear()
    obj.hide_viewport = orig_hv
    return bm

bm_tmp = eval_to_world_mesh(bpy.data.objects['tm_claws'])
z0 = min(v.co.z for v in bm_tmp.verts)
bm_tmp.free()

# Clean arm bone set + spatial boundary so deltoid cap stays sleek & symmetrical around torso
arm_group_names = set()
for s in ('R', 'L'):
    for b in ('upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'):
        arm_group_names.add(f"{b}.{s}")
    for mi in range(1, 5):
        arm_group_names.add(f"metacarpal{mi}.{s}")
    for fi in range(1, 6):
        for fj in range(1, 4):
            arm_group_names.add(f"finger{fi}-{fj}.{s}")

def bake_eval_part(obj, name, filter_mode=None, origin=(0, 0, z0), decimate_ratio=None, drop_subsurf=False):
    orig_hv = obj.hide_viewport
    obj.hide_viewport = False
    disabled = []
    if drop_subsurf:
        for m in obj.modifiers:
            if m.type == 'SUBSURF' and m.show_viewport:
                m.show_viewport = False
                disabled.append(m)
    bpy.context.view_layer.update()
    d2 = bpy.context.evaluated_depsgraph_get()
    eo = obj.evaluated_get(d2)
    me = eo.to_mesh()

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(obj.matrix_world)
    bm.faces.ensure_lookup_table()
    bm.verts.ensure_lookup_table()

    if filter_mode in ('torso_only', 'arms_only') and len(obj.data.vertices) == len(bm.verts):
        v_is_arm = []
        vg_names = {vg.index: vg.name for vg in obj.vertex_groups}
        for i, v in enumerate(bm.verts):
            w_arm = sum(ge.weight for ge in obj.data.vertices[i].groups if vg_names[ge.group] in arm_group_names)
            p = v.co
            # Pure weight-based stripping (including metacarpals) with lower outer deltoid trim past X=0.315
            v_is_arm.append((w_arm > 0.35) or (abs(p.x) > 0.315 and p.z < z0 + 1.88))
        del_faces = []
        for f in bm.faces:
            arm_votes = sum(1 for v in f.verts if v_is_arm[v.index])
            face_is_arm = arm_votes >= (len(f.verts) / 2.0)
            if (filter_mode == 'torso_only' and face_is_arm) or (filter_mode == 'arms_only' and not face_is_arm):
                del_faces.append(f)
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context='FACES')
            loose = [v for v in bm.verts if not v.link_faces]
            if loose:
                bmesh.ops.delete(bm, geom=loose, context='VERTS')
        # Add clean solid inner shoulder socket domes on torso so deltoids join seamlessly with zero seam holes
        if filter_mode == 'torso_only' and obj.name == 'tm_body':
            for sx in (-1.0, 1.0):
                g_cap = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=1.0)['verts']
                M_cap = Matrix.Translation(Vector((sx * 0.255, -0.045, z0 + 1.845))) @ Matrix.Diagonal((0.115, 0.125, 0.125, 1.0))
                bmesh.ops.transform(bm, matrix=M_cap, verts=g_cap)

    bmesh.ops.translate(bm, vec=-Vector(origin), verts=bm.verts)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    new_me = bpy.data.meshes.new(name)
    bm.to_mesh(new_me)
    bm.free()
    new_me.validate(verbose=False)
    for m in obj.data.materials:
        new_me.materials.append(m)
    for p in new_me.polygons:
        p.use_smooth = True

    new_obj = bpy.data.objects.new(name, new_me)
    new_obj.location = Vector(origin) - Vector((0, 0, z0))
    sc.collection.objects.link(new_obj)

    if decimate_ratio and decimate_ratio < 0.99:
        dec = new_obj.modifiers.new('dec', 'DECIMATE')
        dec.ratio = decimate_ratio
        bpy.context.view_layer.objects.active = new_obj
        bpy.ops.object.modifier_apply(modifier='dec')

    eo.to_mesh_clear()
    for m in disabled:
        m.show_viewport = True
    obj.hide_viewport = orig_hv
    return new_obj

def join_baked(objs, final_name, origin=(0, 0, z0)):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = final_name
    bpy.context.scene.cursor.location = Vector(origin) - Vector((0, 0, z0))
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return ob

_te = bake_eval_part(bpy.data.objects['tm_eye'], '_te')
# Subdivide front-center eye mesh and carve a pointed vertical cat-slit pupil into _te for boss.glb
_te_bm = bmesh.new()
_te_bm.from_mesh(_te.data)
_ys = [v.co.y for v in _te_bm.verts]
_zs = [v.co.z for v in _te_bm.verts]
_y_mid = (min(_ys) + max(_ys)) * 0.5 + 0.015
_z_mid = (min(_zs) + max(_zs)) * 0.5
_cut_edges = [e for e in _te_bm.edges if any(abs(v.co.x) < 0.030 and v.co.y < _y_mid for v in e.verts)]
if _cut_edges:
    bmesh.ops.subdivide_edges(_te_bm, edges=_cut_edges, cuts=2, use_grid_fill=True)
_te_bm.faces.ensure_lookup_table()
_te.data.materials.append(M_SLIT)
for _f in _te_bm.faces:
    _fc = _f.calc_center_median()
    _t = min(1.0, abs(_fc.z - _z_mid) / 0.052)
    _hw = 0.022 * max(0.0, 1.0 - (_t ** 1.65))
    if abs(_fc.x) < _hw and _fc.y < _y_mid:
        _f.material_index = 1
    else:
        _f.material_index = 0
bmesh.ops.triangulate(_te_bm, faces=_te_bm.faces[:])
_te_bm.to_mesh(_te.data)
_te_bm.free()
_te.data.update()

torso_parts = [
    bake_eval_part(bpy.data.objects['tm_body'], '_tb', filter_mode='torso_only'),
    bake_eval_part(bpy.data.objects['tm_pants'], '_tp'),
    bake_eval_part(bpy.data.objects['tm_belt'], '_tbl'),
    bake_eval_part(bpy.data.objects['tm_gear'], '_tg'),
    bake_eval_part(bpy.data.objects['tm_pockets'], '_tpk'),
]
torso_ghost_parts = [
    bake_eval_part(bpy.data.objects['tm_body_veins'], '_tbv', filter_mode='torso_only'),
    _te,
    bake_eval_part(bpy.data.objects['tm_veins'], '_tpv'),
    bake_eval_part(bpy.data.objects['tm_claws'], '_tcl'),
]
crossed_parts = [
    bake_eval_part(bpy.data.objects['tm_body'], '_ca', filter_mode='arms_only'),
]
crossed_ghost_parts = [
    bake_eval_part(bpy.data.objects['tm_body_veins'], '_cav', filter_mode='arms_only'),
    bake_eval_part(bpy.data.objects['tm_wraps'], '_cw'),
]
tent_norm_parts = [
    bake_eval_part(bpy.data.objects['tm_tentacles'], '_tn', drop_subsurf=True),
    bake_eval_part(bpy.data.objects['tm_suckers'], '_sn', decimate_ratio=0.45),
]

sc.frame_set(30)
bpy.context.view_layer.update()
tent_att_parts = [
    bake_eval_part(bpy.data.objects['tm_tentacles'], '_ta', drop_subsurf=True),
    bake_eval_part(bpy.data.objects['tm_suckers'], '_sa', decimate_ratio=0.45),
]

sc.frame_set(1)
bpy.context.view_layer.update()

obj_torso = join_baked(torso_parts, 'torso', origin=(0, 0, z0))
obj_torso_ghost = join_baked(torso_ghost_parts, 'torsoGhost', origin=(0, 0, z0))
obj_crossed = join_baked(crossed_parts, 'armsCrossed', origin=(0, 0, z0))
obj_crossed_ghost = join_baked(crossed_ghost_parts, 'armsGhost', origin=(0, 0, z0))
obj_tnorm = join_baked(tent_norm_parts, 'tentNormal', origin=(0, 0, z0))
obj_tatt = join_baked(tent_att_parts, 'tentAttack', origin=(0, 0, z0))

# Sculpted muscular hinged upper arms, forearms + wrist wraps, and articulated 5-finger hands!
SH_X = 0.308
SH_Y = -0.050
SH_Z = z0 + 1.850
L1 = 0.34   # shoulder -> elbow
L2 = 0.31   # elbow -> wrist (palm joint)

def make_muscle_loft(bm, rings_spec, segs=18):
    # Continuous smooth closed tube across arbitrary (center_vec, rx, ry) stations -> zero snowman segmentation!
    rings = []
    for c, rx, ry in rings_spec:
        c = Vector(c)
        r_verts = []
        for s in range(segs):
            a = s / segs * math.tau
            r_verts.append(bm.verts.new(c + Vector((math.cos(a) * rx, math.sin(a) * ry, 0.0))))
        rings.append(r_verts)
    for i in range(len(rings) - 1):
        rA, rB = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rA[s], rA[sn], rB[sn], rB[s]))
    # Smooth domed caps
    c0 = Vector(rings_spec[0][0]) + Vector((0, 0, 0.02))
    v0 = bm.verts.new(c0)
    for s in range(segs):
        bm.faces.new((v0, rings[0][(s + 1) % segs], rings[0][s]))
    c1 = Vector(rings_spec[-1][0]) + Vector((0, 0, -0.02))
    v1 = bm.verts.new(c1)
    for s in range(segs):
        bm.faces.new((v1, rings[-1][s], rings[-1][(s + 1) % segs]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return [v for r in rings for v in r] + [v0, v1]

def build_limb(name, pivot_world, parts_spec):
    bm = bmesh.new()
    for mi, fn in parts_spec:
        res = fn(bm)
        for v in res:
            for f in v.link_faces:
                f.material_index = mi
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M_BLACK)
    me.materials.append(M_BVEIN)
    me.materials.append(M_DARK)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = Vector(pivot_world) - Vector((0, 0, z0))
    sc.collection.objects.link(ob)
    return ob

def make_ell(bm, center, radii, euler_xyz=(0.0, 0.0, 0.0)):
    g = bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)['verts']
    M = Matrix.Translation(Vector(center)) @ Euler(euler_xyz, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*radii, 1.0))
    bmesh.ops.transform(bm, matrix=M, verts=g)
    return g

def make_taper_seg(bm, p0, p1, r0, r1, segs=12):
    # Smooth capped tapered capsule segment between p0 and p1
    v0, v1 = Vector(p0), Vector(p1)
    d = v1 - v0
    ln = d.length
    if ln < 1e-5:
        return []
    m = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r0, radius2=r1, depth=ln)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((v0 + v1) * 0.5) @ rot, verts=m['verts'])
    s0 = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=6, radius=r0 * 0.98)['verts']
    bmesh.ops.translate(bm, vec=v0, verts=s0)
    s1 = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=6, radius=r1 * 0.98)['verts']
    bmesh.ops.translate(bm, vec=v1, verts=s1)
    return m['verts'] + s0 + s1

def make_vein_tube(bm, pts, r0=0.0055, r1=0.0022):
    sides = 5
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        p = Vector(p)
        tang = (Vector(pts[min(n-1, i+1)]) - Vector(pts[max(0, i-1)])).normalized()
        up = Vector((0, -1, 0)) if abs(tang.y) < 0.9 else Vector((1, 0, 0))
        u = (up - tang * up.dot(tang)).normalized()
        v = tang.cross(u).normalized()
        r = r0 + (r1 - r0) * (i / max(1, n - 1))
        rings.append([bm.verts.new(p + (u * math.cos(s / sides * math.tau) + v * math.sin(s / sides * math.tau)) * r) for s in range(sides)])
    for i in range(n - 1):
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((rings[i][s], rings[i][sn], rings[i+1][sn], rings[i+1][s]))
    return [v for ring in rings for v in ring]

def make_palm_box(bm, sx):
    # Contoured broad muscular palm (inward -sx faces torso, -Y faces forward)
    verts = []
    # Main metacarpal mass
    verts += make_ell(bm, (-sx * 0.004, -0.005, -0.055), (0.032, 0.056, 0.062), (0.04, 0.0, 0.0))
    # Thenar (thumb-base) muscle bulge on front/inner palm
    verts += make_ell(bm, (-sx * 0.014, -0.042, -0.045), (0.025, 0.024, 0.036), (0.2, sx * 0.25, 0.0))
    # Knuckle ridge across bottom edge of palm
    for ki, ky in enumerate((-0.036, -0.012, 0.012, 0.034)):
        verts += make_ell(bm, (-sx * 0.005, ky, -0.106), (0.022, 0.017, 0.018))
    return verts

def make_finger(bm, sx, base_y, seg_lens, base_r, curl_angles):
    # 3-segment curved finger hanging along -Z and curling gently inward (-sx)
    verts = []
    p = Vector((-sx * 0.004, base_y, -0.108))
    ang = 0.0
    for i, (ln, ca) in enumerate(zip(seg_lens, curl_angles)):
        ang += ca
        # Curls inward (-sx) cleanly around palm
        dir_v = Vector((-sx * math.sin(ang), 0.0, -math.cos(ang)))
        p_nxt = p + dir_v * ln
        r0 = base_r * (1.0 - 0.14 * i)
        r1 = base_r * (1.0 - 0.14 * (i + 1))
        verts += make_taper_seg(bm, p, p_nxt, r0, r1, segs=10)
        p = p_nxt
    return verts, p, ang

def make_claw_tip(bm, sx, tip_p, ang, rad):
    dir_v = Vector((-sx * math.sin(ang + 0.18), 0.0, -math.cos(ang + 0.18)))
    return make_taper_seg(bm, tip_p, tip_p + dir_v * 0.022, rad * 0.85, 0.003, segs=8)

def make_thumb(bm, sx):
    verts = []
    # Prominent opposable thumb arching forward/upward clearly visible around grabbed neck
    p0 = Vector((-sx * 0.010, -0.056, -0.042))
    p1 = Vector((-sx * 0.012, -0.095, -0.078))
    p2 = Vector((-sx * 0.026, -0.106, -0.118))
    verts += make_taper_seg(bm, p0, p1, 0.023, 0.019, segs=10)
    verts += make_taper_seg(bm, p1, p2, 0.019, 0.015, segs=10)
    claw = make_taper_seg(bm, p2, p2 + Vector((-sx * 0.014, 0.008, -0.022)), 0.011, 0.003, segs=8)
    vein = make_vein_tube(bm, [
        ( sx * 0.008, -0.062, -0.045),
        ( sx * 0.009, -0.098, -0.078),
        (-sx * 0.006, -0.112, -0.116),
    ], 0.0042, 0.0020)
    return verts, claw, vein

exported_objs = [obj_torso, obj_torso_ghost, obj_crossed, obj_crossed_ghost, obj_tnorm, obj_tatt]

for s, sx in (('R', -1.0), ('L', 1.0)):
    sh_piv = (sx * SH_X, SH_Y, SH_Z)
    el_piv = (sx * SH_X, SH_Y, SH_Z - L1)
    wr_piv = (sx * SH_X, SH_Y, SH_Z - L1 - L2)

    # 1. Upper arm: broad rounded deltoid cap -> thick sculpted bicep/tricep -> elbow + surface-hugging veins
    ua_rings = [
        ((-sx * 0.015, 0.0, 0.055), 0.118, 0.118),
        ((-sx * 0.006, 0.0, 0.005), 0.138, 0.135),
        ((0.0, -0.008, -0.08), 0.122, 0.124),
        ((0.0, -0.014, -0.17), 0.100, 0.110),
        ((0.0, -0.006, -0.25), 0.090, 0.098),
        ((0.0, 0.0, -0.32), 0.080, 0.084),
        ((0.0, 0.0, -0.36), 0.070, 0.072),
    ]
    def sample_loft_surf(rings_spec, z_val, ang_rad):
        for k in range(len(rings_spec) - 1):
            zA, zB = rings_spec[k][0][2], rings_spec[k+1][0][2]
            if zA >= z_val >= zB:
                u = (zA - z_val) / max(1e-5, zA - zB)
                c = Vector(rings_spec[k][0]).lerp(Vector(rings_spec[k+1][0]), u)
                rx = rings_spec[k][1] * (1-u) + rings_spec[k+1][1] * u
                ry = rings_spec[k][2] * (1-u) + rings_spec[k+1][2] * u
                return c + Vector((math.cos(ang_rad) * rx, math.sin(ang_rad) * ry, 0.0))
        return Vector(rings_spec[-1][0])
    ua_v1 = [sample_loft_surf(ua_rings, -0.02 - 0.03*k, -1.57 + sx*(0.35 + 0.25*math.sin(k*0.7))) for k in range(11)]
    ua_v2 = [sample_loft_surf(ua_rings, -0.04 - 0.028*k, sx*(0.25 - 0.35*(k/10.0) + 0.18*math.cos(k*0.8))) for k in range(10)]
    ua_specs = [
        (0, lambda bm, rs=ua_rings: make_muscle_loft(bm, rs, segs=22)),
        (1, lambda bm, pts=ua_v1: make_vein_tube(bm, pts, 0.0055, 0.0025)),
        (1, lambda bm, pts=ua_v2: make_vein_tube(bm, pts, 0.0048, 0.0022)),
    ]
    exported_objs.append(build_limb('upperArm' + s, sh_piv, ua_specs))

    # 2. Forearm: muscular forearm + charcoal wrist wrap + curved hugging veins
    fa_rings = [
        ((0.0, 0.0, 0.03), 0.072, 0.074),
        ((0.0, -0.006, -0.04), 0.086, 0.088),
        ((0.0, -0.010, -0.12), 0.082, 0.086),
        ((0.0, -0.008, -0.20), 0.070, 0.074),
        ((0.0, -0.004, -0.26), 0.058, 0.062),
        ((0.0, -0.004, -0.31), 0.046, 0.052),
    ]
    fa_v1 = [sample_loft_surf(fa_rings, -0.03 - 0.022*k, -1.57 + sx*(0.3 + 0.22*math.sin(k*0.85))) for k in range(9)]
    fa_specs = [
        (0, lambda bm, rs=fa_rings: make_muscle_loft(bm, rs, segs=20)),
        (2, lambda bm: make_taper_seg(bm, (0.0, -0.004, -0.215), (0.0, -0.004, -0.295), 0.068, 0.058, segs=18)),
        (1, lambda bm, pts=fa_v1: make_vein_tube(bm, pts, 0.0048, 0.0022)),
    ]
    exported_objs.append(build_limb('foreArm' + s, el_piv, fa_specs))

    # 3. Articulated Hand (palm, thumb, 4 segmented curled fingers, sharp dark claws, crimson back veins)
    def build_hand_part(sg=sx):
        specs = []
        # Black wrist base + palm
        specs.append((0, lambda bm, x=sg: make_ell(bm, (0.0, -0.004, -0.010), (0.038, 0.048, 0.026))))
        specs.append((0, lambda bm, x=sg: make_palm_box(bm, x)))
        # 4 articulated fingers (index, middle, ring, pinky): strong menacing half-curled stance
        f_cfg = [
            (-0.036, (0.042, 0.030, 0.024), 0.0145, (0.35, 0.55, 0.45)),
            (-0.012, (0.046, 0.033, 0.025), 0.0155, (0.40, 0.60, 0.48)),
            ( 0.012, (0.042, 0.030, 0.024), 0.0145, (0.45, 0.64, 0.50)),
            ( 0.034, (0.035, 0.025, 0.020), 0.0125, (0.50, 0.68, 0.52)),
        ]
        for by, lens, rad, curls in f_cfg:
            specs.append((0, lambda bm, x=sg, y=by, l=lens, r=rad, c=curls: make_finger(bm, x, y, l, r, c)[0]))
            def make_tip(bm, x=sg, y=by, l=lens, r=rad, c=curls):
                # Compute tip transform identically without duplicating finger geometry
                p = Vector((-x * 0.004, y, -0.108)); ang = 0.0
                for ln, ca in zip(l, c):
                    ang += ca; p = p + Vector((-x * math.sin(ang), 0.0, -math.cos(ang))) * ln
                return make_claw_tip(bm, x, p, ang, r * 0.58)
            specs.append((2, make_tip))
        # Thumb + thumb claw + thumb ridge vein
        specs.append((0, lambda bm, x=sg: make_thumb(bm, x)[0]))
        specs.append((2, lambda bm, x=sg: make_thumb(bm, x)[1]))
        specs.append((1, lambda bm, x=sg: make_thumb(bm, x)[2]))
        # Crimson vein branching across outer back of hand toward knuckles
        specs.append((1, lambda bm, x=sg: make_vein_tube(bm, [(x*0.023, -0.008, -0.02), (x*0.027, -0.016, -0.056), (x*0.024, -0.026, -0.090)], 0.0040, 0.0018)))
        specs.append((1, lambda bm, x=sg: make_vein_tube(bm, [(x*0.027, -0.008, -0.050), (x*0.026, 0.014, -0.086)], 0.0034, 0.0016)))
        return specs

    exported_objs.append(build_limb('hand' + s, wr_piv, build_hand_part(sx)))

bpy.ops.object.select_all(action='DESELECT')
for o in exported_objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = obj_torso
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=True,
    export_yup=True,
    export_animations=False,
)
print("Exported", OUT_GLB, [(o.name, len(o.data.polygons), tuple(round(x, 3) for x in o.location)) for o in exported_objs])

if PREVIEW_PNG:
    # Pose hands-by-side cleanly on temporary viewport objects to visually inspect seam & hand detail
    obj_crossed.hide_render = True
    obj_tnorm.hide_render = True
    for s, sx in (('R', -1.0), ('L', 1.0)):
        # Slight outward flare (~11 deg) + subtle elbow bend forward (~14 deg) + natural inward hand turn
        ua = bpy.data.objects['upperArm' + s]
        fa = bpy.data.objects['foreArm' + s]
        hd = bpy.data.objects['hand' + s]
        ua.rotation_mode = 'XYZ'; ua.rotation_euler = (-0.06, -sx * 0.19, 0.0)
        # Position forearm/hand at rotated elbow/wrist for preview render
        m_ua = Matrix.Translation(ua.location) @ ua.rotation_euler.to_matrix().to_4x4()
        el_w = m_ua @ Vector((0, 0, -L1))
        fa.location = el_w; fa.rotation_mode = 'XYZ'; fa.rotation_euler = (-0.28, -sx * 0.12, 0.0)
        m_fa = Matrix.Translation(fa.location) @ fa.rotation_euler.to_matrix().to_4x4()
        hd.location = m_fa @ Vector((0, 0, -L2)); hd.rotation_mode = 'XYZ'; hd.rotation_euler = (-0.22, -sx * 0.08, 0.0)
    cam = bpy.data.objects['cam']
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = 900; sc.render.resolution_y = 900
    sc.eevee.taa_render_samples = 16
    target = Vector((0.0, -0.05, 1.35))
    pos = target + Vector((1.65, -3.45, 0.45))
    cam.location = pos
    cam.rotation_euler = (target - pos).normalized().to_track_quat('-Z', 'Y').to_euler()
    # Hide original tm_* rig meshes so only exported boss parts render
    for o in bpy.data.objects:
        if o not in exported_objs and o.type == 'MESH':
            o.hide_render = True
    sc.render.filepath = PREVIEW_PNG
    bpy.ops.render.render(write_still=True)
    print("Rendered preview:", PREVIEW_PNG)
