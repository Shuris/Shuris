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
    lv = leaf_shape(shape, leaf, leaf*spread)[0]; flut = np.concatenate([np.zeros(nv), np.tile(np.clip(lv[:, 1]/leaf, 0, 1), leaves)]); lid = np.concatenate([np.zeros(nv), np.repeat(rng.random(leaves), len(lv))])
    return mesh_obj(name, np.concatenate([V, LV]), faces, mats, np.concatenate([np.zeros((nv, 2)), LU]),
                    attrs={'sway': sway, 'flut': flut, 'lid': lid}, mat_idx=[0]*len(F)+[1]*len(LF))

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

# ---------- vento ----------
# Brisa leve. Tres camadas independentes: a rajada (onda lenta que atravessa a cena), o balanco de cada planta
# e o movimento proprio de cada folha/lamina, preso no seu pe. Nada gira como bloco unico.
def gn_group(name):
    g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); t = NT(g)
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    return g, t, t.n('NodeGroupInput'), t.n('NodeGroupOutput')

def _vm(t, op, a, b): return t.n('ShaderNodeVectorMath', {0: a, (3 if op == 'SCALE' else 1): b}, operation=op).outputs[0]
def _named(t, nm, ty='FLOAT'): return t.n('GeometryNodeInputNamedAttribute', {'Name': nm}, data_type=ty).outputs[0]

def own_noise(t, rnd, tm, speed, spread=.5):
    """Vetor -.5...5 que passeia devagar no tempo, com fase e ritmo proprios de cada elemento (rnd 0..1)."""
    f = t.math('MULTIPLY', speed, t.math('ADD', 1-spread/2, t.math('MULTIPLY', t.math('FRACT', t.math('MULTIPLY', rnd, 91.7)), spread)))
    v = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', rnd, 733.), 1: t.math('MULTIPLY', tm, f), 2: t.math('MULTIPLY', rnd, 317.)}).outputs[0]
    return _vm(t, 'SUBTRACT', t.n('ShaderNodeTexNoise', {'Vector': v, 'Scale': 1., 'Detail': 1., 'Roughness': .35}).outputs['Color'], (.5, .5, .5))

