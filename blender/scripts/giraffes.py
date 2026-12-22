"""Girafas procedurais, com armature e animacao, -> assets/giraffes.blend (colecao GIRAFFES).

Uso: python giraffes.py [saida.blend]
Espaco local do animal: X = frente, Y = esquerda, Z = cima, chao em z=0.
Pernas: cinematica inversa resolvida aqui (sem constraints) e gravada como chaves FK.
Pelagem: Voronoi calculado sobre a malha em repouso e guardado em atributos de vertice
(coat_d = distancia ate a linha creme), portanto nao desliza quando a malha deforma.
"""
import bpy, math, os, sys
import numpy as np
from mathutils import Matrix, Vector, kdtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

V = lambda *a: np.array(a, float)
VOX = 0.0302
SMOOTH = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))

# ------------------------------------------------------------------ geometria
def hermite(P, n_per):
    """Interpola estacoes (linhas de P; 3 primeiras colunas = xyz) sem overshoot forte."""
    P = np.asarray(P, float); d = np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1)
    t = np.concatenate([[0], np.cumsum(np.maximum(d, 1e-4))])
    m = np.zeros_like(P); s = np.diff(P, axis=0)/np.diff(t)[:, None]
    m[0], m[-1] = s[0], s[-1]
    h = np.diff(t)[:, None]
    m[1:-1] = (s[:-1]*h[1:]+s[1:]*h[:-1])/(h[1:]+h[:-1])
    m[1:-1, 3:] = np.where(s[:-1, 3:]*s[1:, 3:] > 0, m[1:-1, 3:], 0)
    out = []
    for i in range(len(P)-1):
        k = max(2, int(math.ceil(d[i]/n_per)))
        for j in range(k):
            u = j/k; H = t[i+1]-t[i]
            out.append((2*u**3-3*u*u+1)*P[i]+(u**3-2*u*u+u)*H*m[i]+(-2*u**3+3*u*u)*P[i+1]+(u**3-u*u)*H*m[i+1])
    out.append(P[-1])
    return np.array(out)

def loft(st, n=28, step=0.03, lat=V(0, 1, 0), exp=2.0, egg=0.0):
    """st: linhas x,y,z,up,dn,w. Devolve (verts, faces) fechado; tambem os aneis (c,T,U)."""
    S = hermite(st, step); c = S[:, :3]
    T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    L = lat-(T@lat)[:, None]*T; L /= np.linalg.norm(L, axis=1)[:, None]
    U = np.cross(T, L)
    a = np.linspace(0, 2*np.pi, n, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)
    f = lambda x: np.sign(x)*np.abs(x)**(2/exp)
    u = f(sa); v = f(ca)
    vs = []
    for i in range(len(S)):
        up, dn, w = S[i, 3:6]
        uu = np.where(u > 0, u*up, u*dn); ww = v*w*(1-egg*u)
        vs.append(c[i]+uu[:, None]*U[i]+ww[:, None]*L[i])
    m = len(S); vs = np.concatenate(vs+[c[:1], c[-1:]])
    fs = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(m-1) for j in range(n)]
    fs += [(m*n, (j+1) % n, j) for j in range(n)]+[(m*n+1, (m-1)*n+j, (m-1)*n+(j+1) % n) for j in range(n)]
    return vs, fs, (S, T, U)

def ellipsoid(c, r, R=np.eye(3), n=14):
    vs = []; fs = []
    for i in range(1, n):
        p = math.pi*i/n
        for j in range(2*n):
            q = math.pi*j/n
            vs.append((math.sin(p)*math.cos(q), math.sin(p)*math.sin(q), math.cos(p)))
    vs += [(0, 0, 1), (0, 0, -1)]; m = 2*n
    for i in range(n-2):
        for j in range(m):
            fs.append((i*m+j, (i+1)*m+j, (i+1)*m+(j+1) % m, i*m+(j+1) % m))
    k = (n-1)*m
    for j in range(m):
        fs.append((k, j, (j+1) % m)); fs.append((k+1, (n-2)*m+(j+1) % m, (n-2)*m+j))
    return np.array(vs)*np.array(r)@np.asarray(R).T+c, fs

def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

def merge(parts):
    V_, F_, k = [], [], 0
    for v, f in parts:
        V_.append(v); F_ += [tuple(i+k for i in q) for q in f]; k += len(v)
    return np.concatenate(V_), F_

def mesh_from(name, v, f):
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist() if len(v) else [], [], f); me.update(); return me

HEAD_PITCH = math.radians(34)
class Anat:
    """Medidas de um individuo (modelo-base ~4.8 m de altura, antes da escala final)."""
    def __init__(s, neck=1.0, head=1.0, bulk=1.0, legs=1.0, body=1.0, male=False):
        s.nf, s.hf, s.bk, s.lf, s.bf, s.male = neck, head, bulk, legs, body, male
        s.NB = V(0.45, 0, 2.45)
        nk = [(0.22, 2.34, .50, .50, .22), (0.46, 2.47, .47, .46, .225), (0.70, 2.76, .345, .35, .18), (0.89, 3.08, .262, .27, .145),
              (1.05, 3.40, .212, .222, .122), (1.20, 3.72, .180, .188, .108), (1.34, 4.03, .155, .165, .098),
              (1.45, 4.27, .135, .150, .092), (1.53, 4.42, .105, .125, .082)]
        s.neck = []
        for x, z, u, d, w in nk:
            k = neck if z > 2.47 else 1
            s.neck.append((s.NB[0]+(x-s.NB[0])*k, 0, s.NB[2]+(z-s.NB[2])*k, u*(.55+.45*k), d*(.55+.45*k), w*(.5+.5*k)*(.5+.5*bulk)))
        n = s.neck[-1]
        s.poll = V(n[0]+0.02, 0, n[2]+0.02)
        s.hF = V(math.cos(HEAD_PITCH), 0, -math.sin(HEAD_PITCH)); s.hU = V(math.sin(HEAD_PITCH), 0, math.cos(HEAD_PITCH))
        s.J = {}
        for sd, y in (('L', 1), ('R', -1)):
            s.J['fore'+sd] = [s.W(V(*p)*V(1, y, 1)) for p in
                [(0.27, .15, 2.74), (0.60, .24, 2.13), (0.385, .215, 1.83), (0.455, .185, .985), (0.455, .172, .215), (0.60, .17, 0.0)]]
            s.J['hind'+sd] = [s.W(V(*p)*V(1, y, 1)) for p in
                [(-0.70, .13, 2.14), (-0.42, .20, 1.74), (-0.93, .165, .99), (-0.875, .155, .215), (-0.725, .155, 0.0)]]
    def W(s, p):          # fator de pernas/comprimento do tronco
        p = np.array(p, float); z = p[..., 2]
        p[..., 2] = np.where(z < 1.7, z*s.lf, z+1.7*(s.lf-1)); 
        x = p[..., 0]; p[..., 0] = np.where(x < 0.45, 0.45+(x-0.45)*s.bf, x)
        return p
    def H(s, a, y, u):    # ponto no referencial da cabeca
        return s.W(s.poll)+s.hf*(a*s.hF+u*s.hU+V(0, y, 0))

