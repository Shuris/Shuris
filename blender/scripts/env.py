"""Ambiente: mirante, mureta, hera, encosta, campo, lagoa, cerca, postes e arvoredo."""
from veg import *
from scipy.ndimage import gaussian_filter

def fbm(x, y, seed=0, oct=5, f=1.0, gain=.5):
    """Ruido de valor 2D vetorizado."""
    rng = np.random.default_rng(seed); G = rng.random((256, 256)); out = np.zeros_like(x, float); a = 1.; tot = 0
    for k in range(oct):
        u, v = x*f+k*17.3, y*f+k*9.1; iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u-iu, v-iv
        fu, fv = fu*fu*(3-2*fu), fv*fv*(3-2*fv); g = lambda i, j: G[i & 255, j & 255]
        out += a*((g(iu, iv)*(1-fu)+g(iu+1, iv)*fu)*(1-fv)+(g(iu, iv+1)*(1-fu)+g(iu+1, iv+1)*fu)*fv); tot += a; a *= gain; f *= 2
    return out/tot

def pond_field(x, y):
    """>0 dentro da lagoa (margens irregulares)."""
    a = 1-np.hypot((x-8.5)/9.0, (y-89.5)/13); b = 1-np.hypot((x+15)/14, (y-122)/14)
    c = 1-np.hypot((x+1)/7, (y-118)/5)
    return np.maximum(np.maximum(a, b), c)+(fbm(x, y, 5, 4, .22)-.5)*.55

def ground_z(x, y):
    base = np.interp(y, [5.8, 8, 13, 20, 32, 46, 60], [-.3, -.55, -1.35, -3.4, -7.0, -9.8, -10.])
    n = (fbm(x, y, 1, 5, .12)-.5)*np.interp(y, [6, 20, 50, 70, 140, 220], [.25, 1., .5, .22, .5, 1.5])
    p = np.clip(pond_field(x, y)*1.6+.05, 0, 1); wet = np.where(y > 60, p, 0)
    return base+n*(1-np.clip(wet*4, 0, 1))-wet*.8

def grid(xs, ys):
    X, Y = np.meshgrid(xs, ys); n, m = X.shape
    i = np.arange(n*m).reshape(n, m); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return X.ravel(), Y.ravel(), F

# ---------- texturas escaneadas (CC0, Poly Haven) ----------
PH = os.path.join(ROOT, 'assets', 'polyhaven')
def scan(t, name, kind, scale, vec=None, blend=.25):
    path = os.path.join(PH, 'pbr', f'{name}_{kind}.jpg'); im = bpy.data.images.load(path, check_existing=True)
    if kind != 'Diffuse': im.colorspace_settings.name = 'Non-Color'
    vec = vec or t.n('ShaderNodeNewGeometry').outputs['Position']
    mp = t.n('ShaderNodeMapping', {0: vec, 'Scale': (1/scale,)*3}).outputs[0]
    return t.n('ShaderNodeTexImage', {0: mp}, image=im, projection='BOX', projection_blend=blend).outputs[0]
def lum(t, c): return t.n('ShaderNodeRGBToBW', {0: c}).outputs[0]
def tint_(t, c, sat=1., val=1., hue=.5): return t.n('ShaderNodeHueSaturation', {'Hue': hue, 'Saturation': sat, 'Value': val, 'Color': c}).outputs[0]

# ---------- materiais ----------
def concrete(name, paint=None, moss=.5, tint=(.36, .34, .30)):
    m, t = material(name); geo = t.n('ShaderNodeNewGeometry'); ps = geo.outputs['Position']
    n1, n2, n3 = t.noise(ps, 1.6, 8, .62), t.noise(ps, 14, 8, .7), t.noise(ps, 90, 4, .7)
    A, B = ('worn_mossy_plasterwall', 'cracked_concrete_wall') if paint else ('concrete_floor_damaged_01', 'worn_mossy_plasterwall')
    ca, cb = scan(t, A, 'Diffuse', 1.9 if paint else 1.6), scan(t, B, 'Diffuse', 1.3)
    mk = t.ramp(t.math('ADD', t.math('MULTIPLY', n1, .7), t.math('MULTIPLY', n2, .3)), [(.47, 0.), (.60, 1.)])
    col = t.mix(t.math('MULTIPLY', mk, .75 if paint else .45), tint_(t, ca, .8 if paint else .35, .62 if paint else 1.5), tint_(t, cb, .55, .52))
    hs = t.math('ADD', scan(t, A, 'Displacement', 1.9 if paint else 1.6), t.math('MULTIPLY', scan(t, B, 'Displacement', 1.3), t.math('MULTIPLY', mk, .6)))
    if paint:
        sep = t.n('ShaderNodeSeparateXYZ', {0: ps}); up = t.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]
        band = t.math('GREATER_THAN', t.math('ADD', sep.outputs[2], t.math('MULTIPLY', t.math('SUBTRACT', n2, .5), .05)), .80)
        chip = t.ramp(t.math('ADD', t.math('MULTIPLY', n1, .6), t.math('MULTIPLY', n2, .5)), [(.50, 1.), (.56, 0.)])
        col = t.mix(t.math('MULTIPLY', t.math('MULTIPLY', band, chip), .85), col, paint)
    vd = t.n('ShaderNodeVectorMath', {0: ps, 1: t.n('ShaderNodeVectorMath', {0: t.n('ShaderNodeTexNoise', {'Vector': ps, 'Scale': 2.2, 'Detail': 6}).outputs['Color'], 3: .55}, operation='SCALE').outputs[0]}, operation='ADD').outputs[0]
    vo = t.n('ShaderNodeTexVoronoi', {'Vector': vd, 'Scale': 1.15}, feature='DISTANCE_TO_EDGE').outputs[0]
    crack = t.math('MULTIPLY', t.ramp(vo, [(.0, 1.), (.012, 0.)]), t.ramp(n1, [(.42, 0.), (.55, 1.)]))
    col = t.mix(crack, col, (.015, .012, .01))
    # escorridos e musgo
    st = t.noise(t.n('ShaderNodeMapping', {0: ps, 'Scale': (9, 9, .7)}).outputs[0], 1.0, 5)
    col = t.mix(t.math('MULTIPLY', t.math('SUBTRACT', st, .5, True), 2.6, True), col, (.05, .045, .035))
    ms = t.ramp(t.math('ADD', t.math('MULTIPLY', n1, .5), t.math('MULTIPLY', t.noise(ps, 5, 6), .5)), [(.62-.2*moss, 0.), (.72-.16*moss, 1.)])
    col = t.mix(t.math('MULTIPLY', ms, .85), col, t.mix(n3, (.025, .04, .01), (.10, .13, .03)))
    h = t.math('SUBTRACT', t.math('ADD', t.math('ADD', t.math('MULTIPLY', n2, .25), t.math('MULTIPLY', hs, .9)), t.math('MULTIPLY', n3, .10)), t.math('MULTIPLY', crack, .9))
    h = t.math('ADD', h, t.math('MULTIPLY', ms, t.math('MULTIPLY', n3, .5)))
    bp = t.n('ShaderNodeBump', {'Height': h, 'Strength': .9, 'Distance': .02})
    p = t.n('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': t.math('ADD', .62, t.math('MULTIPLY', n2, .35)), 'Normal': bp.outputs[0]})
    t.n('ShaderNodeOutputMaterial', {0: p.outputs[0]}); return m

