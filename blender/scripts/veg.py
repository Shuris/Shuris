"""Vegetacao procedural: arvores (space colonization), folhas, capim, hera e espalhamento com vento."""
import bpy, math, numpy as np
from scipy.spatial import cKDTree
from common import *

# ---------- util ----------
def mesh_obj(name, verts, faces, mat=None, uvs=None, smooth=True, attrs=None, coll=None, mat_idx=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts, float).tolist(), [], [tuple(int(i) for i in f) for f in faces])
    if uvs is not None:
        l = me.uv_layers.new(name='UVMap')
        vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi)
        l.data.foreach_set('uv', np.asarray(uvs, float)[vi].ravel())
    for k, a in (attrs or {}).items():
        at = me.attributes.new(k, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.asarray(a, float))
    for m in (mat if isinstance(mat, (list, tuple)) else [mat] if mat else []): me.materials.append(m)
    if mat_idx is not None: me.polygons.foreach_set('material_index', np.asarray(mat_idx, int))
    me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth)); me.update()
    o = bpy.data.objects.new(name, me)
    if coll: coll.objects.link(o)
    return o

def collection(name, parent=None, hide=False):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    if hide: c.hide_render = True; c.hide_viewport = False
    return c

class NT:
    """Acucar para montar node trees."""
    def __init__(s, tree): s.t = tree
    def n(s, typ, ins=None, **props):
        nd = s.t.nodes.new(typ)
        for k, v in props.items(): setattr(nd, k, v)
        for k, v in (ins or {}).items():
            sk = nd.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sk)
            elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sk)
            else: sk.default_value = v
        return nd
    def math(s, op, a, b=0.0, clamp=False):
        return s.n('ShaderNodeMath', {0: a, 1: b}, operation=op, use_clamp=clamp).outputs[0]
    def ramp(s, fac, stops, interp='LINEAR'):
        nd = s.n('ShaderNodeValToRGB', {0: fac}); cr = nd.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p; e.color = (*c, 1) if hasattr(c, '__len__') else (c, c, c, 1)
        return nd.outputs[0]
    def mix(s, fac, a, b, blend='MIX'):
        nd = s.n('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        for k, v in ((0, fac), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, nd.inputs[k])
            else: nd.inputs[k].default_value = (*v, 1) if hasattr(v, '__len__') and len(v) == 3 else v
        return nd.outputs[2]
    def noise(s, vec, scale, detail=5, rough=.55, dist=0.0, dim='3D'):
        return s.n('ShaderNodeTexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}, noise_dimensions=dim).outputs[0]

def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear()
    return m, NT(m.node_tree)

def leaf_material(name, dark, light, dry=(0.25, 0.17, 0.04), dry_amt=0.08, trans=0.45, rough=0.45, veins=False, spec=.35):
    """Folha fina: principled + translucidez; cor varia por instancia e por posicao."""
    m, t = material(name)
    info = t.n('ShaderNodeObjectInfo'); geo = t.n('ShaderNodeNewGeometry')
    rnd = geo.outputs['Random Per Island']
    big = t.noise(geo.outputs['Position'], 0.35, 2)
    f = t.math('ADD', t.math('MULTIPLY', rnd, .55), t.math('MULTIPLY', info.outputs['Random'], .25))
    f = t.math('ADD', f, t.math('MULTIPLY', big, .3))
    col = t.ramp(f, [(0.12, dark), (0.9, light)])
    isdry = t.math('GREATER_THAN', t.math('FRACT', t.math('MULTIPLY', rnd, 37.17)), 1-dry_amt)
    col = t.mix(isdry, col, dry)
    if veins:
        uv = t.n('ShaderNodeUVMap').outputs[0]
        sep = t.n('ShaderNodeSeparateXYZ', {0: uv})
        ax = t.math('ABSOLUTE', sep.outputs[0])
        mid = t.math('SMOOTH_MIN', t.math('MULTIPLY', ax, 26), 1)
        side = t.math('ABSOLUTE', t.math('SUBTRACT', t.math('FRACT', t.math('MULTIPLY', t.math('SUBTRACT', sep.outputs[1], t.math('MULTIPLY', ax, .8)), 5.5)), .5))
        side = t.math('MULTIPLY', side, 9, True)
        v = t.math('MINIMUM', mid, side)
        col = t.mix(t.math('MULTIPLY', t.math('SUBTRACT', 1, v), .55), col, tuple(min(1, c*1.9+.05) for c in light))
        mott = t.noise(geo.outputs['Position'], 60, 4)
        col = t.mix(t.math('MULTIPLY', mott, .5), col, dark)
    p = t.n('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': rough, 'Specular IOR Level': spec})
    tr = t.n('ShaderNodeBsdfTranslucent', {'Color': t.mix(.5, col, tuple(min(1, c*2.2) for c in light))})
    mx = t.n('ShaderNodeMixShader', {0: trans, 1: p.outputs[0], 2: tr.outputs[0]})
    t.n('ShaderNodeOutputMaterial', {0: mx.outputs[0]})
    return m

def bark_material(name, a, b, birch=False):
    m, t = material(name)
    co = t.n('ShaderNodeTexCoord').outputs['Object']
    mp = t.n('ShaderNodeMapping', {0: co, 'Scale': (6, 6, 1.1) if not birch else (1.5, 1.5, 14)}).outputs[0]
    n = t.noise(mp, 2.5, 8, .65, .6)
    col = t.ramp(n, [(.35, a), (.62, b)] if not birch else [(.38, a), (.46, b)])
    if not birch:
        im = bpy.data.images.load(os.path.join(ROOT, 'assets', 'polyhaven', 'pbr', 'bark_brown_02_Diffuse.jpg'), check_existing=True)
        tx = t.n('ShaderNodeTexImage', {0: t.n('ShaderNodeMapping', {0: co, 'Scale': (.7, .7, .7)}).outputs[0]}, image=im, projection='BOX', projection_blend=.3).outputs[0]
        col = t.mix(.7, col, tx)
    moss = t.noise(co, .9, 4)
    col = t.mix(t.math('MULTIPLY', t.math('SUBTRACT', moss, .5, True), 1.8, True), col, (.06, .085, .02))
    bp = t.n('ShaderNodeBump', {'Height': n, 'Strength': .8, 'Distance': .05})
    p = t.n('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': .9, 'Normal': bp.outputs[0]})
    t.n('ShaderNodeOutputMaterial', {0: p.outputs[0]})
    return m

