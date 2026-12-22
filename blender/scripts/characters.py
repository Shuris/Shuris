"""Dois sobreviventes originais (homem adulto e adolescente), de costas, apoiados na mureta.

Gera ../assets/characters.blend com a colecao CHARACTERS.

FONTE DO CORPO BASE: MakeHuman / MPFB2 (https://github.com/makehumancommunity/mpfb2),
pasta src/mpfb/data: 3dobjs/base.obj, targets/macrodetails/*.target.gz,
rigs/standard/{rig,weights}.default.json. Assets licenciados CC0 1.0 (ver LICENSE.ASSETS.md
do repositorio). Roupas, cabelo, mochilas, armas, materiais e animacao sao gerados aqui.

Uso: python characters.py [--cache DIR]   (cache das simulacoes de tecido, opcional)
"""
import bpy, bmesh, sys, os, json, gzip, math, time
import numpy as np
from mathutils import Matrix, Vector, Quaternion
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils import noise as mnoise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common

MH = os.environ.get('MPFB_DATA', '/home/user/makehumancommunity/mpfb2/src/mpfb/data')
CACHE = sys.argv[sys.argv.index('--cache')+1] if '--cache' in sys.argv else None
OUT = os.path.join(common.ROOT, 'assets', 'characters.blend')
PARA_Y0, PARA_Y1, PARA_Z = 5.35, 5.85, 1.0
T0 = time.time()
def log(*a): print('[%6.1fs]' % (time.time()-T0), *a, flush=True)

# ---------------------------------------------------------------- algebra
def norm(v): v = np.asarray(v, float); return v/max(np.linalg.norm(v), 1e-12)
def rot(axis, deg):
    a = norm(axis); t = math.radians(deg); K = np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
RX = lambda d: rot((1,0,0), d)
RY = lambda d: rot((0,1,0), d)
RZ = lambda d: rot((0,0,1), d)
def frame(d, h):
    d = norm(d); h = np.asarray(h, float); h = norm(h-d*np.dot(h, d)); return np.stack([d, h, np.cross(d, h)], 1)
def smooth(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def fbm(P, freq=1.0, octaves=3, seed=0.0):
    """ruido vetorizado barato: soma de senos com fases giradas (deterministico)"""
    rng = np.random.default_rng(int(seed*7919)+11); P = np.asarray(P, float); out = np.zeros(len(P)); amp = 1.0; tot = 0
    for o in range(octaves):
        for k in range(5):
            d = norm(rng.normal(size=3)); ph = rng.uniform(0, 6.283); w = rng.uniform(.7, 1.4)
            d2 = norm(rng.normal(size=3))
            out += amp*np.sin(P@d*freq*w*6.283+ph+1.7*np.sin(P@d2*freq*w*3.7+ph*2))
        tot += amp*5; amp *= .5; freq *= 2.03
    return out/tot*2.0

# ---------------------------------------------------------------- corpo base
class Base: pass
def load_base():
    b = Base(); V = []; F = []; G = []; g = ''
    for l in open(MH+'/3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '): F.append([int(x.split('/')[0])-1 for x in l.split()[1:]]); G.append(g)
    b.V = np.array(V); b.F = F; b.G = G
    b.bodyF = [f for f, g in zip(F, G) if g == 'body']; b.nbody = 13380
    rig = json.load(open(MH+'/rigs/standard/rig.default.json')); b.rig = rig.get('bones', rig)
    b.w = json.load(open(MH+'/rigs/standard/weights.default.json'))['weights']
    return b
def load_target(name):
    idx = []; d = []
    with gzip.open(MH+'/targets/macrodetails/'+name+'.target.gz', 'rt') as f:
        for l in f:
            if l[0] == '#' or not l.strip(): continue
            p = l.split(); idx.append(int(p[0])); d.append([float(x) for x in p[1:4]])
    return np.array(idx, int), np.array(d)

FACE = ('eye','jaw','levator','oculi','oris','orbicularis','risorius','special','temporalis','tongue')
def bonemap(n):
    if n.startswith(FACE): return 'head'
    if n.startswith('breast'): return 'spine02'
    if n.startswith('toe'): return 'toe.'+n[-1]
    if n.startswith('metacarpal'): return n
    return n

class Char: pass
def make_char(base, name, mix, height):
    """mix: {target: peso}. Devolve corpo em T/A-pose (metros, virado para +Y, pes em z=0)."""
    c = Char(); c.name = name; V = base.V.copy()
    for t, w in mix.items():
        i, d = load_target(t)
        if len(i): V[i] += w*d
    V = np.stack([-V[:,0], V[:,2], V[:,1]], 1)*.1
    lo, hi = V[:base.nbody,2].min(), V[:base.nbody,2].max(); s = height/(hi-lo)
    V = (V-[0,0,lo])*s; c.V = V; c.base = base; c.scale = s
    J = {}
    for g, f in zip(base.G, base.F):
        if g.startswith('joint-'): J.setdefault(g, set()).update(f)
    def pos(e):
        st = e['strategy']
        if st == 'CUBE': return V[list(J[e['cube_name']])].mean(0)
        if st == 'MEAN': return V[e['vertex_indices']].mean(0)
        if st == 'VERTEX': return V[e['vertex_index']]
        p = e['default_position']; return np.array([-p[0], -p[1], p[2]])*s
    c.head, c.tail, c.parent = {}, {}, {}
    names = []
    for n, b in base.rig.items():
        m = bonemap(n)
        if n == m: c.head[n] = pos(b['head']); c.tail[n] = pos(b['tail']); c.parent[n] = b['parent'] or None; names.append(n)
    for S in 'LR':
        n = 'toe.'+S; names.append(n)
        c.head[n] = np.mean([pos(base.rig['toe%d-1.%s' % (k, S)]['head']) for k in range(1,6)], 0)
        c.tail[n] = c.head[n]+[0, .05, 0]; c.parent[n] = 'foot.'+S
    order = []
    def add(n):
        if n in order: return
        if c.parent[n]: add(c.parent[n])
        order.append(n)
    for n in names: add(n)
    c.bones = order; ix = {n: i for i, n in enumerate(order)}; c.ix = ix
    W = np.zeros((base.nbody, len(order)))
    for n, l in base.w.items():
        k = ix[bonemap(n)]
        for vi, w in l:
            if vi < base.nbody: W[vi, k] += w
    s_ = W.sum(1, keepdims=True); W[s_[:,0] == 0, ix['head']] = 1; W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    c.W = W; c.B = V[:base.nbody]
    return c

# ---------------------------------------------------------------- pose (FK+IK em eixos do mundo)
def solve_pose(c, p):
    """p: parametros. Retorna D[bone] 4x4 (deformacao mundo->mundo a partir da A-pose)."""
    H, T = c.head, c.tail; D = {}; R = p['rot']
    def M(Rm, piv, new): m = np.eye(4); m[:3,:3] = Rm; m[:3,3] = np.asarray(new)-Rm@piv; return m
    app = lambda m, v: m[:3,:3]@v+m[:3,3]
    root_piv = (H['upperleg01.L']+H['upperleg01.R'])/2
    for n in c.bones:
        if n in D: continue
        par = c.parent[n]
        if par is None:
            D[n] = M(R.get(n, np.eye(3)), root_piv, p['root']); continue
        P = D[par]
        base_n, S = (n[:-2], n[-1]) if n[-2] == '.' else (n, '')
        if base_n in ('upperarm01', 'upperleg01'):
            arm = base_n == 'upperarm01'
            a, b_ = ('upperarm01','lowerarm01') if arm else ('upperleg01','lowerleg01')
            e = 'wrist' if arm else 'foot'
            A0, B0, C0 = H[a+'.'+S], H[b_+'.'+S], H[e+'.'+S]
            A1 = app(P, A0); C1 = np.asarray(p[('hand.' if arm else 'foot.')+S], float); pole = norm(p[('elbow.' if arm else 'knee.')+S])
            l1, l2 = np.linalg.norm(B0-A0), np.linalg.norm(C0-B0); d = C1-A1; L = np.linalg.norm(d)
            if L > (l1+l2)*.9995:
                if p.get('warn'): log('  IK fora de alcance', c.name, n, round(L-(l1+l2), 3))
                C1 = A1+d/L*(l1+l2)*.9995; d = C1-A1; L = np.linalg.norm(d)
            dn = d/L; ca = (l1*l1+L*L-l2*l2)/(2*l1*L); pp = norm(pole-dn*np.dot(pole, dn))
            B1 = A1+dn*l1*ca+pp*l1*math.sqrt(max(0, 1-ca*ca))
            u0, l0 = B0-A0, C0-B0; bend = np.array([0,-1.,0]) if arm else np.array([0,1.,0])  # cotovelo p/ tras, joelho p/ frente
            h0 = np.cross(norm(C0-A0), bend); h1 = np.cross(dn, pp)
            Ru = frame(B1-A1, h1)@frame(u0, h0).T; Rl = frame(C1-B1, h1)@frame(l0, h0).T
            Du, Dl = M(Ru, A0, A1), M(Rl, B0, B1)
            if arm:
                k = p['handrot.'+S]    # (dir dos dedos, normal das costas da mao)
                kn = (H['finger2-1.'+S]+H['finger5-1.'+S])/2-C0
                bk = np.cross(H['finger2-1.'+S]-C0, H['finger5-1.'+S]-C0)*(1 if S == 'R' else -1)
                bk = bk if bk[2] > 0 else -bk
                Rh = frame(k[0], k[1])@frame(kn, bk).T
                # torcao parcial do antebraco
                rel = Rl.T@Rh; q = Matrix(rel.tolist()).to_quaternion(); ax = norm(l0)
                tw = 2*math.atan2(q.x*ax[0]+q.y*ax[1]+q.z*ax[2], q.w); tw = (tw+math.pi)%(2*math.pi)-math.pi
                if p.get('warn'): log('  torcao punho', c.name, S, round(math.degrees(tw)))
                D['upperarm01.'+S] = Du; D['upperarm02.'+S] = Du
                D['lowerarm01.'+S] = M(Rl@rot(ax, math.degrees(tw)*.3), B0, B1)
                D['lowerarm02.'+S] = M(Rl@rot(ax, math.degrees(tw)*.7), B0, B1)
                D['wrist.'+S] = M(Rh, C0, C1)
            else:
                D['upperleg01.'+S] = Du; D['upperleg02.'+S] = Du; D['lowerleg01.'+S] = Dl; D['lowerleg02.'+S] = Dl
                D['foot.'+S] = M(p['footrot.'+S], C0, C1)
            continue
        Rl = R.get(n, np.eye(3))
        D[n] = P@M(Rl, H[n], H[n])
    return D
def lbs(c, D, V=None, W=None):
    V = c.B if V is None else V; W = c.W if W is None else W
    Ms = np.stack([D[n] for n in c.bones]); A = np.einsum('vb,bij->vij', W, Ms)
    return np.einsum('vij,vj->vi', A[:,:3,:3], V)+A[:,:3,3]
def interp_pose(c, D, t):
    """interpola da A-pose (t=0) ate D (t=1) por rotacoes locais"""
    O = {}
    for n in c.bones:
        par = c.parent[n]; h = c.head[n]
        if par is None:
            q = Matrix(D[n][:3,:3].tolist()).to_quaternion(); r = np.array(Quaternion().slerp(q, t).to_matrix())
            p1 = D[n][:3,:3]@h+D[n][:3,3]; p = h*(1-t)+p1*t+0; m = np.eye(4); m[:3,:3] = r; m[:3,3] = p-r@h; O[n] = m; continue
        L = np.linalg.inv(D[par])@D[n]; q = Matrix(L[:3,:3].tolist()).to_quaternion()
        r = np.array(Quaternion().slerp(q, t).to_matrix()); p = h*(1-t)+(L[:3,:3]@h+L[:3,3])*t
        m = np.eye(4); m[:3,:3] = r; m[:3,3] = p-r@h; O[n] = O[par]@m
    return O

# ---------------------------------------------------------------- mistura dos personagens
def mix_for(race, gender, ages, muscle, weight, extra=()):
    m = {}
    def add(k, w):
        if w > 1e-4: m[k] = m.get(k, 0)+w
    for age, wa in ages:
        for r, wr in race: add('%s-%s-%s' % (r, gender, age), wa*wr)
        for mu, wm in muscle:
            for we, ww in weight:
                add('universal-%s-%s-%s-%s' % (gender, age, mu, we), wa*wm*ww)
                for fold, suf, w in extra: add('%s/%s-%s-%s-%s-%s' % (fold, gender, age, mu, we, suf), wa*wm*ww*w)
    return m

def man_pose(c, f=None):
    s = lambda per, ph=0: 0 if f is None else math.sin(2*math.pi*(f/per+ph))
    key = lambda pts: 0 if f is None else keyed(pts, f)
    br = s(96); sway = key([(1,0),(60,.35),(130,1),(200,.7),(240,.55)]); 
    yaw = key([(1,-9),(45,-5),(110,4),(175,9),(240,14)])
    R = {}
    R['root'] = RY(-3.0+.8*sway)@RX(-21)@RZ(4)
    R['spine05'] = RY(3)@RX(-1); R['spine04'] = RY(1.5)@RX(3); R['spine03'] = RX(3)@RZ(-1.5)
    R['spine02'] = RX(1.5+.55*br)@RZ(-1.5); R['spine01'] = RX(-2-.25*br)@RZ(-1)
    R['neck01'] = RX(5)@RZ(-yaw*.2); R['neck02'] = RX(5)@RZ(-yaw*.2); R['neck03'] = RX(2)@RZ(-yaw*.2)
    R['head'] = RY(4+.8*s(150,.2))@RX(3+.8*s(130))@RZ(-6-yaw*.5)
    R['clavicle.L'] = RY(5+.6*br); R['clavicle.R'] = RY(-9-.6*br)
    p = dict(rot=R)
    p['root'] = np.array([-.865+.012*sway, 4.965+.004*sway, 0])+[0,0,c.pelvis_z-.022-.003*sway]
    p['hand.L'] = [-1.20, 5.415, PARA_Z+.045]; p['elbow.L'] = [-1, -.35, -.1]
    p['hand.R'] = [-.675, 5.445, PARA_Z+.045]; p['elbow.R'] = [.9, -.5, .1]
    p['handrot.L'] = (norm([.22, 1, -.13]), norm([-.1, .12, 1])); p['handrot.R'] = (norm([-.45, 1, -.13]), norm([.12, .12, 1]))
    az = c.head['foot.L'][2]+.025
    p['foot.L'] = [-1.03, 4.98, az+.004]; p['knee.L'] = [-.22, 1, 0]; p['footrot.L'] = RZ(14)
    p['foot.R'] = [-.77, 4.86, az]; p['knee.R'] = [.12, 1, 0]; p['footrot.R'] = RZ(-9)
    fingers(R, 'L', (-13,7,8), 4); fingers(R, 'R', (-14,9,9), -2)
    return p
def girl_pose(c, f=None):
    s = lambda per, ph=0: 0 if f is None else math.sin(2*math.pi*(f/per+ph))
    key = lambda pts: 0 if f is None else keyed(pts, f)
    br = s(80, .3); sway = key([(1,0),(70,.5),(118,.2),(165,1),(240,.8)])
    yaw = key([(1,6),(55,11),(112,13),(142,-25),(174,-23),(208,8),(240,17)])      # + = direita (girafas), - = olha p/ o homem
    tilt = key([(1,0),(112,0),(145,-7),(175,-6),(208,1),(240,2)]); arm = key([(1,0),(118,0),(145,1),(240,.85)])
    R = {}
    R['root'] = RY(5-1.6*sway)@RX(-19)@RZ(-5)
    R['spine05'] = RY(-5+1.2*sway); R['spine04'] = RY(-3)@RX(-3); R['spine03'] = RX(-4)@RZ(2)
    R['spine02'] = RX(-3+.6*br)@RZ(1-yaw*.03); R['spine01'] = RX(-2-.25*br)@RZ(-yaw*.05)
    for n in ('neck01','neck02','neck03'): R[n] = RY(tilt*.12)@RX(5.5)@RZ(-yaw*.18)
    R['head'] = RY(-3+tilt*.55)@RX(2+1.0*s(140))@RZ(-6-yaw*.45)
    R['clavicle.L'] = RY(7+.6*br); R['clavicle.R'] = RY(-5-.6*br-2*arm)
    p = dict(rot=R)
    p['root'] = np.array([-.315-.014*sway, 5.065, 0])+[0,0,c.pelvis_z-.014-.003*sway]
    p['hand.L'] = [-.315, 5.465, PARA_Z+.055]; p['elbow.L'] = [-1, -.1, -.25]
    p['hand.R'] = np.array([-.29, 5.535, PARA_Z+.058])+np.array([.075, .02, .0])*arm+[0,0,.028*math.sin(math.pi*np.clip(arm,0,1))]; p['elbow.R'] = [1, -.1, -.25]
    p['handrot.L'] = (norm([1, .22, -.08]), norm([.05, .1, 1])); p['handrot.R'] = (norm([-1, .3+.35*arm, -.08]), norm([-.05, .1, 1]))
    az = c.head['foot.L'][2]+.024
    p['foot.L'] = [-.40, 5.02, az]; p['knee.L'] = [-.12, 1, 0]; p['footrot.L'] = RZ(8)
    p['foot.R'] = [-.215, 4.88, az+.052]; p['knee.R'] = [.10, 1, 0]; p['footrot.R'] = RZ(-14)@RX(-24); R['toe.R'] = RX(24)
    fingers(R, 'L', (9,18,14), 1); fingers(R, 'R', (13,24,18), 1)
    return p
def keyed(pts, f):
    if f <= pts[0][0]: return pts[0][1]
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if f <= b: t = (f-a)/(b-a); t = t*t*(3-2*t); return x+(y-x)*t
    return pts[-1][1]
def fingers(R, S, curl, spread):
    # flexao dos dedos em torno do eixo X do mundo na A-pose (aprox.); sinal corrigido em finger_axis
    R.setdefault('_f', {})[S] = (curl, spread)
def finish_fingers(c, p):
    f = p['rot'].pop('_f', {})
    for S, (curl, spread) in f.items():
        H = c.head; w = H['wrist.'+S]
        ax = norm(H['finger5-1.'+S]-H['finger2-1.'+S])
        d = norm(H['finger3-2.'+S]-H['finger3-1.'+S]); down = np.cross(ax, d); sg = 1 if down[2] < 0 else -1
        for k in (2,3,4,5):
            for j, a in enumerate(curl):
                e = np.array([0,1.,-.4,.3,.9])[k-1]*spread if j == 0 else 0
                p['rot']['finger%d-%d.%s' % (k, j+1, S)] = rot(ax, sg*a*(1+.12*(k-3)))@rot(np.cross(ax, d), e)
        p['rot']['finger1-1.'+S] = rot(ax, sg*(-22 if c.name == 'Man' else 3)); p['rot']['finger1-2.'+S] = rot(ax, sg*4)
    return p

def build_bodies():
    base = load_base()
    man = make_char(base, 'Man', mix_for([('caucasian',1)], 'male', [('young',.62),('old',.38)], [('averagemuscle',.62),('maxmuscle',.38)], [('averageweight',.85),('maxweight',.15)]), 1.80)
    girl = make_char(base, 'Girl', mix_for([('caucasian',1)], 'female', [('child',.62),('young',.38)], [('averagemuscle',.8),('minmuscle',.2)], [('averageweight',.75),('minweight',.25)]), 1.555)
    for c, fn in ((man, man_pose), (girl, girl_pose)):
        c.pelvis_z = (c.head['upperleg01.L'][2]+c.head['upperleg01.R'][2])/2+.025
        c.posefn = fn; p = finish_fingers(c, fn(c)); p['warn'] = True; c.D = solve_pose(c, p); c.P = lbs(c, c.D)
        log(c.name, 'ombro', *[np.round((c.D['upperarm01.'+S]@np.append(c.head['upperarm01.'+S],1))[:3],2) for S in 'LR'],
            'cotovelo', *[np.round((c.D['lowerarm01.'+S]@np.append(c.head['lowerarm01.'+S],1))[:3],2) for S in 'LR'])
    return man, girl

# ---------------------------------------------------------------- utilitarios blender
def coll(name, parent=None):
    k = bpy.data.collections.get(name)
    if not k: k = bpy.data.collections.new(name); (parent or bpy.context.scene.collection).children.link(k)
    return k
def mesh_obj(name, V, F, col, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V).tolist(), [], [list(map(int, f)) for f in F]); me.update()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o
def get_co(me, attr='position'):
    a = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1,3).astype(float)