def build_shell(A):
    """Volumes sobrepostos -> remesh voxel (cabeca ampliada 2x por uma deformacao radial) -> suavizacao."""
    parts = []; W = A.W; b = A.bk
    tor = [(-1.10, 0, 2.17, .10, .20, .10), (-1.02, 0, 2.17, .21, .34, .185), (-0.88, 0, 2.15, .315, .36, .255), (-0.66, 0, 2.15, .365, .34, .285),
           (-0.40, 0, 2.17, .385, .33, .285), (-0.12, 0, 2.18, .455, .41, .325), (0.10, 0, 2.20, .575, .47, .325),
           (0.30, 0, 2.22, .70, .50, .285), (0.48, 0, 2.24, .67, .50, .25), (0.66, 0, 2.27, .47, .44, .215), (0.79, 0, 2.29, .28, .32, .15), (0.86, 0, 2.30, .12, .16, .07)]
    tor = np.array(tor); tor[:, 5] *= b; tor[:, 4] *= (.6+.4*b)
    v, f, _ = loft(tor, 40, .05, egg=.12); parts.append((W(v), f))
    v, f, A.neck_rings = loft(A.neck, 32, .04, exp=2.0, egg=.10); parts.append((W(v), f))
    # esterno/peito projetado
    v, f = ellipsoid(V(0.66, 0, 2.06), (.15, .15, .27), Ry(-.30)); parts.append((W(v), f))
    for sd in (1, -1):
        fore = [(0.30, .165, 2.66, .13, .17, .07), (0.42, .20, 2.40, .17, .20, .105), (0.50, .215, 2.12, .195, .20, .118), (0.45, .215, 1.88, .165, .17, .105), (0.425, .205, 1.68, .128, .135, .088),
                (0.435, .197, 1.45, .094, .10, .072), (0.45, .19, 1.22, .070, .074, .058), (0.457, .187, 1.08, .062, .062, .056), (0.462, .185, .985, .071, .062, .066), (0.455, .181, .89, .055, .056, .052),
                (0.453, .178, .75, .043, .050, .041), (0.453, .175, .50, .041, .048, .039), (0.455, .173, .31, .046, .050, .043), (0.46, .172, .22, .056, .062, .053), (0.497, .171, .145, .047, .050, .046), (0.53, .17, .085, .058, .062, .056), (0.54, .17, .05, .05, .05, .05)]
        hind = [(-0.72, .13, 2.30, .20, .22, .10), (-0.70, .145, 2.12, .27, .27, .135), (-0.68, .155, 1.92, .275, .25, .138), (-0.68, .163, 1.72, .245, .20, .118), (-0.72, .168, 1.52, .165, .145, .090),
                (-0.795, .168, 1.32, .105, .098, .066), (-0.868, .167, 1.14, .072, .078, .050), (-0.915, .165, 1.01, .066, .088, .056), (-0.915, .162, .90, .056, .066, .050), (-0.90, .16, .76, .044, .052, .041),
                (-0.888, .157, .50, .041, .048, .038), (-0.88, .155, .31, .046, .050, .042), (-0.87, .155, .22, .056, .062, .052), (-0.832, .155, .145, .047, .050, .045), (-0.80, .155, .085, .058, .062, .055), (-0.79, .155, .05, .05, .05, .05)]
        for st in (fore, hind):
            st = np.array(st); k = 1+(b-1)*SMOOTH(st[:, 2], .9, 1.6); st[:, 3:6] *= k[:, None]; st[:, 1] *= sd
            v, f, _ = loft(st, 24, .03); parts.append((W(v), f))
        E = lambda c, r, R=np.eye(3): parts.append((lambda q: (W(q[0]), q[1]))(ellipsoid(V(c[0], c[1]*sd, c[2]), r, R)))
        E((0.36, .205, 2.02), (.13, .075, .25), Ry(.35))             # triceps
        E((0.33, .17, 2.62), (.075, .075, .24), Ry(-.42))            # espinha da escapula
        E((0.62, .16, 2.18), (.13, .12, .16))                        # ponta do ombro
        E((-0.58, .185, 2.38), (.17, .085, .13))                       # tuberosidade coxal
        E((-0.88, .17, 2.08), (.15, .10, .30), Ry(.12))              # semitendinoso
        E((-0.46, .185, 1.76), (.10, .075, .11))                     # patela
        E((-0.985, .165, 1.06), (.035, .035, .075), Ry(.25))         # calcaneo
    # cabeca (referencial proprio)
    hs = [(-.09, 0, .040, .06, .050), (-.03, 0, .082, .11, .083), (.05, 0, .108, .150, .103), (.13, 0, .112, .168, .110), (.20, 0, .100, .155, .104), (.28, 0, .078, .122, .086),
          (.37, 0, .063, .102, .068), (.46, 0, .054, .087, .058), (.54, 0, .053, .079, .058), (.61, 0, .050, .074, .060), (.660, 0, .036, .060, .050), (.70, -.008, .012, .02, .022)]
    st = []
    for a, h, u, d, w in hs:
        p = A.H(a, 0, h); st.append((*p, u*A.hf, d*A.hf, w*A.hf))
    v, f, A.head_rings = loft(st, 30, .02, egg=.10, exp=2.15); parts.append((v, f))
    k = A.hf; Rh = np.stack([A.hF, V(0, 1, 0), A.hU], 1)
    if A.male or True:
        m = 1.0 if A.male else .72
        v, f = ellipsoid(A.H(.185, 0, .088), V(.075, .036, .036*m)*k, Rh); parts.append((v, f))   # ossicone mediano
    for sd in (1, -1):
        v, f = ellipsoid(A.H(.15, .088*sd, .055), V(.055, .030, .030)*k, Rh); parts.append((v, f))   # arcada orbital
        v, f = ellipsoid(A.H(.10, .072*sd, -.075), V(.085, .035, .07)*k, Rh); parts.append((v, f))    # masseter
        v, f = ellipsoid(A.H(.605, .036*sd, .018), V(.040, .022, .022)*k, Rh); parts.append((v, f))   # narina
        os_ = [A.H(.045+.0*t, (.044+.012*t)*sd, .07) for t in (0, 1)]
        p0 = A.H(.055, .046*sd, .06); p1 = A.H(-.012, .060*sd, .265*(1.0 if A.male else .93))
        st = [(*(p0+(p1-p0)*t), r*k, r*k, r*k) for t, r in ((0, .036), (.35, .026), (.65, .0215), (.88, .0225), (.97, .022), (1.0, .010))]
        v, f, _ = loft(st, 14, .015); parts.append((v, f)); A.oss = p1
    v, f = merge(parts)
    # ampliacao radial em torno da cabeca (mais resolucao)
    c0 = A.H(.24, 0, .0); R1 = .47*A.hf; k = 1.0
    def warp(p, inv=False):
        d = p-c0; r = np.linalg.norm(d, axis=1)+1e-9
        r2 = np.where(r < 2*R1, r/2, r-R1) if inv else np.where(r < R1, 2*r, r+R1)
        return c0+d*(r2/r)[:, None]
    me = mesh_from('tmp', warp(v), f); ob = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = VOX*A.vox; m.use_smooth_shade = True
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); me2 = bpy.data.meshes.new_from_object(e)
    n = len(me2.vertices); co = np.empty(n*3); me2.vertices.foreach_get('co', co); co = warp(co.reshape(-1, 3), True)
    faces = [tuple(p.vertices) for p in me2.polygons]
    ed = np.empty(len(me2.edges)*2, int); me2.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.meshes.remove(me2)
    # manter so a maior componente (remove cascas internas)
    lab = np.arange(n)
    while True:
        new = lab.copy(); np.minimum.at(new, ed[:, 0], lab[ed[:, 1]]); np.minimum.at(new, ed[:, 1], lab[ed[:, 0]]); new = new[new]
        if (new == lab).all(): break
        lab = new
    big = np.bincount(lab).argmax(); keep = lab == big; idx = np.cumsum(keep)-1
    co = co[keep]; faces = [tuple(idx[i] for i in q) for q in faces if keep[q[0]]]; ed = idx[ed[keep[ed[:, 0]]]]
    # suavizacao: forte no tronco/juncoes, leve em canelas e cabeca
    z = co[:, 2]/A.lf; dh = np.linalg.norm(co-c0, axis=1)/A.hf
    lam = .6*SMOOTH(z, 1.15, 1.75)*SMOOTH(dh, .38, .75)+.0
    deg = np.bincount(ed.ravel(), minlength=len(co))[:, None]
    def lap(x):
        o = np.zeros_like(x); np.add.at(o, ed[:, 0], x[ed[:, 1]]); np.add.at(o, ed[:, 1], x[ed[:, 0]]); return o/deg
    for i in range(15): co = co+(lam)[:, None]*(lap(co)-co)
    for i in range(3):                       # Taubin geral: tira o degrau do voxel sem encolher
        co = co+.5*(lap(co)-co); co = co-.52*(lap(co)-co)
    return co, faces, ed, lap