def ground_material():
    m, t = material('ground'); ps = t.n('ShaderNodeNewGeometry').outputs['Position']
    z = t.n('ShaderNodeSeparateXYZ', {0: ps}).outputs[2]
    a, b, c = t.noise(ps, .09, 6), t.noise(ps, 1.4, 8, .65), t.noise(ps, 18, 5)
    grass = t.mix(a, (.055, .095, .012), (.17, .20, .035)); grass = t.mix(t.math('MULTIPLY', b, .6), grass, (.09, .075, .03))
    mud = t.mix(.65, t.mix(b, (.035, .022, .012), (.15, .085, .04)), tint_(t, scan(t, 'brown_mud_leaves_01', 'Diffuse', 3.1), .9, .7)); grass = t.mix(.5, grass, tint_(t, scan(t, 'sparse_grass', 'Diffuse', 4.3), 1., 1.1))
    shore = t.math('MULTIPLY', t.math('SUBTRACT', t.math('SUBTRACT', -10.0, z), t.math('MULTIPLY', t.math('SUBTRACT', b, .5), .25)), 9, True)
    far = t.math('LESS_THAN', z, -9.5)
    col = t.mix(t.math('MULTIPLY', shore, far), grass, mud)
    bp = t.n('ShaderNodeBump', {'Height': t.math('ADD', b, t.math('MULTIPLY', c, .3)), 'Strength': .8, 'Distance': .12})
    p = t.n('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': .85, 'Normal': bp.outputs[0]}); t.n('ShaderNodeOutputMaterial', {0: p.outputs[0]}); return m

def water_material():
    m, t = material('water'); ps = t.n('ShaderNodeNewGeometry').outputs['Position']
    tm = t.n('ShaderNodeValue'); tm.label = 'tempo'
    for f in (1, FRAMES): tm.outputs[0].default_value = f/FPS; tm.outputs[0].keyframe_insert('default_value', frame=f)
    for fc in fcurves(m.node_tree): [setattr(k, 'interpolation', 'LINEAR') for k in fc.keyframe_points]
    def rip(sc, sp, d):
        off = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', tm.outputs[0], -sp), 2: t.math('MULTIPLY', tm.outputs[0], sp*.8)}).outputs[0]
        return t.noise(t.n('ShaderNodeVectorMath', {0: t.n('ShaderNodeVectorMath', {0: ps, 3: sc}, operation='SCALE').outputs[0], 1: off}, operation='ADD').outputs[0], 1, d)
    h = t.math('ADD', t.math('MULTIPLY', rip(1.1, .5, 2), .7), t.math('MULTIPLY', rip(4.5, 1.6, 2), .2))
    patch = t.ramp(rip(.12, .12, 2), [(.42, .10), (.62, .5)])
    bp = t.n('ShaderNodeBump', {'Height': h, 'Strength': patch, 'Distance': .05})
    alg = t.ramp(t.noise(ps, .55, 7, .65), [(.52, 0.), (.60, 1.)])
    body = t.mix(t.noise(ps, .3, 5), (.022, .02, .010), (.075, .045, .018))
    p = t.n('ShaderNodeBsdfPrincipled', {'Base Color': t.mix(alg, body, (.10, .13, .02)), 'Roughness': t.math('ADD', .03, t.math('MULTIPLY', alg, .5)), 'IOR': 1.33, 'Normal': bp.outputs[0]})
    t.n('ShaderNodeOutputMaterial', {0: p.outputs[0]}); return m