def tmp_coll(): return coll('_TMP')
def mat4(m): return Matrix(np.asarray(m).tolist())
def evaluated(o):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg); return me
def me_faces(me): return [tuple(p.vertices) for p in me.polygons]
def groups_to_W(o, me, bones):
    W = np.zeros((len(me.vertices), len(bones))); ix = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}
    for v in me.vertices:
        for g in v.groups:
            if g.group in ix: W[v.index, ix[g.group]] += g.weight
    return W/np.maximum(W.sum(1, keepdims=True), 1e-9)
def set_groups(o, W, bones):
    for k, n in enumerate(bones):
        i = np.nonzero(W[:,k] > .004)[0]
        if len(i) == 0: continue
        g = o.vertex_groups.new(name=n)
        for v in i: g.add([int(v)], float(W[v,k]), 'REPLACE')
def set_group(o, name, w):
    g = o.vertex_groups.new(name=name)
    for v in np.nonzero(np.asarray(w) > 0)[0]: g.add([int(v)], float(w[v]), 'REPLACE')
    return g
def drop(o):
    d = o.data; bpy.data.objects.remove(o)
    if d and d.users == 0:
        (bpy.data.meshes if isinstance(d, bpy.types.Mesh) else bpy.data.armatures).remove(d)
def adjacency(n, F):
    E = set()
    for f in F:
        for a, b in zip(f, tuple(f[1:])+(f[0],)): E.add((min(a,b), max(a,b)))
    return np.array(sorted(E))
def laplace(V, E, it, fac=.5, mask=None):
    V = V.copy(); n = len(V); deg = np.bincount(E.ravel(), minlength=n)[:,None].clip(1)
    m = np.ones((n,1)) if mask is None else np.asarray(mask, float).reshape(-1,1)
    for _ in range(it):
        S = np.zeros_like(V); np.add.at(S, E[:,0], V[E[:,1]]); np.add.at(S, E[:,1], V[E[:,0]]); V += (S/deg-V)*fac*m
    return V
def vnormals(V, F):
    N = np.zeros_like(V); 
    for k in sorted({len(f) for f in F}):
        f = np.array([g for g in F if len(g) == k]); a = V[f[:,0]]; nn = np.cross(V[f[:,1]]-a, V[f[:,2]]-a)
        if k > 3: nn = nn+np.cross(V[f[:,2]]-a, V[f[:,3]]-a)
        for j in range(k): np.add.at(N, f[:,j], nn)
    return N/np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def submesh(F, keepface, n):
    F2 = [f for f, k in zip(F, keepface) if k]; used = np.unique(np.concatenate([np.array(f) for f in F2])); m = -np.ones(n, int); m[used] = np.arange(len(used))
    return used, [tuple(m[list(f)]) for f in F2]
def boundary(F):
    cnt = {}
    for f in F:
        for a, b in zip(f, tuple(f[1:])+(f[0],)): k = (min(a,b), max(a,b)); cnt[k] = cnt.get(k, 0)+1
    return np.array([k for k, v in cnt.items() if v == 1])

def make_armature(c, name, D, col):
    """armature cuja pose de repouso e' a pose D (matrizes de deformacao)"""
    a = bpy.data.armatures.new(name); o = bpy.data.objects.new(name, a); col.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    c_rest = {}
    for n in c.bones:
        e = a.edit_bones.new(n); h = (D[n]@np.append(c.head[n],1))[:3]; t = (D[n]@np.append(c.tail[n],1))[:3]
        if np.linalg.norm(t-h) < .004: t = h+[0,0,.02]
        e.head = h; e.tail = t; e.use_connect = False
        if c.parent[n]: e.parent = a.edit_bones[c.parent[n]]
    bpy.ops.object.mode_set(mode='OBJECT')
    rest = {b.name: b.matrix_local.copy() for b in a.bones}
    return o, rest
def key_pose(c, arm, rest, D, f, bones=None):
    """D: deformacao relativa ao repouso da armature"""
    pose = {n: mat4(D[n])@rest[n] for n in c.bones}
    for n in (bones or c.bones):
        par = c.parent[n]; pb = arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'
        b = (rest[par].inverted()@rest[n]).inverted()@(pose[par].inverted()@pose[n]) if par else rest[n].inverted()@pose[n]
        l, q, _ = b.decompose()
        old = getattr(c, '_lastq', {}).get((arm.name, n))
        if old and old.dot(q) < 0: q = -q
        c.__dict__.setdefault('_lastq', {})[(arm.name, n)] = q.copy()
        pb.location = l; pb.rotation_quaternion = q
        pb.keyframe_insert('location', frame=f); pb.keyframe_insert('rotation_quaternion', frame=f)

# ---------------------------------------------------------------- calcados
def remesh(V, F, voxel, smooth_it):
    o = mesh_obj('_rm', V, F, tmp_coll()); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth_it; s.factor = .5
    me = evaluated(o); V2 = get_co(me); F2 = me_faces(me); drop(o); bpy.data.meshes.remove(me); return V2, F2
def hull2d(P):
    P = sorted(map(tuple, P)); 
    def half(P):
        h = []
        for p in P:
            while len(h) > 1 and (h[-1][0]-h[-2][0])*(p[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(p[0]-h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h
    return np.array(half(P)[:-1]+half(P[::-1])[:-1])
def footwear(c, S, kind):
    """devolve lista de (nome, V, F, material) na A-pose"""
    V = c.B; ft = c.W[:, [c.ix['foot.'+S], c.ix['toe.'+S]]].sum(1); ax = c.head['foot.'+S]; k = c.scale*10/10
    top = ax[2]+(.115 if kind == 'boot' else .012)
    side = np.sign(ax[0]); keepv = (V[:,2] < top) & (V[:,0]*side > 0) & (np.abs(V[:,0]-ax[0]) < .2)
    used, F = submesh(c.base.bodyF, [all(keepv[list(f)]) for f in c.base.bodyF], len(V))
    P = V[used]; N = vnormals(P, F); E = adjacency(len(P), F)
    P = P+N*(.009 if kind == 'boot' else .006); P[:,2] = np.maximum(P[:,2], -.002)
    # bico arredondado: sobe volume dos dedos
    ytoe = P[:,1].max(); yh = P[:,1].min(); L = ytoe-yh; t = (P[:,1]-yh)/L
    P[:,2] += np.where(P[:,2] > .012, .016*smooth(.72,.95,t), 0)
    if kind == 'boot':    # cano folgado
        ang = smooth(.09, .2, P[:,2]); P[:,:2] = ax[:2]+[0,-.012]+(P[:,:2]-ax[:2]-[0,-.012])*(1+.16*ang[:,None])
    b = boundary(F); 
    # tampa
    loop = [b[0][0], b[0][1]]; nb = {}
    for a, d in b: nb.setdefault(a, []).append(d); nb.setdefault(d, []).append(a)
    while True:
        n = [q for q in nb[loop[-1]] if q != loop[-2]]
        if not n or n[0] == loop[0]: break
        loop.append(n[0])
    ctr = len(P); P = np.vstack([P, P[loop].mean(0)]); F = F+[(loop[i], loop[(i+1)%len(loop)], ctr) for i in range(len(loop))]
    U, UF = remesh(P, F, .0055, 9)
    U[:,2] = np.maximum(U[:,2], .001)
    # vincos do couro
    N = vnormals(U, UF); t = (U[:,1]-yh)/L; crease = np.exp(-((t-.68)/.05)**2)*np.sin((U[:,1]+.3*U[:,2])*900)*.0012
    if kind == 'boot': crease += np.exp(-((U[:,2]-.115)/.03)**2)*np.sin(U[:,2]*620+4*fbm(U,8,2,3))*.0016
    U = U+N*(crease+.0012*fbm(U, 22, 2, 5))[:,None]
    # sola: casco da pegada
    low = U[U[:,2] < .045][:,:2]; h = hull2d(low); m = h.mean(0)
    d = np.linalg.norm(np.roll(h, -1, 0)-h, axis=1); s = np.concatenate([[0], np.cumsum(d)]); q = np.linspace(0, s[-1], 97)[:-1]; hc = np.vstack([h, h[:1]])
    O = np.stack([np.interp(q, s, hc[:,0]), np.interp(q, s, hc[:,1])], 1)
    # cintura da sola (lado interno afina)
    ty = (O[:,1]-O[:,1].min())/(np.ptp(O[:,1])); inner = -side*(O[:,0]-m[0]) > 0
    O[:,0] += np.where(inner, side*.012*np.exp(-((ty-.42)/.16)**2), 0)
    th = .024
    prof = [(-.006,-th),(.001,-th+.002),(.003,-th+.008),(.0005,-th+.012),(.0035,-.006),(.003,.004),(-.004,.009)] if kind == 'boot' else [(-.008,-th),(.000,-th+.003),(.004,-th+.012),(.0045,.0),(.002,.010),(-.004,.013)]
    SV = []; nO = norm2(O-m)
    for off, z in prof:
        r = O+nO*off; zz = np.full(len(O), z)
        if kind == 'boot' and z < -th+.004: zz = zz+.010*smooth(.34,.36,ty)*(1-smooth(.44,.62,ty))*1.0
        if kind == 'boot': r = r+nO*(.0014*np.sign(np.sin(q*2*math.pi/.013)))[:,None]*(z < -.004)
        zz = zz+.010*smooth(.8,1,ty)*(z < 0)
        SV.append(np.column_stack([r, zz]))
    n = len(O); SF = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(len(prof)-1) for j in range(n)]; SV = np.vstack(SV)
    SF += [tuple(range(n))[::-1], tuple(range((len(prof)-1)*n, len(prof)*n))]
    parts = [('upper', U, UF), ('sole', SV, SF)]
    if kind == 'boot':    # gola acolchoada e puxador
        pass   # gola e puxador ficam sob a barra da calca
    else:
        yb = U[:,1].min(); pts = [[ax[0], yb+.003, .012],[ax[0], yb-.003, .035],[ax[0], yb+.002, .06],[ax[0], yb+.008, top-.004]]
        pass
    return parts
def norm2(a): return a/np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12)
def tube_ring(U, z, ax, r, n=40, k=8):
    s = U[np.abs(U[:,2]-z) < .01]; c0 = s[:,:2].mean(0); a = np.arctan2(s[:,1]-c0[1], s[:,0]-c0[0]); R = np.linalg.norm(s[:,:2]-c0, axis=1)
    th = np.linspace(-math.pi, math.pi, n, endpoint=False); rr = np.array([R[np.argsort(np.abs((a-t+math.pi)%(2*math.pi)-math.pi))[:6]].max() for t in th]); rr = (rr+np.roll(rr,1)+np.roll(rr,-1))/3
    return tube(np.column_stack([c0[0]+rr*np.cos(th), c0[1]+rr*np.sin(th), np.full(n, z)]), r, k, closed=True)
def tube(P, r, k=8, closed=False, cap=True):
    P = np.asarray(P, float); n = len(P); r = np.broadcast_to(r, (n,)); T = np.gradient(P, axis=0)
    if closed: T = np.roll(P,-1,0)-np.roll(P,1,0)
    T = norm2(T); u = np.cross(T[0], [0,0,1.]); u = norm(u if np.linalg.norm(u) > .1 else np.cross(T[0], [1.,0,0])); V = []
    for i in range(n):
        u = norm(u-T[i]*np.dot(u, T[i])); w = np.cross(T[i], u)
        for j in range(k): a = 2*math.pi*j/k; V.append(P[i]+r[i]*(u*math.cos(a)+w*math.sin(a)))
    F = [(i*k+j, i*k+(j+1)%k, ((i+1)%n)*k+(j+1)%k, ((i+1)%n)*k+j) for i in range(n if closed else n-1) for j in range(k)]
    if cap and not closed: F += [tuple(range(k))[::-1], tuple(range((n-1)*k, n*k))]
    return np.array(V), F
def catmull(P, n):
    P = np.asarray(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []; m = len(P)-1
    for t in np.linspace(0, m, n):
        i = min(int(t), m-1); u = t-i; a, b, c, d = Q[i:i+4]; out.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3))
    return np.array(out)
def ribbon(P, w, th, up, n=None, round_=True):
    """fita com espessura; up = normal da face (3,) ou por ponto (n,3) - P ja amostrado se up por ponto"""
    P = np.asarray(P, float); up = np.asarray(up, float)
    if up.ndim == 1: P = catmull(P, n or 6*len(P)); up = np.tile(up, (len(P),1))
    n = len(P); w = np.broadcast_to(w, (n,)); T = norm2(np.gradient(P, axis=0)); up = norm2(up-T*(up*T).sum(1,keepdims=True)); s = np.cross(T, up)
    sec = [(-.5,-.5),(-.5,.1),(-.44,.5),(0,.55),(.44,.5),(.5,.1),(.5,-.5)]
    V = np.stack([P+s*(a*w)[:,None]+up*b*th for a, b in sec], 1).reshape(-1,3); k = len(sec)
    F = [(i*k+j, (i+1)*k+j, (i+1)*k+(j+1)%k, i*k+(j+1)%k) for i in range(n-1) for j in range(k)]
    F += [tuple(range(k)), tuple(range((n-1)*k, n*k))[::-1]]
    return V, F

# ---------------------------------------------------------------- roupas: molde + simulacao
def arm_t(c, V, S):
    """coordenada ao longo do braco: 0 ombro, 1 cotovelo, 2 punho"""
    a, b, d = c.head['upperarm01.'+S], c.head['lowerarm01.'+S], c.head['wrist.'+S]
    t1 = ((V-a)@(b-a))/((b-a)@(b-a)); t2 = ((V-b)@(d-b))/((d-b)@(d-b)); return np.where(t2 > 0, 1+t2, np.minimum(t1, 1))
def arm_w(c, S): return c.W[:, [c.ix[n] for n in c.bones if n[-1] == S and n.startswith(('upperarm','lowerarm','wrist','finger','metacarpal','shoulder'))]].sum(1)
def cut_garment(c, name, keepv, offset, sm=6, sub=1, grow=None, planes=(), body=None):
    """recorta um molde da malha do corpo; planes: (ponto, normal p/ fora, mascara por osso) corta a barra reta"""
    body = c.B if body is None else body
    used, F = submesh(c.base.bodyF, [all(keepv[list(f)]) for f in c.base.bodyF], len(c.B))
    P = body[used].copy(); W = c.W[used]
    o = mesh_obj(name, P, F, tmp_coll()); set_groups(o, W, c.bones); bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.verify()
    names = {g.index: g.name for g in o.vertex_groups}
    for co, no, fn in planes:
        vs = {v for v in bm.verts if fn({names[k]: w for k, w in v[dl].items()})}
        geo = list(vs)+[e for e in bm.edges if all(v in vs for v in e.verts)]+[f for f in bm.faces if all(v in vs for v in f.verts)]
        bmesh.ops.bisect_plane(bm, geom=geo, dist=.002, plane_co=Vector(co), plane_no=Vector(no), clear_outer=False)
        kill = [f for f in bm.faces if any(v in vs for v in f.verts) and (f.calc_center_median()-Vector(co)).dot(Vector(no)) > 0]
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data); bm.free(); me = o.data; P = get_co(me); F = me_faces(me); W = groups_to_W(o, me, c.bones); drop(o)
    E = adjacency(len(P), F)
    b = np.unique(boundary(F)); mk = np.ones(len(P)); mk[b] = .15
    P0 = P.copy(); P = laplace(P, E, sm, .5, mk); N = vnormals(P, F); N = norm2(laplace(N, E, 4))
    off = offset(P0) if callable(offset) else offset
    P = P+N*(np.broadcast_to(off, (len(P),))[:,None]+np.maximum(0, ((P0-P)*N).sum(1))[:,None])
    if grow: P = grow(P)
    o = mesh_obj(name, P, F, tmp_coll()); set_groups(o, W, c.bones)
    if sub:
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = sub; m.boundary_smooth = 'PRESERVE_CORNERS'
        me = evaluated(o); V2 = get_co(me); F2 = me_faces(me); W2 = groups_to_W(o, me, c.bones); drop(o); bpy.data.meshes.remove(me)
    else: V2, F2, W2 = P, F, W; drop(o)
    return V2, F2, W2
def iso_remesh(V, F, W, L, it=7):
    """remalha em triangulos de aresta ~L (divide, colapsa, gira, relaxa e reprojeta), preservando as bordas; W vem por vizinho mais proximo"""
    T0_ = bvh(V, F); bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]
    for f in F:
        f = tuple(dict.fromkeys(f))
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for k in range(it):
        for _ in range(3):
            e = [e for e in bm.edges if e.calc_length() > L*4/3]
            if not e: break
            bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        # colapsa arestas curtas independentes (sem compartilhar vizinhanca)
        for _ in range(4):
            used = set(); pick = []
            for e in sorted((e for e in bm.edges if e.calc_length() < L*.72), key=lambda e: e.calc_length()):
                a, b = e.verts; ring = {x for v in (a, b) for q in v.link_edges for x in q.verts}
                if ring & used or (a.is_boundary and b.is_boundary) != e.is_boundary: continue
                if len({q.other_vert(a) for q in a.link_edges} & {q.other_vert(b) for q in b.link_edges}) != (1 if e.is_boundary else 2): continue
                used |= ring; pick.append((e, a.co.copy() if a.is_boundary and not b.is_boundary else b.co.copy() if b.is_boundary and not a.is_boundary else (a.co+b.co)/2))
            if not pick: break
            tm = {}
            for e, co in pick: a, b = e.verts; a.co = co; b.co = co; tm[b] = a
            bmesh.ops.weld_verts(bm, targetmap=tm)
        bmesh.ops.beautify_fill(bm, faces=bm.faces[:], edges=[e for e in bm.edges if not e.is_boundary], method='ANGLE')
        for _ in range(3):   # relaxa no plano tangente
            new = {}
            for v in bm.verts:
                if v.is_boundary: nb = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                else: nb = [e.other_vert(v).co for e in v.link_edges]
                if not nb: continue
                d = sum(nb, Vector())/len(nb)-v.co
                if not v.is_boundary: v.normal_update(); d -= v.normal*d.dot(v.normal)
                new[v] = v.co+d*(.6 if not v.is_boundary else .3)
            for v, co in new.items(): v.co = co if v.is_boundary else T0_.find_nearest(co)[0]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.verts.index_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    P = np.array([v.co for v in bm.verts]); F2 = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    if (vnormals(P, F2)*np.array([T0_.find_nearest(Vector(p))[1] for p in P])).sum() < 0: F2 = [f[::-1] for f in F2]
    return P, F2, nearest_W(kdtree(V), W, P, 3)