# ------------------------------------------------------------------ esqueleto
def skeleton(A):
    """lista (nome, pai, cabeca, ponta, deform)"""
    B = [('root', None, V(-.35, 0, 1.95), V(0.05, 0, 1.95), 0)]
    W = A.W
    B.append(('pelvis', 'root', W((-.30, 0, 2.30)), W((-1.0, 0, 2.22)), 1))
    B.append(('chest', 'root', W((-.30, 0, 2.30)), W((.45, 0, 2.38)), 1))
    S, T, U = A.neck_rings; c = W(S[:, :3]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    i0 = np.argmin(np.abs(S[:, 0]-0.52)); ts = np.linspace(L[i0], L[-1], 8)
    N = [np.array([np.interp(t, L, c[:, k]) for k in range(3)]) for t in ts]; N[-1] = A.W(A.poll)
    A.neckJ = N
    for i in range(7): B.append((f'neck{i+1}', 'chest' if i == 0 else f'neck{i}', N[i], N[i+1], 1))
    B.append(('head', 'neck7', N[-1], A.H(.66, 0, -.01), 1))
    B.append(('jaw', 'head', A.H(.08, 0, -.07), A.H(.60, 0, -.05), 0))
    for sd, y in (('L', 1), ('R', -1)):
        B.append(('ear'+sd, 'head', A.H(-.015, .080*y, .045), A.H(-.07, .265*y, .085), 0))
        f = A.J['fore'+sd]; h = A.J['hind'+sd]
        for nm, par, i in (('scap', 'chest', 0), ('hum', 'scap', 1), ('farm', 'hum', 2), ('cann', 'farm', 3), ('fpas', 'cann', 4)):
            B.append((nm+sd, par+(sd if par != 'chest' else ''), f[i], f[i+1], 1))
        for nm, par, i in (('fem', 'pelvis', 0), ('tib', 'fem', 1), ('meta', 'tib', 2), ('hpas', 'meta', 3)):
            B.append((nm+sd, par+(sd if par != 'pelvis' else ''), h[i], h[i+1], 1))
    tl = [(-1.055, 2.31), (-1.135, 2.17), (-1.165, 1.97), (-1.170, 1.75), (-1.168, 1.52), (-1.162, 1.28), (-1.155, .80)]
    A.tail = [W((x, 0, z)) for x, z in tl]
    for i in range(6): B.append((f'tail{i+1}', 'pelvis' if i == 0 else f'tail{i}', A.tail[i], A.tail[i+1], 0))
    return B

def make_armature(name, bones, col):
    ar = bpy.data.armatures.new(name+'_rig'); ob = bpy.data.objects.new(name+'_rig', ar); col.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    for n, p, h, t, d in bones:
        e = ar.edit_bones.new(n); e.head = h; e.tail = t; e.use_deform = bool(d)
        if p: e.parent = ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); ar.display_type = 'STICK'
    return ob

def heat_weights(co, faces, arm, names, lap):
    me = mesh_from('w', co, faces); ob = bpy.data.objects.new('w', me); bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    W = np.zeros((len(co), len(names))); ix = {g.index: names.index(g.name) for g in ob.vertex_groups if g.name in names}
    for v in me.vertices:
        for g in v.groups:
            if g.group in ix: W[v.index, ix[g.group]] = g.weight
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    for b in arm.data.bones: b.use_deform = True      # orelhas/cauda/mandibula so entram depois do heat
    return W

# ------------------------------------------------------------------ pelagem
def normals(co, faces):
    me = mesh_from('n', co, faces); n = np.empty(len(co)*3); me.vertices.foreach_get('normal', n); bpy.data.meshes.remove(me); return n.reshape(-1, 3)

def coat(A, co, nr, seed, size):
    """Voronoi sobre a superficie com raio variavel por regiao -> d (m ate a borda), id, meia-largura, palidez."""
    rng = np.random.default_rng(seed); W = A.W
    zz = co[:, 2]/A.lf; hp = (co-A.H(0, 0, 0))/A.hf; a = hp@A.hF; u = hp@A.hU
    N = np.array(A.neckJ); 
    # posicao ao longo do pescoco 0..1
    dirn = N[-1]-N[1]; s = np.clip((co-N[1])@dirn/(dirn@dirn), 0, 1); s = np.where(co[:, 0] < .45, 0, s)
    r = .30*size*(1-.52*s)                                             # espacamento desejado
    r *= .36+.64*SMOOTH(zz, 0.85, 1.85)
    onhead = SMOOTH(a, -.10, .02)*(s > .9); r = np.where(onhead > .5, .075*A.hf, r)
    q = np.concatenate([co, nr*.06], 1)                                 # normal na metrica separa lados finos
    order = rng.permutation(len(co)); seeds = []; Q = np.empty((0, 6)); rs = np.empty(0)
    for i in order:
        ri = r[i]*.80
        if len(Q) and (((Q-q[i])**2).sum(1) < (np.minimum(rs, ri))**2).any(): continue
        Q = np.vstack([Q, q[i]]); rs = np.append(rs, ri); seeds.append(i)
    def nearest(Q, rs, k):
        I = np.empty((len(q), k), int); D = np.empty((len(q), k))
        for b in range(0, len(q), 4000):
            d = ((q[b:b+4000, None]-Q[None])**2).sum(2)
            i = np.argpartition(d, k, 1)[:, :k]; dd = np.take_along_axis(d, i, 1); o = np.argsort(dd, 1)
            I[b:b+4000] = np.take_along_axis(i, o, 1); D[b:b+4000] = np.take_along_axis(dd, o, 1)
        return I, D
    for it in range(2):                                                  # relaxacao parcial: placas mais regulares
        I, D = nearest(Q, rs, 2); cnt = np.maximum(np.bincount(I[:, 0], minlength=len(Q)), 1)[:, None]
        M = np.zeros_like(Q); np.add.at(M, I[:, 0], q); Q = .35*Q+.65*M/cnt
    I, D = nearest(Q, rs, 7)
    d = np.full(len(q), 9.)
    for j in range(1, 7):
        sep = np.linalg.norm(Q[I[:, 0]]-Q[I[:, j]], axis=1); d = np.minimum(d, (D[:, j]-D[:, 0])/(2*sep+1e-9))
    # manchas parcialmente fendidas, tipico de adultos
    tone = rng.random(len(Q))[I[:, 0]]
    hw = .0205*size*(1-.42*s)
    hind = co[:, 0] < -.25*A.bf
    top = np.where(hind, 1.45, 1.45)
    leg = 1-SMOOTH(zz, .82, 1.38)
    belly = SMOOTH(-nr[:, 2], .55, .95)*SMOOTH(zz, 1.45, 1.6)*(co[:, 0] < .8)*(1-SMOOTH(zz, 2.0, 2.2))
    inner = SMOOTH(-nr[:, 1]*np.sign(co[:, 1]), .3, .9)*(1-SMOOTH(zz, 1.5, 1.8))
    hw = hw*(1+1.0*leg+.9*belly+.8*inner)
    pale = np.maximum.reduce([1-SMOOTH(zz, .62, 1.12), .75*belly, .55*inner])
    face = SMOOTH(a, -.04, .10)*(np.abs(hp[:, 1]) < .2)*(s > .8)*(np.linalg.norm(co-A.H(.3, 0, 0), axis=1) < .52*A.hf)
    return d, tone, hw, pale, face, a, u, hp[:, 1]

