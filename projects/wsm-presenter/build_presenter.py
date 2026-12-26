"""Procedural build of the "Nong Wang" 3D presenter: mesh, rig, face controls, renders.

Everything is generated from code and design.json; no external assets.

  blender -b -P build_presenter.py -- --out out --render hero
  python build_presenter.py --out out --render all        # with the `bpy` wheel

The character faces -Y, Z is up, feet are on Z=0. ".L" is the character's own left (+X).
Face controls are custom properties on the armature object (see FACE_PROPS).
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy  # must precede bmesh/mathutils when using the wheel
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
DESIGN = json.loads((HERE / "design.json").read_text(encoding="utf-8"))
PAL = DESIGN["palette"]
RIG_NAME = "NongWang_Rig"
HEAD_C = Vector((0, 0, 1.20))
HEAD_R = Vector((0.262, 0.235, 0.250))

# ---------------------------------------------------------------- helpers


def srgb(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


_mats = {}


def mat(key, rough=0.55, sss=0.0, coat=0.0, sheen=0.0, attr=None):
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new("NW_" + key)
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    col = srgb(PAL[key])
    m.diffuse_color = col
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = col
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.08
    b.inputs["Sheen Weight"].default_value = sheen
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
        b.inputs["Subsurface Scale"].default_value = 0.02
    if attr:
        n = m.node_tree.nodes.new("ShaderNodeVertexColor")
        n.layer_name = attr
        m.node_tree.links.new(n.outputs["Color"], b.inputs["Base Color"])
    _mats[key] = m
    return m


def mesh_obj(name, verts, faces, mats, face_mats=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats if isinstance(mats, list) else [mats]:
        me.materials.append(m)
    if face_mats:
        me.polygons.foreach_set("material_index", face_mats)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def fix_normals(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def rings_to_mesh(name, rings, mats, caps=True, closed=False, fm=None):
    """Skin a list of equal-length vertex rings."""
    n, verts, faces, f_m = len(rings[0]), [v for r in rings for v in r], [], []
    for i in range(len(rings) - (0 if closed else 1)):
        i2 = (i + 1) % len(rings)
        for j in range(n):
            j2 = (j + 1) % n
            faces.append((i * n + j, i * n + j2, i2 * n + j2, i2 * n + j))
            f_m.append(fm(i, j) if fm else 0)
    if caps and not closed:
        for i in (0, len(rings) - 1):
            verts.append(sum((Vector(v) for v in rings[i]), Vector()) / n)
            c = len(verts) - 1
            for j in range(n):
                faces.append((i * n + j, i * n + (j + 1) % n, c))
                f_m.append(0)
    return fix_normals(mesh_obj(name, verts, faces, mats, f_m))


def loft_z(name, prof, mats, seg=48, sub=5, power=2.3, **kw):
    """Super-ellipse loft up Z. prof = [(z, rx, ry[, y offset])]."""
    rings = []
    for z, rx, ry, oy in resample([tuple(p) + (0.0,) * (4 - len(p)) for p in prof], sub):
        rings.append([(rx * spow(math.cos(a), 2 / power), oy + ry * spow(math.sin(a), 2 / power), z)
                      for a in (2 * math.pi * k / seg for k in range(seg))])
    return rings_to_mesh(name, rings, mats, **kw)


def spow(v, p):
    return math.copysign(abs(v) ** p, v)


def resample(pts, sub):
    """Catmull-Rom through tuples of floats."""
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for s in range(sub):
            t = s / sub
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                                    + (3 * b - a - 3 * c + d) * t ** 3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [pts[-1]]


def tube(name, path, mats, seg=20, sub=6, flat=(1.0, 1.0), up=(0, 1, 0), round_ends=True, **kw):
    """Tube through [(x, y, z, radius)]; flat scales the cross-section on (side, up)."""
    pts = resample(path, sub)
    P = [Vector(p[:3]) for p in pts]
    R = [p[3] for p in pts]
    T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]
    if round_ends:
        for end in (0, -1):
            c, r, t = P[end], R[end], T[end] * (-1 if end == 0 else 1)
            for k in (range(1, 5)):
                a = k / 4.3 * math.pi / 2
                at = 0 if end == 0 else len(P)
                P.insert(at, c + t * r * math.sin(a) * min(flat))
                R.insert(at, r * math.cos(a))
                T.insert(at, T[end].copy())
    rings, u = [], Vector(up)
    for p, r, t in zip(P, R, T):
        s = t.cross(u).normalized()
        u = s.cross(t).normalized()
        rings.append([p + (s * math.cos(a) * flat[0] + u * math.sin(a) * flat[1]) * r
                      for a in (2 * math.pi * k / seg for k in range(seg))])
    return rings_to_mesh(name, rings, mats, **kw)


def ellipsoid(name, c, r, mats, nu=40, nv=24, warp=None, rot=None):
    verts, faces = [], []
    c = Vector(c)
    for i in range(1, nv):
        th = math.pi * i / nv
        for j in range(nu):
            ph = 2 * math.pi * j / nu
            verts.append(Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))))
    verts += [Vector((0, 0, 1)), Vector((0, 0, -1))]
    top, bot = len(verts) - 2, len(verts) - 1
    for j in range(nu):
        j2 = (j + 1) % nu
        faces.append((top, j, j2))
        for i in range(nv - 2):
            faces.append((i * nu + j, (i + 1) * nu + j, (i + 1) * nu + j2, i * nu + j2))
        faces.append((bot, (nv - 2) * nu + j2, (nv - 2) * nu + j))
    out = []
    for d in verts:
        q = Vector((d.x * r[0], d.y * r[1], d.z * r[2]))
        if warp:
            q = warp(d, q)
        out.append(c + (rot @ q if rot else q))
    return mesh_obj(name, out, faces, mats)


def fuse(name, obs, m, voxel=0.007, smooth=8):
    """Boolean-free union: voxel remesh + smoothing, baked to one mesh."""
    bm = bmesh.new()
    for o in obs:
        bm.from_mesh(o.data)
        bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    r = ob.modifiers.new("r", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", voxel, True
    s = ob.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = 0.5, smooth
    new = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
    ob.data = new
    new.name = name
    new.materials.clear()
    new.materials.append(m)
    new.polygons.foreach_set("use_smooth", [True] * len(new.polygons))
    new.polygons.foreach_set("material_index", [0] * len(new.polygons))
    return ob


def mirror_x(p):
    return (-p[0],) + tuple(p[1:])


# ---------------------------------------------------------------- skeleton

SHO, ELB, WRI = Vector((0.150, 0, 0.862)), Vector((0.275, 0.006, 0.748)), Vector((0.392, 0, 0.640))
ARM_D = (WRI - ELB).normalized()
PALM_N = Vector((ARM_D.z, 0, -ARM_D.x))          # palm faces down/in towards the thigh
FWD = Vector((0, -1, 0))                         # towards the viewer, thumb side
HAND_END = WRI + ARM_D * 0.075
FINGERS = {                                      # knuckle offset along FWD, length, radius
    "index": (0.036, 0.094, 0.0165), "mid": (0.000, 0.100, 0.0170), "ring": (-0.036, 0.086, 0.0160)}


def bone_table():
    b = [  # name, head, tail, parent, deform
        ("root", (0, 0, 0), (0, 0.18, 0), None, False),
        ("hips", (0, 0, 0.44), (0, 0, 0.54), "root", True),
        ("spine", (0, 0, 0.54), (0, 0, 0.70), "hips", True),
        ("chest", (0, 0, 0.70), (0, 0, 0.90), "spine", True),
        ("neck", (0, 0, 0.90), (0, 0, 0.99), "chest", True),
        ("head", (0, 0, 0.99), (0, 0, 1.40), "neck", True),
        ("hair", (0, 0, 1.40), (0.02, 0, 1.62), "head", True),
    ]
    side = [
        ("shoulder", (0.03, 0, 0.875), SHO, "chest", True),
        ("upper_arm", SHO, ELB, "shoulder", True),
        ("forearm", ELB, WRI, "upper_arm", True),
        ("hand", WRI, HAND_END, "forearm", True),
        ("thigh", (0.078, 0, 0.43), (0.082, -0.012, 0.255), "hips", True),
        ("shin", (0.082, -0.012, 0.255), (0.085, 0, 0.085), "thigh", True),
        ("foot", (0.085, 0, 0.085), (0.088, -0.12, 0.03), "shin", True),
        ("foot_ik", (0.085, 0, 0.085), (0.085, 0.10, 0.085), "root", False),
        ("foot_tgt", (0.085, 0, 0.085), (0.088, -0.12, 0.03), "foot_ik", False),
        ("knee_pole", (0.082, -0.45, 0.255), (0.082, -0.52, 0.255), "root", False),
    ]
    for f, (off, ln, _) in FINGERS.items():
        a = WRI + ARM_D * 0.072 + FWD * off
        m = a + ARM_D * ln * 0.5
        side += [(f + "_1", a, m, "hand", True), (f + "_2", m, a + ARM_D * ln, f + "_1", True)]
    t0, t1 = WRI + ARM_D * 0.022 + FWD * 0.038, WRI + ARM_D * 0.052 + FWD * 0.072
    side += [("thumb_1", t0, t1, "hand", True), ("thumb_2", t1, t1 + ARM_D * 0.040 + FWD * 0.014, "thumb_1", True)]
    centre = {x[0] for x in b}
    for sfx, fn in ((".L", tuple), (".R", mirror_x)):
        for n, h, t, p, d in side:
            b.append((n + sfx, fn(tuple(h)), fn(tuple(t)), p if p in centre else p + sfx, d))
    return b


BONES = bone_table()
SEG = {n: (Vector(h), Vector(t)) for n, h, t, _, d in BONES if d}


def build_rig():
    arm = bpy.data.armatures.new(RIG_NAME)
    rig = bpy.data.objects.new(RIG_NAME, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for n, h, t, p, d in BONES:
        e = arm.edit_bones.new(n)
        e.head, e.tail, e.use_deform = h, t, d
        if p:
            e.parent = arm.edit_bones[p]
    for e in arm.edit_bones:                     # hinge axis (local X) points sideways / along the palm
        if e.name.split(".")[0] in ("thigh", "shin", "foot", "foot_tgt", "spine", "chest", "hips", "neck", "head", "hair"):
            e.align_roll(Vector((0, 1, 0)))
        elif e.name[-2:] in (".L", ".R") and not e.name.startswith(("foot_ik", "knee")):
            n = PALM_N.copy()
            n.x *= 1 if e.name.endswith(".L") else -1
            e.align_roll(-n)
    bpy.ops.object.mode_set(mode="OBJECT")
    arm.display_type = "STICK"
    for s in (".L", ".R"):
        ik = rig.pose.bones["shin" + s].constraints.new("IK")
        ik.target, ik.subtarget = rig, "foot_ik" + s
        ik.pole_target, ik.pole_subtarget = rig, "knee_pole" + s
        ik.chain_count = 2
        solve_pole_angle(rig, ik, "thigh" + s)
        cr = rig.pose.bones["foot" + s].constraints.new("COPY_ROTATION")   # foot follows foot_ik, not the shin
        cr.target, cr.subtarget = rig, "foot_tgt" + s
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return rig


def solve_pole_angle(rig, ik, thigh):
    """Pick the pole angle that leaves the rest pose unchanged."""
    rest = rig.data.bones[thigh].matrix_local.to_3x3()

    def err(deg):
        ik.pole_angle = math.radians(deg)
        bpy.context.view_layer.update()
        m = rig.pose.bones[thigh].matrix.to_3x3()
        return sum((m.col[k] - rest.col[k]).length for k in range(3))
    best = min(range(-180, 180, 15), key=err)
    best = min((best + d for d in range(-15, 16)), key=err)
    if err(best) > 0.05:
        raise RuntimeError(f"{thigh}: IK does not match the rest pose")


def sleeve_mask(bone, co):
    """Keep the arm from dragging the side of the shirt."""
    if not bone.startswith("upper_arm"):
        return 1.0
    p, d = Vector((abs(co.x), co.y, co.z)) - SHO, (ELB - SHO).normalized()
    t = p.dot(d)
    return smoothstep(-0.035, 0.055, t) * (1 - smoothstep(0.068, 0.092, (p - d * t).length))


def skin(ob, rig, bones, power=7.0, mask=None):
    """Weights from inverse distance to bone segments (max 4 influences)."""
    groups = {b: ob.vertex_groups.new(name=b) for b in bones}
    for v in ob.data.vertices:
        ds = []
        for b in bones:
            a, c = SEG[b]
            t = max(0.0, min(1.0, (v.co - a).dot(c - a) / (c - a).length_squared))
            ds.append((max((v.co - a.lerp(c, t)).length, 1e-4), b))
        ds.sort()
        ws = [((ds[0][0] / d) ** power * (mask(b, v.co) if mask else 1.0), b) for d, b in ds[:4]]
        tot = sum(w for w, _ in ws)
        for w, b in ws:
            if w / tot > 0.01:
                groups[b].add([v.index], w / tot, "REPLACE")
    ob.parent = rig
    m = ob.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    return ob


# ---------------------------------------------------------------- body


def torso_profile():
    return [(0.435, 0.146, 0.112), (0.49, 0.157, 0.122), (0.58, 0.150, 0.118), (0.68, 0.143, 0.110),
            (0.78, 0.146, 0.104), (0.845, 0.138, 0.095), (0.885, 0.105, 0.080), (0.915, 0.066, 0.060)]


def build_body(rig):
    skin_m = mat("skin", 0.5, sss=0.25)
    shirt = mat("shirt", 0.8, sheen=0.25)
    trim = mat("trim", 0.75, sheen=0.2)
    arms = ["shoulder", "upper_arm", "forearm", "hand"]
    fing = [f"{f}_{i}" for f in (*FINGERS, "thumb") for i in (1, 2)]

    skin(tube("Neck", [(0, 0.005, 0.87, 0.056), (0, 0.005, 1.02, 0.054)], skin_m), rig, ["neck", "chest"])

    torso = loft_z("t", torso_profile(), shirt)
    sleeves = []
    a, c = SHO + Vector((-0.045, 0, 0.010)), SHO.lerp(ELB, 0.80)
    for f in (tuple, mirror_x):
        sleeves.append(tube("s", [f((*a, 0.056)), f((*SHO.lerp(ELB, 0.3), 0.060)), f((*c, 0.066))], shirt, round_ends=False))
    skin(fuse("Shirt", [torso, *sleeves], shirt), rig,
         ["hips", "spine", "chest"] + [b + s for s in (".L", ".R") for b in ("shoulder", "upper_arm")], 6, sleeve_mask)
    p0 = torso_profile()
    skin(loft_z("ShirtHem", [(0.433, 0.150, 0.116), (0.436, 0.1545, 0.1205), (0.452, 0.1575, 0.1235), (0.464, 0.1585, 0.1245), (0.467, 0.150, 0.116)],
                trim, sub=2), rig, ["hips", "spine"], 5)

    for s, f in ((".L", tuple), (".R", mirror_x)):
        d = (ELB - SHO).normalized()
        cuff = [c + d * k for k in (-0.012, -0.010, 0.004, 0.012, 0.014)]
        skin(tube("Cuff" + s, [f((*q, r)) for q, r in zip(cuff, (0.055, 0.0665, 0.0685, 0.0675, 0.050))], trim,
                  seg=36, sub=2, round_ends=False), rig, ["upper_arm" + s])
        parts = [tube("a", [f((*SHO.lerp(ELB, 0.3), 0.040)), f((*ELB, 0.036)), f((*ELB.lerp(WRI, 0.6), 0.034)),
                            f((*(WRI + ARM_D * 0.01), 0.030))], skin_m)]
        parts.append(tube("p", [f((*(WRI + ARM_D * 0.012), 0.033)), f((*(WRI + ARM_D * 0.045), 0.050)),
                                f((*(WRI + ARM_D * 0.070), 0.050))], skin_m, flat=(0.58, 1.0), up=(0, 1, 0)))
        for off, ln, r in FINGERS.values():
            q = WRI + ARM_D * 0.060 + FWD * off
            parts.append(tube("f", [f((*q, r)), f((*(q + ARM_D * (ln + 0.012 - r) * 0.5), r * 1.02)),
                                    f((*(q + ARM_D * (ln + 0.012 - r)), r * 0.92))], skin_m, seg=16))
        th = [SEG["thumb_1.L"][0] - FWD * 0.012, SEG["thumb_2.L"][0], SEG["thumb_2.L"][1] - ARM_D * 0.012]
        parts.append(tube("th", [f((*q, r)) for q, r in zip(th, (0.021, 0.0195, 0.0175))], skin_m, seg=16))
        skin(fuse("Arm" + s, parts, skin_m, voxel=0.0042, smooth=5), rig, [b + s for b in arms[1:] + fing], 8)

        skin(tube("Leg" + s, [f((0.079, 0, 0.36, 0.050)), f((0.082, -0.004, 0.255, 0.046)), f((0.085, 0, 0.12, 0.040))],
                  skin_m), rig, ["thigh" + s, "shin" + s])
        skin(tube("Sock" + s, [f((0.085, 0, 0.142, 0.036)), f((0.085, 0, 0.140, 0.046)), f((0.085, 0, 0.115, 0.047)), f((0.085, 0, 0.07, 0.045))],
                  mat("sock", 0.9), round_ends=False), rig, ["shin" + s, "foot" + s])

        def shoe_warp(d, q):
            toe = smoothstep(0.1, -1.0, d.y)
            q.x *= 1 + 0.16 * toe
            if d.z > 0:
                q.z *= 1.25 - 0.45 * toe
            q.z = max(q.z, -0.030)
            return q
        cx = f((0.090, 0, 0))[0]
        up = ellipsoid("u", (cx, -0.036, 0.046), (0.058, 0.108, 0.052), None, warp=shoe_warp)
        skin(fuse("Shoe" + s, [up], mat("shoe", 0.45, coat=0.2), 0.005, 4), rig, ["foot" + s])

        def sole_warp(d, q):
            q.x *= 1 + 0.16 * smoothstep(0.1, -1.0, d.y)
            q.z = max(-0.017, min(0.017, q.z * 3))
            return q
        skin(ellipsoid("Sole" + s, (cx, -0.037, 0.017), (0.0625, 0.114, 0.03), mat("sole", 0.7), warp=sole_warp),
             rig, ["foot" + s])

    sh = mat("shorts", 0.85, sheen=0.2)
    parts = [loft_z("pv", [(0.375, 0.10, 0.09), (0.40, 0.145, 0.112), (0.45, 0.149, 0.115), (0.50, 0.145, 0.112)], sh)]
    for f in (tuple, mirror_x):
        parts.append(tube("l", [f((0.076, 0, 0.43, 0.077)), f((0.080, 0, 0.36, 0.076)), f((0.084, -0.003, 0.285, 0.079))], sh, round_ends=False))
    skin(fuse("Shorts", parts, sh), rig, ["hips", "thigh.L", "thigh.R", "shin.L", "shin.R"], 5)
    for s, f in ((".L", tuple), (".R", mirror_x)):
        skin(tube("ShortsCuff" + s, [f((0.084, -0.003, z, r)) for z, r in ((0.272, 0.060), (0.273, 0.0795), (0.288, 0.0815), (0.303, 0.0795), (0.305, 0.066))],
                  mat("shorts_cuff", 0.85), seg=36, sub=2, round_ends=False), rig, ["thigh" + s, "shin" + s], 5)
    build_gear(rig)


def torso_surface():
    ob = loft_z("probe", torso_profile(), None)
    bvh = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())
    bpy.data.objects.remove(ob)
    return bvh


def build_gear(rig):
    bvh = torso_surface()
    # pha-khao-ma inspired checked scarf
    cols = [mat("scarf_a", 0.85, sheen=0.3), mat("scarf_b", 0.85, sheen=0.3), mat("scarf_c", 0.85, sheen=0.3)]

    def check(i, j, p=8):
        a, b = i % p < 3, j % p < 3
        return 1 if a and b else (2 if a or b else 0)
    rings = []
    N = 128
    for i in range(N):
        a = 2 * math.pi * i / N
        front = (1 - math.sin(a)) / 2
        c = Vector((0.092 * math.cos(a), 0.082 * math.sin(a) - 0.004, 0.925 - 0.030 * front))
        o = Vector((math.cos(a), math.sin(a), 0))
        r = 0.030 + 0.007 * front + 0.0022 * math.sin(a * 7)
        rings.append([c + o * r * math.cos(b) * 0.95 + Vector((0, 0, r * 1.05 * math.sin(b)))
                      for b in (2 * math.pi * k / 32 for k in range(32))])
    skin(rings_to_mesh("Scarf", rings, cols, closed=True, fm=check), rig, ["chest"])
    kx = 0.052
    skin(ellipsoid("ScarfKnot", (kx, -0.112, 0.888), (0.030, 0.024, 0.027), cols[1]), rig, ["chest"])
    for k, (dx, ln) in enumerate(((0.020, 0.150), (-0.022, 0.115))):
        path = []
        for t in (0, 0.33, 0.66, 1):
            x, z = kx + dx * t * 1.3, 0.888 - ln * t
            hit = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
            path.append((x, min((hit.y if hit else -0.1), -0.100) - 0.015 - 0.004 * k, z, 0.018 + 0.016 * t))
        skin(tube(f"ScarfTail{k}", path, cols, seg=32, sub=14, flat=(1.0, 0.22), up=(0, 1, 0), fm=check), rig, ["chest", "spine"], 5)

    # backpack with rolled map
    pack, strap = mat("pack", 0.7), mat("strap", 0.6)

    def box(p):
        def w(d, q):
            m = max(abs(d.x) ** p + abs(d.y) ** p + abs(d.z) ** p, 1e-6) ** (1 / p)
            return Vector((q.x / m, q.y / m, q.z / m))
        return w
    skin(ellipsoid("Pack", (0, 0.158, 0.735), (0.112, 0.056, 0.125), pack, 64, 40, box(4.5)), rig, ["chest", "spine"], 5)
    skin(ellipsoid("PackPocket", (0, 0.212, 0.685), (0.078, 0.022, 0.056), strap, 48, 28, box(4.5)), rig, ["chest", "spine"], 5)
    skin(ellipsoid("PackFlap", (0, 0.166, 0.822), (0.116, 0.060, 0.042), strap, 48, 28, box(4)), rig, ["chest"])
    mp = [(-0.185, 0.175, 0.893, 0.030), (0, 0.175, 0.893, 0.030), (0.185, 0.175, 0.893, 0.030)]
    skin(tube("MapRoll", mp, mat("map", 0.9), seg=32), rig, ["chest"])
    for x in (-0.187, 0.187, -0.065, 0.065):
        w = 0.012 if abs(x) > 0.1 else 0.008
        skin(tube("MapBand", [(x - w, 0.175, 0.893, 0.0335), (x + w, 0.175, 0.893, 0.0335)], mat("trim") if abs(x) > 0.1 else strap,
                  seg=32, round_ends=False), rig, ["chest"])
    for s, f in ((".L", tuple), (".R", mirror_x)):
        path = []
        for x, z in ((0.098, 0.885), (0.104, 0.83), (0.108, 0.76), (0.114, 0.70), (0.124, 0.655)):
            hit = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
            y = hit[0].y if hit[0] else -0.02
            path.append((*f((x, y - 0.006, z)), 0.017))
        path = [(*f((0.098, 0.115, 0.862)), 0.017), (*f((0.098, 0.050, 0.914)), 0.017), (*f((0.098, -0.02, 0.918)), 0.017)] + path[1:]
        path += [(*f((0.150, -0.035, 0.625)), 0.017), (*f((0.152, 0.035, 0.615)), 0.017), (*f((0.105, 0.125, 0.625)), 0.017)]
        skin(tube("Strap" + s, path, strap, seg=16, sub=8, flat=(1.0, 0.42), up=(0, 0, 1)), rig,
             ["chest", "spine"], 5)

    # map-pin badge on the character's right chest
    hit = bvh.ray_cast(Vector((-0.062, -1, 0.765)), Vector((0, 1, 0)))[0]
    pin = hit + Vector((0, -0.010, 0))

    def drop(d, q):
        if d.z < 0:
            q.x *= (1 - abs(d.z)) ** 0.35 if abs(d.z) < 1 else 0
            q.z *= 1.75
        return q
    skin(ellipsoid("Pin", pin, (0.021, 0.008, 0.021), mat("pin", 0.3, coat=0.6), warp=drop), rig, ["chest"])
    skin(ellipsoid("PinDot", pin + Vector((0, -0.006, 0.001)), (0.009, 0.005, 0.009), mat("shoe")), rig, ["chest"])


# ---------------------------------------------------------------- head and face

FACE_PROPS = {  # name: (min, max, description)
    "blink_L": (0, 1, "close the character's left eye"), "blink_R": (0, 1, "close the right eye"),
    "eye_wide": (0, 1, "raise upper lids"), "squint": (0, 1, "raise lower lids (smiling eyes)"),
    "look_x": (-1, 1, "gaze, + is the character's left"), "look_y": (-1, 1, "gaze, + is up"),
    "brow_up": (0, 1, "raise both brows"), "brow_up_L": (0, 1, "raise the left brow only"),
    "brow_angry": (0, 1, "inner brows down"), "brow_sad": (0, 1, "inner brows up"),
    "smile": (0, 1, "closed smile"), "grin": (0, 1, "open smile"), "sad": (0, 1, "mouth corners down"),
    "mouth_side": (0, 1, "small sideways mouth, for thinking"),
    "vis_A": (0, 1, "viseme aa / อา"), "vis_E": (0, 1, "viseme ee / อี เอ"), "vis_O": (0, 1, "viseme oh / โอ"),
    "vis_U": (0, 1, "viseme oo / อู"), "vis_M": (0, 1, "viseme m b p / ม บ ป"), "vis_F": (0, 1, "viseme f v / ฟ"),
}


def drive(kb, rig, expr, **props):
    d = kb.driver_add("value").driver
    d.type = "SCRIPTED"
    for var, prop in props.items():
        v = d.variables.new()
        v.name = var
        v.targets[0].id = rig
        v.targets[0].data_path = f'["{prop}"]'
    d.expression = expr


def add_key(ob, name, verts, rig, expr, **props):
    if not ob.data.shape_keys:
        ob.shape_key_add(name="Basis", from_mix=False)
    k = ob.shape_key_add(name=name, from_mix=False)
    k.data.foreach_set("co", [c for v in verts for c in v])
    drive(k, rig, expr, **props)


def grid(name, nu, nv, fn, mats, fm=None):
    verts = [fn(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]
    faces = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]
    return mesh_obj(name, verts, faces, mats, [fm(i, j) for j in range(nv - 1) for i in range(nu - 1)] if fm else None)


def head_warp(d, q):
    q.x *= 1 + 0.13 * math.exp(-((d.z + 0.48) / 0.40) ** 2) - 0.05 * smoothstep(0.2, 1, d.z)   # full cheeks
    q.y *= 1 + 0.05 * math.exp(-((d.z + 0.35) / 0.35) ** 2) * (1 if d.y < 0 else 0)
    if d.z < 0:
        q.z *= 0.96
    return q


def build_head(rig):
    skin_m = mat("skin")
    head = ellipsoid("Head", HEAD_C, HEAD_R, skin_m, 96, 64, head_warp)
    bvh = BVHTree.FromObject(head, bpy.context.evaluated_depsgraph_get())

    def proj(x, z, off):
        hit, n, *_ = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
        if hit is None:
            hit, n, *_ = bvh.find_nearest(Vector((x, 0, z)))
        return hit + n * off
    H = ["head"]
    skin(head, rig, H)
    for s, sg in ((".L", 1), (".R", -1)):
        rot = Matrix.Rotation(sg * math.radians(-18), 3, "Z") @ Matrix.Rotation(sg * math.radians(12), 3, "Y")
        skin(ellipsoid("Ear" + s, (sg * 0.268, 0.012, 1.175), (0.030, 0.042, 0.056), skin_m, rot=rot), rig, H)
        skin(ellipsoid("EarIn" + s, (sg * 0.284, -0.008, 1.175), (0.018, 0.026, 0.036), mat("skin_lid", 0.55, sss=0.2), rot=rot), rig, H)
        b = grid("Blush" + s, 25, 9, lambda u, v: proj(sg * 0.172 + 0.040 * v * math.cos(u * 2 * math.pi),
                 1.118 + 0.024 * v * math.sin(u * 2 * math.pi), 0.0016 * (1 - v ** 3) - 0.0008), mat("blush", 0.6, sss=0.3))
        skin(fix_normals(b), rig, H)
    skin(ellipsoid("Nose", proj(0, 1.148, -0.002), (0.026, 0.024, 0.020), skin_m), rig, H)
    build_eyes(rig, proj, H)
    build_mouth(rig, proj, H)
    build_hair(rig, H)


def build_eyes(rig, proj, H):
    rx, ry, rz = 0.057, 0.036, 0.073
    for s, sg in ((".L", 1), (".R", -1)):
        c = proj(sg * 0.103, 1.212, -0.018)
        rot = Matrix.Rotation(sg * math.radians(20), 3, "Z") @ Matrix.Rotation(math.radians(3), 3, "X")

        def W(p):
            return c + rot @ Vector(p)
        skin(ellipsoid("Eye" + s, c, (rx, ry, rz), mat("eye_white", 0.35, coat=0.1), 96, 64, rot=rot), rig, H)

        def disc(name, ox, oz, r1, r2, grow, m):
            def pts(lx, ly):
                def fn(u, v):
                    x = lx * 0.0145 + ox + r1 * v * math.cos(u * 2 * math.pi)
                    z = ly * 0.018 + oz + r2 * v * math.sin(u * 2 * math.pi)
                    k = math.hypot(x / rx, z / rz)
                    if k > 0.97:
                        x, z, k = x * 0.97 / k, z * 0.97 / k, 0.97
                    return W(Vector((x, -ry * math.sqrt(1 - k * k), z)) * grow - Vector((0, 0.0022, 0)))   # 2.2 mm clear of the eyeball while keys blend
                return fn
            ob = grid(name + s, 33, 15, pts(0, 0), m)
            fix_normals(ob)
            # 3x3 grid of gaze targets blended bilinearly, so diagonals stay on the eyeball
            hat = {1: "max(0,{0})", 0: "(1-abs({0}))", -1: "max(0,-{0})"}
            for lx in (-1, 0, 1):
                for ly in (-1, 0, 1):
                    if lx or ly:
                        fn = pts(lx, ly)
                        add_key(ob, f"look_{lx}_{ly}", [fn(i / 32, j / 14) for j in range(15) for i in range(33)], rig,
                                hat[lx].format("a") + "*" + hat[ly].format("b"), a="look_x", b="look_y")
            skin(ob, rig, H)
        toe = -sg * 0.006
        disc("Iris", toe, -0.003, 0.034, 0.041, 1.028, mat("iris", 0.45))
        disc("Pupil", toe, -0.003, 0.021, 0.027, 1.042, mat("pupil", 0.5))
        disc("GlintA", toe + 0.013, 0.017, 0.0095, 0.0115, 1.056, mat("teeth"))
        disc("GlintB", toe - 0.012, -0.020, 0.005, 0.006, 1.056, mat("teeth"))

        def lid(edge, lower=False):
            def fn(u, v):
                al = lerp(-math.pi / 2, math.pi / 2, u)
                start, thick = (130, 1.0) if not lower else (-130, 1.0)
                phi = math.radians(lerp(start, edge, min(v / 0.9, 1)))
                k = 1.095 + (0.040 * math.cos(al) if (v > 0.8 and not lower) else 0)
                if v == 1:
                    k = 0.99
                return W((rx * 1.05 * math.sin(al), -ry * k * 1.11 * math.cos(al) * math.cos(phi), rz * k * math.cos(al) * math.sin(phi)))
            return fn
        nu, nv = 29, 21
        verts = lambda fn: [fn(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]
        up = grid("LidUp" + s, nu, nv, lid(58), [mat("skin"), mat("lash", 0.5)], lambda i, j: 1 if j >= 16 else 0)
        steps = 5
        for k in range(1, steps + 1):            # piecewise keys keep the lid outside the eyeball while it closes
            add_key(up, f"blink_{k}", verts(lid(lerp(58, -38, k / steps))), rig,
                    f"max(0,1-abs({steps}*b-{k}))", b="blink" + s.replace(".", "_"))
        add_key(up, "wide", verts(lid(82)), rig, "a*(1-b)", a="eye_wide", b="blink" + s.replace(".", "_"))
        skin(up, rig, H)
        lo = grid("LidLow" + s, nu, nv, lid(-78, True), mat("skin"))
        for k in (1, 2, 3):
            add_key(lo, f"squint_{k}", verts(lid(lerp(-78, -30, k / 3), True)), rig, f"max(0,1-abs(3*a-{k}))", a="squint")
        skin(lo, rig, H)

        def brow(up_=0.0, inner=0.0, arch=0.012):
            path = []
            for t in (0, 0.25, 0.5, 0.75, 1):
                x = lerp(0.048, 0.158, t)
                z = 1.312 + up_ + arch * math.sin(math.pi * min(1, t * 1.15)) - 0.016 * t * t + inner * (1 - t) ** 1.3 - inner * 0.35 * t
                path.append((*proj(sg * x, z, 0.003), lerp(0.0125, 0.0065, t ** 1.5)))
            return path

        def brow_mesh(p):
            return tube("Brow" + s, p, mat("hair_solid"), seg=14, sub=5, flat=(1.0, 0.75), up=(0, -1, 0))
        ob = brow_mesh(brow())
        lr = s[1]
        for key, kw, ex, pr in (("up", dict(up_=0.030, arch=0.018), "min(1,a+b)" if lr == "L" else "a", dict(a="brow_up", **({"b": "brow_up_L"} if lr == "L" else {}))),
                                ("angry", dict(inner=-0.034, arch=0.004), "a", dict(a="brow_angry")),
                                ("sad", dict(inner=0.030, up_=0.004, arch=0.0), "a", dict(a="brow_sad"))):
            t = brow_mesh(brow(**kw))
            add_key(ob, key, [v.co.copy() for v in t.data.vertices], rig, ex, **pr)
            bpy.data.objects.remove(t)
        skin(ob, rig, H)


MOUTHS = {  # half width, top bulge, bottom bulge, corner lift, roundness, x offset, teeth, tongue
    "Basis": (0.046, 0.002, 0.004, 0.012, 0.6, 0, 0, 0),
    "smile": (0.066, 0.001, 0.006, 0.026, 0.6, 0, 0, 0),
    "grin": (0.072, 0.002, 0.052, 0.022, 0.62, 0, 0.30, 0.42),
    "sad": (0.046, 0.004, 0.002, -0.020, 0.6, 0, 0, 0),
    "mouth_side": (0.026, 0.004, 0.004, 0.004, 0.6, 0.026, 0, 0),
    "vis_A": (0.046, 0.014, 0.046, 0.002, 0.5, 0, 0.18, 0.40),
    "vis_E": (0.058, 0.008, 0.020, 0.008, 0.45, 0, 0.45, 0.30),
    "vis_O": (0.030, 0.026, 0.034, 0.0, 0.5, 0, 0, 0.28),
    "vis_U": (0.017, 0.013, 0.017, 0.0, 0.5, 0, 0, 0),
    "vis_M": (0.040, 0.0022, 0.0022, 0.001, 0.4, 0, 0, 0),
    "vis_F": (0.042, 0.004, 0.012, 0.003, 0.5, 0, 0.75, 0),
}


def build_mouth(rig, proj, H):
    zc = 1.085

    def edges(m, t):
        w, up, lo, lift, p, ox, *_ = m
        base = zc + lift * (t * t - 0.4)
        k = max(1 - t * t, 0) ** p
        return ox + w * t, base + up * k, base - lo * k

    def cavity(m):
        def fn(u, v):
            x, a, b = edges(m, -math.cos(u * math.pi))
            return proj(x, lerp(a, b, v), 0.0030)
        return fn

    def teeth(m):
        def fn(u, v):
            x, a, b = edges(m, -math.cos(u * math.pi) * 0.90)
            return proj(x, lerp(a, b, v * m[6] + 0.03), 0.0052 if m[6] else 0.0012)
        return fn

    def tongue(m):
        def fn(u, v):
            t = -math.cos(u * math.pi)
            x, a, b = edges(m, t * 0.68)
            return proj(x, lerp(b, a, 0.05 + v * m[7] * math.sqrt(max(1 - t * t, 0))), 0.0046 if m[7] else 0.0012)
        return fn
    for name, builder, m, nu, nv in (("Mouth", cavity, mat("mouth", 0.6), 41, 13), ("Teeth", teeth, mat("teeth", 0.3), 41, 7),
                                     ("Tongue", tongue, mat("tongue", 0.4), 31, 9)):
        ob = grid(name, nu, nv, builder(MOUTHS["Basis"]), m)
        for key, val in MOUTHS.items():
            if key != "Basis":
                fn = builder(val)
                add_key(ob, key, [fn(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)], rig, "a", a=key)
        skin(ob, rig, H)


def build_hair(rig, H):
    hm = mat("hair", 0.42, coat=0.25, attr="Col")

    def cap(d, q):
        q = head_warp(d, q)
        f = (1 - d.y) / 2                                   # 1 = forehead, 0 = nape
        line = lerp(-0.50, 0.585, smoothstep(0.1, 0.95, f))
        line -= 0.13 * math.exp(-((d.y + 0.10) / 0.16) ** 2)      # sideburns
        line += 0.055 * math.sin(d.x * 7.0 + 0.8) * smoothstep(0.5, 0.9, f)  # wavy hairline
        return q * lerp(0.92, 1.085, smoothstep(line - 0.05, line + 0.13, d.z))
    parts = [ellipsoid("c", HEAD_C, HEAD_R, None, 96, 64, cap)]
    # three breaking waves, the signature silhouette: x base, y base, z base, size
    crest = ((-0.030, -0.050, 0.088), (-0.040, 0.035, 0.070), (-0.018, 0.100, 0.049), (0.030, 0.138, 0.031), (0.078, 0.126, 0.016), (0.090, 0.092, 0.005))
    for bx, by, z0, size in ((0.150, -0.030, 1.385, 0.74), (0.030, -0.055, 1.435, 1.0), (-0.108, -0.070, 1.405, 1.30)):
        path = [(bx + x * size, by - 0.05 * k / 5 * size, z0 + z * size, r * size * 0.86) for k, (x, z, r) in enumerate(crest)]
        parts.append(tube("w", path, None, seg=28, flat=(1.0, 1.35), up=(0, 1, 0)))
    # soft side and nape locks break up the cap
    for sg in (1, -1):
        parts.append(tube("k", [(sg * 0.205, -0.085, 1.365, 0.045), (sg * 0.244, -0.090, 1.305, 0.034), (sg * 0.262, -0.098, 1.235, 0.007)], None, flat=(0.7, 1.3)))
        parts.append(tube("k", [(sg * 0.10, 0.19, 1.14, 0.060), (sg * 0.115, 0.20, 1.06, 0.040), (sg * 0.14, 0.215, 1.005, 0.006)], None, flat=(1.3, 0.8)))
    parts.append(tube("k", [(0, 0.20, 1.14, 0.065), (0.0, 0.215, 1.05, 0.042), (0.02, 0.235, 0.985, 0.006)], None, flat=(1.3, 0.8)))
    ob = fuse("Hair", parts, hm, voxel=0.005, smooth=5)
    col = ob.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    a, b = srgb(PAL["hair"]), srgb(PAL["hair_tip"])
    for v in ob.data.vertices:
        k = smoothstep(1.44, 1.59, v.co.z + 0.45 * max(v.co.x, 0) - 0.15 * max(-v.co.x, 0))
        col.data[v.index].color = tuple(lerp(x, y, k) for x, y in zip(a, b))
    skin(ob, rig, H + ["hair"], 4)


# ---------------------------------------------------------------- posing API


def reset(rig):
    for pb in rig.pose.bones:
        pb.matrix_basis.identity()
    for p in FACE_PROPS:
        rig[p] = 0.0
    rig.update_tag()
    bpy.context.view_layer.update()


def aim(rig, bone, direction, twist=0.0):
    """Point a bone along a world direction, then twist it (degrees)."""
    pb = rig.pose.bones[bone]
    bpy.context.view_layer.update()
    m = pb.matrix.copy()
    q = m.to_3x3().col[1].rotation_difference(Vector(direction).normalized())
    r = Matrix.Rotation(math.radians(twist), 3, Vector(direction).normalized()) @ q.to_matrix() @ m.to_3x3()
    pb.matrix = Matrix.Translation(m.translation) @ r.to_4x4()
    bpy.context.view_layer.update()


def turn(rig, bone, x=0, y=0, z=0):
    """Rotate a bone about world axes (degrees), pivoting at its head."""
    pb = rig.pose.bones[bone]
    bpy.context.view_layer.update()
    m = pb.matrix.copy()
    r = Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y") @ Matrix.Rotation(math.radians(x), 3, "X")
    pb.matrix = Matrix.Translation(m.translation) @ (r @ m.to_3x3()).to_4x4()
    bpy.context.view_layer.update()


def curl(rig, side, amount, names=("index", "mid", "ring", "thumb")):
    """Curl fingers towards the palm, amount in degrees per joint."""
    for f in names:
        for i in (1, 2):
            pb = rig.pose.bones[f"{f}_{i}{side}"]
            pb.rotation_quaternion = Matrix.Rotation(math.radians(-amount * (0.5 if f == "thumb" else 1)), 3, "X").to_quaternion()


EXPRESSIONS = {
    "neutral": {}, "happy": dict(grin=1, squint=0.7, brow_up=0.35),
    "surprised": dict(vis_O=1, eye_wide=1, brow_up=1), "thinking": dict(mouth_side=1, look_x=0.8, look_y=0.8, brow_up_L=0.9, blink_R=0.12),
    "sad": dict(sad=1, brow_sad=1, look_y=-0.6, blink_L=0.25, blink_R=0.25), "determined": dict(smile=1, brow_angry=0.9, squint=0.5),
    "wink": dict(grin=0.9, blink_L=1, brow_up=0.3, squint=0.5), "talking": dict(vis_A=0.8, brow_up=0.4),
}
VISEMES = ["vis_M", "vis_A", "vis_E", "vis_O", "vis_U", "vis_F"]


def express(rig, props):
    for p in FACE_PROPS:
        rig[p] = float(props.get(p, 0.0))
    rig.update_tag()
    bpy.context.view_layer.update()


def pose_relaxed(rig):
    for s, k in ((".L", 1), (".R", -1)):
        aim(rig, "upper_arm" + s, (k * 0.42, 0.02, -0.9))
        aim(rig, "forearm" + s, (k * 0.24, -0.22, -0.95))
        curl(rig, s, 14)


def pose_present(rig):
    """Open palm towards the graphic on the character's left."""
    pose_relaxed(rig)
    turn(rig, "chest", z=6)
    turn(rig, "head", z=8, y=5)
    aim(rig, "upper_arm.L", (0.80, -0.35, -0.42))
    aim(rig, "forearm.L", (0.72, -0.35, 0.62), -30)
    aim(rig, "hand.L", (0.90, -0.25, 0.30))
    curl(rig, ".L", 6)
    aim(rig, "upper_arm.R", (-0.60, 0.25, -0.75))
    aim(rig, "forearm.R", (0.55, -0.62, -0.12))
    curl(rig, ".R", 35)