def hulled_body(c):
    """corpo colisor com quadril convexo (tecido real faz ponte, nao marca o corpo)"""
    V = c.B.copy(); N = vnormals(V, c.base.bodyF); zh = c.head['upperleg01.L'][2]; arms = arm_w(c,'L')+arm_w(c,'R')
    P = V[arms < .3]
    for i in np.nonzero((arms < .3) & (V[:,2] > zh-.17) & (V[:,2] < zh+.2))[0]:
        x, y, z = V[i]; f = float(smooth(zh-.17, zh-.09, z)*smooth(zh+.2, zh+.12, z))
        S = P[np.abs(P[:,2]-z) < .012][:,:2]; h = hull2d(S); q = np.vstack([h, h[:1]]); ys = []
        for a, b in zip(q, q[1:]):
            if (a[0]-x)*(b[0]-x) <= 0 and abs(a[0]-b[0]) > 1e-9: ys.append(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))
        if len(ys) < 2: continue
        back, front = min(ys), max(ys); mid = (back+front)/2
        if N[i,1] < -.05 and y < mid: V[i,1] += (back-y)*f
        elif N[i,1] > .05 and y > mid: V[i,1] += (front-y)*f*.8
    E = adjacency(len(V), c.base.bodyF); m = (np.abs(V-c.B).max(1) > 1e-6)
    return laplace(V, E, 3, .5, m)
def simulate(c, name, V, F, W, colliders, pin, preset, frames=62, pose_frames=26, para=True, selfcol=True):
    """simula o tecido enquanto o corpo vai da A-pose a pose final; devolve vertices finais no mundo"""
    key = None
    if CACHE:
        import hashlib
        h = hashlib.md5(); [h.update(np.round(np.asarray(x, float), 6).tobytes()) for x in [V, W, pin]+[x[0] for x in colliders]+[c.D[n] for n in c.bones if not n.startswith('finger')]]; h.update(repr((preset, frames, pose_frames, para, selfcol)).encode())
        key = os.path.join(CACHE, 'sim_%s_%s.npy' % (name, h.hexdigest()[:10]))
        if os.path.exists(key): return np.load(key)
    sc = bpy.context.scene; t = tmp_coll(); objs = []
    arm, rest = make_armature(c, '_simrig', {n: np.eye(4) for n in c.bones}, t)
    hp = (c.head['upperleg01.L']+c.head['upperleg01.R'])/2; Tr = (c.D['root']@np.append(hp, 1))[:3]-hp; Tr[2] = 0; TM = np.eye(4); TM[:3,3] = -Tr
    DL = {n: TM@c.D[n] for n in c.bones}      # quadro local: so rotacoes, sem o deslocamento ate a mureta
    for f in range(0, pose_frames+1, 2):
        u = f/pose_frames; key_pose(c, arm, rest, interp_pose(c, DL, u*u*(3-2*u)), 1+f)
    def rig(o, W): set_groups(o, W, c.bones); m = o.modifiers.new('a', 'ARMATURE'); m.object = arm; m.use_deform_preserve_volume = False
    for i, (cv, cf, cw) in enumerate(colliders):
        o = mesh_obj('_col%d' % i, cv, cf, t); objs.append(o); rig(o, cw)
        o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .0035; o.collision.thickness_inner = .012; o.collision.cloth_friction = 8; o.collision.damping = .6; o.collision.use_culling = True
    if para:
        x, y0, y1, z = -.6-Tr[0], PARA_Y0-Tr[1], PARA_Y1-Tr[1], PARA_Z; bv = [[x+sx*1.5, y, zz] for zz in (z-.5, z) for sx in (-1,1) for y in (y0, y1)]
        o = mesh_obj('_para', bv, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], t, False); objs.append(o)
        o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .003; o.collision.thickness_inner = .05; o.collision.cloth_friction = 12
        o.location.z = -.45; o.keyframe_insert('location', frame=pose_frames-6); o.location.z = 0; o.keyframe_insert('location', frame=pose_frames+8)
    o = mesh_obj('_cloth', V, F, t); objs.append(o); rig(o, W); set_group(o, 'pin', pin)
    m = o.modifiers.new('cl', 'CLOTH'); s = m.settings; cs = m.collision_settings
    s.quality = preset.get('quality', 6); s.mass = preset['mass']; s.tension_stiffness = s.compression_stiffness = preset['tension']; s.shear_stiffness = preset['shear']; s.bending_stiffness = preset['bend']
    s.tension_damping = s.compression_damping = 8; s.shear_damping = 5; s.bending_damping = preset.get('bdamp', .5); s.air_damping = preset.get('air', 2.5)
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = preset.get('shrink', -.05)
    if 'pressure' in preset: s.use_pressure = True; s.uniform_pressure_force = preset['pressure']
    cs.use_collision = True; cs.distance_min = .003; cs.collision_quality = 3; cs.use_self_collision = selfcol; cs.self_distance_min = .003; cs.self_friction = 5
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    sc.frame_start = 1; sc.frame_end = frames; t0 = time.time()
    for f in range(1, frames+1): sc.frame_set(f)
    me = evaluated(o); R = get_co(me)+Tr; bpy.data.meshes.remove(me)
    log('sim', name, len(V), 'verts', round(time.time()-t0, 1), 's; bbox', np.round(R.min(0),2), np.round(R.max(0),2))
    for x in objs+[arm]: drop(x)
    c.__dict__.pop('_lastq', None); sc.frame_set(1)
    if key: np.save(key, R)
    return R
CELL = dict(pants=.0085, shirt=.0085)   # aresta do molde (m): fina o bastante para a simulacao formar pregas de verdade
COTTON = dict(mass=.22, tension=18, shear=6, bend=.22, shrink=-.07, quality=6)
FLANNEL = dict(mass=.28, tension=20, shear=7, bend=.32, shrink=-.06, quality=6)
DENIM = dict(mass=.45, tension=40, shear=15, bend=12., shrink=-.03, quality=6)
TWILL = dict(mass=.35, tension=30, shear=10, bend=.8, shrink=-.05, quality=6)
def axis_frame(c, V, a, b):
    A, B = c.head[a], c.head[b]; t = ((V-A)@(B-A))/((B-A)@(B-A)); C = A+np.clip(t, -.3, 1.6)[:,None]*(B-A); return t, C
def make_pants(c, shoes, kind):
    c.Bc = hulled_body(c); V = c.B; zh = c.head['upperleg01.L'][2]; arms = arm_w(c,'L')+arm_w(c,'R')
    c.zw = zw = zh+(.115 if kind == 'jeans' else .075)
    keep = (V[:,2] < zw+.05) & (V[:,2] > .078) & (arms < .3)
    planes = [((0,0,zw), (0,-.08,1), lambda g: True)]
    if kind == 'jeans': off = lambda P: .007+.008*smooth(zh+.06, zh, P[:,2])+.010*smooth(zh+.02, zh-.18, P[:,2])+.004*smooth(.5,.3,P[:,2])
    else: off = lambda P: .010+.012*smooth(zh+.05, zh, P[:,2])+.022*smooth(zh+.02, zh-.16, P[:,2])+.006*smooth(.5,.3,P[:,2])
    r_hem, r_knee = (.069, .077) if kind == 'jeans' else (.060, .074)
    def grow(P):
        P = P.copy()
        for S in 'LR':
            i = np.nonzero(P[:,0]*np.sign(c.head['foot.'+S][0]) > 0)[0]; Q = P[i]; t, C = axis_frame(c, Q, 'lowerleg01.'+S, 'foot.'+S)
            low = t > -.15; d = Q-C; d[:,2] = 0; r = np.linalg.norm(d, axis=1).clip(1e-6); tt = np.clip(t, 0, 1)
            C2 = C+np.array([0,-.010,0])*smooth(.5,1,t)[:,None]; Rm = r_knee+(r_hem-r_knee)*tt
            m = smooth(-.15, .35, t); r2 = r*(1-m)+np.maximum(r*1.0, Rm)*m
            if kind != 'jeans': r2 = r*(1-m)+(Rm)*m
            fw = d[:,1]/r; q = C2+d/r[:,None]*r2[:,None]; q[:,2] = Q[:,2]
            zb = (.030 if kind == 'jeans' else .034)+.035*np.clip(fw+.25, 0, 1.2); zt = .42; z0 = Q[:,2].min()
            u = np.clip((zt-Q[:,2])/(zt-z0), 0, 1); q[:,2] = np.where(Q[:,2] < zt, zt+(zb-zt)*u, Q[:,2])
            Q[low] = q[low]; P[i] = Q
        return P
    P, F, W = cut_garment(c, 'pants', keep, off, 8, 1, grow, planes, c.Bc); P, F, W = iso_remesh(P, F, W, CELL['pants'])
    pin = smooth(zw-.05, zw-.02, P[:,2])
    cols = [(c.Bc, c.base.bodyF, c.W)]+shoes
    R = simulate(c, c.name+'_'+kind, P, F, W, cols, pin, DENIM if kind == 'jeans' else TWILL, para=False)
    return P, F, W, R
def make_shirt(c, kind):
    V = c.B; zh = c.head['upperleg01.L'][2]; tl, tr = arm_t(c, V, 'L'), arm_t(c, V, 'R'); al, ar = arm_w(c,'L'), arm_w(c,'R')
    neck = c.W[:, [c.ix[n] for n in ('neck01','neck02','neck03','head')]].sum(1)
    tmax = 1.30 if kind == 'work' else 1.90
    zb = c.zw-.045 if kind == 'work' else zh-.035
    armv = np.maximum(al, ar) > .5; t = np.where(al > ar, tl, tr)
    keep = np.where(armv, t < tmax+.14, (V[:,2] > zb-.05) & (neck < .55))
    isarm = lambda g: sum(w for n, w in g.items() if n.startswith(('upperarm','lowerarm','wrist','finger','metacarpal'))) > .5
    planes = [((0,0,zb), (0,0,-1), lambda g: not isarm(g))]
    for S in 'LR':
        a, b, d = c.head['upperarm01.'+S], c.head['lowerarm01.'+S], c.head['wrist.'+S]
        planes.append((b+(d-b)*(tmax-1), norm(d-b), lambda g, S=S: isarm(g) and sum(w for n, w in g.items() if n.endswith('.'+S)) > .5))
    arm_ = np.maximum(al, ar)
    def off(P):
        i = [KD(c).find(Vector(p))[1] for p in P]; a = arm_[i]; tt = t[i]; hip = smooth(zh+.30, zh, P[:,2])*(1-a)
        base = .014+.007*np.clip(tt,0,1)*a
        if kind == 'work': return base+.008*hip*(1-smooth(c.zw+.06, c.zw, P[:,2]))-.010*smooth(c.zw+.06, c.zw+.0, P[:,2])*(1-a)
        return base+.034*hip+.006*a
    P, F, W = cut_garment(c, 'shirt', keep, off, 10, 1, None, planes, c.Bc); P, F, W = iso_remesh(P, F, W, CELL['shirt'])
    pin = np.zeros(len(P)); i = [KD(c).find(Vector(p))[1] for p in P]; nk = neck[i]
    pin = smooth(.35, .55, nk)
    if kind == 'work': pin = np.maximum(pin, smooth(c.zw+.004, c.zw-.012, P[:,2])*(arm_[i] < .4))
    # colisor: corpo com quadris engrossados pela calca
    B = c.Bc+vnormals(c.Bc, c.base.bodyF)*((.010 if kind == 'work' else .017)*smooth(c.zw+.02, c.zw-.02, c.B[:,2])*(arm_ < .3))[:,None]
    if kind == 'work': B = c.Bc
    R = simulate(c, c.name+'_shirt', P, F, W, [(B, c.base.bodyF, c.W)], pin, COTTON if kind == 'work' else FLANNEL)
    return P, F, W, R
def KD(c):
    if not hasattr(c, '_kd'):
        k = KDTree(len(c.B)); [k.insert(Vector(v), i) for i, v in enumerate(c.B)]; k.balance(); c._kd = k
    return c._kd

# ---------------------------------------------------------------- equipamento (construido no quadro da A-pose: costas = -Y)
class Part:
    """malha + material; w: osso unico (str), matriz de pesos ou None"""
    def __init__(s, name, V, F, mat, w=None, attrs=None, rest=None, sub=0, rim=0): s.name=name; s.V=np.asarray(V,float); s.F=[tuple(map(int,f)) for f in F]; s.mat=mat; s.w=w; s.attrs=attrs or {}; s.rest=rest; s.sub=sub; s.rim=rim
def xf(V, R=np.eye(3), t=(0,0,0)): return np.asarray(V)@np.asarray(R).T+np.asarray(t)
def box_grid(n):
    """cubo [-1,1]^3 subdividido e soldado; devolve P, F"""
    nx, ny, nz = n; ids = {}; P = []; F = []
    def vid(i, j, k):
        q = (i, j, k)
        if q not in ids: ids[q] = len(P); P.append([2*i/nx-1, 2*j/ny-1, 2*k/nz-1])
        return ids[q]
    for i in range(nx):
        for k in range(nz): F.append([vid(i,0,k), vid(i+1,0,k), vid(i+1,0,k+1), vid(i,0,k+1)]); F.append([vid(i,ny,k), vid(i,ny,k+1), vid(i+1,ny,k+1), vid(i+1,ny,k)])
    for i in range(nx):
        for j in range(ny): F.append([vid(i,j,0), vid(i,j+1,0), vid(i+1,j+1,0), vid(i+1,j,0)]); F.append([vid(i,j,nz), vid(i+1,j,nz), vid(i+1,j+1,nz), vid(i,j+1,nz)])
    for j in range(ny):
        for k in range(nz): F.append([vid(0,j,k), vid(0,j,k+1), vid(0,j+1,k+1), vid(0,j+1,k)]); F.append([vid(nx,j,k), vid(nx,j+1,k), vid(nx,j+1,k+1), vid(nx,j,k+1)])
    return np.array(P), F
def bag(name, dims, n, R=.05, taper=0., pressure=2.0, shrink=-.05, straps=(), hstraps=(), strap_in=.010, sag=.006, seed=1, frames=26, top=None):
    """bolsa costurada: caixa de cantos redondos inflada por pressao; costuras presas -> franzido real. Frente (visivel) = -Y"""
    P, F = box_grid(n); hw, hd, hh = np.array(dims)/2; u, v, w = P[:,0], P[:,2], P[:,1]
    m = np.maximum(np.abs(u), np.abs(v)).clip(1e-6); q = np.stack([u/m*hw, v/m*hh], 1); a = np.abs(q)-[hw-R, hh-R]; cor = (a > 0).all(1)
    d = norm2(a)*R; q2 = np.where(cor[:,None], np.sign(q)*(np.array([hw-R, hh-R])+d), q); XZ = q2*m[:,None]
    V = np.stack([XZ[:,0], w*hd, XZ[:,1]], 1)
    f = np.clip((1-w)/2, 0, 1); V[:,0] *= 1-taper*f*.6; V[:,2] *= 1-taper*f*.35
    V[:,2] += sag*np.sin(V[:,0]*23+seed)*np.abs(v)+sag*.7*fbm(V, 3, 2, seed); V[:,0] += sag*fbm(V, 4, 2, seed+3); V[:,1] += .5*sag*fbm(V, 4, 2, seed+7)
    if top: V[:,2] += top(V)
    front = np.isclose(w, -1); back = np.isclose(w, 1); edge = np.isclose(m, 1)
    pin = np.where(back, 1., 0.); pin = np.where(edge & front, .75, pin); pin = np.where(edge & np.isclose(np.abs(v), 1) & np.isclose(v, -1), np.maximum(pin, .25), pin)
    V0 = V.copy()
    for sx in straps: k = front & (np.abs(V[:,0]-sx) < .6*2*hw/n[0]); pin[k] = np.maximum(pin[k], .9); V[k,1] += strap_in
    for sz in hstraps: k = front & (np.abs(V[:,2]-sz) < .6*2*hh/n[2]); pin[k] = np.maximum(pin[k], .9); V[k,1] += strap_in
    key = None
    if CACHE:
        import hashlib; key = os.path.join(CACHE, 'bag_%s_%s.npy' % (name, hashlib.md5(V.tobytes()+pin.tobytes()+repr((pressure, shrink, frames)).encode()).hexdigest()[:10]))
    if key and os.path.exists(key): Rv = np.load(key)
    else:
        o = mesh_obj('_bag', V, F, tmp_coll()); set_group(o, 'pin', pin); mm = o.modifiers.new('c', 'CLOTH'); s = mm.settings
        s.quality = 5; s.mass = .4; s.tension_stiffness = s.compression_stiffness = 25; s.shear_stiffness = 12; s.bending_stiffness = .8; s.air_damping = 4; s.vertex_group_mass = 'pin'; s.pin_stiffness = 40
        s.shrink_min = shrink; s.use_pressure = True; s.uniform_pressure_force = pressure; s.effector_weights.gravity = .35; mm.collision_settings.use_collision = False
        mm.point_cache.frame_start = 1; mm.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_end = max(frames, 2)
        for fr in range(1, frames+1): sc.frame_set(fr)
        me = evaluated(o); Rv = get_co(me); bpy.data.meshes.remove(me); drop(o); sc.frame_set(1)
        if key: np.save(key, Rv)
    B = Part(name, Rv, F, 'canvas'); B.rest = V0; B.uvw = P; B.n = n
    B.attrs['wear'] = .9*smooth(.80, 1., m)*front+.7*(edge & back); B.attrs['dirt'] = .45*smooth(-.2, -1., v)
    # caminhos das costuras (contorno frontal e traseiro)
    def loop(wv):
        i = np.nonzero(np.isclose(w, wv) & edge)[0]; ang = np.arctan2(v[i]/1, u[i]); return i[np.argsort(ang)]
    B.front_loop, B.back_loop = loop(-1), loop(1); return B
def bvh(V, F): return BVHTree.FromPolygons([Vector(v) for v in V], [list(f) for f in F])
def merged(parts):
    V = []; F = []; n = 0
    for p in parts: V.append(p.V); F += [tuple(i+n for i in f) for f in p.F]; n += len(p.V)
    return np.vstack(V), F
def cast(t, o, d, dist=1.0):
    h = t.ray_cast(Vector(o), Vector(d), dist); return (np.array(h[0]), np.array(h[1])) if h[0] is not None else (None, None)
def seam(V, idx, r=.0022, mat='trim', name='piping', out=None, sm=1):
    P = V[idx]
    for _ in range(sm): P = (P+np.roll(P,1,0)+np.roll(P,-1,0))/3
    if out is not None: P = P+out
    TV, TF = tube(P, r, 6, closed=True); return Part(name, TV, TF, mat)