# ------------------------------------------------------------------ materiais
def coat_material(name, dark, light, cream, seed):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    def N(t, **k):
        n = nt.nodes.new(t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def attr(nm): return N('ShaderNodeAttribute', attribute_name=nm)
    def math_(op, a, b=None, c=None):
        n = N('ShaderNodeMath', operation=op)
        for i, x in enumerate((a, b, c)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L(x, n.inputs[i])
        return n.outputs[0]
    def ss(x, a, b):
        n = N('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for i, v in ((0, x), (1, a), (2, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L(v, n.inputs[i])
        return n.outputs[0]
    def mix(f, a, b):
        n = N('ShaderNodeMix', data_type='RGBA')
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (tuple, float, int)): n.inputs[i].default_value = v if not isinstance(v, tuple) else (*v, 1)
            else: L(v, n.inputs[i])
        return n.outputs[2]
    rest = attr('rest_co').outputs['Vector']
    def noise(scale, detail=3):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L(rest, n.inputs['Vector']); return n.outputs['Fac']
    k = N('ShaderNodeSeparateColor'); L(attr('coat_k').outputs['Color'], k.inputs[0])   # R tom, G palidez, B pele escura
    k2 = N('ShaderNodeSeparateColor'); L(attr('coat_m').outputs['Color'], k2.inputs[0])  # R rosto, G crina/topo, B sujeira
    d = attr('coat_d').outputs['Fac']; hw = attr('coat_w').outputs['Fac']
    n1 = noise(16, 3); n2 = noise(3.0, 2); hair = noise(140, 2)
    dn = math_('ADD', d, math_('MULTIPLY', math_('SUBTRACT', n1, .5), .030))
    patch = ss(math_('SUBTRACT', dn, hw), -.006, .006)
    patch = math_('MULTIPLY', patch, math_('SUBTRACT', 1, math_('MULTIPLY', k.outputs[1], .95)))
    patch = math_('MULTIPLY', patch, math_('SUBTRACT', 1, math_('MULTIPLY', k2.outputs[0], .55)))
    # placa: centro mais escuro, borda mais avermelhada, tom por placa
    br = mix(ss(dn, .02, .13), light, dark)
    br = mix(math_('MULTIPLY', k.outputs[0], .55), br, tuple(.55*a+.45*b for a, b in zip(light, dark)))
    cr = mix(ss(n2, .35, .7), cream, tuple(c*.80 for c in cream))
    col = mix(patch, cr, br)
    col = mix(math_('MULTIPLY', ss(hair, .35, .75), .22), col, (.10, .055, .025))
    col = mix(math_('MULTIPLY', k2.outputs[2], .45), col, (.20, .15, .10))
    col = mix(math_('MULTIPLY', k2.outputs[1], .85), col, (.16, .065, .025))
    col = mix(k.outputs[2], col, (.028, .022, .019))
    b = N('ShaderNodeBsdfPrincipled'); L(col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .62; b.inputs['Specular IOR Level'].default_value = .30
    b.inputs['Sheen Weight'].default_value = .12; b.inputs['Sheen Roughness'].default_value = .45
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .006
    L(math_('ADD', hair, math_('MULTIPLY', noise(38, 2), 1.5)), bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    o = N('ShaderNodeOutputMaterial'); L(b.outputs[0], o.inputs[0]); m.diffuse_color = (*dark, 1)
    return m

def simple_material(name, col, rough, spec=.5, coat_=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Coat Weight'].default_value = coat_; m.diffuse_color = (*col, 1)
    return m

# ------------------------------------------------------------------ montagem da malha final
def K_(W, hh, K, nk, n):
    X = np.zeros((len(W), n)); X[:, nk] = K*(1-hh)[:, None]; return X

def build_mesh(name, A, spec, arm, bones, col, mats):
    names = [b[0] for b in bones]; ni = {n: i for i, n in enumerate(names)}
    co, faces, ed, lap = A.shell
    W = heat_weights(co, faces, arm, names, lap)
    ok = W.sum(1) > .2                          # ilhas onde o heat falhou: preencher por difusao
    print(name, 'verts', len(co), 'sem peso', int((~ok).sum()))
    W[ok] /= W[ok].sum(1)[:, None]; W[~ok] = 0
    for i in range(400):
        if ok.all(): break
        X = lap(W); s_ = X.sum(1); new = ~ok & (s_ > 1e-6); W[new] = X[new]/s_[new][:, None]; ok |= new
    # pescoco: pesos analiticos pela projecao na linha central, sobrepostos ao resultado do heat
    N = np.array(A.neckJ); seg = np.linspace(0, 1, 8)
    best = np.full(len(co), 1e9); par = np.zeros(len(co))
    for i in range(7):
        ab = N[i+1]-N[i]; t = np.clip(((co-N[i])@ab)/(ab@ab), 0, 1); d = np.linalg.norm(co-N[i]-t[:, None]*ab, axis=1); m = d < best; best[m] = d[m]; par[m] = (i+t[m])
    nk = [ni[f'neck{i+1}'] for i in range(7)]
    tot = W[:, nk].sum(1)+W[:, ni['head']]
    K = np.exp(-((par[:, None]-(np.arange(7)+.5))/.85)**2); K /= K.sum(1)[:, None]
    hw_ = W[:, ni['head']].copy(); hp = (co-A.H(0, 0, 0))/A.hf; along = hp@A.hF
    oncr = np.linalg.norm(co-A.H(.28, 0, .02), axis=1) < .50*A.hf
    nb = N[7]-N[6]; nb = nb/np.linalg.norm(nb)+A.hF; nb /= np.linalg.norm(nb); hh = np.where(np.linalg.norm(co-A.H(.24, 0, 0), axis=1) < .60*A.hf, SMOOTH(hp@nb, -.15, .10), 0); hh = np.where((hp@A.hU > .07) & (along > -.12), 1, hh)
    for i, n in enumerate(nk): W[:, n] = tot*(1-hh)*K[:, i]
    W[hh > 0] = W[hh > 0]*0+K_(W, hh, K, nk, len(names))[hh > 0]; W[:, ni['head']] = np.where(hh > 0, hh, W[:, ni['head']]*0)
    # mandibula
    jm = SMOOTH(-(hp@A.hU)-(.030+.05*(1-SMOOTH(along, .1, .5))), 0, .025)*SMOOTH(along, .10, .30)*hh
    W[:, ni['jaw']] = W[:, ni['head']]*jm; W[:, ni['head']] *= 1-jm
    W /= np.maximum(W.sum(1), 1e-6)[:, None]
    zz = co[:, 2]/A.lf; mk = (SMOOTH(zz, 1.35, 1.9))[:, None]*(1-hh)[:, None]
    for i in range(14): W = W+.6*mk*(lap(W)-W)
    th = SMOOTH(np.linalg.norm(co-A.H(-.04, 0, -.10), axis=1)/A.hf, .30, .16)[:, None]*(1-jm)[:, None]     # garganta/nuca
    for i in range(16): W = W+.5*th*(lap(W)-W)
    nr = normals(co, faces)
    d, tone, hw, pale, face, a, u, y = coat(A, co, nr, spec['seed'], spec.get('patch', 1.0))
    hd = np.linalg.norm(co-A.H(.3, 0, 0), axis=1) < .55*A.hf
    ay = np.abs(y); dark = np.zeros(len(co))
    g = lambda c, r: np.exp(-(((a-c[0])/r[0])**2+((ay-c[1])/r[1])**2+((u-c[2])/r[2])**2))
    dark = np.maximum(dark, .95*g((.625, .050, .022), (.022, .022, .013)))          # narinas
    dark = np.maximum(dark, .85*g((.158, .108, .035), (.045, .03, .026)))           # contorno do olho
    mouth = np.exp(-((u+.026+.03*(1-SMOOTH(a, .36, .6)))/.006)**2)*SMOOTH(a, .36, .44)
    dark = np.maximum(dark, .75*mouth)
    dark = np.maximum(dark, .30*SMOOTH(a, .54, .64))                                # focinho acinzentado
    tips = SMOOTH(u+a*.3, .205, .235)*(a < .12); dark = np.maximum(dark, tips)       # pontas dos ossicones
    dark *= hd
    dark = np.maximum(dark, .5*(1-SMOOTH(co[:, 2], .09, .13)))
    co = co-nr*(.010*A.hf*np.clip(g((.628, .052, .022), (.016, .02, .010)), 0, 1)*hd)[:, None]-nr*(.005*mouth*hd)[:, None]
    brow = .8*face*SMOOTH(u, .03, .08)*(1-SMOOTH(a, .40, .52))                       # testa/nariz pardos
    dirt = 1-SMOOTH(zz, .15, .9)
    VV = [co]; FF = list(faces); MI = [0]*len(faces); WW = [W]; DD = [d]; HW = [hw]
    KK = [np.stack([tone, pale, dark, np.ones_like(d)], 1)]; MM = [np.stack([face, brow, dirt, np.ones_like(d)], 1)]
    cnt = [len(co)]
    def add(v, f, w, mat, k=(0.5, 1, 0), m=(0, 0, 0)):
        n = len(v); k0 = cnt[0]; VV.append(v); FF.extend(tuple(i+k0 for i in q) for q in f); MI.extend([mat]*len(f))
        if not isinstance(w, np.ndarray): x = np.zeros((n, len(names))); x[:, ni[w]] = 1; w = x
        k = np.asarray(k, float); m = np.asarray(m, float)
        WW.append(w); DD.append(np.zeros(n)); HW.append(np.full(n, .02))
        KK.append(np.concatenate([np.broadcast_to(k, (n, 3)), np.ones((n, 1))], 1)); MM.append(np.concatenate([np.broadcast_to(m, (n, 3)), np.ones((n, 1))], 1)); cnt[0] += n
    hf = A.hf; Rh = np.stack([A.hF, V(0, 1, 0), A.hU], 1); rng = np.random.default_rng(spec['seed']+7)
    kd = kdtree.KDTree(len(co)); [kd.insert(Vector(p), i) for i, p in enumerate(co)]; kd.balance()
    near = lambda v: np.array([W[kd.find(Vector(p))[1]] for p in v])
    for sd, yy in (('L', 1), ('R', -1)):
        # olho, palpebra, cilios
        ec = A.H(.158, .0965*yy, .034); v, f = ellipsoid(ec, (.0265*hf,)*3, Rh, 10); add(v, f, 'head', 2)
        v, f, _ = loft([(*A.H(.158+.034*math.cos(t), (.104+.006*math.sin(t))*yy, .034+.026*math.sin(t)), .008*hf, .008*hf, .007*hf) for t in np.linspace(-.35, math.pi+.35, 9)], 6, .01, lat=V(0, 1, 0)); add(v, f, 'head', 0, k=(0, 1, .55))
        # orelha: folha concava
        b0 = A.H(-.010, .075*yy, .045); tip = A.H(-.075, .275*yy, .085); ax = tip-b0; Ln = np.linalg.norm(ax); ax /= Ln
        fw = A.hF-(A.hF@ax)*ax; fw /= np.linalg.norm(fw); up = np.cross(ax, fw)*yy; up = up if up[2] > 0 else -up
        vo = []; nu, nv = 12, 9
        for lay in (0, 1):
            for i in range(nu):
                t = i/(nu-1); wd = (.012+.040*math.sin(math.pi*min(1, t**.72))**.85*(1-.25*t)) if t < 1 else .002
                for j in range(nv):
                    q = 2*j/(nv-1)-1; vo.append(b0+ax*Ln*t+hf*(up*wd*q-fw*(.55*wd*(1-q*q)+(.006 if lay else 0)*(1-abs(q)**3))))
        fo = [(l*nu*nv+i*nv+j, l*nu*nv+i*nv+j+1, l*nu*nv+(i+1)*nv+j+1, l*nu*nv+(i+1)*nv+j) for l in (0, 1) for i in range(nu-1) for j in range(nv-1)]
        kk = np.array([(0, 1, .12*(1-l)+.10*(i > 9)) for l in (0, 1) for i in range(nu) for j in range(nv)])
        mm = np.array([(0, .35*l*(1-i/nu), .3*(1-l)) for l in (0, 1) for i in range(nu) for j in range(nv)])
        add(np.array(vo), fo, 'ear'+sd, 0, k=kk, m=mm)
        # cascos fendidos
        for leg, nm in (('fore', 'fpas'), ('hind', 'hpas')):
            tip = A.J[leg+sd][-1]
            for q in (1, -1):
                y0 = tip[1]+q*.030
                v, f, _ = loft([(tip[0]-.075, y0-q*.002, .115, .050, .050, .029), (tip[0]-.065, y0, .075, .056, .060, .032), (tip[0]-.055, y0+q*.003, .03, .066, .066, .035), (tip[0]-.05, y0+q*.004, .0, .070, .070, .037)], 14, .03); add(v, f, nm+sd, 1)
    # cauda (nao cabe no voxel): cilindro + tufo
    T_ = np.array(A.tail); rad = [.046, .036, .027, .022, .018, .015, .010]
    st = [(*(p if i else p+V(.06, 0, .03)), r, r, r) for i, (p, r) in enumerate(zip(T_, rad))]; st = st[:6]+[(*((T_[5]+T_[6])/2), .008, .008, .008)]
    v, f, _ = loft(st, 10, .03)
    def tw(v):
        x = np.zeros((len(v), len(names))); z = v[:, 2]
        zj = T_[:, 2]; p = np.interp(-z, -zj, np.arange(7)); k = np.exp(-((p[:, None]-(np.arange(6)+.5))/.6)**2); k /= k.sum(1)[:, None]
        base = SMOOTH(p, 0, .5); x[:, [ni[f'tail{i+1}'] for i in range(6)]] = k*base[:, None]; x[:, ni['pelvis']] = 1-base; return x
    z = v[:, 2]; add(v, f, tw(v), 0, k=np.stack([z*0, z*0+.9, SMOOTH(-z, -1.6*A.lf, -1.25*A.lf)*.7], 1), m=np.stack([z*0, .55*SMOOTH(np.sin(z*38+np.cos(z*17)*1.5), -.5, .1)*SMOOTH(z, 1.5*A.lf, 1.8*A.lf), z*0], 1))
    vb = []; fb = []
    def blade(p, dr, ln, wd, bend, side):
        k = len(vb)
        for t, w in ((0, 1), (.35, 1.0), (.7, .7), (1, .12)):
            c = p+dr*ln*t+bend*t*t; vb.append(c+side*wd*w); vb.append(c-side*wd*w)
        fb.extend((k+2*i, k+2*i+1, k+2*i+3, k+2*i+2) for i in range(3))
    for i in range(170):
        t = rng.random()**1.2; p = T_[5]+(T_[4]-T_[5])*(.75-1.4*t); an = rng.uniform(0, 2*np.pi); o = V(math.cos(an), math.sin(an), 0)
        blade(p+o*.010, V(o[0]*.10, o[1]*.10, -1), rng.uniform(.38, .60)*(1-.35*t), .0055, o*.015+V(0, 0, 0), V(-math.sin(an), math.cos(an), 0))
    v = np.array(vb); add(v, fb, tw(v), 3)
    # crina: escova ereta ao longo da nuca, sobre a superficie real
    S, T, U = A.neck_rings; c = A.W(S[:, :3]); up = c+U*S[:, 3:4]; s0 = np.argmin(np.abs(S[:, 0]-.62)); vb = []; fb = []
    top = up[s0:]; Lc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(top, axis=0), axis=1))]); Uq = U[s0:]; Tq = T[s0:]
    nf = 170                                             # lamina continua sob as cerdas
    for i in range(nf+1):
        t = i/nf*Lc[-1]*1.02; x = t/Lc[-1]; p, uu = (np.array([np.interp(t, Lc, M[:, k]) for k in range(3)]) for M in (top, Uq)); p = np.array(kd.find(Vector(p))[0])*V(1, 0, 1)
        h = (.030+.062*float(SMOOTH(x, 0, .22)))*(1-.25*float(SMOOTH(x, .9, 1.02)))*(.6+.4*A.nf)*rng.uniform(.72, .92)
        vb += [p-uu*.015+V(0, .013, 0), p+uu*h*.6+V(0, .010, 0), p+uu*h, p+uu*h*.6-V(0, .010, 0), p-uu*.015-V(0, .013, 0)]
        if i: k = len(vb)-10; fb += [(k+j, k+j+1, k+j+6, k+j+5) for j in range(4)]
    for i in range(980):
        t = (i+rng.random())/980*Lc[-1]*1.03; p = np.array([np.interp(t, Lc, top[:, k]) for k in range(3)]); uu = np.array([np.interp(t, Lc, Uq[:, k]) for k in range(3)]); tt = np.array([np.interp(t, Lc, Tq[:, k]) for k in range(3)])
        x = t/Lc[-1]; h = (.030+.062*SMOOTH(x, 0, .22))*(1-.25*SMOOTH(x, .9, 1.02))*(.6+.4*A.nf)
        q = kd.find(Vector(p))[0]; p = np.array(q)*V(1, 0, 1)
        lat = rng.normal(0, .010); dr = uu+tt*rng.uniform(.0, .16)+V(0, lat*7+rng.normal(0, .04), 0); dr /= np.linalg.norm(dr)
        sd = tt*rng.uniform(.6, 1)+V(0, rng.uniform(-.8, .8), 0); sd /= np.linalg.norm(sd)
        blade(p+V(0, lat, 0)-uu*.012, dr, h*rng.uniform(.75, 1.12)+.012, .0065, V(0, 0, 0), sd)
    v = np.array(vb); add(v, fb, near(v), 4)
    # ---- objeto final
    v = np.concatenate(VV); w = np.concatenate(WW)
    me = mesh_from(name, v, FF); ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('material_index', np.array(MI, 'i')); me.polygons.foreach_set('use_smooth', np.ones(len(FF), bool))
    def at(n, t, x, key='value'): me.attributes.new(n, t, 'POINT').data.foreach_set(key, np.ascontiguousarray(x, 'f').ravel())
    at('rest_co', 'FLOAT_VECTOR', v+spec['seed']*3.7, 'vector'); at('coat_d', 'FLOAT', np.concatenate(DD)); at('coat_w', 'FLOAT', np.concatenate(HW))
    at('coat_k', 'FLOAT_COLOR', np.concatenate(KK), 'color'); at('coat_m', 'FLOAT_COLOR', np.concatenate(MM), 'color')
    o4 = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, o4, 1); w4 /= w4.sum(1)[:, None]
    gs = [ob.vertex_groups.new(name=n) for n in names]
    for i in range(len(v)):
        for j in range(4):
            if w4[i, j] > .004: gs[o4[i, j]].add((i,), float(w4[i, j]), 'REPLACE')
    md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm; ob.parent = arm
    me.calc_loop_triangles(); return ob, len(me.loop_triangles)