# ---------- folhas ----------
def leaf_shape(kind='oval', L=.08, W=.045, fold=.25, curl=.15):
    """Contorno -> leque dobrado na nervura. Retorna (v, f, uv); base na origem, cresce em +Y, normal +Z."""
    if kind == 'oval': prof = [(0, 0), (.25, .75), (.5, 1), (.75, .7), (1, 0)]
    elif kind == 'ivy': prof = [(0, .12), (.02, .62), (.16, 1.02), (.30, .72), (.42, .82), (.58, .55), (.78, .28), (1, 0)]
    elif kind == 'long': prof = [(0, 0), (.15, .7), (.4, 1), (.7, .75), (1, 0)]
    v, uv, f = [], [], []
    for y, w in prof:
        z = -curl*L*(y*y)
        v += [(0, y*L, z), (-w*W, y*L, z+fold*w*W), (w*W, y*L, z+fold*w*W)]
        uv += [(0, y), (-w*.5, y), (w*.5, y)]
    for i in range(len(prof)-1):
        a, b = 3*i, 3*i+3
        f += [(a, b, b+1, a+1), (a, a+2, b+2, b)]
    return np.array(v), f, np.array(uv)

def frames(dirs, up_jit, rng):
    """Matriz (N,3,3) com Y=dir e Z aproximadamente para cima com ruido."""
    d = dirs/np.linalg.norm(dirs, axis=1, keepdims=True)
    u = np.array([0, 0, 1.])+rng.normal(0, up_jit, d.shape)
    x = np.cross(d, u); x /= np.linalg.norm(x, axis=1, keepdims=True)+1e-9
    return np.stack([x, d, np.cross(x, d)], axis=2)

def bake_leaves(pos, dirs, size, shape, rng, up_jit=.5):
    v, f, uv = shape; n, k = len(pos), len(v)
    M = frames(dirs, up_jit, rng)
    V = np.einsum('nij,kj->nki', M, v)*size[:, None, None]+pos[:, None]
    F = np.asarray([list(q) for q in f])
    F = (F[None]+np.arange(n)[:, None, None]*k).reshape(-1, F.shape[1])
    return V.reshape(-1, 3), F, np.tile(uv, (n, 1))