def drape(tree, O, d, off, sm=6, back=.25):
    """projeta a polilinha O na superficie ao longo de d (vindo de fora); devolve pontos e normais suavizados"""
    d = np.asarray(d, float); D = np.tile(d, (len(O),1)) if d.ndim == 1 else d; P = np.full((len(O),3), np.nan); N = np.zeros((len(O),3))
    for i, (o, dd) in enumerate(zip(O, D)):
        p, n = cast(tree, o-dd*back, dd, back*3 or .4)
        if p is not None: P[i] = p; N[i] = n*(-np.sign(np.dot(n, dd)) or 1)
    ok = ~np.isnan(P[:,0]); k = np.arange(len(O))
    if ok.sum() < 2: raise RuntimeError('drape vazio')
    for a in range(3): P[:,a] = np.interp(k, k[ok], P[ok,a]); N[:,a] = np.interp(k, k[ok], N[ok,a])
    P = P+norm2(N)*off; Q = P.copy()
    for _ in range(sm): Q[1:-1] = (Q[:-2]+2*Q[1:-1]+Q[2:])/4; N[1:-1] = (N[:-2]+2*N[1:-1]+N[2:])/4
    # nao deixar a suavizacao entrar na superficie
    Q += norm2(N)*np.maximum(0, ((P-Q)*norm2(N)).sum(1))[:,None]*.8; return Q, norm2(N)
def buckle(p, along, nrm, w, h, r=.0022, mat='metal'):
    a = norm(along); n = norm(nrm); s = np.cross(a, n); pts = []; c = .22
    for sx, sy in ((1,1-c),(1-c,1),(-1+c,1),(-1,1-c),(-1,-1+c),(-1+c,-1),(1-c,-1),(1,-1+c)): pts.append(np.asarray(p)+s*sx*w/2+a*sy*h/2)
    V, F = tube(np.array(pts), r, 6, closed=True); V2, F2 = tube([np.asarray(p)+a*h/2, np.asarray(p)+n*r*1.2, np.asarray(p)-a*h/2], r*.8, 5)
    return Part('buckle', np.vstack([V, V2]), F+[tuple(i+len(V) for i in f) for f in F2], mat)
def strap_on(tree, O, d, w, th, mat, off=.001, n=40, name='strap', sm=6, wave=0.):
    O = catmull(O, n); P, N = drape(tree, O, d, off, sm)
    if wave: P = P+N*(wave*np.abs(np.sin(np.linspace(0, 9, n))))[:,None]
    V, F = ribbon(P, w, th, N); return Part(name, V, F, mat), P, N
def bedroll(L, r, strapx, seed=3):
    th = np.linspace(0, 2*math.pi*3.6, 150); rad = r*(.28+.72*th/th[-1])
    t = r*.085; out = np.stack([rad*np.cos(th), rad*np.sin(th)], 1); inn = np.stack([(rad-t)*np.cos(th), (rad-t)*np.sin(th)], 1)
    sec = np.vstack([out, inn[::-1]]); k = len(sec); xs = np.linspace(-L/2, L/2, 42); V = []
    for i, x in enumerate(xs):
        sq = sum(np.exp(-((x-s)/.017)**2) for s in strapx); e = abs(x)/(L/2); f = 1-.15*sq-.05*max(0, e-.9)*10
        ex = x+np.where(True, .006*np.sin(th.repeat(1)[np.minimum(np.arange(k), k-1-np.arange(k)).clip(0,149)]*1.3+seed)*(e > .97), 0)
        S = sec*f; V.append(np.stack([np.full(k, 0)+ex, S[:,0], S[:,1]], 1))
    V = np.vstack(V); n = norm2(V*[0,1,1]); V = V+n*(.0045*fbm(V*[1,1.6,1.6], 9, 3, seed)+.0025*fbm(V*[3,.8,.8], 14, 2, seed+1))[:,None]
    F = [(i*k+j, i*k+(j+1)%k, (i+1)*k+(j+1)%k, (i+1)*k+j) for i in range(len(xs)-1) for j in range(k)]
    F += [(j, k-1-j, k-2-j, j+1) for j in range(k//2-1)]+[((len(xs)-1)*k+j, (len(xs)-1)*k+j+1, (len(xs)-1)*k+k-2-j, (len(xs)-1)*k+k-1-j) for j in range(k//2-1)]
    return Part('bedroll', V, F, 'wool')
def lathe(P, r, k=12, sq=None):
    V, F = tube(P, r, k); return V, F
def loft_box(stations, k=14, e=.75):
    """stations: (centro, meia-largura, meia-altura) ao longo de z; superelipse"""
    V = []
    for c_, a, b in stations:
        t = np.linspace(0, 2*math.pi, k, endpoint=False); V.append(np.stack([c_[0]+a*np.sign(np.cos(t))*np.abs(np.cos(t))**e, c_[1]+b*np.sign(np.sin(t))*np.abs(np.sin(t))**e, np.full(k, c_[2])], 1))
    n = len(V); F = [(i*k+j, i*k+(j+1)%k, (i+1)*k+(j+1)%k, (i+1)*k+j) for i in range(n-1) for j in range(k)]+[tuple(range(k))[::-1], tuple(range((n-1)*k, n*k))]
    return np.vstack(V), F
def rifle():
    """rifle de caca de ferrolho generico. Eixo +Z = cano para cima; +Y = lado da telha superior (mira)"""
    ps = []; A = lambda n, VF, m: ps.append(Part(n, VF[0], VF[1], m))
    st = [((0,-.052,-.42),.019,.058),((0,-.050,-.41),.021,.064),((0,-.045,-.30),.021,.056),((0,-.034,-.20),.019,.042),((0,-.024,-.14),.017,.026),((0,-.021,-.09),.018,.023),((0,-.016,-.05),.022,.027),((0,-.013,.04),.023,.025),((0,-.012,.16),.022,.023),((0,-.010,.30),.019,.019),((0,-.008,.36),.015,.014),((0,-.008,.372),.008,.008)]
    st = [((np.interp(z, [s[0][2] for s in st], [s[0][0] for s in st]), np.interp(z, [s[0][2] for s in st], [s[0][1] for s in st]), z), np.interp(z, [s[0][2] for s in st], [s[1] for s in st]), np.interp(z, [s[0][2] for s in st], [s[2] for s in st])) for z in np.concatenate([[-.42,-.415], np.linspace(-.40,.35,34), [.36,.368,.372]])]
    A('stock', loft_box(st), 'wood'); A('butt', loft_box([((0,-.052,-.436),.018,.055),((0,-.052,-.432),.021,.063),((0,-.052,-.418),.021,.063)]), 'rubber')
    A('barrel', tube([[0,.008,-.02],[0,.008,.10],[0,.008,.14],[0,.008,.60],[0,.008,.605],[0,.008,.625]], [.0155,.0155,.0125,.0085,.0105,.0105], 14), 'gun')
    A('receiver', loft_box([((0,.008,-.10),.013,.012),((0,.008,-.09),.016,.017),((0,.008,.05),.016,.017),((0,.008,.055),.014,.015)], 14, .6), 'gun')
    A('scope', tube([[0,.055,-.12],[0,.055,-.085],[0,.055,-.07],[0,.055,-.01],[0,.055,-.01],[0,.055,.02],[0,.055,.02],[0,.055,.10],[0,.055,.13],[0,.055,.18]], [.020,.020,.0135,.0135,.018,.018,.0135,.0135,.024,.024], 16), 'gun')
    for z in (-.05,.07): A('ring', loft_box([((0,.036,z-.008),.012,.026),((0,.036,z+.008),.012,.026)], 12, .5), 'gun')
    A('turret', tube([[-.034,.055,.005],[0.034,.055,.005]], .009, 10), 'gun'); A('turret2', tube([[0,.055,.005],[0,.085,.005]], .009, 10), 'gun')
    A('bolt', tube([[.012,.010,-.075],[.034,.002,-.080],[.050,-.012,-.085]], .0042, 8), 'gun'); a, f = bm_sphere(.0095, (.054,-.015,-.086)); A('knob', (a, f), 'gun')
    A('guard', tube(catmull([[0,-.036,-.03],[0,-.068,-.045],[0,-.070,-.085],[0,-.040,-.11]], 14), .0028, 6), 'gun'); A('trig', tube(catmull([[0,-.036,-.06],[0,-.052,-.068],[0,-.060,-.060]], 6), .0022, 5), 'gun')
    A('mag', loft_box([((0,-.044,-.015),.012,.012),((0,-.044,.05),.012,.012)], 10, .5), 'gun'); A('sight', loft_box([((0,.020,.585),.002,.006),((0,.022,.597),.002,.006)], 8, .6), 'gun')
    # fita isolante na coronha
    A('tape', loft_box([((0,-.0365,-.225),.0215,.0485),((0,-.031,-.175),.0205,.036)], 14), 'tape')
    P = catmull([[0,-.10,-.33],[.022,-.105,-.20],[.03,-.085,0],[.022,-.060,.18],[0,-.026,.31]], 40); T = norm2(np.gradient(P, axis=0)); A('sling', ribbon(P, .028, .0025, np.cross(T, [1.,.0,0])), 'leather')
    return ps
def bm_sphere(r, c, u=12, v=8):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r); bm.verts.index_update(); V = np.array([x.co[:] for x in bm.verts])+np.array(c); F = [tuple(x.index for x in f.verts) for f in bm.faces]; bm.free(); return V, F
def bow():
    """arco recurvo de madeira com aljava de braco; eixo Z, corda do lado -X"""
    ps = []; z = np.linspace(-.66, .66, 73); a = np.abs(z)/.66
    x = .105-.17*a**2.1+.105*smooth(.80,1.0,a)*1.0; hw = np.interp(a, [0,.10,.17,.3,.8,1], [.014,.015,.021,.020,.014,.007]); hd = np.interp(a, [0,.10,.17,.3,.8,1], [.022,.021,.011,.0062,.0045,.004])
    ps.append(Part('limb', *loft_box([((x[i], 0, z[i]), hd[i], hw[i]) for i in range(len(z))], 10), 'wood2'))
    ps.append(Part('grip', *loft_box([((x[i], 0, z[i]), hd[i]+.0025, hw[i]+.0025) for i in range(len(z)) if a[i] < .085], 12), 'leather'))
    for s in (1,-1):
        for q in (.21,.9): k = np.argmin(np.abs(z-s*q*.66)); ps.append(Part('wrap', *loft_box([((x[j], 0, z[j]), hd[j]+.0012, hw[j]+.0012) for j in range(k-1, k+2)], 10), 'tape'))
    e = np.argmin(np.abs(a[:36]-.955)); ps.append(Part('string', *tube([[x[e]-.004,0,z[e]],[x[e]-.012,0,z[e]*.8],[x[e]-.012,0,0],[x[e]-.012,0,-z[e]*.8],[x[e]-.004,0,-z[e]]], .0016, 6), 'string'))
    # flechas presas ao arco
    for i in range(4):
        px, py = .135+.004*(i%2), -.030+.020*i; z0, z1 = -.40+.012*i, .34+.017*((i*2)%3)
        ps.append(Part('shaft', *tube([[px,py,z0],[px,py,z1]], .0031, 6), 'shaft')); ps.append(Part('nock', *tube([[px,py,z1],[px,py,z1+.012]], .0036, 6), 'fletchA'))
        for k in range(3):
            t = 2*math.pi*k/3+.4*i; d = np.array([math.cos(t), math.sin(t), 0]); s = np.cross(d, [0,0,1])*.0005; pr = [(.003,z1-.085),(.012,z1-.066),(.014,z1-.03),(.010,z1-.012),(.003,z1-.010)]
            V = [np.array([px,py,0])+d*r+np.array([0,0,zz])+s*q for q in (1,-1) for r, zz in pr]; ps.append(Part('fletch', V, [(0,1,2,3,4),(9,8,7,6,5)]+[(j,5+j,5+(j+1)%5,(j+1)%5) for j in range(5)], 'fletchA' if (i+k)%3 == 0 else 'fletchB'))
    ps.append(Part('hold', *loft_box([((.122,.0,z_-.0),.026,.046) for z_ in (.17,.19)], 12, .4), 'rubber')); ps.append(Part('hood', *loft_box([((.128,.0,z_),.022*f,.048*f) for z_, f in ((-.47,.6),(-.465,.9),(-.45,1),(-.37,1),(-.365,.95))], 14, .5), 'rubber'))
    return ps
def place(ps, R, t):
    for p in ps: p.V = xf(p.V, R, t)
    return ps
def patch(tree, ctr, d, up, w, h, th, mat, tip=0., bulge=0., n=(10,12), name='patch', flap=False):
    """bolso aplicado: grade projetada na superficie, com espessura"""
    d = norm(d); up = norm(np.asarray(up)-d*np.dot(up, d)); s = np.cross(d, up); nu, nv = n; O = []; pr = []
    for j in range(nv+1):
        for i in range(nu+1):
            a, b = 2*i/nu-1, 2*j/nv-1; zz = b*h/2-(tip*(1-abs(a)) if b < 0 else 0)*abs(b); ww = w*(1-.06*(1-b)/2); O.append(np.asarray(ctr)+s*a*ww/2+up*zz); pr.append((a, b))
    P, N = drape(tree, np.array(O), d, 0, 0); pr = np.array(pr); E = []
    for j in range(nv+1):
        for i in range(nu+1):
            k = j*(nu+1)+i
            if i < nu: E.append((k, k+1))
            if j < nv: E.append((k, k+nu+1))
    P = laplace(P, np.array(E), 2, .5); N = norm2(laplace(N, np.array(E), 6)); ed = np.maximum(np.abs(pr[:,0]), np.abs(pr[:,1])); pillow = (1-pr[:,0]**4)*(1-pr[:,1]**4)
    top = P+N*(th*np.where(ed > .999, .55, 1)+bulge*pillow)[:,None]; bot = P-N*.004; m = len(P); F = []
    for j in range(nv):
        for i in range(nu): a = j*(nu+1)+i; q = (a, a+1, a+nu+2, a+nu+1); F += [q, tuple(m+x for x in q[::-1])]
    rim = list(range(nu+1))+[(j+1)*(nu+1)-1 for j in range(1, nv+1)]+[nv*(nu+1)+i for i in range(nu-1, -1, -1)]+[j*(nu+1) for j in range(nv-1, 0, -1)]
    F += [(rim[i], m+rim[i], m+rim[(i+1)%len(rim)], rim[(i+1)%len(rim)]) for i in range(len(rim))]
    return Part(name, np.vstack([top, bot]), F, mat)
def man_pack(c, y0, ztop):
    """mochila grande de lona; y0 = plano das costas, ztop = altura do topo do saco"""
    ps = []; W, H, D = .33, .40, .17; cz = ztop-H/2; at = np.array([0, y0-D/2, cz])
    b = bag('main', (W,D,H), (22,11,26), .05, .12, 2.6, -.055, straps=(-.085,.085), seed=2, sag=.008); b.V += at; ps += [b, seam(b.V, b.front_loop, .0032, 'leather'), seam(b.V, b.back_loop, .003, 'leather')]
    p = bag('front', (.225,.062,.215), (18,5,17), .03, .06, 1.6, -.06, hstraps=(.055,), seed=5, sag=.006); p.V += [0, y0-D-.026, cz-.062]; ps += [p, seam(p.V, p.front_loop, .0028, 'leather')]
    for s in (-1, 1):
        q = bag('side%d' % s, (.115,.058,.20), (9,5,16), .025, .1, 1.5, -.06, seed=8+s, sag=.007); q.V = xf(q.V, RZ(90*s)@RY(3*s), [s*(W/2+.018), y0-D/2+.01, cz-.075]); ps += [q, seam(q.V, q.front_loop, .0026, 'leather')]
        t = bvh(q.V, q.F); f = patch(t, [s*(W/2+.05), y0-D/2+.01, cz-.005], [-s,0,0], [0,0,1], .108, .072, .004, 'canvas2', .012, .002, (8,6), 'sflap'); ps.append(f)
    # tampa
    lid = bag('lid', (W+.035,D+.065,.075), (22,14,6), .03, 0, 1.8, -.035, seed=11, sag=.006, top=lambda V: -.10*np.clip(-V[:,1]-.055, 0, 1)**1.0-.25*V[:,0]**2)
    lid.V = xf(lid.V, RX(6), [0, y0-D/2-.012, ztop+.022]); lid.mat = 'canvas2'; ps.append(lid)
    for wv in (-1, 1):   # costura contornando a tampa na horizontal
        P_, u = lid.V, lid.uvw; k = np.nonzero(np.isclose(np.maximum(np.abs(u[:,0]), np.abs(u[:,1])), 1) & np.isclose(u[:,2], wv))[0]; k = k[np.argsort(np.arctan2(u[k,1], u[k,0]))]; ps.append(seam(P_, k, .0028, 'leather'))
    MV, MF = merged([x for x in ps if x.name in ('main','front','lid')]); T = bvh(MV, MF)
    for s in (-1, 1):    # tiras verticais com fivela
        x = s*.085; st, P, N = strap_on(T, [[x, 0, ztop+.045-(i/8)*.40] for i in range(9)], [0,1,0], .026, .003, 'leather', .0015, 60, 'vstrap', 5); ps.append(st)
        i = 26; ps.append(buckle(P[i]+N[i]*.004, P[i+1]-P[i-1], N[i], .036, .028)); e = 33
        V, F = ribbon(np.array([P[j]+N[j]*(.004+.0005*(j-20)) for j in range(20, e+8)]), .022, .0025, N[20:e+8]); ps.append(Part('tongue', V, F, 'leather'))
        ps.append(Part('keeper', *ribbon(np.array([P[36]+N[36]*.006+[dx,0,0] for dx in np.linspace(-.018,.018,7)]), .009, .003, np.tile(N[36],(7,1))), 'leather'))
    hs, P, N = strap_on(T, [[x_, 0, cz-.008] for x_ in np.linspace(-.115,.115,7)], [0,1,0], .02, .003, 'leather', .001, 30, 'pstrap', 3); ps.append(hs); ps.append(buckle(P[15]+N[15]*.004, P[16]-P[14], N[15], .028, .022))
    # alca de mao
    ps.append(Part('handle', *ribbon([[-.05,y0-.012,ztop+.045],[-.045,y0-.014,ztop+.075],[0,y0-.016,ztop+.088],[.045,y0-.014,ztop+.075],[.05,y0-.012,ztop+.045]], .022, .005, [0,-1,.2], 30), 'leather'))
    # cobertor enrolado embaixo
    br = bedroll(.42, .056, (-.11,.11)); br.V = xf(br.V, RX(65)@RY(2), [0.008, y0-D/2-.012, cz-H/2-.060]); ps.append(br); T2 = bvh(br.V, br.F); ctr = np.array([0, y0-D/2-.012, cz-H/2-.060])
    for sx in (-.11, .11):
        O = []; d = []
        for a in np.linspace(0, 2*math.pi, 33)[:-1]: q = np.array([0, math.cos(a), math.sin(a)]); O.append(ctr+[sx,0,0]+q*.10); d.append(-q)
        P, N = drape(T2, np.array(O), np.array(d), .0015, 4); P = np.vstack([P, P[:2]]); N = np.vstack([N, N[:2]]); ps.append(Part('rstrap', *ribbon(P, .022, .0028, N), 'leather')); j = 18; ps.append(buckle(P[j]+N[j]*.004, P[j+1]-P[j-1], N[j], .031, .024))
        ps.append(Part('hang', *ribbon([[sx, y0-D/2-.03, cz-H/2+.02],[sx, y0-D/2-.035, cz-H/2-.01]], .022, .003, [0,-1,0], 8), 'leather'))
    # caneca de metal pendurada
    cup = np.array([-.150, y0-D-.030, cz-.10]); V, F = tube([cup+[0,0,-.075],cup+[0,0,-.072],cup+[0,0,-.03],cup+[0,0,0],cup+[0,0,.0],cup+[0,0,-.06]], [.034,.037,.038,.040,.037,.034], 20); ps.append(Part('cup', V, F, 'metal'))
    ps.append(Part('cuph', *tube(catmull([cup+[-.037,-.006,-.012],cup+[-.062,-.012,-.02],cup+[-.060,-.012,-.05],cup+[-.036,-.006,-.06]], 14), .0032, 6), 'metal')); ps.append(Part('cord', *tube(catmull([cup+[-.055,-.012,-.018],cup+[-.03,0,.02],cup+[.012,.012,.07]], 10), .002, 5), 'string'))
    # armas
    rf = place(rifle(), RY(9)@RZ(200)@RX(-2), [-.235, y0-D+.020, cz-.035]); ps += rf
    bw = place(bow(), RY(-8)@RZ(-62), [.215, y0-D+.03, cz+.02]); ps += bw
    for (x0, x1, z, yy) in ((-.250,-.130,cz+.105,-D-.028),(-.285,-.130,cz-.115,-D-.040),(.15,.268,cz+.12,-D-.050),(.14,.282,cz-.11,-D-.050)):   # tiras que prendem as armas
        ps.append(Part('gstrap', *ribbon(catmull([[x0, y0-D+.06, z],[x0-.004 if x0 < 0 else x0, y0+yy, z],[(x0+x1)/2, y0+yy-.022, z+.004],[x1 if x0 < 0 else x1+.004, y0+yy, z],[x1, y0-D+.06, z]], 26), .02, .003, np.stack([np.sin(np.linspace(-1.5,1.5,26)), -np.cos(np.linspace(-1.5,1.5,26)), np.zeros(26)], 1)), 'webbing'))
    for q in ps: q.w = 'spine02'
    return ps, dict(top=[(s*.075, y0-.01, ztop-.01) for s in (-1,1)], bot=[(s*.15, y0-.02, cz-H/2+.045) for s in (-1,1)])
def girl_pack(c, y0, ztop):
    ps = []; W, H, D = .262, .36, .125; cz = ztop-H/2
    b = bag('gmain', (W,D,H), (20,9,26), .085, .10, 2.4, -.05, seed=21, sag=.005); b.mat = 'nylon'; b.V += [0, y0-D/2, cz]; ps += [b, seam(b.V, b.front_loop, .0028, 'nylontrim'), seam(b.V, b.back_loop, .003, 'nylontrim')]
    p = bag('gfront', (.205,.05,.175), (17,5,15), .035, .08, 1.6, -.05, seed=23, sag=.005); p.mat = 'nylon2'; p.V += [0, y0-D-.022, cz-.075]; ps += [p, seam(p.V, p.front_loop, .0026, 'nylontrim')]
    MV, MF = merged(ps[:1]+[p]); T = bvh(MV, MF)
    # ziper principal em arco e ziper do bolso
    a = np.linspace(math.pi*1.02, -.02*math.pi, 40); hw, hh = W/2-.030, H/2-.032
    O = np.array([[math.copysign(abs(math.cos(t))**.62, math.cos(t))*hw, 0, cz+.02+abs(math.sin(t))**.62*(hh-.02)] for t in a]); O = np.vstack([[[-hw,0,cz-.05]], O, [[hw,0,cz-.05]]])
    for path, pull in ((O, 27), (np.array([[x, 0, cz-.018-.35*x*x] for x in np.linspace(-.08,.08,20)]), 15)):
        P, N = drape(T, path, [0,1,0], .0004, 3); V, F = ribbon(P, .013, .0015, N); ps.append(Part('ziptape', V, F, 'zip')); V, F = tube(P+N*.0016, .0016, 5); ps.append(Part('zipteeth', V, F, 'metal'))
        q, n = P[pull], N[pull]; ps.append(Part('pull', *loft_box([((0,0,-.030),.0035,.0012),((0,0,0),.0045,.0018)], 8), 'metal')); ps[-1].V += q+n*.004; ps.append(Part('pullcord', *tube(catmull([q+n*.004+[0,0,-.028],q+n*.006+[.003,0,-.045],q+n*.004+[-.001,0,-.060]], 8), .0024, 6), 'cordO'))
    # tira de carga e etiqueta
    st, P, N = strap_on(T, [[x_, 0, cz+.045] for x_ in np.linspace(-W/2+.012, W/2-.012, 7)], [0,1,0], .019, .002, 'webbing', .0008, 30, 'web', 4); ps.append(st)
    # bottons originais: cor lisa, lua, listra
    pins = [(-.058,.016,.0145,'pinY'),(-.022,.004,.011,'pinR'),(.055,.012,.013,'pinW'),(.062,-.028,.010,'pinB')]
    for x, dz, r, m in pins:
        z = cz-.075+dz; pt, n = cast(T, [x, -1, z], [0,1,0], 2); n = norm(n) if n[1] < 0 else -norm(n); u = norm(np.cross(n, [0,0,1])); v = np.cross(n, u); t = np.linspace(0, 2*math.pi, 18, endpoint=False); V = []
        for rr, h in ((1,-.001),(1,.0016),(.86,.0034),(.45,.0044)): V += [pt+n*h+(u*math.cos(k)+v*math.sin(k))*r*rr for k in t]
        F = [(i*18+j, i*18+(j+1)%18, (i+1)*18+(j+1)%18, (i+1)*18+j) for i in range(3) for j in range(18)]+[tuple(range(54,72))]; ps.append(Part('pin', V, F, m))
        if m == 'pinY': ps.append(Part('pinmoon', [pt+n*.0050+u*math.cos(k)*r*.55*(1 if i == 0 else .7)+u*(0 if i == 0 else .0022)+v*math.sin(k)*r*.55*(1 if i == 0 else .85) for i in (0,1) for k in np.linspace(.6,5.7,14)], [(j,j+1,15+j,14+j) for j in range(13)], 'pinB'))
        if m == 'pinW': ps.append(Part('pinbar', [pt+n*.0050+u*a_*r*.7+v*b_*r*.18 for a_, b_ in ((-1,-1),(1,-1),(1,1),(-1,1))], [(0,1,2,3)], 'pinR'))
    # bolsos laterais de rede + garrafa
    for s in (-1, 1):
        q = bag('gside%d' % s, (.085,.040,.13), (8,4,11), .02, .1, 1.3, -.05, seed=30+s, sag=.005); q.mat = 'nylon2'; q.V = xf(q.V, RZ(90*s), [s*(W/2+.010), y0-D/2, cz-.095]); ps += [q, seam(q.V, q.front_loop, .0024, 'nylontrim')]
    bt = np.array([W/2+.024, y0-D/2, cz-.03]); ps.append(Part('bottle', *tube([bt+[0,0,z] for z in (-.12,-.118,.02,.036,.042,.042,.060,.062)], [.026,.031,.031,.022,.015,.018,.018,.014], 18), 'steel'))
    ps.append(Part('handle', *ribbon([[-.032,y0-.012,ztop-.012],[-.028,y0-.014,ztop+.022],[0,y0-.016,ztop+.032],[.028,y0-.014,ztop+.022],[.032,y0-.012,ztop-.012]], .018, .004, [0,-1,.2], 24), 'webbing'))
    # jaqueta/pano amarrado embaixo? -> pontas de tira soltas
    for q in ps: q.w = 'spine02'
    return ps, dict(top=[(s*.055, y0-.008, ztop-.03) for s in (-1,1)], bot=[(s*.115, y0-.02, cz-H/2+.05) for s in (-1,1)])

# ---------------------------------------------------------------- acabamento das roupas
def nearest_W(kd, W, V, k=4):
    O = np.zeros((len(V), W.shape[1]))
    for i, v in enumerate(V):
        for _, j, d in kd.find_n(Vector(v), k): O[i] += W[j]/(d+1e-4)
    return O/np.maximum(O.sum(1, keepdims=True), 1e-9)
def kdtree(V):
    k = KDTree(len(V)); [k.insert(Vector(v), i) for i, v in enumerate(V)]; k.balance(); return k
def cavity(V, F, it=2):
    E = adjacency(len(V), F); N = vnormals(V, F); L = laplace(V, E, 1, 1.); el = np.linalg.norm(V[E[:,0]]-V[E[:,1]], axis=1).mean()
    c = ((V-L)*N).sum(1)/el*6; c = laplace(np.column_stack([c]*3), E, it)[:,0]*(1+.12*(it-2)); return np.clip(c, -1, 1)
def refine(c, P, F, W, R, seed, amp=.0012, scale=1.0):
    """subdivide o resultado da simulacao, conserva coordenadas de repouso e pesos, soma rugas finas"""
    E = adjacency(len(R), F); b = np.unique(boundary(F)); mk = np.ones(len(R)); mk[b] = .4; R = laplace(R, E, 2, .45, mk)
    o = mesh_obj('_ref', R, F, tmp_coll()); a = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', P.astype(np.float32).ravel()); set_groups(o, W, c.bones)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; m.boundary_smooth = 'PRESERVE_CORNERS'; me = evaluated(o)
    V = get_co(me); F2 = me_faces(me); r = np.empty(len(V)*3, np.float32); me.attributes['rest'].data.foreach_get('vector', r); r = r.reshape(-1,3).astype(float); W2 = groups_to_W(o, me, c.bones); drop(o); bpy.data.meshes.remove(me)
    N = vnormals(V, F2); q = r*[1,1,2.1]
    w1 = fbm(q, 9*scale, 2, seed); w2 = fbm(q+.03*np.column_stack([w1]*3), 24*scale, 2, seed+1); g = smooth(-.3, .8, fbm(r, 3.2, 2, seed+2))
    V = V+N*(amp*(1.2*(1-np.abs(w1)*2)+.75*w2)*(.35+.65*g))[:,None]
    return V, F2, W2, r
def push_out(V, tree, d, mask):
    V = V.copy()
    for i in np.nonzero(mask)[0]:
        p, n, _, dst = tree.find_nearest(Vector(V[i]), .05)
        if p is None: continue
        p = np.array(p); n = np.array(n); h = (V[i]-p)@n
        if h < d: V[i] += n*(d-h)
    return V
def peel(V, F, W, r, n):
    """encurta a barra: remove n aneis de faces junto as bocas da calca"""
    for _ in range(n):
        b = np.unique(boundary(F)); b = set(b[r[b][:,2] < .35].tolist()); F = [f for f in F if not any(i in b for i in f)]
    u = np.unique(np.concatenate([np.array(f) for f in F])); m = -np.ones(len(V), int); m[u] = np.arange(len(u)); return V[u], [tuple(m[list(f)]) for f in F], W[u], r[u]
def ridge(x): return np.abs(np.sin(x))**.65*1.35-.85      # dobra: crista larga, vale estreito
def leg_folds(c, V, F, r, man, k=1.):
    """dobras de uso: atras do joelho, sob o quadril e barra empilhada sobre o calcado"""
    zk = c.head['lowerleg01.L'][2]; zh = c.head['upperleg01.L'][2]; D = np.zeros(len(V))
    for S, sd in (('L', 1.), ('R', 2.)):
        m = r[:,0]*np.sign(c.head['foot.'+S][0]) > 0; q = r[m]; t = np.clip((zh-q[:,2])/(zh-.06), 0, 1); x0 = c.head['upperleg01.'+S][0]*(1-t)+c.head['foot.'+S][0]*t; u = (q[:,0]-x0)/.08; bk = smooth(.03, -.05, q[:,1]-c.head['foot.'+S][1]-.0)
        n1 = fbm(q, 5, 2, 30+sd); n2 = fbm(q*[1,1,.6], 9, 2, 40+sd); d = np.zeros(len(q)); g = .55+.45*n2
        d += .0052*np.exp(-((q[:,2]-zk-.01)/.060)**2)*(.35+.65*bk)*ridge((q[:,2]+.022*u*u-.012*u*(1 if sd == 1 else -1))*math.pi/.030+1.5*n1)*g
        d += .0040*np.exp(-((q[:,2]-zh+.135)/.055)**2)*bk*ridge((q[:,2]-.032*np.abs(u))*math.pi/.034+1.6*n1+sd)*g
        d += .0062*smooth(.30, .10, q[:,2])*ridge((q[:,2]+.016*np.sin(3*u+sd)+.010*n1)*math.pi/.036+1.2*n1+sd)*(.5+.5*n2)
        d += .0026*smooth(zk-.05, .20, q[:,2])*ridge((q[:,0]*.9*(1 if sd == 1 else -1)+q[:,2]*.55)*math.pi/.05+2.*n1)*g; D[m] = d
    return V+vnormals(V, F)*(D*k)[:,None]
def shirt_folds(c, V, F, r, man, k=1.):
    zh = c.head['upperleg01.L'][2]; D = np.zeros(len(V)); n1 = fbm(r, 5, 2, 50); n2 = fbm(r, 8, 2, 51); al = [np.where(r[:,0]*np.sign(c.head['wrist.'+S][0]) > 0, 1, 0) for S in 'LR']; sh = abs(c.head['upperarm01.L'][0]); arm = smooth(sh-.01, sh+.04, np.abs(r[:,0]))
    for S, m in zip('LR', al):
        t = arm_t(c, r, S); a, b = c.head['upperarm01.'+S], c.head['wrist.'+S]; d = norm(b-a); e = np.cross(d, [0,1.,0]); w = (r-a)@e/.05
        D += m*arm*(.0048*np.exp(-((t-1.0)/.30)**2)*ridge((((r-a)@d)+.018*w)*math.pi/.030+1.5*n1)+.0030*smooth(.75,.15,t)*ridge((((r-a)@d)*.75+.040*w)*math.pi/.045+1.4*n1)+(0 if man else .004)*smooth(1.45,1.8,t)*ridge((((r-a)@d)+.006*w)*math.pi/.026+1.3*n1))*(.55+.45*n2)
    zw = c.zw+(.06 if man else .10); D += (1-arm)*.0042*np.exp(-((r[:,2]-zw)/(.07 if man else .10))**2)*ridge((r[:,2]*.75+.55*np.abs(r[:,0])*np.sign(r[:,1]+.001)*-1)*math.pi/.046+1.7*n1)*(.5+.5*n2)
    if not man: D += (1-arm)*.0045*smooth(zh+.10, zh-.03, r[:,2])*np.sin(np.arctan2(r[:,0], r[:,1])*11+2.*n1)
    return V+vnormals(V, F)*(D*k)[:,None]
def ordered_loops(F):
    b = boundary(F); nb = {}
    for a, d in b: nb.setdefault(a, []).append(d); nb.setdefault(d, []).append(a)
    out = []; seen = set()
    for s in nb:
        if s in seen: continue
        l = [s]; seen.add(s)
        while True:
            n = [q for q in nb[l[-1]] if q not in seen]
            if not n: break
            l.append(n[0]); seen.add(n[0])
        out.append(l)
    return out
def ring_from(V, loop, n, axis, sm=8):
    P = V[loop]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(P,-1,0)-P, axis=1))]); Pc = np.vstack([P, P[:1]]); q = np.linspace(0, s[-1], n+1)[:-1]
    R = np.stack([np.interp(q, s, Pc[:,k]) for k in range(3)], 1); r0 = np.linalg.norm(R-R.mean(0), axis=1).mean()
    for _ in range(sm): R = (np.roll(R,1,0)+2*R+np.roll(R,-1,0))/4
    C = R.mean(0); R = C+(R-C)*r0/np.linalg.norm(R-C, axis=1).mean(); ax = norm(axis); rad = R-C; rad = norm2(rad-ax*(rad@ax)[:,None])
    return R, rad, ax