def pose_point(rig):
    pose_relaxed(rig)
    turn(rig, "head", x=-6, z=6)
    aim(rig, "upper_arm.L", (0.80, -0.30, -0.25))
    aim(rig, "forearm.L", (0.22, -0.25, 0.95), -10)
    aim(rig, "hand.L", (0.10, -0.10, 1.0))
    curl(rig, ".L", 78, ("mid", "ring"))
    curl(rig, ".L", 60, ("thumb",))
    curl(rig, ".L", 0, ("index",))


def pose_wave(rig):
    pose_relaxed(rig)
    turn(rig, "head", y=-7)
    aim(rig, "upper_arm.R", (-0.90, -0.22, -0.02))
    aim(rig, "forearm.R", (-0.62, -0.22, 0.82), 90)
    curl(rig, ".R", 4)


def pose_think(rig):
    pose_relaxed(rig)
    turn(rig, "head", y=6, x=-4)
    aim(rig, "upper_arm.R", (-0.42, -0.55, -0.70))
    aim(rig, "forearm.R", (0.42, -0.42, 0.80), 60)
    curl(rig, ".R", 70, ("mid", "ring", "thumb"))
    aim(rig, "upper_arm.L", (0.40, -0.30, -0.85))
    aim(rig, "forearm.L", (-0.80, -0.62, 0.05))
    curl(rig, ".L", 30)