# ------------------------------------------------------------------ cinematica
cx = lambda v: complex(v[0], v[2])             # plano sagital; Ry(t) = multiplicar por e^{-it}
class Rig:
    def __init__(s, A, bones, arm):
        s.A, s.arm = A, arm; s.names = [b[0] for b in bones]; s.par = {b[0]: b[1] for b in bones}
        s.head = {b[0]: b[2] for b in bones}; s.tail = {b[0]: b[3] for b in bones}
        s.R = {b.name: np.array(b.matrix_local.to_3x3()) for b in arm.data.bones}
        s.err = 0.; s.dbg = {}; s.keys = {n: [] for n in s.names}; s.loc = []
    def begin(s, loc, D):
        s.D = {'root': D}; s.P = {'root': s.head['root']+loc}; s.rl = loc
    def fk(s, n, D):
        p = s.par[n]; s.P[n] = s.P[p]+s.D[p]@(s.head[n]-s.head[p]); s.D[n] = D
    def tip(s, n): return s.P[n]+s.D[n]@(s.tail[n]-s.head[n])
    def _lat(s, chain, target, Dp):
        v = Dp.T@(target-s.P[chain[0]]); y0 = s.head[chain[-1]][1]-s.head[chain[0]][1]
        r = math.hypot(v[1], v[2]); base = math.atan2(v[2], v[1]); al = math.acos(max(-1, min(1, y0/r)))-base
        # das duas solucoes, a de menor rotacao
        c = [al, -math.acos(max(-1, min(1, y0/r)))-base]; c = [(k+math.pi) % (2*math.pi)-math.pi for k in c]
        al = min(c, key=abs); w = Rx(al)@v
        return -al, complex(w[0], w[2])
    def fore(s, sd, toe, pitch, flex, scap):
        n = ['scap'+sd, 'hum'+sd, 'farm'+sd, 'cann'+sd, 'fpas'+sd]; s.fk(n[0], s.D['chest']@Ry(scap))
        Dp = Ry(pitch); fet = toe-Dp@(s.tail[n[4]]-s.head[n[4]]); B = s.D['chest']; p = s.par[n[1]]
        s.P[n[1]] = s.P[p]+s.D[p]@(s.head[n[1]]-s.head[p])
        al, v = s._lat(n[1:], fet, B); h, f, c = [cx(s.tail[k]-s.head[k]) for k in n[1:4]]
        st = f+c*np.exp(-1j*flex); a, b = abs(h), abs(st); d = abs(v); dc = min(max(d, abs(a-b)+1e-3), a+b-1e-4); s.err = max(s.err, abs(d-dc))
        g = math.acos((a*a+dc*dc-b*b)/(2*a*dc)); e = v/d*a*np.exp(-1j*g)          # cotovelo para tras
        th = -np.angle(e/h); tf = -np.angle((v/d*dc-e)/st); q = Rx(al)
        s.fk(n[1], B@q@Ry(th)); s.fk(n[2], B@q@Ry(tf)); s.fk(n[3], B@q@Ry(tf+flex)); s.fk(n[4], Dp)
        s.err = max(s.err, np.linalg.norm(s.tip(n[4])-toe)); s.dbg['fore'] = max(s.dbg.get('fore', 0), np.linalg.norm(s.tip(n[4])-toe))
    def hind(s, sd, toe, pitch):
        n = ['fem'+sd, 'tib'+sd, 'meta'+sd, 'hpas'+sd]; Dp = Ry(pitch); fet = toe-Dp@(s.tail[n[3]]-s.head[n[3]]); B = s.D['pelvis']; p = s.par[n[0]]
        s.P[n[0]] = s.P[p]+B@(s.head[n[0]]-s.head[p]); al, v = s._lat(n, fet, B); a, b, c = [cx(s.tail[k]-s.head[k]) for k in n[:3]]
        f = lambda q: a+b*np.exp(-1j*q)+c*np.exp(-1j*q*.05); lo, hi = -.55, 1.5
        for _ in range(40):
            m = (lo+hi)/2
            if abs(f(m)) > abs(v): lo = m
            else: hi = m
        q = (lo+hi)/2; t = -np.angle(v/f(q)); r = Rx(al)
        s.fk(n[0], B@r@Ry(t)); s.fk(n[1], B@r@Ry(t+q)); s.fk(n[2], B@r@Ry(t+q*.05)); s.fk(n[3], Dp); s.err = max(s.err, np.linalg.norm(s.tip(n[3])-toe)); s.dbg['hind'] = max(s.dbg.get('hind', 0), np.linalg.norm(s.tip(n[3])-toe))
    def neck(s, p0, p1, y0, y1, hp, hy, hr, jaw=0, jawy=0):
        """p0/p1: inclinacao (rad, + = para baixo) na base/topo; y0/y1 guinada; hp/hy/hr cabeca relativa ao repouso, no mundo do corpo."""
        for i in range(7):
            t = i/6; k = SMOOTH(t, -.35, .75); s.fk(f'neck{i+1}', s.D['chest']@Rz(y0+(y1-y0)*t)@Ry(p0*min(1, .30+.28*i)+(p1-p0)*float(k)))
        s.fk('head', s.D['chest']@Rz(hy)@Ry(hp)@Rx(hr)); s.fk('jaw', s.D['head']@Rz(jawy)@Ry(jaw))
    def ear(s, sd, fwd, up):
        y = 1 if sd == 'L' else -1; s.fk('ear'+sd, s.D['head']@Rz(-y*fwd)@Rx(y*up))
    def tl(s, sw, bk):
        """sw/bk: listas de 6 angulos cumulativos (lateral, para tras)."""
        for i in range(6): s.fk(f'tail{i+1}', s.D['pelvis']@Rx(sw[i])@Ry(bk[i]))
    def record(s):
        s.loc.append(s.R['root'].T@s.rl)
        for n in s.names:
            p = s.par[n]; Dp = s.D[p] if p else np.eye(3); M = s.R[n].T@Dp.T@s.D[n]@s.R[n]; q = Matrix(M.tolist()).to_quaternion()
            if s.keys[n] and q.dot(s.keys[n][-1]) < 0: q.negate()
            s.keys[n].append(q)
    def bake(s, frames, name):
        from bpy_extras import anim_utils
        ob = s.arm; act = bpy.data.actions.new(name); ad = ob.animation_data_create(); ad.action = act
        slot = act.slots.new('OBJECT', ob.name); ad.action_slot = slot
        cb = anim_utils.action_ensure_channelbag_for_slot(act, slot)
        def curve(path, i, y, grp):
            y = np.asarray(y); fr = np.asarray(frames, float)
            if np.ptp(y) < 1e-6: fr, y = fr[:1], y[:1]
            fc = cb.fcurves.new(path, index=i, group_name=grp); fc.keyframe_points.add(len(fr)); fc.keyframe_points.foreach_set('co', np.stack([fr, y], 1).ravel())
            fc.keyframe_points.foreach_set('interpolation', np.full(len(fr), bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['LINEAR'].value)); fc.update()
        for n in s.names:
            ob.pose.bones[n].rotation_mode = 'QUATERNION'; q = np.array(s.keys[n])
            for i in range(4): curve(f'pose.bones["{n}"].rotation_quaternion', i, q[:, i], n)
        l = np.array(s.loc)
        for i in range(3): curve('pose.bones["root"].location', i, l[:, i], 'root')