def sweep_ring(R, rad, ax, prof, noise=0., seed=0):
    """prof: (axial, radial); fecha em volta do anel"""
    n = len(R); V = []
    for i, (a, r) in enumerate(prof): V.append(R+ax*a+rad*r)
    V = np.vstack(V); m = len(prof)
    if noise: V += np.tile(rad, (m,1))*(noise*fbm(V, 11, 3, seed))[:,None]+ax*(noise*.6*fbm(V, 7, 2, seed+5))[:,None]
    return V, [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m-1) for j in range(n)]
def plaid_uv(c, r, F):
    """uv em metros por canto: tronco (angulo*raio, z); mangas (angulo*raio, ao longo do braco)"""
    uv = []; ax = {}
    for S in 'LR': a, b = c.head['upperarm01.'+S], c.head['wrist.'+S]; d = norm(b-a); e1 = norm(np.cross(d, [0,1.,0])); ax[S] = (a, d, e1, np.cross(d, e1))
    sx = abs(c.head['upperarm01.L'][0])-.012
    for f in F:
        p = r[list(f)]; x = p[:,0].mean()
        if abs(x) > sx+.25*max(0, c.head['upperarm01.L'][2]-p[:,2].mean()) and p[:,2].mean() < c.head['upperarm01.L'][2]+.03:
            a, d, e1, e2 = ax['L' if x*c.head['upperarm01.L'][0] > 0 else 'R']; q = p-a; an = np.arctan2(q@e2, q@e1); an = an[0]+(an-an[0]+math.pi)%(2*math.pi)-math.pi; uv += list(zip(an*.055, q@d))
        else: an = np.arctan2(p[:,0], -p[:,1]+.03); an = an[0]+(an-an[0]+math.pi)%(2*math.pi)-math.pi; uv += list(zip(an*.135, p[:,2]+.12*0))
    return np.array(uv)
def inv(D): return np.linalg.inv(D)
def tr(D, V): return np.asarray(V)@D[:3,:3].T+D[:3,3]