def simple(name, col, rough=.6, metal=0., bump=0., scale=8., col2=None):
    m, t = material(name); ps = t.n('ShaderNodeNewGeometry').outputs['Position']; n = t.noise(ps, scale, 7, .65)
    c = t.mix(t.ramp(n, [(.4, 0.), (.6, 1.)]), col, col2 or tuple(v*.5 for v in col))
    a = {'Base Color': c, 'Roughness': rough, 'Metallic': metal}
    if bump: a['Normal'] = t.n('ShaderNodeBump', {'Height': n, 'Strength': bump, 'Distance': .02}).outputs[0]
    p = t.n('ShaderNodeBsdfPrincipled', a); t.n('ShaderNodeOutputMaterial', {0: p.outputs[0]}); return m

def fcurves(idb):
    ad = idb.animation_data; act = ad.action
    if hasattr(act, 'fcurves'): return list(act.fcurves)
    return [fc for l in act.layers for st in l.strips for bag in st.channelbags for fc in bag.fcurves]

# ---------- mirante ----------
def wall_top(x):
    """Perfil da mureta: lascas e trecho quebrado sob a hera."""
    z = 1.0-.05*np.clip(fbm(x, x*0+3, 11, 4, 1.7)-.45, 0, 1)*3
    return z-.42*np.exp(-((x-1.55)/.42)**2)-.3*np.exp(-((x-2.5)/.3)**2)

def overlook(C):
    conc = concrete('mureta', paint=(.50, .33, .05), moss=.55)
    xs = np.linspace(-4.5, 5.2, 780); prof = []
    # secao transversal (y, z normalizado) com capeamento saliente
    sec = [(5.40, 0), (5.40, .74), (5.34, .77), (5.33, .95), (5.36, .995), (5.60, 1.0), (5.84, .995), (5.87, .95), (5.87, .77), (5.80, .74), (5.80, -.6)]
    pts = []
    for (y0, z0), (y1, z1) in zip(sec[:-1], sec[1:]):
        k = max(2, int(math.hypot(y1-y0, z1-z0)/.016)); s = np.linspace(0, 1, k, endpoint=False); pts += [(y0+(y1-y0)*q, z0+(z1-z0)*q) for q in s]
    pts = np.array(pts+[sec[-1]]); k = len(pts)
    X = np.repeat(xs, k); Y = np.tile(pts[:, 0], len(xs)); Zn = np.tile(pts[:, 1], len(xs)); top = wall_top(X)
    Z = np.where(Zn > .5, .5+(Zn-.5)*(top-.5)/.5, Zn)
    e = np.clip((Zn-.7)/.3, 0, 1)
    chip = np.clip(fbm(X*1.0, Z*1.0+Y*1.7, 21, 5, 3.0)-.56, 0, 1); d = (fbm(X, Z+Y, 22, 5, 7)-.5)*.022+chip*(.12+.25*e)
    Y = np.where(Y < 5.6, Y+d, Y-d); Z = Z-e*chip*.10+(fbm(X, Y, 23, 5, 9)-.5)*.018*e
    i = np.arange(len(xs)*k).reshape(len(xs), k); F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    mesh_obj('mureta', np.stack([X, Y, Z], 1), F, conc, coll=C)
    # piso de lajes
    stone = concrete('piso', moss=.32, tint=(.22, .225, .23))
    x, y, F = grid(np.linspace(-4.5, 5, 560), np.linspace(1.4, 5.6, 300))
    c, s = math.cos(.42), math.sin(.42); u, v = (x*c+y*s)/.95, (-x*s+y*c)/.72
    row = np.floor(v); u = u+.5*(row % 2); w = .03*(fbm(x, y, 31, 3, 6)-.5)
    e = 1.0*np.minimum(np.minimum(u-np.floor(u), 1-(u-np.floor(u)))*.95, np.minimum(v-np.floor(v), 1-(v-np.floor(v)))*.72)+w
    seam = np.clip(1-e/.03, 0, 1); hsh = np.sin(np.floor(u)*12.99+row*78.2)*43758.5; hsh -= np.floor(hsh)
    z = (fbm(x, y, 32, 5, 3)-.5)*.03-seam*.06+(hsh-.5)*.04
    mesh_obj('piso', np.stack([x, y, z], 1), F, stone, coll=C)
    # entulho
    rub = collection('SRC_entulho', hide=True); rng = np.random.default_rng(4)
    from scipy.spatial import ConvexHull
    for q in range(5):
        p = rng.normal(size=(16, 3))*[1, .8, .55]; h = ConvexHull(p); mesh_obj(f'pedra{q}', p*.05, h.simplices, conc, smooth=False, coll=rub)
    n = 200; px = np.concatenate([rng.normal(1.5, .8, 120), rng.uniform(-4, 4.5, 80)]); py = 5.36-np.abs(rng.normal(0, .22, n))
    scatter('entulho', rub, np.stack([px, py, np.full(n, .01)], 1), rng.uniform(0, 6.3, n), rng.lognormal(-1.5, .5, n), C, tilt=rng.uniform(-3, 3, (n, 2)), wind=0)

def load_scans(names, coll, scale=1., pick=None, sub=None):
    """Importa glTFs do Poly Haven, zera transformacoes e devolve os objetos na colecao-fonte."""
    out = []
    for nm in names:
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PH, 'mdl', nm, nm+'.gltf'))
        for o in [o for o in bpy.data.objects if o not in old]:
            if o.type != 'MESH' or (pick and not any(k in o.name for k in pick)): continue
            M = np.array(o.matrix_world); n = len(o.data.vertices); v = np.empty(n*3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)@M[:3, :3].T
            v -= [(v[:, 0].min()+v[:, 0].max())/2, (v[:, 1].min()+v[:, 1].max())/2, v[:, 2].min()]; o.data.vertices.foreach_set('co', (v*scale).ravel()); o.data.update()
            q = bpy.data.objects.new('s_'+o.name, o.data); coll.objects.link(q); out.append(q)
        for o in [o for o in bpy.data.objects if o not in old and o not in out]: bpy.data.objects.remove(o)
    return out