# ---------- arvore ----------
def tree(name, H=16, crown=(5, 5, 6), crown_z=.62, trunk_r=.22, n_attr=1500, step=.35, leaves=22000, leaf=.13, seed=0,
         mats=None, clumps=9, lean=.05, shape='oval', stems=1, spread=.55, trunk_in=-.55, straight=0.):
    rng = np.random.default_rng(seed)
    crown = np.array(crown, float); cz = H*crown_z
    # atratores em aglomerados -> copa irregular, com vaos
    cc = rng.normal(size=(clumps, 3)); cc /= np.linalg.norm(cc, axis=1, keepdims=True); cc *= rng.uniform(.35, .85, (clumps, 1))
    A = cc[rng.integers(0, clumps, n_attr)]+rng.normal(0, .23, (n_attr, 3))
    A = A[np.linalg.norm(A, axis=1) < 1.12]*crown+[0, 0, cz]
    P, par = [], []
    for s in range(stems):
        base = np.array([rng.normal(0, .25), rng.normal(0, .25), 0])*(stems > 1)
        d = np.array([rng.normal(0, lean), rng.normal(0, lean), 1.]); p = base; last = -1
        top = cz+crown[2]*trunk_in+rng.uniform(-.5, .5)
        while p[2] < top:
            P.append(p); par.append(last); last = len(P)-1
            d = d+rng.normal(0, .035, 3); d[:2] = d[:2]*(1-.12*straight)-(p[:2]-base[:2])*.03*straight; d[2] = max(d[2], .8); d /= np.linalg.norm(d); p = p+d*step
    P = [np.array(p) for p in P]; alive = np.ones(len(A), bool)
    for it in range(140):
        T = cKDTree(np.array(P)); a = np.where(alive)[0]
        if len(a) < 5: break
        dist, idx = T.query(A[a]); alive[a[dist < step*1.5]] = False
        ok = dist < max(crown)*1.6; a, idx = a[ok], idx[ok]
        if not len(a): break
        acc = {}
        for ai, i in zip(a, idx):
            w = A[ai]-P[i]; acc.setdefault(i, []).append(w/np.linalg.norm(w))
        n0 = len(P)
        for i, ws in acc.items():
            g = np.mean(ws, 0)+rng.normal(0, .12, 3)+[0, 0, .06]; g /= np.linalg.norm(g)+1e-9
            q = P[i]+g*step
            P.append(q); par.append(i)
        if len(P) == n0 or len(P) > 9000: break
    P = np.array(P); par = np.array(par); N = len(P)
    r = np.zeros(N); kids = np.zeros(N, int)
    for i in range(N-1, -1, -1):
        r[i] = max(r[i], .012**2.3) if kids[i] == 0 else r[i]
        if par[i] >= 0: r[par[i]] += r[i]; kids[par[i]] += 1
    r = r**(1/2.3); r *= trunk_r/r.max(); r = np.maximum(r, .008)
    r += trunk_r*.7*np.exp(-P[:, 2]/.5)*(r > trunk_r*.5)
    # tubos
    V, F = [], []; vo = 0
    for i in range(N):
        j = par[i]
        if j < 0: continue
        d = P[i]-P[j]; L = np.linalg.norm(d)
        if L < 1e-6: continue
        d /= L; x = np.cross(d, [0.13, .97, .2]); x /= np.linalg.norm(x); y = np.cross(d, x)
        k = 10 if r[i] > .08 else 5 if r[i] > .025 else 3
        an = np.arange(k)*2*np.pi/k; ring = np.cos(an)[:, None]*x+np.sin(an)[:, None]*y
        rj = r[j] if r[j] < 1.7*r[i] else r[i]*1.35
        V.append(P[j]-d*r[i]*.3+ring*rj); V.append(P[i]+ring*r[i])
        F += [(vo+a, vo+(a+1) % k, vo+k+(a+1) % k, vo+k+a) for a in range(k)]; vo += 2*k
    V = np.concatenate(V)
    # folhas nos ramos finos
    tips = np.where(r < max(.03, trunk_r*.16))[0]; tips = tips[P[tips, 2] > cz-crown[2]*1.15]
    pick = tips[rng.integers(0, len(tips), leaves)]
    pos = P[pick]+rng.normal(0, step*.55, (leaves, 3))
    out = pos-[0, 0, cz]; out /= np.linalg.norm(out, axis=1, keepdims=True)+1e-9
    dr = out*.7+rng.normal(0, .55, (leaves, 3))+[0, 0, -.35]
    sz = rng.uniform(.6, 1.3, leaves)
    LV, LF, LU = bake_leaves(pos, dr, sz, leaf_shape(shape, leaf, leaf*spread), rng, .6)
    nv = len(V)
    faces = F+(LF+nv).tolist()
    sway = np.concatenate([np.clip(V[:, 2]/H, 0, 1)**2, np.clip(LV[:, 2]/H, 0, 1)**2])
    flut = np.concatenate([np.zeros(nv), np.ones(len(LV))])
    return mesh_obj(name, np.concatenate([V, LV]), faces, mats, np.concatenate([np.zeros((nv, 2)), LU]),
                    attrs={'sway': sway, 'flut': flut}, mat_idx=[0]*len(F)+[1]*len(LF))