def dress(c, who):
    """monta todas as pecas do personagem ja' na pose final (mundo). Retorna lista de Part com .W (matriz)"""
    man = who == 'man'; out = []; B = c.bones; ix = c.ix; Dt = c.D['spine02']; Dp = c.D['root']
    def add(p, W=None, bone=None, world=True):
        if bone: p.W = np.zeros((len(p.V), len(B))); p.W[:, ix[bone]] = 1; p.V = p.V if world else tr(c.D[bone], p.V)
        else: p.W = W
        out.append(p); return p
    # calcados
    shoes = []
    for S in 'LR':
        for n, V, F in footwear(c, S, 'boot' if man else 'sneaker'):
            W = nearest_W(KD(c), c.W, V, 6); W[:, [i for i, b in enumerate(B) if b not in ('foot.'+S, 'toe.'+S)]] = 0; W[W.sum(1) == 0, ix['foot.'+S]] = 1; W /= W.sum(1, keepdims=True)
            if n == 'upper': shoes.append((V, F, W))
            p = Part('shoe_'+n, lbs(c, c.D, V, W), F, {'upper': 'bootleather' if man else 'sneaker', 'sole': 'bootsole' if man else 'sneakersole', 'collar': 'bootleather' if man else 'sneakertrim', 'pull': 'leather' if man else 'sneakertrim'}[n], rest=V); add(p, W)
    # calca
    P, F, W, R = make_pants(c, shoes, 'jeans' if man else 'cargo'); PV, PF, PW, Pr = refine(c, P, F, W, R, 4 if man else 14, .0013); PV = leg_folds(c, PV, PF, Pr, man, .12 if man else .28)
    PV, PF, PW, Pr = peel(PV, PF, PW, Pr, 9 if man else 13)
    for p in [q for q in out if q.name in ('shoe_upper','shoe_sole')]: PV = push_out(PV, bvh(p.V, p.F), .0045, Pr[:,2] < .30)
    ptree = bvh(PV, PF); pkd = kdtree(PV)
    pants = add(Part('pants', PV, PF, 'denim' if man else 'cargo', rest=Pr, rim=.003), PW); pants.attrs['cav'] = cavity(PV, PF, 9); zh = c.head['upperleg01.L'][2]
    d = .55*smooth(.32, .03, Pr[:,2]); kn = c.head['lowerleg01.L'][2]; pants.attrs['dirt'] = d
    fade = .8*np.exp(-((Pr[:,2]-kn)/.10)**2)*smooth(-.02,.06,Pr[:,1])+.8*np.exp(-((Pr[:,2]-(zh-.05))/.09)**2)*smooth(0,-.09,Pr[:,1])+.35*np.exp(-((Pr[:,2]-(zh-.25))/.14)**2); pants.attrs['wear'] = fade
    def on_pants(p, world=True): return add(p, nearest_W(pkd, PW, p.V, 4))
    Rp = Dp[:3,:3]; fwd, up, right = Rp@[0,1.,0], Rp@[0,0,1.], Rp@[1.,0,0]; pw = lambda v: tr(Dp, v)
    def pseam(O, d, r=.0013, mat='stitch', n=50, sm=2):
        Q, N = drape(ptree, catmull(np.array(O), n), d, .0003, sm); V, F = tube(Q, r, 5); return on_pants(Part('seam', V, F, mat))
    cy = c.head['upperleg01.L'][1]
    for s in (-1, 1):
        ctr = pw([s*.082*(1 if man else .86), cy-.2, c.zw-(.115 if man else .105)]); w_, h_ = (.128,.140) if man else (.105,.115)
        ctr = tr(Dp, [s*.082*(1 if man else .86), cy-.12, c.zw-(.115 if man else .105)])
        on_pants(patch(ptree, ctr, fwd-right*s*.25, up+right*s*.06, w_, h_, .0022, 'denim' if man else 'cargo', .022 if man else 0, .003, name='pocket'))
        if not man: on_pants(patch(ptree, ctr+up*.045, fwd-right*s*.25, up, w_+.006, .036, .0052, 'cargo', .008, .002, (8,5), name='flap'))
        S = 'L' if s < 0 else 'R'
        # costura lateral externa seguindo o eixo da perna
        a, k_, f_ = [tr(c.D[b+S], c.head[b+S]) for b in ('upperleg01.','lowerleg01.','foot.')]; dr = -right*s
        pseam([pw([s*.15, cy-.01, c.zw-.03]), a+[0,-.01,-.08], (a+k_)/2+[0,-.012,0], k_+[0,-.012,0], (k_+f_)/2+[0,-.012,0], f_+[0,-.012,.05]], dr*.9+fwd*.35, .0013, 'stitch', 60)
    pseam([pw([0,cy-.12,c.zw-.015]), pw([.002,cy-.13,c.zw-.09]), pw([0,cy-.12,c.zw-.17])], fwd, .0014)
    for s in (-1,1): pseam([pw([0,cy-.12,c.zw-.058]), pw([s*.07,cy-.12,c.zw-.048]), pw([s*.13,cy-.10,c.zw-.036])], fwd, .0012, n=24)
    if not man:   # bolsos cargo nas coxas
        for S, s in (('L',-1),('R',1)):
            Du = c.D['upperleg02.'+S]; k_ = c.head['lowerleg01.'+S]; h_ = c.head['upperleg01.'+S]; m = h_*.42+k_*.58; dr = Du[:3,:3]@norm([-s,.42,0]); uu = Du[:3,:3]@norm(h_-k_); ctr = tr(Du, m)-dr*.10
            on_pants(patch(ptree, ctr, dr, uu, .125, .150, .004, 'cargo', 0, .011, (12,14), name='cargo')); on_pants(patch(ptree, ctr+uu*.062-dr*.0, dr, uu, .132, .048, .0165, 'cargo', .008, .004, (10,6), name='cargoflap'))
    for l in ordered_loops(PF):      # bainha dobrada
        if Pr[l][:,2].mean() < .4 and len(l) > 20:
            RG, rad, ax = ring_from(PV, l, 80, [0,0,1.], 2); V, F = sweep_ring(RG, rad, ax, [(.020,-.0005),(.0195,.0020),(.004,.0026),(-.001,.0022),(-.0015,-.0012)], .0008, 5); h_ = on_pants(Part('hem', V, F, 'denim' if man else 'cargo')); h_.attrs['dirt'] = np.full(len(V), .55); h_.attrs['wear'] = np.where((np.arange(len(V))//80 >= 2), .9, .3)
    sm_ = [p.V for p in out if p.name in ('seam','pocket','flap','cargo','cargoflap')]
    if sm_:
        kd = kdtree(np.vstack(sm_)); ds = np.array([kd.find(Vector(v))[2] for v in PV]); pk = .5+.5*np.sin(Pr@np.array([260.,140.,420.])+3*fbm(Pr, 22, 2, 71)); pants.attrs['wear'] = np.clip(pants.attrs['wear']+.95*np.exp(-(ds/.007)**2)*pk, 0, 1.2); PV = PV+vnormals(PV, PF)*(.0011*np.exp(-(ds/.013)**2)*(2*pk-1))[:,None]; pants.V = PV
    # cinto
    lp = max((l for l in ordered_loops(PF) if Pr[l][:,2].mean() > .6), key=len); RG, rad, ax = ring_from(PV, lp, 96, up, 10); ax = ax if ax@up > 0 else -ax
    if man:
        C = RG-ax*.020+rad*.006; C = np.vstack([C, C[:2]]); Nn = np.vstack([rad, rad[:2]]); on_pants(Part('belt', *ribbon(C, .040, .0042, Nn), 'belt'))
        for a_ in (-160, -118, -90, -62, -20): 
            j = np.argmin([abs((math.degrees(math.atan2(r_@fwd, r_@right))-a_+180) % 360-180) for r_ in rad]); q = RG[j]+rad[j]*.0095; on_pants(Part('loop', *ribbon([q+ax*.003-rad[j]*.004, q-ax*.002, q-ax*.036, q-ax*.046-rad[j]*.006], .013, .0022, rad[j], 12), 'denim'))
        # coldre na coxa direita
        Du = c.D['upperleg01.R']; o_ = tr(Dp, [.24, cy-.02, c.zw-.10]); h, n_ = cast(ptree, o_, -right, .5); side = norm(right-fwd*.25); A = np.stack([fwd, side, up], 1)   # x local= frente, y= fora, z= cima
        hol = [Part('holster', *loft_box([((-.012+.035*t*0-.018*t, .020+.002*math.sin(9*t), .055-.20*t), .043-.014*t, .0195-.0065*t) for t in np.linspace(0,1,14)], 18, .7), 'leather'),
               Part('hedge', *loft_box([((-.012,.020,.058),.0455,.0225),((-.012,.020,.050),.0455,.0225)], 18, .7), 'leather'),
               Part('grip', *loft_box([((-.040-.42*z_, .021, .075+z_), .020-.02*z_, .0125) for z_ in np.linspace(-.03,.062,8)]+[((-.069,.021,.140),.015,.010)], 14, .7), 'gripw'), Part('slide', *loft_box([((-.002,.021,.055),.026,.0115),((-.002,.021,.088),.024,.0110),((-.004,.021,.091),.020,.008)], 12, .5), 'gun'),
               Part('hstrap', *(tube(catmull([[-.050,.012,.02],[-.052,.034,.05],[-.030,.038,.082],[.008,.036,.075],[.022,.034,.05]], 16), .0045, 6)), 'leather'),
               Part('hang', *ribbon([[-.010,.012,.05],[-.008,.020,.085],[-.004,.014,.125]], .046, .004, [0,1,0], 12), 'leather')]
        for q in hol: q.V = h+q.V@A.T; add(q, bone='upperleg01.R')
        # tira da coxa
        t0 = tr(Du, c.head['upperleg01.R']*.72+c.head['lowerleg01.R']*.28); da = norm(tr(Du, c.head['lowerleg01.R'])-t0); e1 = norm(np.cross(da, [0,1.,0])); e2 = np.cross(da, e1); an = np.linspace(0, 2*math.pi, 49)[:-1]; dd = np.array([-(e1*math.cos(a)+e2*math.sin(a)) for a in an])
        sg = np.sign(c.head['foot.R'][0]); T0_ = bvh(PV, [f for f in PF if (Pr[list(f),0]*sg).min() > .004]); Q, N = drape(T0_, t0-dd*.15, dd, .008, 5, .0); Q = np.vstack([Q, Q[:2]]); N = np.vstack([N, N[:2]]); on_pants(Part('tstrap', *ribbon(Q, .024, .003, N), 'leather'))
    # camisa
    P, F, W, R = make_shirt(c, 'work' if man else 'over'); SV, SF, SW, Sr = refine(c, P, F, W, R, 6 if man else 16, .0015); SV = shirt_folds(c, SV, SF, Sr, man, .55)
    aw = SW[:, [i for i, b in enumerate(B) if b.startswith(('upperarm','lowerarm','wrist'))]].sum(1)
    if not man:   # nao deixar a barra atravessar a calca
        N = vnormals(SV, SF)
        for i in np.nonzero(Sr[:,2] < c.zw+.05)[0]:
            p, n, _, dst = ptree.find_nearest(Vector(SV[i])); p = np.array(p); n = np.array(n); h = (SV[i]-p)@n
            if h < .006: SV[i] += n*(.006-h)
    # mochila: plano das costas encostado na camisa
    L = tr(inv(Dt), SV); shz = c.head['upperarm01.L'][2]; ztop = shz+(.030 if man else .035); hP, wP = (.52,.17) if man else (.37,.13)
    zone = (np.abs(L[:,0]) < wP*.8) & (L[:,2] < ztop-.05) & (L[:,2] > ztop-hP) & (aw < .3); y0 = np.percentile(L[zone,1], 12)+.006; log(who, 'mochila y0', round(y0,3), 'ztop', round(ztop,3))
    m = smooth(wP+.03, wP-.005, np.abs(L[:,0]))*smooth(ztop+.03, ztop-.02, L[:,2])*smooth(ztop-hP-.03, ztop-hP+.02, L[:,2])*(aw < .5); L[:,1] = np.where(L[:,1] < y0+.004, L[:,1]*(1-m)+(y0+.004)*m, L[:,1])
    gear, an = (man_pack if man else girl_pack)(c, y0, ztop)
    # tiras do ombro sobre a camisa (quadro do tronco)
    tf = [f for f in SF if aw[list(f)].max() < .72]; BL = tr(inv(Dt), c.P); bw_ = arm_w(c,'L')+arm_w(c,'R'); bf = [f for f in c.base.bodyF if bw_[list(f)].max() < .3 and c.B[list(f)][:,2].max() < shz+.12]
    LV = np.vstack([L, BL]); T = bvh(LV, tf+[tuple(i+len(L) for i in f) for f in bf]); yc = y0+(.115 if man else .085); k = 1 if man else .80; straps = []
    for i, s in enumerate((-1,1)):
        t, b = an['top'][i], an['bot'][i]; O = []; D = []
        for th, x in ((150,.080),(125,.092),(100,.104),(78,.112),(50,.116),(22,.116),(0,.116)): v = np.array([0, math.cos(math.radians(th)), math.sin(math.radians(th))]); O.append(np.array([s*x*k, yc, shz-.10*k])+v*.235*k); D.append(-v)
        for az, dz in ((62,-.20),(38,-.255),(12,-.30),(-18,-.335),(-45,-.36)): v = np.array([s*math.cos(math.radians(az)), math.sin(math.radians(az)), 0]); O.append(np.array([0, yc, shz+dz*k])+v*.30*k); D.append(-v)
        O, D = catmull(O, 70), norm2(catmull(D, 70)); Q, N = drape(T, O, D, .0, 10, .0); Q = np.vstack([[t], Q[4:], [b]]); N = np.vstack([N[:1], N[4:], N[-1:]]); Q = catmull(Q, 90); N = norm2(catmull(N, 90)) if len(N) > 3 else N
        for _ in range(3): Q[1:-1] = (Q[:-2]+2*Q[1:-1]+Q[2:])/4
        u = np.linspace(0,1,90); w_ = (.024+(.062 if man else .050)*k*smooth(.0,.10,u)*smooth(.62,.50,u)); th_ = .005+.006*smooth(.02,.10,u)*smooth(.62,.50,u); straps.append((Q, N, w_, th_, u))
        # afunda a camisa sob a tira e levanta a borda
        kd = kdtree(Q); 
        for j in np.nonzero(aw < .75)[0]:
            q, a, dst = kd.find(Vector(L[j]))
            if dst < .07: hw = w_[a]/2; L[j] += N[a]*(-.0055*smooth(hw+.006, hw-.006, dst)+.0045*np.exp(-((dst-hw-.012)/.009)**2))
    SV = tr(Dt, L); skd = kdtree(SV); cav = cavity(SV, SF, 7)
    shirt = add(Part('shirt', SV, SF, 'shirt' if man else 'plaid', rest=Sr, rim=.002), SW); shirt.attrs['cav'] = cav; shirt.wind = smooth(.25, .0, np.abs(Sr[:,2]-(zh-.035)))*(0 if man else 1)*(aw < .3)*.9+.35*(aw > .3)*(.5 if man else .8)
    if not man: shirt.uv = plaid_uv(c, Sr, SF)
    shirt.attrs['dirt'] = .25*smooth(c.zw+.15, zh, Sr[:,2])*(aw < .3)+.3*smooth(1.1,1.9,np.where(aw > .5, np.maximum(arm_t(c,Sr,'L')*(Sr[:,0] < 0), arm_t(c,Sr,'R')*(Sr[:,0] > 0)), 0)); shirt.attrs['wear'] = .5*np.exp(-((Sr[:,2]-shz-.02)/.05)**2)
    on_shirt = lambda p: add(p, nearest_W(skd, SW, p.V, 4))
    for Q, N, w_, th_, u in straps:
        Qw = tr(Dt, Q); Nw = N@Dt[:3,:3].T; a = 50; V, F = ribbon(Qw[:a], w_[:a], .010, Nw[:a]); on_shirt(Part('sstrap', V, F, 'strappad' if man else 'nylon2')); V, F = ribbon(Qw[:a]+Nw[:a]*.0062, .022, .0022, Nw[:a]); on_shirt(Part('swebI', V, F, 'leather' if man else 'webbing'))
        V, F = ribbon(Qw[a-4:], .022, .003, Nw[a-4:]); p = on_shirt(Part('sweb', V, F, 'webbing')); e = smooth(.75,1,np.linspace(0,1,90-a+4)).repeat(7)[:,None]; w0 = np.zeros((1,len(B))); w0[0,ix['spine02']] = 1; p.W = p.W*(1-e)+w0*e
        # ponta solta da tira, balanca ao vento
        j = 84; q = Qw[j]; tail = Part('tail', *ribbon([q, q+[0,-.010,-.05], q+[.004,-.016,-.11], q+[0,-.014,-.17 if man else -.14]], .020, .002, [0,-1,0], 16), 'webbing'); tail.wind = 2.2*(np.linspace(0,1,16)**1.6).repeat(7); add(tail, bone='spine02')
        j = 54; on_shirt(buckle(Qw[j]+Nw[j]*.004, Qw[j+1]-Qw[j-1], Nw[j], .034, .028, .003, 'plastic'))
    for g in gear:
        add(g, bone='spine02', world=False)
        if g.name == 'sling': g.wind = 1.0*np.sin(np.linspace(0, math.pi, 40)).repeat(7)
    # gola e punhos
    loops = ordered_loops(SF); cl = []
    for l in loops:
        a_ = aw[l].mean(); z = Sr[l][:,2].mean()
        if a_ < .4 and z > shz-.05 and len(l) > 20: cl.append(l)
    if cl:
        l = max(cl, key=len); nu = c.D['neck01'][:3,:3]@[0,0,1.]; RG, rad, ax = ring_from(SV, l, 84, nu, 14); ax = ax if ax@nu > 0 else -ax; k = 1 if man else .85
        prof = [(-.008,-.001),(.010,.0005),(.026,.0015),(.034,.004),(.0365,.008),(.034,.0115),(.022,.0155),(.004,.021),(-.012,.0275),(-.013,.0262),(.003,.0195),(.020,.0140)]
        V, F = sweep_ring(RG, rad, ax, [(a*k, r*k) for a, r in prof], .0016, 3); p = Part('collar', V, F, 'shirt' if man else 'plaid'); p.rest = V-V.mean(0)
        if not man: p.uv = np.array([((i%84 if not (max(f)%84 == 83 and min(q%84 for q in f) == 0 and i%84 == 0) else 84)*.0055, (i//84)*.008) for f in F for i in f])
        on_shirt(p); p.attrs['wear'] = np.where((np.arange(len(V))//84 >= 3) & (np.arange(len(V))//84 <= 6), .7, .1)
    for S, s in (('L',-1),('R',1)):
        cand = [l for l in loops if aw[l].mean() > .6 and Sr[l][:,0].mean()*c.head['wrist.'+S][0] > 0 and len(l) > 14]
        if not cand: log('sem punho', S); continue
        l = max(cand, key=len); Da = c.D['lowerarm01.'+S][:3,:3]; axd = Da@norm(c.head['wrist.'+S]-c.head['lowerarm01.'+S]); RG, rad, ax = ring_from(SV, l, 56, axd, 8); ax = ax if ax@axd > 0 else -ax
        prof = [(-.004,-.003),(.006,.001),(.008,.006),(.002,.0095),(-.022,.0115),(-.046,.0105),(-.052,.0065),(-.049,.002)] if man else [(-.030,-.001),(-.028,.0032),(-.004,.0035),(.020,.003),(.023,.0008),(.020,-.0018),(-.004,-.0018)]
        V, F = sweep_ring(RG, rad, ax, prof, .0022 if man else .001, 8+s); p = Part('cuff', V, F, 'shirtin' if man else 'plaid'); p.rest = V-V.mean(0); p.attrs['wear'] = np.full(len(V), .3)
        if not man: p.uv = np.array([((i%56 if not (max(f)%56 == 55 and i%56 == 0) else 56)*.0045, (i//56)*.009) for f in F for i in f])
        if man: V2, F2 = sweep_ring(RG, rad, ax, [(.004,.002),(.014,.003),(.016,.0065),(.008,.0075)], .0015, 20+s); p2 = Part('cuff2', V2, F2, 'shirt'); p2.rest = V2-V2.mean(0); on_shirt(p2)
        on_shirt(p)
    # corpo visivel
    nk = c.W[:, [ix[n] for n in ('neck01','neck02','neck03','head')]].sum(1); vis = nk > .02
    for S in 'LR': vis |= (arm_w(c,S) > .5) & (arm_t(c, c.B, S) > (1.05 if man else 1.7))
    used, F = submesh(c.base.bodyF, [all(vis[list(f)]) for f in c.base.bodyF], len(c.B)); body = add(Part('body', c.P[used], F, 'skinM' if man else 'skinG', rest=c.B[used]), c.W[used])
    sc, _ = scalp_mask(c, who, c.B[used]); body.attrs['scalp'] = sc; body.attrs['cav'] = cavity(body.V, F)
    for g_ in ('helper-l-eye','helper-r-eye'):
        f_ = [f for f, g in zip(c.base.F, c.base.G) if g == g_]; u_ = sorted({i for f in f_ for i in f}); ix_ = {v: i for i, v in enumerate(u_)}; EV = c.V[u_]; fr = np.argsort(-EV[:,1])[:9]; add(Part('eye', tr(c.D['head'], EV), [tuple(ix_[i] for i in f) for f in f_], 'eye'), bone='head')
    return out

# ---------------------------------------------------------------- cabelo
def head_frame(c):
    J = {}
    for g, f in zip(c.base.G, c.base.F):
        if g in ('joint-l-eye', 'joint-r-eye'): J.setdefault(g, set()).update(f)
    e = np.mean([c.V[list(v)].mean(0) for v in J.values()], 0); top = c.B[:,2].max(); hd = c.W[:, c.ix['head']] > .5; near = hd & (np.abs(c.B[:,2]-e[2]+.01) < .05) & (c.B[:,1] < e[1]-.05)
    i = np.argsort(-np.abs(c.B[near][:,0]))[:30]; ear = np.abs(c.B[near][i]).mean(0); ear[1] = c.B[near][i][:,1].mean(); return e, top, ear, (top-e[2])/.115
def scalp_mask(c, who, V):
    """0..1 dentro da linha do cabelo (coordenadas da A-pose)"""
    e, top, ear, k = head_frame(c); y = (V[:,1]-ear[1])/k; z = (V[:,2]-e[2])/k; ax_ = np.abs(V[:,0])/k   # y relativo a orelha
    nape = -.088 if who == 'man' else -.082
    zt = np.interp(y, [-.10,-.075,-.045,-.022,-.012,.0,.015,.030,.045,.075,.10], [nape,nape,-.062,-.030,.022,.034,.030,-.005,.035,.062,.066])
    m = smooth(-.008, .010, z-zt); er = ((V[:,1]-ear[1])/k/.026)**2+((V[:,2]-ear[2])/k/.040)**2; m *= np.where((er < 1) & (ax_ > ear[0]/k*.80), 0, 1); return m, (e, top, ear, k)
def hair_curves(name, pts, rad_root, rad_tip, col, mat, rnd):
    """pts (n, m, 3) -> objeto Curves"""
    n, m, _ = pts.shape; h = bpy.data.hair_curves.new(name); h.add_curves([m]*n)
    h.attributes['position'].data.foreach_set('vector', pts.astype(np.float32).ravel()) if 'position' in h.attributes else h.points.foreach_set('position', pts.astype(np.float32).ravel())
    r = rad_root+(rad_tip-rad_root)*np.linspace(0,1,m)**1.5; a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.tile(r, n).astype(np.float32))
    a = h.attributes.new('rnd', 'FLOAT', 'CURVE'); a.data.foreach_set('value', rnd.astype(np.float32)); h.materials.append(mat); o = bpy.data.objects.new(name, h); col.objects.link(o); return o
def scalp_roots(c, who, n, rng):
    hd = c.W[:, c.ix['head']]+c.W[:, c.ix['neck03']]+c.W[:, c.ix['neck02']] > .5; V = c.B; F = [f for f in c.base.bodyF if all(hd[list(f)])]; T = np.array([t for f in F for t in ((f[0],f[1],f[2]),(f[0],f[2],f[3]))]); m, info = scalp_mask(c, who, V)
    T = T[(m[T].max(1) > .02)]; a = V[T]; ar = np.linalg.norm(np.cross(a[:,1]-a[:,0], a[:,2]-a[:,0]), axis=1); i = rng.choice(len(T), n*2, p=ar/ar.sum()); u = rng.random((n*2,2)); u = np.where(u.sum(1, keepdims=True) > 1, 1-u, u); w = np.column_stack([1-u.sum(1), u])
    P = np.einsum('ij,ijk->ik', w, V[T[i]]); N = vnormals(V, c.base.bodyF); Nn = norm2(np.einsum('ij,ijk->ik', w, N[T[i]])); k = scalp_mask(c, who, P)[0] > rng.random(len(P)); return P[k][:n], Nn[k][:n], info
def man_hair(c, n=20000):
    rng = np.random.default_rng(3); P, N, (e, top, ear, k) = scalp_roots(c, 'man', n, rng); y = (P[:,1]-ear[1])/k; z = (P[:,2]-e[2])/k
    crown = np.array([.012, ear[1]-.055*k, top-.012]); d = P-crown; d -= N*(d*N).sum(1, keepdims=True); d = norm2(d); sw = np.cross(N, d); flow = norm2(d+.45*sw*np.exp(-np.linalg.norm(P-crown, axis=1)/.03)[:,None]+np.array([.25,0,-.5])*smooth(.05,-.02,z)[:,None]+np.array([.35,.25,0])*smooth(.05,.10,z)[:,None])
    L = np.interp(z, [-.09,-.06,-.02,.03,.07,.115], [.007,.012,.021,.033,.042,.046])*(1+.35*fbm(P,18,2,2))*rng.uniform(.7,1.15,len(P)); lift = np.interp(z, [-.09,-.03,.05,.11], [.20,.24,.32,.42])
    flow = norm2(flow+.30*np.column_stack([fbm(P,16,2,s) for s in (5,6,7)])); m = 7; t = np.linspace(0,1,m); X = np.zeros((len(P), m, 3))
    for j, s in enumerate(t): X[:,j] = P-N*.001+flow*(L*(s*.85+.15*s*s))[:,None]+N*(L*lift*(s*1.25-.75*s*s))[:,None]+np.array([0,0,-1])*(.22*L*s**2.2)[:,None]
    clump(X, 1100, .62, rng); X += (np.linspace(0,1,m)**1.5)[None,:,None]*np.stack([rng.normal(size=len(P)) for _ in range(3)], 1)[:,None,:]*.0016
    grey = np.clip(.06+.30*smooth(.02,-.05,z)*smooth(-.05,.0,y)+.1*rng.normal(size=len(P)), 0, 1); r = np.where(rng.random(len(P)) < grey*.75, 1., rng.random(len(P))*.6); return X, r
def clump(X, nc, f, rng):
    c_ = rng.choice(len(X), nc, replace=False); kd = kdtree(X[c_,0]); g = np.array([kd.find(Vector(p))[1] for p in X[:,0]]); s = np.linspace(0,1,X.shape[1])[None,:,None]**1.3; k = f*(.6+.4*np.sin(g*1.7))[:,None,None]
    X += (X[c_[g]]-X)*s*k; return g
def girl_hair(c, nscalp=12500, ntail=7600):
    """cabelo preso; devolve fios do couro (quadro A-pose) e rabo de cavalo (quadro mundo na pose final)"""
    rng = np.random.default_rng(9); P, N, (e, top, ear, k) = scalp_roots(c, 'girl', nscalp, rng); hc = np.array([0, ear[1]-.004, e[2]+.020*k]); tie = np.array([.004, ear[1]-.108*k, e[2]+.052*k])
    hd = [f for f in c.base.bodyF if all(c.W[list(f), c.ix['head']]+c.W[list(f), c.ix['neck03']] > .5)]; T = bvh(c.B, hd); m = 10; X = np.zeros((len(P), m, 3)); bump = .0030+.0065*(fbm(P*[1,.6,1], 34, 2, 4)*.5+.5); td = norm(tie-hc); tp, _ = cast(T, hc+td*.3, -td); tr_ = tp+td*.004; dr = norm2(P-hc); r0 = np.linalg.norm(P-hc, axis=1)
    for j, s in enumerate(np.linspace(0,1,m)):
        d = norm2(dr*(1-s)+td*s+np.array([0,0,.10])*math.sin(math.pi*s)*smooth(-.04,.03,(P[:,2]-e[2]))[:,None])
        for i in range(len(P)):
            h = T.ray_cast(Vector(hc+d[i]*.2), Vector(-d[i]), .3); rr = (np.array(h[0])-hc)@d[i] if h[0] is not None else r0[i]; X[i,j] = hc+d[i]*(rr+(bump[i]*math.sin(math.pi*min(1,s*1.2+.05))**.6 if s > 0 else -.001)+.006*s**6)
        X[:,j] += np.stack([rng.normal(size=len(P)) for _ in range(3)], 1)*.0007*math.sin(math.pi*s)
    X[:,1:-1] = (X[:,:-2]+2*X[:,1:-1]+X[:,2:])/4; g = clump(X, 260, .42, rng); r = rng.random(len(P))*.45+.55*((g*.377)%1)
    # fios soltos na nuca e laterais
    nf = 420; i = rng.choice(np.nonzero((P[:,2] < e[2]+.0) | (rng.random(len(P)) < .12))[0], nf); f = np.zeros((nf, m, 3)); L = rng.uniform(.02,.055,nf)*np.where(P[i,2] < e[2]-.03, 1, .55); q = norm2(N[i]*.35+rng.normal(size=(nf,3))*.35+np.array([0,-.2,-.6]))
    for j, s in enumerate(np.linspace(0,1,m)): f[:,j] = X[i,0]+N[i]*(.004*s)+q*(L*s)[:,None]+np.array([0,0,-1])*(L*.5*s*s)[:,None]+.003*s*np.stack([np.sin(s*5+k_*np.arange(nf)) for k_ in (1.1,2.3,3.7)],1)
    # rabo (mundo)
    D = c.D['head']; tw = tr(D, tr_); bk = norm(D[:3,:3]@td*[1,1,.4]); mt = 16; s = np.linspace(0,1,mt); cen = catmull(np.array([[0,0,0], bk*.030+[0,0,.007], bk*.052+[.004,0,-.022], bk*.062+[.012,0,-.075], bk*.072+[.020,0,-.140], bk*.082+[.024,-.004,-.245]]), mt)+tw
    Tn = norm2(np.gradient(cen, axis=0)); sx = norm2(np.cross(Tn, [0,1.,0.3])); sy = np.cross(Tn, sx); prof = np.interp(s, [0,.05,.2,.5,.8,1], [.0100,.011,.026,.031,.025,.009]); a = rng.random(ntail)*2*math.pi; q = np.sqrt(rng.random(ntail)); lock = rng.integers(0, 26, ntail); la = rng.random(26)*2*math.pi; lq = np.sqrt(rng.random(26))*.95; cx = q*np.cos(a); cy = q*np.sin(a); lx, ly = lq[lock]*np.cos(la[lock]), lq[lock]*np.sin(la[lock]); Lf = rng.beta(6,1.3,ntail); Y = np.zeros((ntail, mt, 3))
    for j in range(mt):
        sj = s[j]*Lf; w = np.minimum(sj*(mt-1), mt-1.001); i0 = w.astype(int); u = (w-i0)[:,None]; I = lambda A: A[i0]*(1-u)+A[i0+1]*u; kk = .72*smooth(.05,.6,s[j]); px = cx*(1-kk)+(lx+.16*cx)*kk; py = cy*(1-kk)+(ly+.16*cy)*kk; pr = np.interp(sj, s, prof)
        wav = .0045*smooth(.15,.9,s[j]); Y[:,j] = I(cen)+I(sx)*(px*pr+wav*np.sin(sj*15+lock*1.9))[:,None]+I(sy)*(py*pr*.85+wav*np.cos(sj*12+lock*2.7))[:,None]
    Y += rng.normal(size=(ntail,1,3))*.0016*(s**1.5)[None,:,None]; return X, r, f, Y, rng.random(ntail)*.45+.55*((lock*.37)%1), tw, bk

# ---------------------------------------------------------------- materiais (100% procedurais)
class NT:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        if not s.m.node_tree: s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.n('ShaderNodeOutputMaterial')
    def n(s, ty, inp=None, **kw):
        x = s.t.nodes.new(ty)
        for k, v in kw.items(): setattr(x, k, v)
        for k, v in (inp or {}).items(): s.set(x.inputs[k], v)
        return x
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sock)
        else: sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and sock.type == 'RGBA' else v
    def attr(s, name, out='Fac'): return s.n('ShaderNodeAttribute', attribute_name=name).outputs[out]
    def math(s, op, a, b=0., c=None, clamp=False):
        x = s.n('ShaderNodeMath', operation=op, use_clamp=clamp); s.set(x.inputs[0], a); s.set(x.inputs[1], b)
        if c is not None: s.set(x.inputs[2], c)
        return x.outputs[0]
    def rng(s, v, a, b, c=0., d=1.): return s.n('ShaderNodeMapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': c, 'To Max': d}, interpolation_type='SMOOTHSTEP').outputs[0]
    def noise(s, vec, scale, detail=2., rough=.55, dist=0.): return s.n('ShaderNodeTexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}).outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True); s.set(x.inputs[0], f); s.set(x.inputs[6], a); s.set(x.inputs[7], b); return x.outputs[2]
    def bump(s, h, strength, dist, nrm=None):
        d = {'Height': h, 'Strength': strength, 'Distance': dist}
        if nrm: d['Normal'] = nrm
        return s.n('ShaderNodeBump', d).outputs[0]
    def bsdf(s, **kw):
        b = s.n('ShaderNodeBsdfPrincipled', {k.replace('_', ' '): v for k, v in kw.items()}); s.t.links.new(b.outputs[0], s.out.inputs[0]); return b
DUST = (.21,.165,.115)
def m_cloth(name, col, worn, dark, rough=.85, sheen=.25, stain=.45, fine=.12, plaid=None, weave=620., bump=.22, edge=.42, crump=.5):
    n = NT(name); r = n.attr('rest', 'Vector'); big = n.noise(r, 5., 3); mid = n.noise(r, 19., 4, .62, .4); fib = n.noise(r, 330., 1, .6); base = col
    if plaid: base = plaid(n)
    c = n.mix(n.math('MULTIPLY', n.rng(big, .42, .72), .30), base, worn if not plaid else n.mix(.35, base, worn))
    c = n.mix(n.math('MULTIPLY', n.attr('wear'), n.rng(big, .25, .60, .35, 1.)), c, worn if not plaid else n.mix(.4, base, worn))
    c = n.mix(n.math('MULTIPLY', n.rng(mid, .54, .72), stain), c, dark)
    cav = n.attr('cav'); c = n.mix(n.math('MULTIPLY', n.rng(cav, .05, .45), edge), c, worn if not plaid else n.mix(.5, base, worn)); c = n.mix(n.math('MULTIPLY', n.rng(cav, -.03, -.42), .68), c, dark)
    d = n.math('MULTIPLY', n.attr('dirt'), n.rng(n.noise(r, 34., 5, .68), .28, .62)); c = n.mix(n.math('MULTIPLY', d, 1.25, clamp=True), c, DUST)
    c = n.mix(1., c, n.n('ShaderNodeMapRange', {'Value': fib, 'From Min': .25, 'From Max': .75, 'To Min': 1-fine*2, 'To Max': 1+fine*2}, clamp=False).outputs[0], 'MULTIPLY')
    wv = n.noise(n.n('ShaderNodeVectorMath', {0: r, 1: (1.,1.,2.6)}, operation='MULTIPLY').outputs[0], weave, 0); cr = n.n('ShaderNodeTexVoronoi', {'Vector': n.n('ShaderNodeVectorMath', {0: n.n('ShaderNodeTexNoise', {'Vector': r, 'Scale': 26., 'Detail': 2.}).outputs['Color'], 1: (.03,.03,.03), 2: r}, operation='MULTIPLY_ADD').outputs[0], 'Scale': 46., 'Smoothness': .6}, feature='SMOOTH_F1').outputs[0]     # amassado miudo do pano usado
    b = n.bump(wv, bump, .0012, n.bump(n.noise(r, 62., 3, .6), .30, .004, n.bump(cr, crump, .006)))
    n.bsdf(Base_Color=c, Roughness=n.math('MULTIPLY_ADD', big, .12, rough-.06), Normal=b, Sheen_Weight=sheen, Sheen_Roughness=.45, Specular_IOR_Level=.25); return n.m
def plaid_nodes(n):
    uv = n.n('ShaderNodeUVMap', uv_map='fab').outputs[0]; s = n.n('ShaderNodeSeparateXYZ', {0: uv}); out = []
    stops = [(0,(.235,.021,.017)),(.30,(.030,.012,.012)),(.40,(.235,.021,.017)),(.455,(.030,.012,.012)),(.56,(.30,.030,.022)),(.70,(.42,.30,.20)),(.735,(.30,.030,.022)),(.86,(.030,.012,.012)),(.90,(.235,.021,.017))]
    for k, per in ((0,.078),(1,.082)):
        f = n.math('FRACT', n.math('DIVIDE', s.outputs[k], per)); r = n.n('ShaderNodeValToRGB', {0: f}); cr = r.color_ramp; cr.interpolation = 'CONSTANT'
        for i, (p, c) in enumerate(stops):
            e = cr.elements[i] if i < 2 else cr.elements.new(p); e.position = p; e.color = (*c, 1)
        out.append(r.outputs[0])
    return n.mix(.5, out[0], out[1])
def m_leather(name, col, worn, rough=.55, dirt=.5):
    n = NT(name); r = n.attr('rest', 'Vector'); a = n.noise(r, 16., 5, .65); c = n.mix(n.rng(a, .42, .68), col, worn); c = n.mix(n.math('MULTIPLY', n.rng(n.attr('cav'), .02, .5), .7), c, tuple(min(1, x*1.9+.03) for x in worn)); c = n.mix(n.math('MULTIPLY', n.rng(n.noise(r, 38., 4, .7), .5, .75), dirt), c, DUST)
    c = n.mix(n.math('MULTIPLY', n.attr('dirt'), n.rng(a, .3, .6)), c, DUST)
    b = n.bump(n.noise(r, 230., 3, .6), .25, .001, n.bump(a, .3, .004)); n.bsdf(Base_Color=c, Roughness=n.math('MULTIPLY_ADD', a, .3, rough-.15), Normal=b, Specular_IOR_Level=.4); return n.m
def m_metal(name, col, rust, rough, amt=.4, metallic=1.):
    n = NT(name); r = n.attr('rest', 'Vector'); a = n.noise(r, 45., 5, .7); f = n.math('MULTIPLY', n.rng(a, .50, .66), amt); n.bsdf(Base_Color=n.mix(f, col, rust), Metallic=n.math('MULTIPLY', n.math('SUBTRACT', 1., f), metallic), Roughness=n.math('MULTIPLY_ADD', a, .35, rough-.12), Normal=n.bump(a, .12, .001)); return n.m
def m_plain(name, col, rough=.6, var=.25, dirt=.25, sheen=0., metallic=0.):
    n = NT(name); r = n.attr('rest', 'Vector'); a = n.noise(r, 30., 4, .65); c = n.mix(n.rng(a, .35, .7), tuple(x*(1-var) for x in col), tuple(min(1, x*(1+var)) for x in col)); c = n.mix(n.math('MULTIPLY', n.rng(n.noise(r, 55., 4, .7), .5, .72), dirt), c, DUST); c = n.mix(n.math('MULTIPLY', n.attr('dirt'), n.rng(a, .3, .6)), c, DUST)
    n.bsdf(Base_Color=c, Roughness=rough, Normal=n.bump(n.noise(r, 300., 1), .25, .0008), Sheen_Weight=sheen, Metallic=metallic); return n.m
def m_wood(name, a_, b_):
    n = NT(name); r = n.attr('rest', 'Vector'); g = n.noise(n.n('ShaderNodeVectorMath', {0: r, 1: (60.,60.,3.)}, operation='MULTIPLY').outputs[0], 1.6, 4, .6, .6); c = n.mix(n.rng(g, .32, .68), a_, b_); w = n.noise(r, 22., 4, .7); c = n.mix(n.math('MULTIPLY', n.rng(w, .56, .70), .6), c, tuple(x*.35 for x in a_)); n.bsdf(Base_Color=c, Roughness=n.math('MULTIPLY_ADD', w, .4, .28), Normal=n.bump(g, .15, .0008), Specular_IOR_Level=.4); return n.m
def m_skin(name, col, red, scalp, freck=0.):
    n = NT(name); r = n.attr('rest', 'Vector'); a = n.noise(r, 22., 4, .6); b = n.noise(r, 130., 3, .65); c = n.mix(n.rng(a, .38, .68), col, red); c = n.mix(n.math('MULTIPLY', n.rng(n.attr('cav'), .05, .6), .35), c, red); c = n.mix(n.math('MULTIPLY', n.rng(b, .55, .72), .22+freck), c, tuple(x*.55 for x in col)); c = n.mix(n.math('MULTIPLY', n.rng(n.noise(r, 40., 4, .7), .52, .74), .30), c, (.13,.085,.055)); c = n.mix(n.math('MULTIPLY', n.attr('scalp'), .88), c, scalp)
    n.bsdf(Base_Color=c, Roughness=n.math('MULTIPLY_ADD', a, .2, .42), Subsurface_Weight=.12, Subsurface_Radius=(1.,.35,.2), Subsurface_Scale=.008, Normal=n.bump(n.noise(r, 420., 2), .22, .0008, n.bump(b, .16, .0015)), Specular_IOR_Level=.4); return n.m
def m_hair(name, cols, rough=.32, warm=False):
    n = NT(name); r = n.attr('rnd'); q = n.n('ShaderNodeValToRGB', {0: r}); cr = q.color_ramp
    for i, (p, c) in enumerate(cols): e = cr.elements[i] if i < 2 else cr.elements.new(p); e.position = p; e.color = (*c, 1)
    b = n.n('ShaderNodeBsdfHairPrincipled', parametrization='COLOR'); ic = n.n('ShaderNodeHairInfo').outputs['Intercept']; n.set(b.inputs['Color'], n.mix(n.rng(ic, .0, .35, .45, 0.), q.outputs[0], (.006,.003,.002))); n.set(b.inputs['Roughness'], rough); n.set(b.inputs['Radial Roughness'], .45); n.set(b.inputs['Random Roughness'], .3); n.set(b.inputs['Coat'], .15); n.t.links.new(b.outputs[0], n.out.inputs[0]); return n.m
def materials():
    M = {}
    M['shirt'] = m_cloth('CH_shirt_teal', (.030,.092,.118), (.085,.180,.205), (.014,.036,.046), stain=.35); M['shirtin'] = m_cloth('CH_shirt_inside', (.055,.125,.150), (.12,.22,.24), (.02,.05,.06), stain=.35)
    M['plaid'] = m_cloth('CH_plaid_red', (.2,.02,.02), (.30,.16,.13), (.030,.010,.009), plaid=plaid_nodes, stain=.35, sheen=.45, fine=.18)
    M['denim'] = m_cloth('CH_denim', (.022,.030,.050), (.078,.097,.128), (.012,.014,.020), fine=.12, stain=.5, sheen=.10, edge=.36, crump=.35); M['stitch'] = m_plain('CH_stitch', (.085,.075,.065), .8)
    M['cargo'] = m_cloth('CH_cargo_olive', (.064,.064,.036), (.170,.160,.105), (.024,.023,.013), stain=.5, edge=.5)
    M['canvas'] = m_cloth('CH_canvas', (.092,.086,.055), (.205,.185,.130), (.030,.026,.016), stain=.6, fine=.10, sheen=.1, bump=.3); M['canvas2'] = m_cloth('CH_canvas_dark', (.062,.050,.032), (.165,.135,.090), (.020,.016,.010), stain=.6, fine=.10, sheen=.1, bump=.3)
    M['nylon'] = m_cloth('CH_nylon_green', (.028,.046,.032), (.075,.105,.080), (.011,.016,.012), rough=.62, stain=.45, sheen=.05); M['nylon2'] = m_cloth('CH_nylon_grey', (.044,.050,.047), (.105,.112,.105), (.015,.017,.016), rough=.62, stain=.45, sheen=.05); M['nylontrim'] = m_plain('CH_nylon_trim', (.012,.015,.012), .6)
    M['wool'] = m_cloth('CH_wool_blanket', (.135,.095,.066), (.235,.180,.130), (.045,.030,.020), rough=.95, sheen=.5, stain=.4, fine=.3, bump=.9); M['webbing'] = m_plain('CH_webbing', (.036,.037,.027), .8, .3, .3); M['strappad'] = m_cloth('CH_strap_pad', (.055,.047,.030), (.15,.13,.09), (.02,.017,.01), stain=.5)
    M['leather'] = m_leather('CH_leather', (.028,.014,.008), (.085,.044,.024)); M['belt'] = m_leather('CH_belt', (.024,.013,.008), (.075,.040,.022), .5, .25); M['bootleather'] = m_leather('CH_boot_leather', (.030,.019,.012), (.095,.062,.038), .6, .8); M['bootsole'] = m_plain('CH_boot_sole', (.018,.015,.013), .85, .3, .8)
    M['sneaker'] = m_cloth('CH_sneaker_canvas', (.030,.033,.040), (.100,.105,.115), (.015,.015,.018), stain=.5); M['sneakersole'] = m_plain('CH_sneaker_sole', (.36,.33,.27), .7, .25, .7); M['sneakertrim'] = m_plain('CH_sneaker_trim', (.20,.19,.165), .75, .3, .5)
    M['metal'] = m_metal('CH_brass_steel', (.36,.31,.22), (.09,.045,.02), .42, .6); M['steel'] = m_metal('CH_bottle_steel', (.10,.16,.19), (.40,.40,.38), .38, .5, .7); M['gun'] = m_metal('CH_gun_steel', (.040,.042,.046), (.11,.075,.05), .42, .35, .8)
    M['wood'] = m_wood('CH_walnut', (.050,.022,.010), (.130,.060,.026)); M['wood2'] = m_wood('CH_bow_wood', (.110,.052,.020), (.235,.125,.055)); M['gripw'] = m_wood('CH_grip_wood', (.05,.025,.012), (.12,.06,.03))
    M['rubber'] = m_plain('CH_rubber', (.014,.014,.014), .75); M['tape'] = m_plain('CH_tape', (.045,.043,.038), .8, .3); M['plastic'] = m_plain('CH_plastic', (.012,.012,.012), .45); M['string'] = m_plain('CH_string', (.30,.26,.18), .8); M['shaft'] = m_plain('CH_shaft', (.022,.022,.024), .4); M['fletchA'] = m_plain('CH_fletch_orange', (.48,.10,.025), .6, .2, .15); M['fletchB'] = m_plain('CH_fletch_white', (.46,.44,.38), .7, .15, .2); M['zip'] = m_plain('CH_zip_tape', (.010,.011,.010), .7); M['cordO'] = m_plain('CH_cord_orange', (.40,.13,.03), .7); M['hairtie'] = m_plain('CH_hairtie', (.02,.03,.035), .8)
    for k, c in dict(pinY=(.55,.36,.05), pinR=(.42,.045,.03), pinW=(.55,.52,.44), pinB=(.045,.10,.20)).items(): M[k] = m_plain('CH_'+k, c, .32, .1, .12)
    M['eye'] = m_plain('CH_eye', (.10,.075,.06), .15, .1, 0.)
    M['skinM'] = m_skin('CH_skin_man', (.40,.225,.145), (.43,.175,.110), (.030,.020,.014)); M['skinG'] = m_skin('CH_skin_girl', (.50,.300,.205), (.52,.225,.155), (.060,.021,.010), .15)
    M['hairM'] = m_hair('CH_hair_man', [(0,(.010,.005,.003)),(.5,(.030,.015,.008)),(.62,(.044,.025,.015)),(.95,(.19,.17,.15)),(1.,(.30,.28,.26))], .36); M['hairG'] = m_hair('CH_hair_girl', [(0,(.030,.008,.004)),(.45,(.085,.022,.008)),(.8,(.145,.042,.014)),(1.,(.24,.085,.028))], .30); return M

# ---------------------------------------------------------------- juncao, rig, animacao
def join_parts(c, name, parts, M, arm, col):
    V = []; F = []; W = []; R = []; at = {k: [] for k in ('cav','wear','dirt','scalp')}; wd = []; mi = []; uv = []; slots = []; n = 0; rim = np.zeros(0)
    for p in parts:
        r = p.rest if p.rest is not None else p.V; k = len(p.V); V.append(p.V); W.append(p.W); R.append(r); F += [tuple(i+n for i in f) for f in p.F]
        if p.mat not in slots: slots.append(p.mat)
        mi += [slots.index(p.mat)]*len(p.F); wd.append(np.broadcast_to(getattr(p, 'wind', 0.), (k,))); nc = sum(len(f) for f in p.F); uv.append(getattr(p, 'uv', np.zeros((nc,2))))
        for a in at: at[a].append(np.broadcast_to(p.attrs.get(a, 0. if a != 'cav' else cavity(p.V, p.F) if k > 12 else 0.), (k,)))
        n += k
    V = np.vstack(V); o = mesh_obj(name, V, F, col); me = o.data; me.polygons.foreach_set('material_index', mi)
    for s in slots: me.materials.append(M[s])
    a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.vstack(R).astype(np.float32).ravel())
    for k, v in at.items():
        v = np.concatenate(v)
        if np.abs(v).max() > 0: a = me.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', v.astype(np.float32))
    if any(hasattr(p, 'uv') for p in parts): l = me.uv_layers.new(name='fab'); l.data.foreach_set('uv', np.vstack(uv).astype(np.float32).ravel())
    set_groups(o, np.vstack(W), c.bones); wd = np.concatenate(wd)
    if wd.max() > 0: wind_keys(o, V, np.vstack(R), wd, len(name))
    m = o.modifiers.new('Rig', 'ARMATURE'); m.object = arm; m.use_deform_preserve_volume = True
    if any(p.rim for p in parts): s = o.modifiers.new('Borda', 'SOLIDIFY'); s.thickness = max(p.rim for p in parts); s.offset = -1; s.use_rim_only = True
    return o
GUST = lambda f: .55+.30*math.sin(2*math.pi*f/170+.6)+.25*math.sin(2*math.pi*f/83+2.)
def wind_keys(o, V, R, w, seed):
    """onda viajante: duas shape keys em quadratura (sem/cos), chaves a cada 3 quadros"""
    N = np.zeros((len(V),3)); me = o.data; a = np.empty(len(V)*3, np.float32); me.vertex_normals.foreach_get('vector', a); N = a.reshape(-1,3); ph = V[:,2]*34+V[:,0]*21+R[:,1]*9
    o.shape_key_add(name='Basis'); 
    for nm, fn in (('VentoA', np.sin), ('VentoB', np.cos)):
        k = o.shape_key_add(name=nm); d = N*(w*.0026*fn(ph))[:,None]+np.array([.0068,-.0030,0])*(w**1.5*(1 if nm == 'VentoA' else .35)*np.where(w > 1.0, 1, .12))[:,None]; k.data.foreach_set('co', (V+d).astype(np.float32).ravel()); k.slider_min = -2; k.slider_max = 2
    kb = me.shape_keys.key_blocks
    for f in range(1, common.FRAMES+2, 3):
        t = 2*math.pi*f/62+seed; g = GUST(f); kb['VentoA'].value = g*math.sin(t); kb['VentoB'].value = g*math.cos(t); kb['VentoA'].keyframe_insert('value', frame=f); kb['VentoB'].keyframe_insert('value', frame=f)
def bone_parent(o, arm, bone):
    o.parent = arm; o.parent_type = 'BONE'; o.parent_bone = bone; b = arm.data.bones[bone]; o.matrix_parent_inverse = (arm.matrix_world@b.matrix_local@Matrix.Translation((0, b.length, 0))).inverted()
def sway_nodes():
    g = bpy.data.node_groups.new('CH_RaboVento', 'GeometryNodeTree'); I = g.interface; I.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); I.new_socket('X', in_out='INPUT', socket_type='NodeSocketFloat'); I.new_socket('Y', in_out='INPUT', socket_type='NodeSocketFloat'); I.new_socket('Fase', in_out='INPUT', socket_type='NodeSocketFloat'); I.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = g.nodes; L = g.links; i = N.new('NodeGroupInput'); o = N.new('NodeGroupOutput'); sp = N.new('GeometryNodeSetPosition'); a = N.new('GeometryNodeInputNamedAttribute'); a.data_type = 'FLOAT'; a.inputs[0].default_value = 'sway'; r = N.new('GeometryNodeInputNamedAttribute'); r.data_type = 'FLOAT'; r.inputs[0].default_value = 'ph'
    def m(op, x, y):
        q = N.new('ShaderNodeMath'); q.operation = op
        for k, v in ((0,x),(1,y)):
            if isinstance(v, (int, float)): q.inputs[k].default_value = v
            else: L.new(v, q.inputs[k])
        return q.outputs[0]
    ph = m('SUBTRACT', i.outputs['Fase'], m('ADD', m('MULTIPLY', a.outputs[0], 2.1), r.outputs[0])); rip = m('MULTIPLY', m('SINE', ph, 0), .0065); cv = N.new('ShaderNodeCombineXYZ')
    L.new(m('MULTIPLY', a.outputs[0], m('ADD', i.outputs['X'], rip)), cv.inputs[0]); L.new(m('MULTIPLY', a.outputs[0], i.outputs['Y']), cv.inputs[1]); L.new(m('MULTIPLY', a.outputs[0], m('MULTIPLY', m('ABSOLUTE', i.outputs['X'], 0), .25)), cv.inputs[2])
    L.new(i.outputs['Geometry'], sp.inputs['Geometry']); L.new(cv.outputs[0], sp.inputs['Offset']); L.new(sp.outputs[0], o.inputs[0]); return g
def add_sway(o, sway, ph, amp, seed):
    h = o.data; a = h.attributes.new('sway', 'FLOAT', 'POINT'); a.data.foreach_set('value', sway.astype(np.float32).ravel()); a = h.attributes.new('ph', 'FLOAT', 'POINT'); a.data.foreach_set('value', ph.astype(np.float32).ravel())
    g = bpy.data.node_groups.get('CH_RaboVento') or sway_nodes(); m = o.modifiers.new('Vento', 'NODES'); m.node_group = g; ids = {s.name: s.identifier for s in g.interface.items_tree if s.in_out == 'INPUT'}
    for f in range(1, common.FRAMES+2, 4):
        gs = GUST(f); sk = {k: getattr(m.properties.inputs, ids[k]) for k in ('X','Y','Fase')}; sk['X'].value = amp*(.45*gs+.55*math.sin(2*math.pi*f/96+seed)*gs); sk['Y'].value = amp*.45*math.sin(2*math.pi*f/74+seed+1.3)*gs; sk['Fase'].value = 2*math.pi*f/52
        for k in sk: sk[k].keyframe_insert('value', frame=f)
def linearize(o):
    for ad in (o.animation_data, getattr(getattr(o.data, 'shape_keys', None), 'animation_data', None)):
        if not ad or not ad.action: continue
        for l in ad.action.layers:
            for s in l.strips:
                for b in s.channelbags:
                    for fc in b.fcurves:
                        for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
def animate(c, arm, rest):
    Di = {n: inv(c.D[n]) for n in c.bones}
    for f in range(1, common.FRAMES+2, 4): p = finish_fingers(c, c.posefn(c, f)); D = solve_pose(c, p); key_pose(c, arm, rest, {n: D[n]@Di[n] for n in c.bones}, f)
    linearize(arm)

def build(save=OUT):
    s = common.reset(); man, girl = build_bodies(); D = []
    for c, who in ((man,'man'), (girl,'girl')): D.append((c, who, dress(c, who))); log(who, 'pecas', len(D[-1][2]))
    H = man_hair(man), girl_hair(girl); log('cabelo'); s = common.reset(); col = coll('CHARACTERS'); M = materials(); cnt = 0
    for (c, who, parts), h in zip(D, H):
        nm = 'Homem' if who == 'man' else 'Menina'; arm, rest = make_armature(c, nm+'_Rig', c.D, col); arm.show_in_front = True
        g = {'Corpo': [], 'Camisa': [], 'Calca': [], 'Calcados': [], 'Equipamento': []}
        for p in parts: g['Corpo' if p.name in ('body','eye') else 'Camisa' if p.name in ('shirt','collar','cuff','cuff2') else 'Calcados' if p.name.startswith('shoe') else 'Calca' if p.name in ('pants','pocket','flap','cargo','cargoflap','seam','loop','hem') else 'Equipamento'].append(p)
        if who == 'girl':
            tw, bk = h[5], h[6]; t = np.linspace(0, 2*math.pi, 21)[:-1]; e1 = norm(np.cross(bk, [0,0,1.])); e2 = np.cross(bk, e1); TV, TF = tube([tw+bk*.004+(e1*math.cos(a)+e2*math.sin(a))*.0115 for a in t], .0035, 8, closed=True); p = Part('hairtie', TV, TF, 'hairtie'); p.W = np.zeros((len(TV), len(c.bones))); p.W[:, c.ix['head']] = 1; g['Equipamento'].append(p)
        for k, ps in g.items(): o = join_parts(c, nm+'_'+k, ps, M, arm, col); linearize(o); cnt += sum(len(f)-2 for p in ps for f in p.F)
        Dh = c.D['head']; hs = []
        if who == 'man':
            X, r = h; o = hair_curves(nm+'_Cabelo', tr(Dh, X.reshape(-1,3)).reshape(X.shape), .00034, .00014, col, M['hairM'], r); hs = [(o, X, .0022)]
        else:
            X, r, fl, Y, ry, _, _ = h; o = hair_curves(nm+'_Cabelo', tr(Dh, X.reshape(-1,3)).reshape(X.shape), .00036, .00028, col, M['hairG'], r); o2 = hair_curves(nm+'_FiosSoltos', tr(Dh, fl.reshape(-1,3)).reshape(fl.shape), .00017, .00009, col, M['hairG'], np.linspace(.3,1,len(fl))); o3 = hair_curves(nm+'_RaboDeCavalo', Y, .00038, .00016, col, M['hairG'], ry); hs = [(o, X, 0), (o2, fl, .010), (o3, Y, .030)]
        for o, X, amp in hs:
            bone_parent(o, arm, 'head')
            if amp: n, m, _ = X.shape; rr = np.random.default_rng(5); add_sway(o, np.tile(np.linspace(0,1,m)**1.6, n), np.repeat(rr.uniform(0,1.1,n), m), amp, 1.7 if who == 'girl' else .4); linearize(o)
        animate(c, arm, rest); log(nm, 'ok')
    for k in ('_TMP',):
        q = bpy.data.collections.get(k)
        if q: bpy.data.collections.remove(q)
    s.frame_set(1); bpy.data.orphans_purge(do_recursive=True); log('triangulos', cnt)
    if save: os.makedirs(os.path.dirname(save), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=save, compress=True); log('salvo', save, round(os.path.getsize(save)/1e6, 1), 'MB')
    return D, cnt

if __name__ == '__main__': build()