POSES = {"present": (pose_present, "happy"), "point": (pose_point, "talking"),
         "wave": (pose_wave, "happy"), "think": (pose_think, "thinking")}

# ---------------------------------------------------------------- stage


def setup_scene(samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    sc.render.fps = 30
    sc.render.use_persistent_data = True
    w = bpy.data.worlds.new("NW_World")
    if bpy.app.version < (5, 0, 0):
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.80, 0.90, 1.0, 1), 0.55
    sc.world = w
    for n, loc, e, size, col in (("Key", (-1.8, -2.6, 2.9), 125, 1.8, (1, 0.94, 0.87)), ("Fill", (2.4, -2.2, 1.4), 40, 2.4, (0.82, 0.92, 1)),
                                 ("RimL", (1.8, 2.2, 2.4), 95, 1.0, (0.65, 0.92, 1)), ("RimR", (-2.0, 1.9, 2.0), 55, 1.0, (1, 0.85, 0.6))):
        li = bpy.data.lights.new(n, "AREA")
        li.energy, li.size, li.color = e, size, col
        o = bpy.data.objects.new(n, li)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.9)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def shoot(cam, path, res, target, dist, lens=70, az=0.0, el=3.0):
    sc = bpy.context.scene
    a, e = math.radians(az), math.radians(el)
    t = Vector(target)
    cam.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens, cam.data.sensor_width, cam.data.sensor_fit = lens, 36, "VERTICAL"
    cam.data.sensor_height = 36
    sc.render.resolution_x, sc.render.resolution_y = res
    if path:
        sc.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)