# ---------- capim / ervas ----------
def grass_patch(name, n=130, rad=.6, h=(.25, .7), w=.012, lean=.45, seg=3, seed=0, mat=None):
    rng = np.random.default_rng(seed); V, F, U = [], [], []; vo = 0
    for _ in range(n):
        a, rr = rng.uniform(0, 2*np.pi), rad*math.sqrt(rng.uniform()); b = np.array([rr*math.cos(a), rr*math.sin(a), 0])
        H = rng.uniform(*h); az = rng.uniform(0, 2*np.pi); d = np.array([math.cos(az), math.sin(az), 0]); s = np.array([-d[1], d[0], 0])
        ln = rng.uniform(.1, 1)*lean*H
        for k in range(seg+1):
            t = k/seg; c = b+d*ln*t**2+np.array([0, 0, H*(t-.25*t*t*ln/H)]); ww = w*(1-t)**.7*(1 if k < seg else 0)+.0006
            V += [c-s*ww, c+s*ww]; U += [(-.5, t), (.5, t)]
            if k: F.append((vo+2*k-2, vo+2*k-1, vo+2*k+1, vo+2*k))
        vo += 2*(seg+1)
    return mesh_obj(name, V, F, mat, U)

def fern(name, fronds=9, L=.7, seed=0, mat=None):
    rng = np.random.default_rng(seed); pos, dr, sz = [], [], []
    for i in range(fronds):
        az = i*2.4+rng.uniform(-.3, .3); d = np.array([math.cos(az), math.sin(az), 0]); s = np.array([-d[1], d[0], 0]); l = L*rng.uniform(.7, 1.1)
        for k in range(26):
            t = k/26; p = d*l*t*.85+np.array([0, 0, l*(1.1*t-1.0*t*t)])
            for sg in (-1, 1): pos.append(p); dr.append(s*sg+d*.35+[0, 0, -.12]); sz.append((math.sin(math.pi*min(1, t*.9+.12)))*l*1.6)
    V, F, U = bake_leaves(np.array(pos), np.array(dr), np.array(sz), leaf_shape('long', .2, .022, .2, .2), rng, .08)
    return mesh_obj(name, V, F, mat, U)

