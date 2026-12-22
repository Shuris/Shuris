"""Ferramentas de malha/textura para a cidade: fachadas em relevo, sujeira pintada, hera, primitivas."""
import bpy, math, os, tempfile
import numpy as np
from PIL import Image

WALL, PANE, HOLE, METAL, SPAN, TRIM, BOARD, BLACK = range(8)
Z = np.array([0., 0., 1.])
TMP = tempfile.mkdtemp(prefix='citytex_')

# ------------------------------------------------------------------ ruido
def _up(a, h, w):
    return np.asarray(Image.fromarray(a.astype('f4'), 'F').resize((w, h), Image.BICUBIC))

def fbm(h, w, scale, octv=4, seed=0, sx=1.0, sy=1.0, gain=.55):
    """ruido fractal 0..1 (aprox); scale em texels; sx/sy esticam."""
    r = np.random.default_rng(seed); out = np.zeros((h, w), 'f4'); amp = 1; tot = 0
    for o in range(octv):
        s = scale/2**o
        gh = max(2, int(h/(s*sy))+3); gw = max(2, int(w/(s*sx))+3)
        if gh > h and gw > w: gh, gw = h, w
        out += amp*_up(r.random((min(gh, h+3), min(gw, w+3))), h, w); tot += amp; amp *= gain
    out /= tot
    return np.clip((out-.5)*1.9+.5, 0, 1)

def ss(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)

# ------------------------------------------------------------------ acumulador de malha
class Geo:
    def __init__(s, name):
        s.name = name; s.q = []; s.t = []; s.mats = []
    def mat(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def quads(s, P, uv, m, col):
        n = len(P)
        if n == 0: return
        col = np.broadcast_to(np.asarray(col, 'f4'), (n, 4)); m = np.broadcast_to(m, (n,))
        s.q.append((np.asarray(P, 'f4'), np.asarray(uv, 'f4'), m.astype('i4'), col))
    def tris(s, P, uv, m, col):
        n = len(P)
        if n == 0: return
        col = np.broadcast_to(np.asarray(col, 'f4'), (n, 4)); m = np.broadcast_to(m, (n,))
        s.t.append((np.asarray(P, 'f4'), np.asarray(uv, 'f4'), m.astype('i4'), col))
    def build(s, coll):
        def cat(L, k):
            if not L: return (np.zeros((0, k, 3), 'f4'), np.zeros((0, k, 2), 'f4'), np.zeros(0, 'i4'), np.zeros((0, 4), 'f4'))
            return [np.concatenate([x[i] for x in L]) for i in range(4)]
        qP, qU, qM, qC = cat(s.q, 4); tP, tU, tM, tC = cat(s.t, 3)
        co = np.concatenate([qP.reshape(-1, 3), tP.reshape(-1, 3)]); uv = np.concatenate([qU.reshape(-1, 2), tU.reshape(-1, 2)])
        nq, nt = len(qP), len(tP)
        me = bpy.data.meshes.new(s.name)
        me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel())
        me.loops.add(len(co)); me.loops.foreach_set('vertex_index', np.arange(len(co), dtype='i4'))
        me.polygons.add(nq+nt)
        me.polygons.foreach_set('loop_start', np.concatenate([np.arange(nq)*4, nq*4+np.arange(nt)*3]).astype('i4'))
        me.polygons.foreach_set('material_index', np.concatenate([qM, tM]))
        l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', uv.ravel())
        a = me.attributes.new('col', 'FLOAT_COLOR', 'FACE'); a.data.foreach_set('color', np.concatenate([qC, tC]).ravel())
        for m in s.mats: me.materials.append(m)
        me.update(calc_edges=True); me.validate()
        o = bpy.data.objects.new(s.name, me); coll.objects.link(o)
        return nq*2+nt

# ------------------------------------------------------------------ materiais
def _nt(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); return m, nt, out

def _principled(nt, out, rough):
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = .25
    nt.links.new(b.outputs[0], out.inputs[0]); return b

def load_img(arr_lin, name, q=93):
    a = np.clip(arr_lin, 0, 1); a = np.where(a <= .0031308, a*12.92, 1.055*a**(1/2.4)-.055)
    p = os.path.join(TMP, name+'.jpg'); Image.fromarray((a[::-1]*255+.5).astype('u1')).save(p, quality=q, subsampling=0)
    im = bpy.data.images.load(p); im.name = name; im.pack(); im.filepath = '//'+name+'.jpg'; return im