def scanned_foreground(C):
    rng = np.random.default_rng(31)
    G = collection('SRC_scan_capim', hide=True); load_scans(['grass_medium_01', 'grass_medium_02', 'weed_plant_02'], G, 1.25)
    # tufos nas juntas do piso e no pe da mureta
    n = 900; x = rng.uniform(-3.8, 4.2, n); y = np.where(rng.random(n) < .55, 5.36-np.abs(rng.normal(0, .07, n)), rng.uniform(2.2, 5.3, n))
    c, s = math.cos(.42), math.sin(.42); u, v = (x*c+y*s)/.95, (-x*s+y*c)/.72; row = np.floor(v); u = u+.5*(row % 2)
    e = np.minimum(np.minimum(u-np.floor(u), 1-(u-np.floor(u)))*.95, np.minimum(v-np.floor(v), 1-(v-np.floor(v)))*.72)
    ok = ((e < .03) | (y > 5.1)) & (fbm(x, y, 81, 3, 1.3) > .40); x, y = x[ok], y[ok]
    sc = rng.uniform(.45, 1.2, len(x))*np.where(y > 5.1, 1.15, .6)
    nm = sorted(o.name for o in G.objects); ig = np.random.default_rng(1).integers(0, len(nm), len(x)); ig[np.array(['grass' not in nm[i] for i in ig]) & (x > -1.25) & (x < .1)] = 0     # sem folha larga junto dos pes
    scatter('scan_capim', G, np.stack([x, y, np.full(len(x), -.015)], 1), rng.uniform(0, 6.3, len(x)), sc, C, wind=.035, gust=2.5, vel=.9, speed=.35, idx=variants(G, 3, ig, len(x), np.random.default_rng(1), sway=.10, flutter=.16))
    P = collection('SRC_scan_plantas', hide=True); load_scans(['fern_02', 'periwinkle_plant', 'celandine_01', 'nettle_plant', 'shrub_02'], P, 1.); [setattr(o, 'name', o.name) for o in P.objects]
    names = sorted(o.name for o in P.objects); ix = lambda k: [i for i, q in enumerate(names) if k in q]
    pos, idx, sc = [], [], []
    for _ in range(95):
        xx = 1.0+2.6*rng.beta(1.5, 1); yy = 5.28-abs(rng.normal(0, .30))*np.interp(xx, [1, 2, 3], [.4, 1., 2.]); k = rng.choice(['fern', 'periwinkle', 'celandine', 'periwinkle']); pos.append((xx, yy, -.02)); idx.append(rng.choice(ix(k))); sc.append(rng.uniform(.6, 1.1)*np.interp(xx, [1, 2], [.6, 1.]))
    for _ in range(26): pos.append((rng.uniform(-3.4, .9), 5.31-abs(rng.normal(0, .05)), -.02)); idx.append(rng.choice(ix('celandine')+ix('periwinkle_plant_06')+ix('periwinkle_plant_05'))); sc.append(rng.uniform(.4, .9)*(.5 if -1.2 < pos[-1][0] < 0 else 1))
    scatter('scan_plantas', P, np.array(pos), rng.uniform(0, 6.3, len(pos)), sc, C, wind=.02, gust=2.5, vel=.9, speed=.30, idx=variants(P, 3, idx, len(pos), np.random.default_rng(2), sway=.07, flutter=.13))
    R = collection('SRC_scan_pedras', hide=True); load_scans(['rock_moss_set_02'], R, .09)
    n = 120; x = np.concatenate([rng.normal(1.5, .75, 80), rng.uniform(-3.6, 4, 40)]); y = 5.33-np.abs(rng.normal(0, .2, n))
    scatter('scan_pedras', R, np.stack([x, y, np.full(n, -.01)], 1), rng.uniform(0, 6.3, n), rng.lognormal(-.55, .5, n), C, tilt=rng.uniform(-.6, .6, (n, 2)), wind=0)
    B = collection('SRC_scan_galhos', hide=True); load_scans(['dry_branches_medium_01'], B, .75)
    n = 9; scatter('scan_galhos', B, np.stack([rng.uniform(-2.6, 2.6, n), rng.uniform(3.2, 5.2, n), np.full(n, .015)], 1), rng.uniform(0, 6.3, n), rng.uniform(.4, 1., n), C, wind=0)