def gust_field(t, ps, tm, size, vel):
    """Intensidade 0..1 da rajada: onda de ~size metros andando a vel m/s."""
    v = _vm(t, 'SCALE', _vm(t, 'ADD', ps, t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', tm, -vel), 1: t.math('MULTIPLY', tm, -vel*.35), 2: t.math('MULTIPLY', tm, vel*.12)}).outputs[0]), 1./size)
    return t.n('ShaderNodeMapRange', {0: t.noise(v, 1., 1, .4), 1: .28, 2: .72}, interpolation_type='SMOOTHSTEP').outputs[0]

def leaf_attrs(o, seed=0):
    """Marca cada folha/lamina solta da malha: rnd (0..1), solta (alavanca em m a partir do pe da folha) e altura (alavanca da planta)."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    me = o.data
    if 'solta' in me.attributes: return
    n = len(me.vertices); v = np.empty(n*3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); e = np.empty(len(me.edges)*2, int); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    _, w = np.unique(np.round(v, 5), axis=0, return_inverse=True); w = w.ravel(); k = w.max()+1     # solda costuras de UV
    nc, lab = connected_components(coo_matrix((np.ones(len(e)), (w[e[:, 0]], w[e[:, 1]])), (k, k)), False); lab = lab[w]
    rng = np.random.default_rng(seed); H = max(v[:, 2].max(), 1e-3); ax = np.median(v[:, :2][v[:, 2] < H*.15], 0) if (v[:, 2] < H*.15).any() else np.zeros(2)
    key = v[:, 2]+.6*np.linalg.norm(v[:, :2]-ax, axis=1); order = np.lexsort((key, lab)); first = order[np.r_[True, np.diff(lab[order]) > 0]]     # pe: ponto mais baixo e perto do eixo
    d = np.linalg.norm(v-v[first][lab], axis=1); L = np.zeros(nc); np.maximum.at(L, lab, d); L = np.maximum(L, 1e-4)[lab]
    for nm, a in (('rnd', rng.random(nc)[lab]), ('solta', np.minimum(L, .45)*(d/L)**1.6), ('altura', H*np.clip(v[:, 2]/H, 0, 1)**1.7)):
        at = me.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', a.astype(np.float32))

def add_leaf_wind(o, sway=.10, flutter=.16, speed=.42, phase=0., seed=0):
    """Deforma a planta: caule verga devagar e cada folha oscila sozinha em volta do proprio pe."""
    leaf_attrs(o, seed); g, t, gi, go = gn_group('GN_folhas_'+o.name); tm = t.math('ADD', t.n('GeometryNodeInputSceneTime').outputs['Seconds'], phase)
    body = own_noise(t, (phase*.137) % 1, tm, speed*.75); leaf = own_noise(t, _named(t, 'rnd'), tm, speed*1.35, .8)
    ps = t.n('GeometryNodeInputPosition').outputs[0]; loc = _vm(t, 'SCALE', _vm(t, 'ADD', ps, t.n('ShaderNodeCombineXYZ', {0: phase*3.1, 1: t.math('MULTIPLY', tm, .10), 2: t.math('MULTIPLY', tm, speed*.10)}).outputs[0]), 5.)
    twist = _vm(t, 'SUBTRACT', t.n('ShaderNodeTexNoise', {'Vector': loc, 'Scale': 1., 'Detail': 1.}).outputs['Color'], (.5, .5, .5))     # ramos vizinhos nao andam juntos
    a = _vm(t, 'SCALE', _vm(t, 'ADD', body, _vm(t, 'SCALE', twist, .7)), t.math('MULTIPLY', _named(t, 'altura'), sway*2)); b = _vm(t, 'SCALE', leaf, t.math('MULTIPLY', _named(t, 'solta'), flutter*2))
    sp = t.n('GeometryNodeSetPosition', {'Geometry': gi.outputs[0], 'Offset': _vm(t, 'MULTIPLY', _vm(t, 'ADD', a, b), (1., 1., .45))}); t.t.links.new(sp.outputs[0], go.inputs[0])
    o.modifiers.new('folhas', 'NODES').node_group = g

def variants(coll, k, idx, n, rng, **wind):
    """k copias de cada planta-fonte, cada uma com sua fase; devolve o indice de cada ponto ja' na ordem da colecao."""
    src = sorted(coll.objects, key=lambda o: o.name); m = len(src); base = rng.integers(0, m, n) if idx is None else np.asarray(idx, int)
    for i, o in enumerate(src):
        o.name = f'{coll.name}_{i:03d}_0'
        for q in range(k):
            c = o if q == 0 else bpy.data.objects.new(f'{coll.name}_{i:03d}_{q}', o.data)
            if q: coll.objects.link(c)
            add_leaf_wind(c, phase=1.7+i*2.31+q*13.7, seed=i, **wind)
    return base*k+rng.integers(0, k, n)

# ---------- espalhamento ----------
def scatter(name, coll_src, pos, yaw, scale, coll, tilt=None, wind=.10, gust=6., vel=1.6, speed=.40, own=.6, seed=0, idx=None):
    """Nuvem de pontos + GN: instancia variantes de coll_src. wind = inclinacao (rad) no pico; gust/vel = tamanho (m) e velocidade (m/s) da rajada;
    own = quanto cada instancia se move por conta propria; speed = ritmo desse movimento."""
    n = len(pos); nv = len(coll_src.objects); rng = np.random.default_rng(seed)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', np.asarray(pos, float).ravel())
    rot = np.zeros((n, 3)); rot[:, 2] = yaw
    if tilt is not None: rot[:, :2] = tilt
    a = me.attributes.new('rot', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', rot.ravel())
    a = me.attributes.new('scl', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(scale, float))
    a = me.attributes.new('idx', 'INT', 'POINT'); a.data.foreach_set('value', (rng.integers(0, nv, n) if idx is None else idx).astype(np.int32))
    a = me.attributes.new('rnd', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.random.default_rng(seed+977).random(n).astype(np.float32))
    o = bpy.data.objects.new(name, me); coll.objects.link(o)
    g, t, gi, go = gn_group('GN_'+name)
    ci = t.n('GeometryNodeCollectionInfo', {'Collection': coll_src, 'Separate Children': True, 'Reset Children': True})
    ins = t.n('GeometryNodeInstanceOnPoints', {'Points': gi.outputs[0], 'Instance': ci.outputs[0], 'Pick Instance': True, 'Instance Index': _named(t, 'idx', 'INT'),
              'Rotation': t.n('FunctionNodeEulerToRotation', {0: _named(t, 'rot', 'FLOAT_VECTOR')}).outputs[0], 'Scale': _named(t, 'scl')})
    last = ins.outputs[0]
    if wind > 0:
        ps = t.n('GeometryNodeInputPosition').outputs[0]; tm = t.n('GeometryNodeInputSceneTime').outputs['Seconds']; gu = gust_field(t, ps, tm, gust, vel)
        lean = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', gu, wind*.12), 1: t.math('MULTIPLY', gu, wind*.75)}).outputs[0]     # verga a favor do vento e volta
        ow = _vm(t, 'SCALE', own_noise(t, _named(t, 'rnd'), tm, speed, .8), t.math('MULTIPLY', t.math('ADD', .45, t.math('MULTIPLY', gu, .55)), wind*own*2.4))
        ri = t.n('GeometryNodeRotateInstances', {'Instances': last, 'Rotation': t.n('FunctionNodeEulerToRotation', {0: _vm(t, 'ADD', lean, ow)}).outputs[0], 'Local Space': False, 'Pivot Point': t.n('GeometryNodeInputPosition').outputs[0]})
        last = ri.outputs[0]
    t.t.links.new(last, go.inputs[0]); o.modifiers.new('scatter', 'NODES').node_group = g
    return o

def add_tree_wind(o, amp=.35, flutter=.05, phase=0.):
    """Copa balanca devagar, galhos com ritmos diferentes, e cada folha treme sozinha presa no cabo."""
    g, t, gi, go = gn_group('GN_wind_'+o.name); ps = t.n('GeometryNodeInputPosition').outputs[0]; tm = t.math('ADD', t.n('GeometryNodeInputSceneTime').outputs['Seconds'], phase)
    def vnoise(sc, sp):
        off = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', tm, -sp), 2: t.math('MULTIPLY', tm, sp*.6)}).outputs[0]
        return _vm(t, 'SUBTRACT', t.n('ShaderNodeTexNoise', {'Vector': _vm(t, 'ADD', _vm(t, 'SCALE', ps, sc), off), 'Scale': 1., 'Detail': 1.}).outputs['Color'], (.5, .5, .5))
    crown = _vm(t, 'SCALE', vnoise(.14, .20), t.math('MULTIPLY', _named(t, 'sway'), amp*1.4)); twig = _vm(t, 'SCALE', vnoise(1.1, .30), t.math('MULTIPLY', _named(t, 'sway'), flutter*2.4))
    leaf = _vm(t, 'SCALE', own_noise(t, _named(t, 'lid'), tm, .75, .9), t.math('MULTIPLY', _named(t, 'flut'), flutter*1.5))
    sp = t.n('GeometryNodeSetPosition', {'Geometry': gi.outputs[0], 'Offset': _vm(t, 'ADD', _vm(t, 'ADD', crown, twig), leaf)})
    t.t.links.new(sp.outputs[0], go.inputs[0]); o.modifiers.new('wind', 'NODES').node_group = g