def img_mat(name, arr, rough=.88):
    m, nt, out = _nt(name); b = _principled(nt, out, rough)
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = load_img(arr, name); t.extension = 'EXTEND'
    nt.links.new(t.outputs[0], b.inputs['Base Color']); return m

_M = {}
def glass():
    if 'g' in _M: return _M['g']
    m, nt, out = _nt('City_Glass'); L = nt.links.new; N = nt.nodes.new
    at = N('ShaderNodeAttribute'); at.attribute_name = 'col'
    sp = N('ShaderNodeSeparateColor'); L(at.outputs['Color'], sp.inputs[0])
    # r=sujeira g=claridade do interior b,a=inclinacao da placa
    b = _principled(nt, out, .06); b.inputs['IOR'].default_value = 1.75; b.inputs['Specular IOR Level'].default_value = .5
    inner = N('ShaderNodeMix'); inner.data_type = 'RGBA'; inner.inputs['A'].default_value = (.008, .011, .012, 1); inner.inputs['B'].default_value = (.30, .27, .21, 1)
    L(sp.outputs[1], inner.inputs['Factor'])
    dirt = N('ShaderNodeMix'); dirt.data_type = 'RGBA'; dirt.inputs['B'].default_value = (.085, .080, .066, 1)
    L(sp.outputs[0], dirt.inputs['Factor']); L(inner.outputs['Result'], dirt.inputs['A']); L(dirt.outputs['Result'], b.inputs['Base Color'])
    mr = N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .03; mr.inputs['To Max'].default_value = .5
    L(sp.outputs[0], mr.inputs[0]); L(mr.outputs[0], b.inputs['Roughness'])
    geo = N('ShaderNodeNewGeometry'); c = N('ShaderNodeCombineXYZ')
    for src, i in ((sp.outputs[2], 0), (at.outputs['Alpha'], 2), (sp.outputs[2], 1)):
        s = N('ShaderNodeMath'); s.operation = 'MULTIPLY_ADD'; s.inputs[1].default_value = .10; s.inputs[2].default_value = -.05
        L(src, s.inputs[0]); L(s.outputs[0], c.inputs[i])
    ad = N('ShaderNodeVectorMath'); L(geo.outputs['Normal'], ad.inputs[0]); L(c.outputs[0], ad.inputs[1])
    no = N('ShaderNodeVectorMath'); no.operation = 'NORMALIZE'; L(ad.outputs[0], no.inputs[0]); L(no.outputs[0], b.inputs['Normal'])
    _M['g'] = m; return m