def leaf_litter(C):
    src = collection('SRC_folhas_secas', hide=True); rng = np.random.default_rng(9)
    cols = [((.06, .030, .012), (.22, .105, .035)), ((.12, .065, .018), (.33, .19, .055)), ((.035, .022, .012), (.12, .065, .028))]
    for q in range(9):
        m = leaf_material(f'seca{q}', *cols[q % 3], dry_amt=0, trans=.15, rough=.6, veins=True)
        L = rng.uniform(.055, .105); kd = ['oval', 'ivy', 'long'][q//3]; v, f, uv = leaf_shape(kd, L, L*rng.uniform(.20, .32)*(1.7 if kd == 'ivy' else 1), rng.uniform(.2, 1.3), rng.uniform(-.8, .6)); v = v+np.stack([.10*L*np.sin(v[:, 1]/L*7+q), 0*v[:, 0], .10*L*np.sin(v[:, 1]/L*9+q*2+v[:, 0]/L*8)], 1)
        v[:, 1] -= L/2; mesh_obj(f'seca{q}', v, f, m, uv, coll=src)
    n = 3200; x = rng.uniform(-4.2, 4.6, n); y = 5.38-np.abs(rng.normal(0, 1.25, n))
    keep = (fbm(x, y, 41, 4, 1.1)+.35*np.exp(-(5.4-y)/.35)+.10*(x > .6) > rng.uniform(.38, .72, n)) & (y > 1.5); x, y = x[keep], y[keep]; n = len(x)
    z = .012+rng.exponential(.014, n)+.02*np.exp(-(5.4-y)/.2)
    scatter('folhas_secas', src, np.stack([x, y, z], 1), rng.uniform(0, 6.3, n), rng.uniform(.6, 1.25, n), C, tilt=rng.normal(0, .38, (n, 2)), wind=.008, gust=1.5, vel=.8, speed=.4, own=1.)
    return src

def ivy(C):
    rng = np.random.default_rng(12); mats = [leaf_material(f'hera{i}', d, l, dry_amt=.03, trans=.32, rough=.52, veins=True, spec=.22) for i, (d, l) in
        enumerate([((.018, .05, .012), (.09, .20, .035)), ((.03, .075, .014), (.17, .30, .05)), ((.012, .035, .012), (.06, .14, .03))])]
    src = collection('SRC_hera', hide=True)
    for q in range(6):
        L = rng.uniform(.072, .115); v, f, uv = leaf_shape('ivy', L, L*.56, rng.uniform(.12, .3), rng.uniform(.1, .45)); mesh_obj(f'hera{q}', v, f, mats[q % 3], uv, coll=src)
    # volume da moita: superficie de almofada que cobre topo e face da mureta
    n = 14500; x = .15+4.4*rng.beta(1.25, 1.0, n); a = rng.uniform(-.25, 1.0, n)
    thick = np.interp(x, [.1, .5, 1.2, 2.4, 4.6], [.02, .10, .24, .36, .42])*(.25+1.5*fbm(x*1.0, a*2, 51, 4, 2.2))
    low = np.interp(x, [.1, .5, 1., 1.6, 2.4, 4.6], [.93, .72, .42, .22, .05, .0])+.28*(fbm(x, x*0, 52, 3, 3.5)-.5)
    ang = a*np.pi/2; topz = 1.0+thick*.55
    # a<0: topo recuado; 0..1 cai pela face
    y = np.where(a < 0, 5.45-a*1.7, 5.45-thick*np.sin(np.clip(ang*1.6, 0, np.pi/2))-.03)
    z = np.where(a < 0, topz, topz-(topz-low)*np.clip(a, 0, 1)**1.35)
    dep = rng.uniform(0, 1, n)**2*.10; y += dep; z -= dep*.5*(a < .2)
    keep = (z > low) & ((fbm(x, z, 53, 3, 2.6) > .30) | (x > 1.6)); x, y, z, a, dep = [q[keep] for q in (x, y, z, a, dep)]; n = len(x)
    face = np.clip(a*1.3, 0, 1); nrm = np.stack([rng.normal(-.1, .42, n), -(.25+face)+rng.normal(0, .38, n), .95-.65*face+rng.normal(0, .32, n)], 1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    down = np.stack([rng.normal(0, .55, n), -.35*(1-face)-.05, -np.ones(n)], 1); d = down-(down*nrm).sum(1, keepdims=True)*nrm; d /= np.linalg.norm(d, axis=1, keepdims=True)
    M = np.stack([np.cross(d, nrm), d, nrm], 2)
    from scipy.spatial.transform import Rotation as R
    e = R.from_matrix(M).as_euler('xyz')
    scatter('hera', src, np.stack([x, y, z], 1), e[:, 2], rng.uniform(.5, 1.25, n)*np.interp(x, [.1, 1, 2], [.7, 1, 1.1]), C, tilt=e[:, :2], wind=.085, gust=1.6, vel=.7, speed=.55, own=1.7)
    # caules pendentes
    wood = simple('caule', (.10, .065, .035), .85); V, F = [], []; vo = 0
    for q in range(46):
        x0 = .25+4*rng.beta(1, 1.2); p = np.array([x0, 5.33, 1.0]); prev = None; h = rng.uniform(.25, .95)
        for s in range(18):
            p = p+[rng.normal(0, .02), rng.normal(0, .004), -h/18]; r = .0055*(1-s/22); ring = [p+[r*math.cos(b), r*math.sin(b), 0] for b in np.arange(4)*np.pi/2]; V += ring
            if s: F += [(vo+b, vo+(b+1) % 4, vo+4+(b+1) % 4, vo+4+b) for b in range(4)]; vo += 4
        vo += 4
    mesh_obj('caules', V, F, wood, coll=C)

# ---------- campo ----------
def terrain(C):
    gm = ground_material()
    ys = np.concatenate([np.linspace(5.8, 46, 170, endpoint=False), np.linspace(46, 135, 330, endpoint=False), np.linspace(135, 420, 160)])
    x, y, F = grid(np.linspace(-1, 1, 420), ys); x = x*(12+y*.62)
    mesh_obj('terreno', np.stack([x, y, ground_z(x, y)], 1), F, gm, coll=C)
    wx, wy, F = grid(np.linspace(-32, 24, 2), np.linspace(70, 140, 2)); mesh_obj('agua', np.stack([wx, wy, np.full(4, -10.20)], 1), F, water_material(), coll=C)

def fence(C, y=12.6, x0=-9, x1=1.9):
    wire = simple('arame', (.23, .20, .17), .6, .7, col2=(.20, .09, .04), scale=3); V, F = [], []; vo = 0
    def tube(p, r, k=4):
        nonlocal vo
        p = np.asarray(p, float); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); a = np.cross(d, [.1, .95, .15]); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(d, a)
        for i in range(len(p)):
            V.extend([p[i]+r*(math.cos(q)*a[i]+math.sin(q)*b[i]) for q in np.arange(k)*2*np.pi/k])
            if i: F.extend([(vo+(i-1)*k+q, vo+(i-1)*k+(q+1) % k, vo+i*k+(q+1) % k, vo+i*k+q) for q in range(k)])
        vo += len(p)*k
    top, bot = .62, -1.4; sag = lambda x: .05*np.sin(x*1.7)+.05*(fbm(np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(x, float))*0, 61, 3, .6)-.5)
    c = .085
    for i in range(int((x1-x0)/c)):
        zz = np.arange(bot, top, c/1.0); xx = x0+i*c+np.where((np.arange(len(zz))+i) % 2, c/2*1.02, -c/2*1.02)
        tube(np.stack([xx, y+sag(xx), zz], 1), .0052, 3)
    for px in np.arange(x0, x1+.1, 2.7): tube([(px, y, bot-.4), (px+.02, y, top+.08)], .032, 8)
    xs = np.linspace(x0, x1, 40); tube(np.stack([xs, xs*0+y, top+.012*np.sin(xs*2)], 1), .022, 6)
    mesh_obj('cerca', V, F, wire, coll=C)
    sg = simple('placa', (.62, .60, .55), .5, 0, col2=(.30, .17, .09), scale=5); red = simple('placa2', (.30, .035, .025), .55, scale=6)
    a = lambda cx, cz, w, h, m: mesh_obj('placa', [(cx-w, y-.05, cz-h), (cx+w, y-.05, cz-h), (cx+w, y-.05, cz+h), (cx-w, y-.05, cz+h)], [(0, 1, 2, 3)], m, coll=C)
    a(.82, -.12, .085, .11, sg)
    t = np.arange(8)*np.pi/4+np.pi/8; 0 and mesh_obj('pare', [(-3.05+.10*math.cos(q), y-.05, -.10+.12*math.sin(q)) for q in t], [tuple(range(8))], red, coll=C)