def wob(t, seed, f=.25, n=3):
    """ruido suave deterministico ~[-1,1]"""
    r = np.random.default_rng(seed); return sum(math.sin(2*math.pi*f*r.uniform(.6, 1.7)*t+r.uniform(0, 6.28))/(i+1) for i in range(n))/1.5
def keyf(t, K):
    """curva por poses-chave com aceleracao suave entre elas"""
    for (t0, a), (t1, b) in zip(K[:-1], K[1:]):
        if t <= t1:
            u = min(1, max(0, (t-t0)/(t1-t0))); u = u*u*u*(u*(6*u-15)+10); return a+(b-a)*u
    return K[-1][1]
def pulse(t, t0, w):
    u = (t-t0)/w; return math.sin(math.pi*u)**2 if 0 < u < 1 else 0.
def tail_fn(t, seed, amp, f=.55):
    r = np.random.default_rng(seed); ph = r.uniform(0, 6.28); en = .35+.65*max(0, wob(t, seed+1, .14)+.35)
    sw = [amp*en*(.35+.16*i)*math.sin(2*math.pi*f*t+ph-.42*i)+.03*wob(t, seed+9, .3) for i in range(6)]
    bk = [-.03+amp*.18*en*math.sin(4*math.pi*f*t+ph-.5*i) for i in range(6)]
    return sw, bk