def generic():
    """concreto/metal generico: textura de sujeira repetida (32 m) x cor da face."""
    if 'c' in _M: return _M['c']
    n = 768
    def tile(a):  # torna periodico por mistura das bordas
        k = 96; w = np.ones(n); w[:k] = np.linspace(0, 1, k); b = np.roll(a, n//2, 1); a = a*w[None, :]+b*(1-w[None, :])
        b = np.roll(a, n//2, 0); return a*w[:, None]+b*(1-w[:, None])
    g = tile(.72+.45*(fbm(n, n, 200, 5, 1)-.5)+.35*(fbm(n, n, 26, 4, 2)-.5))
    st = tile(fbm(n, n, 14, 3, 3, 1, 22)*.7+.3*fbm(n, n, 130, 3, 8)); st2 = tile(fbm(n, n, 7, 2, 4, 1, 40))
    g = g*(1-.55*ss(.55, .85, st))*(1-.35*ss(.6, .9, st2))+.10*ss(.75, .95, 1-st)
    warm = tile(fbm(n, n, 90, 4, 5)); moss = .7*ss(.66, .88, tile(fbm(n, n, 60, 5, 6)))
    rgb = np.stack([g*(1+.08*(warm-.5)), g, g*(1-.14*(warm-.3))], -1)
    rgb = rgb*(1-.55*moss[..., None])+np.array([.30, .36, .14])*.55*moss[..., None]*g[..., None]
    m, nt, out = _nt('City_Generic'); L = nt.links.new; N = nt.nodes.new; b = _principled(nt, out, .85)
    t = N('ShaderNodeTexImage'); t.image = load_img(rgb, 'city_grime')
    at = N('ShaderNodeAttribute'); at.attribute_name = 'col'
    mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs['Factor'].default_value = 1
    L(t.outputs[0], mu.inputs['A']); L(at.outputs['Color'], mu.inputs['B']); L(mu.outputs['Result'], b.inputs['Base Color'])
    _M['c'] = m; return m

def leaf():
    if 'l' in _M: return _M['l']
    m, nt, out = _nt('City_Vine'); L = nt.links.new; N = nt.nodes.new
    at = N('ShaderNodeAttribute'); at.attribute_name = 'col'
    d = N('ShaderNodeBsdfDiffuse'); t = N('ShaderNodeBsdfTranslucent'); mx = N('ShaderNodeMixShader'); mx.inputs[0].default_value = .3
    L(at.outputs['Color'], d.inputs[0]); L(at.outputs['Color'], t.inputs[0]); L(d.outputs[0], mx.inputs[1]); L(t.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    _M['l'] = m; return m

# ------------------------------------------------------------------ primitivas (material generico)
def boxes(G, O, A, B, a0, a1, b0, b1, z0, z1, col, mat=None):
    """caixas orientadas nos eixos A,B (unitarios) a partir de O."""
    a0, a1, b0, b1, z0, z1 = [np.atleast_1d(np.asarray(x, 'f8')) for x in (a0, a1, b0, b1, z0, z1)]
    n = max(len(x) for x in (a0, a1, b0, b1, z0, z1)); a0, a1, b0, b1, z0, z1 = [np.broadcast_to(x, (n,)) for x in (a0, a1, b0, b1, z0, z1)]
    flip = np.dot(np.cross(A, B), Z) < 0
    p = lambda a, b, z: O+a[:, None]*A+b[:, None]*B+z[:, None]*Z
    c = {(i, j, k): p((a0, a1)[i], (b0, b1)[j], (z0, z1)[k]) for i in (0, 1) for j in (0, 1) for k in (0, 1)}
    F = [((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)), ((1, 1, 0), (0, 1, 0), (0, 1, 1), (1, 1, 1)),
         ((0, 1, 0), (0, 0, 0), (0, 0, 1), (0, 1, 1)), ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)), ((0, 1, 0), (1, 1, 0), (1, 0, 0), (0, 0, 0))]
    m = G.mat(mat or generic()); r = np.random.default_rng(int(abs(a0[0]*31+z0[0]*17+b0[0]*7))+n)
    off = r.random((n, 1, 2))
    col = np.broadcast_to(np.asarray(col, 'f4'), (n, 4))
    for fi, f in enumerate(F):
        P = np.stack([c[k] for k in f], 1)
        if flip: P = P[:, ::-1]
        if fi < 4: h = a0 if fi % 2 == 0 else b0; e = np.stack([np.dot(P-O, A if fi % 2 == 0 else B), P[..., 2]], -1)
        else: e = np.stack([np.dot(P-O, A), np.dot(P-O, B)], -1)
        G.quads(P, e/32+off, m, col)

def prism(G, c, r0, r1, z0, z1, k, col, rot=0., cap=False, squash=1.):
    """tronco de piramide/cone vertical com k lados."""
    an = rot+np.arange(k+1)*2*np.pi/k
    a = np.stack([c[0]+r0*np.cos(an), c[1]+r0*np.sin(an), np.full(k+1, z0)], -1); b = np.stack([c[0]+r1*np.cos(an), c[1]+r1*np.sin(an), np.full(k+1, z1)], -1)
    P = np.stack([a[:-1], a[1:], b[1:], b[:-1]], 1); u = np.arange(k+1)*2*np.pi*max(r0, r1)/k+c[0]*.37
    uv = np.stack([np.stack([u[:-1], u[1:], u[1:], u[:-1]], 1), P[..., 2]], -1)/32
    G.quads(P, uv, G.mat(generic()), col)
    if cap:
        T = np.stack([np.broadcast_to([c[0], c[1], z1], (k, 3)), b[:-1], b[1:]], 1); G.tris(T, T[..., :2]/32, G.mat(generic()), col)

def beam(G, p, q, w, col):
    """barra fina entre dois pontos."""
    p, q = np.array(p, float), np.array(q, float); d = q-p; L = np.linalg.norm(d); d /= L
    s = np.cross(d, Z if abs(d[2]) < .9 else np.array([1., 0, 0])); s /= np.linalg.norm(s); t = np.cross(d, s)
    cs = [p+(s*i+t*j)*w/2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; P = np.array([[cs[i], cs[(i+1) % 4], cs[(i+1) % 4]+d*L, cs[i]+d*L] for i in range(4)])
    G.quads(P, P[..., [0, 2]]/32, G.mat(generic()), col)

def leaves(G, P, N, r, size=(.35, .8), out=.5, tint=(.075, .12, .030)):
    n = len(P)
    if n == 0: return
    c = P+N*(r.random((n, 1))**1.5*out+.05)
    a = r.normal(size=(n, 3))+N*.0; a[:, 2] -= .3; a /= np.linalg.norm(a, axis=1)[:, None]
    b = np.cross(a, r.normal(size=(n, 3))+N*1.2); b /= np.linalg.norm(b, axis=1)[:, None]
    s = r.uniform(*size, (n, 1)); a = a*s*.5; b = b*s*.4
    Q = np.stack([c-a, c+b, c+a, c-b], 1)
    k = r.lognormal(0, .35, (n, 1)); col = np.concatenate([np.array(tint)*k*(1+r.normal(0, .12, (n, 3))), np.ones((n, 1))], 1)
    au = r.random(n) < .06; col[au, :3] = np.array([.16, .10, .035])*k[au]
    G.quads(Q, np.zeros((n, 4, 2)), G.mat(leaf()), np.clip(col, .005, .6))

# ------------------------------------------------------------------ fachada em relevo
def rep(total, unit, lead=(), trail=(), n=None):
    """lead + unit*n + trail, ajustando a escala do modulo para fechar em total."""
    ul = sum(w for w, _ in unit); fix = sum(w for w, _ in lead)+sum(w for w, _ in trail)
    n = n or max(1, round((total-fix)/ul)); k = (total-fix)/(n*ul)
    return list(lead)+[(w*k, t) for _ in range(n) for w, t in unit]+list(trail)

_fid = [0]
def facade(G, O, U, xspec, yspec, rule, pal, seed, missing=.08, dirty=.5, blinds=.25, blown=(), smash=(), soot=1., rust=.15,
           moss=.35, vine=None, vary=.10, texel=.14, art=None, black_top=6., shards=.4, leafsz=(.35, .8)):
    """O canto inferior esquerdo, U direcao horizontal (esq->dir vista de fora). rule(xt,yt)->(tipo,prof).
    blown: elipses (x,y,rx,ry) em metros arrancadas; smash: elipses so com vidros perdidos."""
    r = np.random.default_rng(seed); O = np.asarray(O, float); U = np.asarray(U, float); N = np.cross(U, Z)
    xs = np.concatenate([[0], np.cumsum([w for w, _ in xspec])]); ys = np.concatenate([[0], np.cumsum([w for w, _ in yspec])])
    W, H = xs[-1], ys[-1]; nx, ny = len(xspec), len(yspec)
    K = np.zeros((ny, nx), 'i4'); D = np.zeros((ny, nx)); cache = {}
    for j, (_, yt) in enumerate(yspec):
        for i, (_, xt) in enumerate(xspec):
            if (xt, yt) not in cache: cache[xt, yt] = rule(xt, yt)
            K[j, i], D[j, i] = cache[xt, yt]
    K0, D0 = K.copy(), D.copy()
    cx = (xs[1:]+xs[:-1])/2; cy = (ys[1:]+ys[:-1])/2; X, Y = np.meshgrid(cx, cy)
    nz = fbm(ny, nx, max(4, nx/5), 3, seed+5); pr = missing*(.3+3*ss(.5, .95, nz)); big = np.zeros_like(X)
    for (a, b, rx, ry) in smash: big = np.maximum(big, 1.25-np.hypot((X-a)/rx, (Y-b)/ry))
    pane = K == PANE; gone = pane & (r.random(K.shape) < np.maximum(pr, big))
    for (a, b, rx, ry) in blown:
        e = np.hypot((X-a)/rx, (Y-b)/ry)+r.normal(0, .16, K.shape)
        gone |= e < 1
    K[gone] = HOLE; glassless = gone & pane
    # --- quads frontais
    x0, x1 = np.broadcast_to(xs[:-1], K.shape), np.broadcast_to(xs[1:], K.shape); y0, y1 = np.broadcast_to(ys[:-1, None], K.shape), np.broadcast_to(ys[1:, None], K.shape)
    def PT(x, y, d): return O+x[..., None]*U+y[..., None]*Z-d[..., None]*N
    def Q(x0, x1, y0, y1, d): return np.stack([PT(x0, y0, d), PT(x1, y0, d), PT(x1, y1, d), PT(x0, y1, d)], 1)
    solid = (K != HOLE) & (K != PANE); uvn = np.array([W, H])
    def UV(x0, x1, y0, y1): return np.stack([np.stack([x0, y0], -1), np.stack([x1, y0], -1), np.stack([x1, y1], -1), np.stack([x0, y1], -1)], 1)/uvn
    # textura
    tw, th = max(8, int(W/texel)), max(8, int(H/texel)); tx = (np.arange(tw)+.5)/tw*W; ty = (np.arange(th)+.5)/th*H
    ix = np.clip(np.searchsorted(xs, tx)-1, 0, nx-1); iy = np.clip(np.searchsorted(ys, ty)-1, 0, ny-1)
    k = K0[np.ix_(iy, ix)]; d = D0[np.ix_(iy, ix)]
    pc = np.zeros((8, 3)); 
    for q in range(8): pc[q] = pal.get(q, pal[WALL])
    cell = (1+r.normal(0, vary, K.shape))[np.ix_(iy, ix)]; alb = pc[k]*cell[..., None]
    if art is not None: alb = art(alb, tx, ty, W, H, r)
    big1 = fbm(th, tw, 14/texel, 5, seed+1); mid = fbm(th, tw, 1.6/texel, 4, seed+2); fine = r.random((th, tw))
    alb *= (.72+.5*big1+.28*(mid-.5)+.12*(fine-.5))[..., None]
    # juntas de concretagem por pavimento e placas
    first = yspec[len(yspec)//2][1]; jy = [np.clip(int(y/H*th), 0, th-1) for y, (_, t) in zip(ys[:-1], yspec) if t == first]
    jl = np.zeros(th, bool); jl[jy] = True; m = jl[:, None] & (k != PANE) & (fbm(th, tw, 30, 3, seed+12) > .35); alb[m] *= .72
    if art is None: alb *= (1-.13*ss(.5, .9, fbm(th, tw, 3, 2, seed+13, 1, 5)))[..., None]
    # escorridos: agua junta nas saliencias e desce
    dn = np.vstack([d[1:], d[-1:]]); src = ((dn-d) > .12)*1.                 # borda superior de uma saliencia
    under = np.roll(k, -1, 0); src += ((under == PANE) & (k != PANE))*.9     # abaixo do peitoril
    cn = fbm(1, tw, 5, 3, seed+3)[0]; cn2 = r.random((th, tw)); src *= ss(.35, .8, cn[None]*.6+.4*fbm(th, tw, 9, 2, seed+4, 1, 3))*(.4+1.0*cn2)
    clus = ss(.30, .72, fbm(th, tw, 7/texel, 3, seed+14, 1, 2.2)); src *= .25+1.35*clus; src[-2:] += ss(.35, .8, fbm(1, tw, 14, 4, seed+6)[0])*2.0*(.2+1.1*clus[-1])
    s = np.zeros_like(src); acc = np.zeros(tw); dec = .5**(texel/1.6); acc2 = np.zeros(tw); dec2 = .5**(texel/black_top)
    for y in range(th-1, -1, -1):
        acc = acc*dec+src[y]*.42
        if y > th-3: acc2 = acc2+src[y]*.4
        acc2 = acc2*dec2; s[y] = acc+acc2
    s = 1-np.exp(-s*1.1*soot); dark = np.array([.030, .029, .025]); wm = (k != PANE)[..., None]
    alb = alb*(1-.86*s[..., None]*wm)+dark*.86*s[..., None]*wm
    patch = ss(.58, .82, fbm(th, tw, 5/texel, 5, seed+7)); alb *= (1-.38*soot*patch)[..., None]
    lime = ss(.70, .92, fbm(th, tw, 6, 3, seed+8, 1, 26)); alb += (lime*.10*(1-s))[..., None]*np.array([1, .97, .88])
    ru = ss(1-.32*rust-.1, 1., fbm(th, tw, 5, 3, seed+9, 1, 18)); alb = alb*(1-.7*ru[..., None])+np.array([.17, .068, .022])*.7*ru[..., None]
    gr = ss(.62, .9, fbm(th, tw, 7/texel, 5, seed+10)*.75+.45*np.exp(-ty/ (H*.22))[:, None]+.15*(mid-.5)); alb = alb*(1-moss*gr[..., None])+np.array([.055, .072, .022])*moss*gr[..., None]
    # hera
    vm = None
    if vine:
        h1 = fbm(1, tw, 16/texel, 5, seed+20)[0]; f = fbm(th, tw, 3.2/texel, 4, seed+21, .8, 2.2)
        vm = np.zeros((th, tw))
        for (x, w, top) in vine:   # (centro x, meia largura, altura; <0 = pende do topo)
            g = np.exp(-((tx-x)/w)**2*1.2); 
            if top > 0: hh = top*(g**.6)*(.55+.8*h1); vm = np.maximum(vm, ss(-.25, .45, (hh[None]-ty[:, None])/top+(f-.5)*.9)*(g > .05))
            else: hh = -top*(g**.6)*(.4+1.0*h1); vm = np.maximum(vm, ss(-.2, .5, (hh[None]-(H-ty[:, None]))/-top+(f-.5)*.9)*(g > .05))
        vm *= ss(.12, .5, f+.28*vm); alb = alb*(1-.75*vm[..., None])+np.array([.03, .042, .014])*.75*vm[..., None]
    _fid[0] += 1; fm = G.mat(img_mat(f'{G.name}_f{_fid[0]:02d}', np.clip(alb, .008, .82)))
    sel = solid; z = np.zeros(4)
    G.quads(Q(x0[sel], x1[sel], y0[sel], y1[sel], D[sel]), UV(x0[sel], x1[sel], y0[sel], y1[sel]), fm, z)
    # vidros
    gm = G.mat(glass()); sel = K == PANE; n = sel.sum()
    dz = fbm(ny, nx, max(3, nx/7), 3, seed+11)[sel]
    di = np.clip(dirty*(.25+1.3*r.random(n)**1.4)*(.5+dz), 0, 1); bl = (r.random(n) < blinds)*r.uniform(.2, 1, n)
    G.quads(Q(x0[sel], x1[sel], y0[sel], y1[sel], D[sel]), UV(x0[sel], x1[sel], y0[sel], y1[sel]), gm, np.stack([di, bl, r.random(n), r.random(n)], -1))
    # cacos presos no caixilho
    sel = glassless & (r.random(K.shape) < shards); n = sel.sum()
    if n:
        a0, a1, b0, b1, dd = x0[sel], x1[sel], y0[sel], y1[sel], D[sel]; f1, f2 = r.uniform(.15, .95, (2, n)); c = r.integers(0, 4, n)
        px = np.where(np.isin(c, (0, 3)), a0, a1); sx = np.where(np.isin(c, (0, 3)), 1, -1)*(a1-a0); py = np.where(c < 2, b0, b1); sy = np.where(c < 2, 1, -1)*(b1-b0)
        T = np.stack([PT(px, py, dd), PT(px+sx*f1, py, dd), PT(px, py+sy*f2, dd)], 1); inv = sx*sy < 0; T[inv] = T[inv][:, ::-1]
        G.tris(T, np.zeros((n, 3, 2)), gm, np.stack([np.clip(dirty*r.random(n)*1.3, 0, 1), 0*f1, r.random(n), r.random(n)], -1))
    # laterais dos rebaixos
    De = np.where(K == HOLE, np.nan, D)
    def sides(da, db, ka, kb, mk):
        A = np.where(np.isnan(da), db+.35, da); B_ = np.where(np.isnan(db), da+.35, db)
        ok = (~(np.isnan(da) & np.isnan(db))) & (np.abs(A-B_) > .02); sh = np.where(A < B_, ka, kb); ok &= sh != PANE
        return A, B_, ok
    A, B_, ok = sides(De[:, :-1], De[:, 1:], K[:, :-1], K[:, 1:], 0); jj, ii = np.nonzero(ok); xx = xs[ii+1]; lo, hi = np.minimum(A, B_)[ok], np.maximum(A, B_)[ok]
    P = np.stack([PT(xx, ys[jj], lo), PT(xx, ys[jj], hi), PT(xx, ys[jj+1], hi), PT(xx, ys[jj+1], lo)], 1); right = (A < B_)[ok]   # celula esq. mais rasa -> normal +U
    P[right] = P[right]; P[~right] = P[~right][:, ::-1]
    e = np.where(right, -.06, .06); u = UV(xx+e, xx+e*2, ys[jj], ys[jj+1]); u[~right] = u[~right][:, ::-1]; G.quads(P, u, fm, z)
    A, B_, ok = sides(De[:-1], De[1:], K[:-1], K[1:], 0); jj, ii = np.nonzero(ok); yy = ys[jj+1]; lo, hi = np.minimum(A, B_)[ok], np.maximum(A, B_)[ok]
    P = np.stack([PT(xs[ii], yy, lo), PT(xs[ii+1], yy, lo), PT(xs[ii+1], yy, hi), PT(xs[ii], yy, hi)], 1); up = (A < B_)[ok]
    P[~up] = P[~up][:, ::-1]; e = np.where(up, -.06, .06); u = UV(xs[ii], xs[ii+1], yy+e, yy+e*2); u[~up] = u[~up][:, ::-1]; G.quads(P, u, fm, z)
    # vergalhoes/pontas nas areas arrancadas
    for (a, b, rx, ry) in blown:
        m = int(10+rx*ry*.5)
        for _ in range(m):
            t = r.uniform(0, 2*np.pi); p = O+U*np.clip(a+rx*1.02*np.cos(t), .2, W-.2)+Z*np.clip(b+ry*1.02*np.sin(t), .2, H)-N*r.uniform(.1, .5)
            q = p-(U*rx*np.cos(t)+Z*ry*np.sin(t))/max(rx, ry)*r.uniform(.4, 1.6)+N*r.uniform(-.2, .9)-Z*r.uniform(0, .9); beam(G, p, q, r.uniform(.07, .14), (.12, .065, .04, 1))
    # folhas
    if vm is not None:
        dens = vm**1.3; n = int(dens.sum()*texel**2*7.0*(.55/np.mean(leafsz))**1.8); n = min(n, 60000); cdf = np.cumsum(dens.ravel()); idx = np.searchsorted(cdf, r.random(n)*cdf[-1]); jy, jx = np.divmod(idx, tw); jx = np.clip(jx, 0, tw-1); jy = np.clip(jy, 0, th-1)
        P = PT(tx[jx]+r.normal(0, .1, n), ty[jy]+r.normal(0, .1, n), np.minimum(d[jy, jx], .5)*r.random(n)); leaves(G, P, N, r, leafsz, .5 if leafsz[1] > .5 else .3)
    return W, H

# ------------------------------------------------------------------ volume com duas fachadas visiveis
class Vol:
    """Volume: aresta frontal em C; WL recua para a esquerda, WR para a direita. a = giro (rad)."""
    def __init__(s, G, C, a, WL, WR, z0, z1):
        s.G = G; s.C = np.array([C[0], C[1], 0.]); s.a = a; s.WL, s.WR, s.z0, s.z1 = WL, WR, z0, z1; s.H = z1-z0
        s.tL = np.array([-math.sin(a), math.cos(a), 0]); s.tR = np.array([math.cos(a), math.sin(a), 0])
    @classmethod
    def px(cls, G, pl, pc, pr, py, D, adeg, z0=-10.):
        a = math.radians(adeg); C = ((pc-368)/1240*D, D); f = lambda p, t: (((p-368)/1240)*D-C[0])/(t[0]-(p-368)/1240*t[1])
        return cls(G, C, a, f(pl, (-math.sin(a), math.cos(a))), f(pr, (math.cos(a), math.sin(a))), z0, 2.45+(560-py)/1240*D)
    def sub(s, r0, r1, l0, l1, z0, z1):
        """sub-volume em coordenadas locais (r ao longo da direita, l da esquerda)."""
        C = s.C+s.tR*r0+s.tL*l0; return Vol(s.G, C, s.a, l1-l0, r1-r0, z0, z1)
    def left(s, xs, ys, rule, pal, seed, **k): facade(s.G, s.C+s.tL*s.WL+Z*s.z0, -s.tL, xs, ys, rule, pal, seed, **k)
    def right(s, xs, ys, rule, pal, seed, **k): facade(s.G, s.C+Z*s.z0, s.tR, xs, ys, rule, pal, seed, **k)
    def box(s, r0, r1, l0, l1, z0, z1, col): boxes(s.G, s.C, s.tR, s.tL, r0, r1, l0, l1, z0, z1, tuple(col)+(1,) if len(col) == 3 else col)
    def pt(s, r, l, z): return s.C+s.tR*r+s.tL*l+Z*z
    def shell(s, fl, col=(.20, .19, .17), roof=(.16, .155, .14), par=1.1, core=6., inner=.9, seed=0, base=None):
        """fundos, laje de cobertura, lajes internas, nucleo e divisorias."""
        r = np.random.default_rng(seed); R, L = s.WR, s.WL; e = inner
        s.box(R-.3, R, 0.3, L, s.z0, s.z1, col); s.box(.3, R-.3, L-.3, L, s.z0, s.z1, col)
        s.box(.02, R-.02, .02, L-.02, s.z1-par-.4, s.z1-par, roof)
        for a in ((.02, R-.02, .02, .35), (.02, R-.02, L-.35, L-.02), (.02, .35, .35, L-.35), (R-.35, R-.02, .35, L-.35)): s.box(*a, s.z1-par, s.z1, col)
        zz = np.arange(s.z0+(base or fl), s.z1-par-1, fl); g = (.17, .16, .145, 1)
        s.box(e, R-.3, e, L-.3, zz-.32, zz, g)
        c = min(core, R*.35, L*.35); s.box(c, R-c, c, L-c, s.z0, s.z1-par-.5, (.11, .105, .095))
        n = int(len(zz)*(R+L)/22)
        if n and len(zz):
            z = r.choice(zz, n); t = r.uniform(1, R-1, n); half = n//2
            s.box(t[:half], t[:half]+.15, e, c, z[:half], z[:half]+fl-.35, (.22, .21, .18, 1)); t = r.uniform(1, L-1, n)
            s.box(e, c, t[half:], t[half:]+.15, z[half:], z[half:]+fl-.35, (.20, .19, .165, 1))
    def roofjunk(s, seed, n=8, tanks=0, big=1, antenna=0, green=True, par=1.1, m=1.5):
        r = np.random.default_rng(seed); z = s.z1-par; R, L = s.WR, s.WL
        for _ in range(big):
            w, d, h = r.uniform(.2, .42)*R, r.uniform(.2, .42)*L, r.uniform(2.6, 5); a, b = r.uniform(m, max(m+.1, R-w-m)), r.uniform(m, max(m+.1, L-d-m)); g = r.uniform(.14, .26)
            s.box(a, a+w, b, b+d, z, z+h, (g, g*.97, g*.9)); s.box(a-.2, a+w+.2, b-.2, b+d+.2, z+h, z+h+.25, (g*.7, g*.7, g*.66))
            k = max(2, int(w/1.2)); t = a+.4+np.arange(k)*(w-.8)/k; s.box(t, t+.5, b-.06, b, z+.8, z+h-.7, (.04, .04, .04, 1))
        for _ in range(n):
            w, d, h = r.uniform(.8, 3), r.uniform(.8, 3), r.uniform(.7, 2.4); a, b = r.uniform(m*.4, max(m, R-w-.6)), r.uniform(m*.4, max(m, L-d-.6)); g = r.uniform(.10, .30)
            s.box(a, a+w, b, b+d, z+.2, z+.2+h, (g, g*.95, g*.86) if r.random() < .6 else (g*.9, g*.55, g*.36))
            if r.random() < .5: prism(s.G, s.pt(a+w/2, b+d/2, 0), .35, .35, z+h, z+h+r.uniform(.6, 1.8), 8, (.1, .09, .08, 1), cap=True)
        for _ in range(tanks):
            p = s.pt(r.uniform(.2, .8)*R, r.uniform(.1, .5)*L, 0); q = r.uniform(1.6, 2.2); zb = z+3
            for t in range(4): c = p+np.array([math.cos(t*1.571+.6), math.sin(t*1.571+.6), 0])*q*.75; beam(s.G, c+Z*z, c+Z*zb, .22, (.10, .07, .05, 1))
            prism(s.G, p, q, q, zb, zb+3.6, 14, (.19, .125, .08, 1)); prism(s.G, p, q*1.08, .1, zb+3.6, zb+4.9, 14, (.12, .09, .07, 1))
        for _ in range(antenna):
            p = s.pt(r.uniform(.1, .9)*R, r.uniform(.1, .6)*L, z); h = r.uniform(4, 9); beam(s.G, p, p+Z*h, .16, (.08, .08, .08, 1))
            for t in (.7, .85): beam(s.G, p+Z*h*t-s.tR*.9, p+Z*h*t+s.tR*.9, .10, (.08, .08, .08, 1))
        if green:
            m_ = int((R+L)*5*r.uniform(.3, 1)); q = r.random(m_) < R/(R+L); t = r.random(m_); c = fbm(1, 200, 40, 4, seed)[0]; keep = r.random(m_) < ss(.45, .75, c[(t*199).astype(int)]); q, t = q[keep], t[keep]
            P = np.where(q[:, None], s.C+s.tR*(t[:, None]*R), s.C+s.tL*(t[:, None]*L))+Z*(s.z1+r.uniform(-.8, .5, (len(t), 1)))
            leaves(s.G, P+(s.tR+s.tL)*.2, np.where(q[:, None], -s.tL, -s.tR), r, (.4, 1.0), .5)