def clip_camera(cam, w, h):
    """Fixed overlay camera: feet centred, toes 60/1920 of the frame above the bottom edge."""
    span, dist = 2.55, 6.0
    shoot(cam, None, (w, h), (0, 0, span * (0.5 - 84 / 1920)), dist, lens=36 * dist / span, el=0)   # 84 = 60 + 24 px perspective drop at the toes


def animate_demo(rig):
    """5 s showcase loop at 30 fps: idle, wave, idle, present while talking, idle."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, 150
    prev = {}

    def key(frame, fn, extra=None):
        reset(rig)
        fn(rig)
        if extra:
            extra()
        for pb in rig.pose.bones:
            q = pb.rotation_quaternion.copy()
            if pb.name in prev:
                q.make_compatible(prev[pb.name])
            prev[pb.name] = pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=frame)
        rig.pose.bones["hips"].keyframe_insert("location", frame=frame)

    def sway(x=0.0, dip=0.0, tilt=0.0):
        def f():
            hp = rig.pose.bones["hips"]
            hp.matrix = Matrix.Translation((x, 0, -dip)) @ hp.matrix
            bpy.context.view_layer.update()
            turn(rig, "spine", y=tilt)
            turn(rig, "hair", y=-tilt * 2.5)
        return f

    def wag(a):
        return lambda: (sway(-0.010, 0.004, -2)(), turn(rig, "forearm.R", y=a))
    key(1, pose_relaxed)
    key(10, pose_relaxed, sway(0.006, 0.014, 1))
    for f, a in ((20, 10), (27, -14), (34, 12), (41, -14), (48, 6)):
        key(f, pose_wave, wag(a))
    key(62, pose_relaxed, sway(0, 0.012, 0))
    key(76, pose_present, sway(0.014, 0.004, 2))
    key(96, pose_present, sway(0.018, 0.012, 3))
    key(120, pose_present, sway(0.012, 0.004, 2))
    key(138, pose_relaxed, sway(0, 0.010, 0))
    key(150, pose_relaxed)
    express(rig, {})

    def face(prop, *pts):
        for f, v in pts:
            rig[prop] = float(v)
            rig.keyframe_insert(f'["{prop}"]', frame=f)
    face("grin", (12, 0), (20, 1), (50, 1), (60, 0), (122, 0), (130, 0.6), (138, 0.6), (148, 0))
    face("squint", (12, 0), (20, 0.6), (50, 0.6), (60, 0))
    face("brow_up", (12, 0), (20, 0.4), (50, 0.4), (60, 0), (74, 0), (80, 0.5), (92, 0.1), (104, 0.6), (122, 0))
    face("look_x", (62, 0), (68, 0.6), (80, 0.6), (86, 0))
    for s in "LR":
        face("blink_" + s, *[(c + d, v) for c in (8, 60, 98, 142) for d, v in ((-3, 0), (0, 1), (4, 0))])
    seq = ["vis_A", "vis_M", "vis_E", "vis_O", "vis_A", "vis_U", "vis_E", "vis_M", "vis_A", "vis_F", "vis_O"]
    for k, v in enumerate(seq):
        c = 72 + k * 4.5
        face(v, (round(c - 4), 0), (round(c), 0.85), (round(c + 4), 0))
    sc.frame_set(1)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    PAL["hair_solid"] = PAL["hair"]
    rig = build_rig()
    for p, (lo, hi, d) in FACE_PROPS.items():
        rig[p] = 0.0
        rig.id_properties_ui(p).update(min=float(lo), max=float(hi), soft_min=float(lo), soft_max=float(hi), description=d)
    build_body(rig)
    build_head(rig)
    return rig


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(HERE / "out"))
    ap.add_argument("--render", default="none", help="comma list: turn,faces,visemes,poses,hero,all,demo,none or a shot name such as turn_front")
    ap.add_argument("--samples", type=int, default=64)
    ap.add_argument("--scale", type=float, default=1.0)
    a = ap.parse_args(argv)
    views = (("front", 0), ("threequarter", 40), ("side", 90), ("back", 180))
    want = set(a.render.split(","))
    known = ({"turn", "faces", "visemes", "poses", "hero", "all", "demo", "none"} | {f"turn_{n}" for n, _ in views}
             | {f"face_{n}" for n in EXPRESSIONS} | set(VISEMES) | {f"pose_{n}" for n in POSES})
    if want - known:
        ap.error(f"unknown --render value: {', '.join(sorted(want - known))}")
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    rig = build()
    cam = setup_scene(a.samples)
    pose_relaxed(rig)
    shoot(cam, None, (1080, 1920), (0, 0, 0.8), 4.0)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "nong-wang.blend"), compress=True)
    if "demo" in want:
        animate_demo(rig)
        clip_camera(cam, int(1080 * a.scale), int(1920 * a.scale))
        bpy.ops.wm.save_as_mainfile(filepath=str(out / "nong-wang-demo.blend"), compress=True)
        (out / "demo").mkdir(exist_ok=True)
        bpy.context.scene.render.filepath = str(out / "demo" / "f_")
        bpy.ops.render.render(animation=True)
        return

    def on(group, name):
        return bool(want & {"all", group, name})

    def r(w, h):
        return int(w * a.scale), int(h * a.scale)
    for name, az in views:
        if on("turn", f"turn_{name}"):
            shoot(cam, out / f"turn_{name}.png", r(800, 1200), (0, 0, 0.80), 3.9, az=az)
    for name, ex in EXPRESSIONS.items():
        if on("faces", f"face_{name}"):
            express(rig, ex)
            shoot(cam, out / f"face_{name}.png", r(640, 640), (0.0, 0, 1.27), 1.75, az=-10)
    for name in VISEMES:
        if on("visemes", name):
            express(rig, {name: 1})
            shoot(cam, out / f"{name}.png", r(400, 400), (0.0, 0, 1.20), 1.45)
    for name, (fn, ex) in POSES.items():
        if on("poses", f"pose_{name}") or (name == "present" and on("hero", "hero")):
            reset(rig)
            fn(rig)
            express(rig, EXPRESSIONS[ex])
            if on("poses", f"pose_{name}"):
                shoot(cam, out / f"pose_{name}.png", r(900, 1200), (0, 0, 0.82), 3.9, az=-8)
            if name == "present" and on("hero", "hero"):
                shoot(cam, out / "hero.png", r(1600, 1800), (0.06, 0, 0.84), 3.8, az=-12)


if __name__ == "__main__":
    main()