def ears(rig, t, seed, flicks, base=.1):
    for k, sd in enumerate('LR'):
        f = base+.10*wob(t, seed+k, .3); u = .06*wob(t, seed+5+k, .22)
        for (ft, fs, a) in flicks:
            if fs == sd or fs == 'B':
                x = (t-ft)/.42
                if 0 < x < 1: f += a*math.sin(3*math.pi*x)*(1-x)*1.3; u += -.45*a*math.sin(math.pi*x)
        rig.ear(sd, f, u)

D2 = math.radians
FEET = lambda A: {k: A.J[k][-1] for k in ('foreL', 'foreR', 'hindL', 'hindR')}

def stand(rig, t, feet, off, D, seed, scap=(0, 0)):
    """corpo parado: respiracao/transferencia de peso com cascos fixos"""
    o = np.array(off, float)+V(.010*wob(t, seed, .13), .018*wob(t, seed+1, .11), .004*math.sin(2*math.pi*.28*t+seed))
    rig.begin(o, D@Rx(.008*wob(t, seed+1, .11)))
    b = .006*math.sin(2*math.pi*.28*t+seed)
    rig.fk('pelvis', rig.D['root']@Rx(.012*wob(t, seed+3, .1))); rig.fk('chest', rig.D['root']@Ry(b))
    for i, sd in enumerate('LR'):
        rig.fore(sd, feet['fore'+sd], 0, .02, scap[i]); rig.hind(sd, feet['hind'+sd], 0)

class Gait:
    """Passo em sequencia lateral (quase 'pacing'): posterior e anterior do mesmo lado quase juntos."""
    DUTY = .655; LAG = {'hindL': 0., 'foreL': .13, 'hindR': .5, 'foreR': .63}
    def __init__(g, prog, phase, tmax, feet, tstop=1e9, side=0.0):
        """prog(t) = avanco do corpo; phase(t) = fase acumulada (passadas)"""
        g.prog, g.feet = prog, feet; ts = np.arange(-4, tmax+6, 1/480.); ph = np.array([phase(t) for t in ts]); g.ev = {}
        for k, lag in g.LAG.items():
            x = ph-lag; n0, n1 = math.floor(x[0])+1, math.floor(x[-1])      # n + 0 = levanta; n + (1-DUTY) = pousa
            up = [np.interp(n, x, ts) for n in range(n0, n1+1)]; dn = [np.interp(n+1-g.DUTY, x, ts) if n+1-g.DUTY < x[-1] else None for n in range(n0, n1+1)]
            q = [(u, d) for u, d in zip(up, dn) if d is not None and u < tstop]; g.ev[k] = q
    def stance_x(g, a, b):
        return .5*(g.prog(a)+g.prog(b)) if b is not None else g.prog(1e3)
    def foot(g, k, t, lift, toe):
        """-> posicao da ponta do casco, pitch, fator de balanco (u em 0..1) ou None no apoio"""
        ev = g.ev[k]; base = g.feet[k]
        for i, (u, d) in enumerate(ev):
            prev = g.stance_x(ev[i-1][1] if i else u-(d-u)*1.9, u); nxt = g.stance_x(d, ev[i+1][0] if i+1 < len(ev) else None)
            if t < u:
                w = SMOOTH(t, u-.30*(u-(ev[i-1][1] if i else u-1)), u); return base+V(prev, 0, 0), .55*float(w)**1.6*toe, None
            if t <= d:
                s = (t-u)/(d-u); e = s*s*(3-2*s)
                stepf = min(1, abs(nxt-prev)/1.2)
                h = lift*(math.sin(math.pi*s**.80)**1.25)*(.35+.65*stepf)
                pit = (.55*(1-SMOOTH(s, .0, .22))+.95*math.sin(math.pi*min(1, s/.72))**1.3*(.4+.6*stepf)-.16*math.sin(math.pi*SMOOTH(s, .62, 1.0)))*toe
                return base+V(prev+(nxt-prev)*e, 0, h), float(pit), s
        return base+V(g.stance_x(ev[-1][1], None) if ev else g.prog(1e3), 0, 0), 0., None

def walk_frame(rig, g, t, amp, ph, drop, liftf, lifth):
    """corpo + pernas; amp 0..1 escala das oscilacoes, ph fase (passadas)"""
    w = 2*math.pi*ph; bob = .022*amp*math.cos(2*w-2*math.pi*.42); sway = .030*amp*math.sin(w+1.15)
    rig.begin(V(g.prog(t), sway, -drop+bob), Ry(.010*amp*math.sin(2*w+.4))@Rx(.016*amp*math.sin(w+1.0))@Rz(.012*amp*math.sin(w)))
    rig.fk('pelvis', rig.D['root']@Rz(.045*amp*math.sin(w+.5))@Rx(.030*amp*math.sin(w+2.2)))
    rig.fk('chest', rig.D['root']@Rz(-.030*amp*math.sin(w+.3))@Rx(-.016*amp*math.sin(w+1.6)))
    for sd in 'LR':
        k = 'fore'+sd; toe, pit, s = g.foot(k, t, liftf, 1.0); dx = toe[0]-g.feet[k][0]-g.prog(t)
        fl = 0.02
        if s is not None: fl += 1.05*math.sin(math.pi*min(1, s/.90)**.85)**1.5*min(1, amp+.25)
        rig.fore(sd, toe, pit, fl, -.17*dx)
        toe, pit, s = g.foot('hind'+sd, t, lifth, .85); rig.hind(sd, toe, pit)

# ------------------------------------------------------------------ individuos
RED, TAN = (.150, .050, .017), (.265, .105, .036)
SPECS = [
 dict(name='G1', pos=(-9.5, 92.0), yaw=-20, h=5.15, seed=11, anat=dict(male=True, bulk=1.05, neck=1.03), dark=(.105, .036, .014), light=(.205, .078, .028), cream=(.60, .45, .28), patch=1.05),
 dict(name='G2', pos=(-5.2, 85.6), yaw=33, h=4.65, seed=23, anat=dict(bulk=1.0), dark=(.170, .060, .020), light=(.290, .118, .040), cream=(.66, .51, .33), patch=.95),
 dict(name='G3', pos=(0.0, 84.0), yaw=-6, h=4.85, seed=37, anat=dict(bulk=.97, neck=1.01), dark=RED, light=TAN, cream=(.68, .54, .36), patch=1.0),
 dict(name='G4', pos=(2.2, 104.0), yaw=11, h=5.0, seed=41, anat=dict(bulk=1.0), dark=(.135, .044, .015), light=(.250, .095, .032), cream=(.64, .49, .31), patch=1.02),
 dict(name='G5', pos=(-1.5, 108.0), yaw=8, h=3.2, seed=59, anat=dict(neck=.80, head=1.17, bulk=.90, legs=1.06, body=.88), dark=(.210, .080, .027), light=(.330, .145, .052), cream=(.70, .55, .37), patch=.88),
]