def poles(C):
    met = simple('poste', (.12, .11, .10), .6, .6, col2=(.15, .07, .035))
    lamp = simple('refletor', (.35, .35, .33), .35, .3)
    def box(nm, c, s, m): 
        v = [(c[0]+a*s[0], c[1]+b*s[1], c[2]+d*s[2]) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
        mesh_obj(nm, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, smooth=False, coll=C)
    for px, top, d, arm in [(440, 552, 150, 1), (522, 530, 170, 0), (598, 548, 140, 1), (222, 565, 165, 0)]:
        x, y, z = ref_to_world(px, top, d); box('poste', (x, y, (z-10)/2), (.13, .13, (z+10)/2), met)
        if arm:
            for h in (0, -1.1): box('braco', (x, y, z+h), (2.1, .07, .07), met)
            for q in range(5): box('refletor', (x-1.8+.9*q, y-.2, z+(.35 if q % 2 else -.75)), (.28, .15, .24), lamp)

def field_masks(n, rng, y0, y1, margin=1.12):
    u = rng.uniform(0, 1, n); y = np.sqrt(y0**2+u*(y1**2-y0**2)); x = rng.uniform(-1, 1, n)*y*.30*margin; return x, y

def vegetation(C, dens=1.0):
    rng = np.random.default_rng(77); G = collection('SRC_capim', hide=True); D = collection('SRC_capim_alto', hide=True)
    gm = [leaf_material(f'capim{i}', a, b, dry=(.38, .29, .12), dry_amt=da, trans=.5, rough=.5) for i, (a, b, da) in
          enumerate([((.055, .115, .012), (.20, .31, .04), .06), ((.09, .14, .02), (.30, .37, .06), .16), ((.05, .10, .02), (.15, .25, .04), .04)])]
    for q in range(6): grass_patch(f'capim{q}', 170, .75, (.10, .34), .013, .9, 2, q, gm[q % 3]); G.objects.link(bpy.data.objects[f'capim{q}'])
    for q in range(4): D.objects.link(grass_patch(f'alto{q}', 90, .5, (.45, 1.15), .012, .8, 4, 20+q, gm[(q+1) % 3]))
    for q, o in enumerate([*G.objects, *D.objects]): add_leaf_wind(o, sway=.05, flutter=.12, phase=q*2.7, seed=q)
    n = int(26000*dens); x, y = field_masks(n, rng, 40, 190); pf = pond_field(x, y); ok = pf < -.03; x, y, pf = x[ok], y[ok], pf[ok]
    s = (.7+.9*fbm(x, y, 71, 4, .12))*np.interp(y, [40, 90, 190], [.9, 1.1, 1.9])
    scatter('campo', G, np.stack([x, y, ground_z(x, y)-.02], 1), rng.uniform(0, 6.3, len(x)), s, C, wind=.11, gust=15., vel=3.2, speed=.40, own=.7)
    n = int(9000*dens); x, y = field_masks(n, rng, 34, 200); pf = pond_field(x, y); shore = np.exp(-((pf+.10)/.07)**2)
    ok = (pf < -.02) & ((fbm(x, y, 72, 4, .10)+.35*shore) > rng.uniform(.52, .75, n)); x, y = x[ok], y[ok]
    scatter('campo_alto', D, np.stack([x, y, ground_z(x, y)-.03], 1), rng.uniform(0, 6.3, len(x)), rng.uniform(.6, 1.35, len(x)), C, wind=.13, gust=15., vel=3.2, speed=.38, own=.7, seed=2)
    W = collection('SRC_ervas_campo', hide=True)
    dry = leaf_material('palha', (.16, .12, .04), (.42, .33, .15), dry_amt=.2, trans=.4); fl = leaf_material('flor', (.45, .33, .03), (.75, .68, .45), dry_amt=0, trans=.3)
    for q in range(3): W.objects.link(grass_patch(f'palha{q}', 70, .45, (.5, 1.25), .014, .6, 3, 40+q, dry))
    for q in range(2): W.objects.link(weed(f'moita{q}', 170, 1.1, .16, 60+q, gm[2*q]))
    W.objects.link(weed('florida', 110, .75, .07, 66, fl))
    for q, o in enumerate(list(W.objects)): add_leaf_wind(o, sway=.05, flutter=.12, phase=30+q*2.7, seed=30+q)
    n = int(11000*dens); x, y = field_masks(n, rng, 40, 195); pf = pond_field(x, y); ok = (pf < -.03) & (fbm(x, y, 73, 5, .16)+.2*np.exp(-((pf+.12)/.08)**2) > rng.uniform(.5, .78, n)); x, y = x[ok], y[ok]
    scatter('campo_ervas', W, np.stack([x, y, ground_z(x, y)-.03], 1), rng.uniform(0, 6.3, len(x)), rng.uniform(.5, 1.25, len(x)), C, wind=.12, gust=15., vel=3.2, speed=.38, own=.7, seed=5)
    # capim da encosta e das frestas do mirante
    n = int(5200*dens); y = rng.uniform(6.1, 34, n); x = rng.uniform(-1, 1, n)*(3+y*.42)
    scatter('encosta', D, np.stack([x, y, ground_z(x, y)-.03], 1), rng.uniform(0, 6.3, n), rng.uniform(.4, .95, n), C, wind=.12, gust=6., vel=1.8, speed=.38, own=.7, seed=3)
    # arvores
    bark = bark_material('casca', (.045, .032, .024), (.19, .15, .115)); birch = bark_material('betula', (.05, .045, .04), (.52, .49, .43), True)
    L = [leaf_material(f'folha{i}', a, b, dry=(.30, .22, .04), dry_amt=d, trans=.42) for i, (a, b, d) in
         enumerate([((.018, .048, .010), (.10, .18, .028), .02), ((.03, .065, .010), (.16, .23, .035), .03), ((.014, .038, .012), (.07, .13, .03), .01), ((.07, .10, .015), (.27, .30, .05), .10)])]
    T = collection('SRC_arvores', hide=True)
    spec = [dict(H=17, crown=(6.5, 6.5, 6.2), crown_z=.58, leaves=30000, leaf=.27, seed=1), dict(H=20, crown=(6, 6, 8), crown_z=.58, leaves=32000, leaf=.27, seed=3, clumps=12),
            dict(H=14, crown=(6.5, 6, 5), crown_z=.56, leaves=26000, leaf=.26, seed=5), dict(H=15, crown=(4.4, 4.4, 6.2), crown_z=.56, leaves=22000, leaf=.24, seed=8, clumps=11)]
    for q, k in enumerate(spec): o = tree(f'arv{q}', mats=[bark, L[q]], step=.45, **k); add_tree_wind(o, .45, .06, q*3.3); T.objects.link(o)
    S = collection('SRC_arbustos', hide=True)
    for q in range(3):
        o = tree(f'arb{q}', 3.0, (1.7, 1.6, 1.4), .52, .05, 900, .16, 11000, .13, 30+q, [bark, L[q]], clumps=8, stems=5); add_tree_wind(o, .12, .03, q*2.); S.objects.link(o)
    P, idx, sc = [], [], []
    def put(px, d, i, s, jitter=0): P.append((ref_to_world(px, 600, d)[0]+rng.normal(0, jitter), d)); idx.append(i); sc.append(s)
    # macico esquerdo (alto), cinturao de fundo e macico direito
    for px, d, i, s in [(-20, 135, 1, 1.0), (45, 150, 0, 1.05), (95, 168, 1, 1.12), (150, 150, 3, 1.05), (172, 140, 1, .86), (205, 178, 0, .95), (120, 185, 1, 1.2), (20, 175, 1, 1.15), (235, 190, 2, .9)]: put(px, d, i, s)
    for px in np.arange(-40, 800, 17):
        for d, s in ((205, .72), (240, .85), (285, 1.0)): put(px+rng.uniform(-9, 9), d+rng.uniform(-14, 14), rng.integers(0, 4), s*rng.uniform(.6, 1.1)*np.interp(px, [0, 200, 300, 520, 600, 760], [1.15, 1, .72, .75, .95, 1.1]))
    for px, d, i, s in [(700, 165, 3, 1.0), (745, 150, 0, 1.0), (668, 190, 3, .95), (610, 200, 2, .8), (720, 195, 1, .95)]: put(px, d, i, s)
    P = np.array(P); scatter('arvoredo', T, np.stack([P[:, 0], P[:, 1], ground_z(P[:, 0], P[:, 1])-.2], 1), rng.uniform(0, 6.3, len(P)), np.array(sc), C, wind=.010, gust=40., vel=4., speed=.25, idx=np.array(idx))
    P, sc = [], []
    for _ in range(300):
        px = rng.uniform(-40, 790); d = rng.uniform(158, 205); P.append((ref_to_world(px, 600, d)[0], d)); sc.append(rng.uniform(.7, 1.7))
    for px, d, s in [(-10, 118, 1.3), (18, 122, 1.5), (50, 128, 1.2), (330, 92, .5), (640, 135, .9), (700, 128, 1.3), (735, 120, 1.4), (515, 150, .8)]: P.append((ref_to_world(px, 600, d)[0], d)); sc.append(s)
    P = np.array(P); ok = pond_field(P[:, 0], P[:, 1]) < -.05; P = P[ok]; sc = np.array(sc)[ok]
    scatter('arbustos', S, np.stack([P[:, 0], P[:, 1], ground_z(P[:, 0], P[:, 1])-.1], 1), rng.uniform(0, 6.3, len(P)), sc, C, wind=.022, gust=20., vel=3., speed=.28)
    # betulas junto a lagoa (moldura das girafas)
    for q, (px, d, H) in enumerate([(290, 90, 11.5), (306, 91, 13), (322, 87.5, 14.6), (343, 90.5, 12)]):
        o = tree(f'betula{q}', H, (.9+.05*H, .9+.05*H, H*.31), .69, .06+.003*H, 700, .28, 2700, .15, [152, 154, 52, 53][q], [birch, L[3 if q % 2 else 1]], clumps=13, trunk_in=.55, lean=.03, straight=1.); add_tree_wind(o, .55, .07, q*1.7); C.objects.link(o)
        x = ref_to_world(px, 600, d)[0]; o.location = (x, d, float(ground_z(np.array([x]), np.array([d]))[0])-.1)
    # arbustos proximos: direita atras da mureta e canto esquerdo
    for q, (x, y, H, r) in enumerate([(2.75, 8.4, 2.15, .95), (3.6, 7.9, 2.5, 1.1), (2.0, 9.6, 1.65, .8), (3.9, 11., 3.1, 1.2), (-4.35, 10.6, 2.1, .8)]):
        gz = float(ground_z(np.array([x]), np.array([y]))[0])
        o = tree(f'prox{q}', H, (r, r, H*.42), .56, .03, 1300, .085, 15000, .062, 70+q, [bark, L[[1, 0, 1, 2, 1][q]]], clumps=13, stems=5, spread=.42); add_tree_wind(o, .10, .02, q*1.3); C.objects.link(o); o.location = (x, y, gz)
    # samambaias e ervas do primeiro plano
    F = collection('SRC_ervas', hide=True); fm = leaf_material('samambaia', (.03, .075, .012), (.14, .25, .04), dry_amt=.04)
    for q in range(3): F.objects.link(fern(f'fern{q}', 9, .62, q, fm))
    for q in range(3): F.objects.link(weed(f'erva{q}', 70, .55, .075, q, L[q % 2]))
    F.objects.link(grass_patch('tufo0', 60, .10, (.18, .55), .007, 1.0, 5, 90, gm[0])); F.objects.link(grass_patch('tufo1', 45, .08, (.12, .40), .006, 1.0, 5, 91, gm[2]))
    n = 150; x = np.concatenate([rng.uniform(1.6, 3.9, 95), rng.uniform(-3.4, 3.4, 55)]); y = np.concatenate([5.33-np.abs(rng.normal(0, .38, 95))-np.clip(rng.uniform(1.5, 3, 95)-1.6, 0, 1)*0, 5.36-np.abs(rng.normal(0, .05, 55))])
    i = np.concatenate([rng.choice([0, 1, 2, 3, 4, 5, 6, 7], 95), rng.choice([6, 7], 55)]); s = np.concatenate([rng.uniform(.4, .95, 95)*np.interp(x[:95], [.9, 1.8, 3], [.45, .8, 1.1]), rng.uniform(.25, .7, 55)])
    order = sorted(o.name for o in F.objects); remap = {o: k for k, o in enumerate(order)}; names = ['fern0', 'fern1', 'fern2', 'erva0', 'erva1', 'erva2', 'tufo0', 'tufo1']; i = np.array([remap[names[k]] for k in i])
    scatter('ervas', F, np.stack([x, y, np.full(n, -.01)], 1), rng.uniform(0, 6.3, n), s, C, wind=.03, gust=2.5, vel=.9, speed=.32, idx=variants(F, 3, i, n, np.random.default_rng(3), sway=.09, flutter=.14))

def falling_leaves(C, src):
    rng = np.random.default_rng(5); obs = list(src.objects)
    for q in range(8):
        o = bpy.data.objects.new(f'caindo{q}', obs[q % len(obs)].data); C.objects.link(o); y = rng.uniform(3.2, 9); x0 = rng.uniform(-.34, .34)*y-.5; z0 = rng.uniform(1.0, 3.6); ph = rng.uniform(0, 6.3, 3)
        for f in range(1, FRAMES+1, 6):
            s = f/FPS; o.location = (x0+.32*s+.16*math.sin(s*1.9+ph[0]), y+.1*math.sin(s*1.3+ph[1]), z0-.38*s+.05*math.sin(s*3.8+ph[0])); o.rotation_euler = (1.1*math.sin(s*1.9+ph[0]), .9*math.sin(s*1.5+ph[1]), ph[2]+s*.8)
            o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)

def build(dens=1.0):
    C = collection('AMBIENTE'); terrain(C); overlook(C); src = leaf_litter(C); ivy(C); fence(C); poles(C); scanned_foreground(C); vegetation(C, dens); falling_leaves(C, src); return C