def weed(name, n=60, H=.8, leaf=.09, seed=0, mat=None, shape='oval'):
    rng = np.random.default_rng(seed); pos, dr, sz = [], [], []
    for s in range(max(3, n//14)):
        b = rng.normal(0, .08, 3)*[1, 1, 0]; d = np.array([rng.normal(0, .3), rng.normal(0, .3), 1]); h = H*rng.uniform(.5, 1)
        for k in range(14):
            t = (k+1)/14; az = k*2.4; p = b+d*h*t; pos.append(p); dr.append([math.cos(az), math.sin(az), .25]); sz.append(1.25-.8*t)
    V, F, U = bake_leaves(np.array(pos), np.array(dr, float), np.array(sz), leaf_shape(shape, leaf, leaf*.45), rng, .25)
    return mesh_obj(name, V, F, mat, U)

# ---------- espalhamento com vento ----------
def scatter(name, coll_src, pos, yaw, scale, coll, tilt=None, wind=.10, gust=.12, speed=.55, seed=0, idx=None):
    """Nuvem de pontos + GN: instancia variantes de coll_src e inclina cada uma por um campo de rajadas viajante."""
    n = len(pos); nv = len(coll_src.objects); rng = np.random.default_rng(seed)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', np.asarray(pos, float).ravel())
    rot = np.zeros((n, 3)); rot[:, 2] = yaw
    if tilt is not None: rot[:, :2] = tilt
    a = me.attributes.new('rot', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', rot.ravel())
    a = me.attributes.new('scl', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(scale, float))
    a = me.attributes.new('idx', 'INT', 'POINT'); a.data.foreach_set('value', (rng.integers(0, nv, n) if idx is None else idx).astype(np.int32))
    o = bpy.data.objects.new(name, me); coll.objects.link(o)
    g = bpy.data.node_groups.new('GN_'+name, 'GeometryNodeTree'); t = NT(g)
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = t.n('NodeGroupInput'), t.n('NodeGroupOutput')
    att = lambda nm, ty: t.n('GeometryNodeInputNamedAttribute', {'Name': nm}, data_type=ty).outputs[0]
    ci = t.n('GeometryNodeCollectionInfo', {'Collection': coll_src, 'Separate Children': True, 'Reset Children': True})
    ps = t.n('GeometryNodeInputPosition').outputs[0]
    tm = t.n('GeometryNodeInputSceneTime').outputs['Seconds']
    w = t.math('MULTIPLY', tm, speed)
    def fld(sc, sp, off):
        v = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', w, -sp), 1: t.math('MULTIPLY', w, -sp*.4), 2: t.math('ADD', w, off)}).outputs[0]
        v = t.n('ShaderNodeVectorMath', {0: t.n('ShaderNodeVectorMath', {0: ps, 3: sc}, operation='SCALE').outputs[0], 1: v}, operation='ADD').outputs[0]
        return t.math('SUBTRACT', t.noise(v, 1.0, 2), .5)
    big, sm, sm2 = fld(gust, 1.2, 0), fld(1.7, 2.2, 3.1), fld(1.7, 2.2, 9.7)
    ty = t.math('MULTIPLY', t.math('ADD', t.math('MULTIPLY', big, 1.6), sm), wind*2)
    tx = t.math('MULTIPLY', sm2, wind*2)
    we = t.n('ShaderNodeCombineXYZ', {0: tx, 1: ty}).outputs[0]
    ins = t.n('GeometryNodeInstanceOnPoints', {'Points': gi.outputs[0], 'Instance': ci.outputs[0], 'Pick Instance': True, 'Instance Index': att('idx', 'INT'),
              'Rotation': t.n('FunctionNodeEulerToRotation', {0: att('rot', 'FLOAT_VECTOR')}).outputs[0], 'Scale': att('scl', 'FLOAT')})
    ri = t.n('GeometryNodeRotateInstances', {'Instances': ins.outputs[0], 'Rotation': t.n('FunctionNodeEulerToRotation', {0: we}).outputs[0], 'Local Space': False, 'Pivot Point': t.n('GeometryNodeInputPosition').outputs[0]})
    t.t.links.new(ri.outputs[0], go.inputs[0])
    md = o.modifiers.new('scatter', 'NODES'); md.node_group = g
    return o

def add_tree_wind(o, amp=.35, flutter=.05, phase=0.):
    """Balanco da copa + tremor das folhas via Set Position."""
    g = bpy.data.node_groups.new('GN_wind_'+o.name, 'GeometryNodeTree'); t = NT(g)
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = t.n('NodeGroupInput'), t.n('NodeGroupOutput')
    att = lambda nm: t.n('GeometryNodeInputNamedAttribute', {'Name': nm}, data_type='FLOAT').outputs[0]
    ps = t.n('GeometryNodeInputPosition').outputs[0]; tm = t.math('ADD', t.n('GeometryNodeInputSceneTime').outputs['Seconds'], phase)
    def vnoise(sc, sp, amp_):
        off = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', tm, -sp), 2: t.math('MULTIPLY', tm, sp*.6)}).outputs[0]
        v = t.n('ShaderNodeVectorMath', {0: t.n('ShaderNodeVectorMath', {0: ps, 3: sc}, operation='SCALE').outputs[0], 1: off}, operation='ADD').outputs[0]
        c = t.n('ShaderNodeTexNoise', {'Vector': v, 'Scale': 1.0, 'Detail': 1.0}).outputs['Color']
        s = t.n('ShaderNodeVectorMath', {0: c, 1: (.5, .5, .5)}, operation='SUBTRACT').outputs[0]
        return t.n('ShaderNodeVectorMath', {0: s, 3: amp_}, operation='SCALE').outputs[0]
    a = vnoise(.18, .45, t.math('MULTIPLY', att('sway'), amp*2)); b = vnoise(1.6, 2.4, t.math('MULTIPLY', att('flut'), flutter*2))
    of = t.n('ShaderNodeVectorMath', {0: a, 1: b}, operation='ADD').outputs[0]
    sp = t.n('GeometryNodeSetPosition', {'Geometry': gi.outputs[0], 'Offset': of})
    t.t.links.new(sp.outputs[0], go.inputs[0])
    o.modifiers.new('wind', 'NODES').node_group = g