def animate(sp, rig, A, k):
    """poses em funcao do tempo; k = escala do objeto (metros reais = local*k)"""
    n = sp['name']; F = {a: b.copy() for a, b in FEET(A).items()}; I = np.eye(3)
    fr = range(0, C.FRAMES+3); step = None
    if n in ('G4', 'G5'):
        if n == 'G4':
            v = 1.08/k; T = 1.92; prog = lambda t: v*t; phase = lambda t: t/T+.31; amp = lambda t: 1.; g = Gait(prog, phase, 11, F)
        else:
            # desacelera e para em ~5.6 s
            F['foreR'] += V(-.13, 0, 0); F['hindL'] += V(-.16, 0, 0); F['hindR'] += V(.05, 0, 0); v0 = .62/k; t1 = 5.4; T = 1.75
            def prog(t):
                t = min(t, t1); a = 2.6
                return v0*t if t < t1-a else v0*(t1-a)+v0*((t-t1+a)-(t-t1+a)**3/a**2+(t-t1+a)**4/(2*a**3))
            def phase(t): return t/T+.55
            amp = lambda t: 1-float(SMOOTH(t, 3.6, 5.8)); g = Gait(prog, phase, 11, F, tstop=t1-.35)
    for f in fr:
        t = (f-1)/C.FPS
        if n == 'G1':       # vigia: olha em volta, cauda abanando
            f2 = dict(F); f2['foreR'] = F['foreR']+V(-.16, 0, 0); f2['foreL'] = F['foreL']+V(.05, .02, 0); f2['hindL'] = F['hindL']+V(-.18, 0, 0); f2['hindR'] = F['hindR']+V(.12, 0, 0)
            stand(rig, t, f2, (0, 0, -.012), I, 3)
            y = keyf(t, [(0, .30), (.9, .32), (2.9, -.42), (4.9, -.50), (7.0, .62), (8.6, .70), (10.2, .25)])
            p = keyf(t, [(0, -.02), (2.8, .04), (5, .02), (7, -.07), (10.2, 0)])
            hd = keyf(t, [(0, .34), (.6, .36), (2.4, -.62), (4.7, -.72), (6.5, .95), (8.4, 1.0), (10.2, .3)])
            rig.neck(p+.012*wob(t, 4), p*1.2+.02*wob(t, 5), y*.18, y*.75, .10+.05*wob(t, 6, .3)-.06*math.sin(hd), hd, .04*wob(t, 7), 0.0, 0)
            ears(rig, t, 60, [(1.9, 'L', .6), (4.3, 'R', .7), (8.1, 'B', .6)]); rig.tl(*tail_fn(t, 12, .62, .62))
        elif n == 'G2':     # pescoco baixo, mastigando na arvorezinha
            f2 = dict(F); f2['foreL'] = F['foreL']+V(.20, .03, 0); f2['foreR'] = F['foreR']+V(-.10, -.02, 0); f2['hindR'] = F['hindR']+V(-.16, 0, 0); f2['hindL'] = F['hindL']+V(.08, 0, 0)
            stand(rig, t, f2, (.02, 0, -.02), Ry(.015), 21)
            pull = pulse(t, 2.7, .9)+.8*pulse(t, 7.3, .8); reach = keyf(t, [(0, 0), (1.6, 0), (2.6, 1), (3.6, .15), (6.2, .1), (7.2, 1.1), (8.3, .2), (10.3, 0)])
            p = .84+.07*reach-.07*pull+.015*wob(t, 24, .3); ch = 2*math.pi*1.15*t; c_on = 1-.8*min(1, pulse(t, 2.0, 1.1)+pulse(t, 6.6, 1.0))
            yy = .34+.10*wob(t, 25, .12)
            rig.neck(p*.78, p, yy*.35, yy, .30-.12*reach+.10*pull+.012*math.sin(ch)*c_on+.03*wob(t, 26, .3), yy+.12*wob(t, 27, .16), .10*wob(t, 28, .17)+.05*pull, .055*(1+math.sin(ch))*c_on+.09*reach*(1-c_on), .075*math.cos(ch)*c_on)
            ears(rig, t, 80, [(1.2, 'R', .7), (3.9, 'B', .6), (5.6, 'L', .7), (9.0, 'R', .6)]); rig.tl(*tail_fn(t, 33, .40, .5))
        elif n == 'G3':     # beira da lagoa: abaixa a cabeca aos poucos, anteriores abertos
            f2 = dict(F); f2['foreL'] = F['foreL']+V(.17, .20, 0); f2['foreR'] = F['foreR']+V(.05, -.20, 0); f2['hindL'] = F['hindL']+V(.02, .02, 0); f2['hindR'] = F['hindR']+V(-.20, -.02, 0)
            q = keyf(t, [(0, 0), (1.0, 0), (5.6, .62), (6.4, .64), (9.6, 1.0), (11, 1.0)])
            stand(rig, t, f2, (-.02-.05*q, 0, -.045-.045*q), Ry(.045*q), 41, scap=(-.05, -.03))
            p = -.02+1.13*q+.015*wob(t, 44, .25); lag = keyf(t, [(0, 0), (1.3, 0), (5.9, .62), (6.8, .64), (9.9, 1), (11, 1)])
            yaw = .10*(1-q)+.05*wob(t, 45, .13)
            rig.neck(p*.86, p*1.04, yaw*.4, yaw, .06+.62*lag+.04*wob(t, 46, .25), yaw*1.3+.10*(1-q)*wob(t, 47, .2), .03*wob(t, 48, .2))
            ears(rig, t, 90, [(.8, 'B', .5), (4.2, 'L', .7), (7.4, 'R', .8)]); rig.tl(*tail_fn(t, 52, .45, .55))
        elif n == 'G4':     # caminhada continua
            ph = phase(t); walk_frame(rig, g, t, 1, ph, .050, .13, .115); w = 2*math.pi*ph
            rig.neck(.17+.040*math.sin(2*w+1.1), .20+.055*math.sin(2*w+.75), .02*math.sin(w+.6), .035*math.sin(w+.4), .10+.030*math.sin(2*w-.3)+.02*wob(t, 66), .03*math.sin(w+.2)+.10*wob(t, 65, .1), .015*math.sin(w))
            ears(rig, t, 100, [(2.4, 'L', .6), (6.3, 'B', .6)]); sw, bk = tail_fn(t, 71, .16, .52)
            rig.tl([s_+.055*math.sin(w-.5*i) for i, s_ in enumerate(sw)], bk)
        else:               # filhote
            ph = phase(t); a = amp(t); walk_frame(rig, g, t, a, ph, .115, .11, .095); w = 2*math.pi*ph
            y = keyf(t, [(0, 0), (5.2, 0), (6.8, -.55), (8.6, -.6), (10.3, .15)])
            rig.neck(.12+.04*a*math.sin(2*w+1.1)-.10*(1-a)+.015*wob(t, 72), .13+.05*a*math.sin(2*w+.75)-.12*(1-a), y*.25, y*.8, .06+.03*a*math.sin(2*w-.3)+.04*wob(t, 73, .3), y*1.25+.05*wob(t, 74, .2), .03*wob(t, 75))
            ears(rig, t, 110, [(1.1, 'R', .7), (3.3, 'L', .8), (5.9, 'B', .9), (6.7, 'R', .8), (8.2, 'L', .9), (9.1, 'B', .7)]); rig.tl(*tail_fn(t, 82, .50, .75))
        rig.record()
    rig.bake(list(fr), n+'_anim')

def main(out, only=None):
    s = C.reset(); col = bpy.data.collections.new('GIRAFFES'); s.collection.children.link(col); tris = {}
    hoof = simple_material('GirHoof', (.030, .022, .017), .55); eye = simple_material('GirEye', (.010, .006, .004), .06, .6, 1.0); tuft = simple_material('GirTuft', (.018, .012, .010), .65, .3)
    for sp in SPECS:
        if only and sp['name'] not in only: continue
        n = sp['name']; A = Anat(**sp['anat']); A.vox = 1.0
        top = A.H(-.012, 0, .265)[2]; k = sp['h']/top; A.shell = build_shell(A); bones = skeleton(A)
        arm = make_armature(n, bones, col)
        mats = [coat_material(n+'_coat', *(tuple(.82*x for x in sp[q]) for q in ('dark', 'light')), sp['cream'], sp['seed']), hoof, eye, tuft, simple_material(n+'_mane', tuple(.75*x for x in sp['light']), .7, .25)]
        ob, tris[n] = build_mesh(n+'_body', A, sp, arm, bones, col, mats)
        rig = Rig(A, bones, arm); animate(sp, rig, A, k)
        arm.scale = (k,)*3; arm.rotation_euler = (0, 0, D2(sp['yaw'])); arm.location = (*sp['pos'], C.FIELD_Z); arm.hide_render = True
        arm['height_m'] = sp['h']
        print(n, 'tris', tris[n], 'escala %.3f' % k, 'erro IK max %.4f m' % (rig.err*k), rig.dbg, flush=True)
    s.frame_set(1); bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('TOTAL', sum(tris.values()), os.path.getsize(out)/1e6, 'MB')

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    on = [x[7:].split(',') for x in sys.argv if x.startswith('--only=')]
    main(a[0] if a else os.path.join(C.ROOT, 'assets', 'giraffes.blend'), on[0] if on else None)
