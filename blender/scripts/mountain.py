"""Cordilheira nevada: envelope por cristas -> erosao fluvial (stream power) + talude -> malha em perspectiva."""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
import common as C
from citykit import fbm, ss, _up, _nt

F = C.F_PX_REF
SKY = np.array([(-260, 372), (-120, 352), (-40, 336), (0, 322), (30, 306), (60, 288), (85, 268), (103, 255), (115, 249), (127, 254), (145, 264), (165, 270), (190, 286), (212, 297), (232, 293), (262, 296), (300, 306), (330, 319),
                (360, 340), (400, 348), (440, 353), (510, 368), (560, 372), (620, 366), (680, 345), (715, 334), (750, 340), (820, 365), (1000, 400)], float)
X0, X1, Y0, Y1 = -2900., 2900., 2100., 7300.
W = lambda px, py, d: ((px-368)/F*d, d, 2.45+(560-py)/F*d)

def envelope(h, w):
    x = np.linspace(X0, X1, w); y = np.linspace(Y0, Y1, h); X, Y = np.meshgrid(x, y); cell = x[1]-x[0]
    wx = (fbm(h, w, 900/cell, 5, 1)-.5)*420; wy = (fbm(h, w, 900/cell, 5, 2)-.5)*420; Xw, Yw = X+wx, Y+wy
    dist = np.interp(np.arange(-260, 1001, 20), [-260, 0, 115, 212, 270, 420, 560, 700, 1000], [5000, 5000, 5150, 5350, 5650, 5800, 6000, 5600, 5600])
    px = np.arange(-260, 1001, 20.); py = np.interp(px, SKY[:, 0], SKY[:, 1]); ridge = [W(a, b, d) for a, b, d in zip(px, py, dist)]
    S = W(115, 250, 5150); P2 = W(262, 296, 5640); P3 = W(420, 350, 5800); P5 = W(710, 335, 5600)
    L = [(ridge, .74), ([S, (-760, 4650, 905), (-470, 4150, 560), (-250, 3600, 300), (-150, 3000, 90)], .70), ([S, (-1270, 4620, 900), (-1390, 4050, 560), (-1500, 3500, 300), (-1650, 2900, 90)], .72),
         ([(-760, 4650, 905), (-620, 4400, 640), (-800, 3900, 380), (-820, 3300, 160)], .7), ([P2, (-260, 5100, 900), (40, 4600, 600), (180, 4000, 340), (300, 3300, 120)], .68), ([(-260, 5100, 900), (-160, 4500, 520), (-60, 3900, 270)], .7),
         ([P3, (520, 5200, 690), (700, 4600, 420), (800, 3900, 200)], .62), ([W(545, 370, 6000), (1050, 5200, 560), (1150, 4500, 300)], .62), ([P5, (1380, 5000, 720), (1500, 4300, 420), (1600, 3500, 160)], .68), ([W(0, 322, 5000), (-1850, 4300, 620), (-2000, 3600, 300)], .7)]
    E = np.full((h, w), -10.)
    for pts, sl in L:
        for (ax, ay, az), (bx, by, bz) in zip(pts[:-1], pts[1:]):
            dx, dy = bx-ax, by-ay; t = np.clip(((Xw-ax)*dx+(Yw-ay)*dy)/(dx*dx+dy*dy), 0, 1); d = np.hypot(Xw-ax-t*dx, Yw-ay-t*dy); hz = az+t*(bz-az)
            e = hz-sl*1.28*d*(1-.38*np.clip(d/1300, 0, 1)); k = 40.; m = np.maximum(E, e); E = m+k*.25*np.clip(1-np.abs(E-e)/k, 0, 1)**2
    r = 1-np.abs(fbm(h, w, 520/cell, 6, 3)*2-1); E += (r-.6)*105*ss(0, 500, E)+(fbm(h, w, 200/cell, 5, 4)-.5)*40*ss(0, 300, E)
    return np.maximum(E, -10+.012*(Y-Y0)), cell

def erode(h, cell, steps, Kf, m=.45, talus=.8, seed=0, Ac=4e4, dif=.05):
    H, Wd = h.shape; N = H*Wd; idx = np.arange(N); offs = [(-1, 0, 1), (1, 0, 1), (0, -1, 1), (0, 1, 1), (-1, -1, 2**.5), (-1, 1, 2**.5), (1, -1, 2**.5), (1, 1, 2**.5)]
    hard = .55+.9*fbm(H, Wd, 700/cell, 5, 50+seed); rng = np.random.default_rng(seed)
    for s in range(steps):
        p = np.pad(h, 1, constant_values=1e9); best = np.zeros_like(h); rec = idx.copy(); dl = np.full(N, cell)
        for dy, dx, l in offs:
            g = (h-p[1+dy:H+1+dy, 1+dx:Wd+1+dx])/(l*cell)*rng.uniform(.85, 1.15); b = g > best; best = np.where(b, g, best); bi = np.flatnonzero(b.ravel()); rec[bi] = bi+dy*Wd+dx; dl[bi] = l*cell
        dep = (rec != idx).astype('i4'); q = rec.copy()
        for _ in range(14): dep = dep+dep[q]; q = q[q]
        o = np.argsort(dep, kind='stable'); cuts = np.concatenate([[0], np.cumsum(np.bincount(dep))]); A = np.full(N, cell*cell)
        for l in range(len(cuts)-2, 0, -1): i = o[cuts[l]:cuts[l+1]]; np.add.at(A, rec[i], A[i])
        f = Kf*hard.ravel()*A**m*(A/(A+Ac))/dl; hh = h.ravel().copy()
        for l in range(1, len(cuts)-1): i = o[cuts[l]:cuts[l+1]]; hh[i] = (hh[i]+f[i]*hh[rec[i]])/(1+f[i])
        h = hh.reshape(H, Wd)
        p = np.pad(h, 1, mode='edge'); h = h+dif*(p[1:-1, :-2]+p[1:-1, 2:]+p[:-2, 1:-1]+p[2:, 1:-1]-4*h)
        for _ in range(4):  # talude
            for ax in (0, 1):
                d = np.diff(h, axis=ax); ex = np.sign(d)*np.maximum(np.abs(d)-talus*cell*(.85+.3*hard[tuple(slice(0, n) for n in d.shape)]), 0)*.25
                if ax: h[:, :-1] += ex; h[:, 1:] -= ex
                else: h[:-1] += ex; h[1:] -= ex
    return h, A.reshape(H, Wd)

def bil(a, x, y):
    H, Wd = a.shape; u = np.clip((x-X0)/(X1-X0)*(Wd-1), 0, Wd-1.001); v = np.clip((y-Y0)/(Y1-Y0)*(H-1), 0, H-1.001); i, j = u.astype(int), v.astype(int); fu, fv = u-i, v-j
    return (a[j, i]*(1-fu)+a[j, i+1]*fu)*(1-fv)+(a[j+1, i]*(1-fu)+a[j+1, i+1]*fu)*fv

def blur(a, n):
    for _ in range(n): p = np.pad(a, 1, mode='edge'); a = (p[1:-1, :-2]+p[1:-1, 2:]+p[:-2, 1:-1]+p[2:, 1:-1]+2*a)/6
    return a

def heightfield():
    h, c = envelope(470, 520); h, _ = erode(h, c, 60, .066)
    H, Wd = 1040, 1160; h = _up(h, H, Wd).astype('f8'); c = (X1-X0)/(Wd-1); r = 1-np.abs(fbm(H, Wd, 120/c, 5, 7)*2-1); h += (r-.6)*18*ss(60, 500, h); h, A = erode(h, c, 16, .035, talus=1.0, seed=3, Ac=1.2e4, dif=.03)
    # fissuras rochosas orientadas pela encosta
    r = 1-np.abs(fbm(H, Wd, 60/c, 4, 8)*2-1); gy, gx = np.gradient(h, c); sl = np.hypot(gx, gy); h += (r-.6)*19*ss(.5, .85, sl)*ss(300, 700, h)
    return h, A, c

def build():
    h, A, c = heightfield(); H, Wd = h.shape
    # corrige a silhueta projetada coluna a coluna (suave)
    px = np.arange(-60, 800, 4.); ys = np.linspace(Y0, Y1-60, 900); 
    for _ in range(3):
        PX, YY = np.meshgrid(px, ys); z = bil(h, (PX-368)/F*YY, YY); top = (z-2.45)/YY; cur = top.max(0)*F; tgt = 560-np.interp(px, SKY[:, 0], SKY[:, 1]); q = tgt/cur; k = np.exp(-np.linspace(-2, 2, 15)**2); q = np.convolve(np.pad(q, 7, mode='edge'), k/k.sum(), 'valid')
        X, Y = np.meshgrid(np.linspace(X0, X1, Wd), np.linspace(Y0, Y1, H)); f = np.interp(X/Y*F+368, px, q); h = -10+(h+10)*(1+(f-1)*ss(0, 500, h))
    gy, gx = np.gradient(h, c); sl = np.hypot(gx, gy); cv = np.clip((blur(h, 6)-h)/6, -2, 2); cv2 = np.clip((blur(h, 40)-h)/25, -2, 2)
    n1 = fbm(H, Wd, 380/c, 6, 21); n2 = fbm(H, Wd, 45/c, 4, 22); n3 = fbm(H, Wd, 16/c, 3, 23)
    # neve
    alt = ss(330, 900, h+260*(n1-.5)); la = ss(3.0, 5.2, np.log10(A)); la = blur(la, 1)-.35; s = .04+.86*alt+.45*la+.28*cv+.16*cv2-.62*ss(.68, 1.10, sl)+.16*(n2-.5)+.20*(n3-.5)+.10*gx
    snow = ss(.14, .44, s)*ss(230, 420, h+200*(n1-.5))
    st = .5+.5*np.sin((h+.18*np.linspace(X0, X1, Wd)[None]+50*n1)/17+3*n2); rock = np.array([.080, .077, .072])*(.78+.42*n2[..., None])*(.82+.32*st[..., None]); rock = rock*(1+.55*la[..., None]); rock = rock*(1-.35*ss(.5, .8, n1)[..., None])+np.array([.085, .062, .045])*.35*ss(.5, .8, n1)[..., None]
    grass = np.array([.070, .066, .040])*(.6+.8*n3[..., None]); g = ss(.95, .55, sl)*ss(760, 420, h+260*(n1-.5)); col = rock*(1-g[..., None])+grass*g[..., None]
    tree = ss(430, 250, h+230*(n1-.5)+120*(n2-.5)-60*cv2)*ss(.40, .55, n2*.5+n3*.3+.32); col = col*(1-tree[..., None])+np.array([.021, .028, .017])*(.55+.9*n3[..., None])*tree[..., None]
    col = col*(1-snow[..., None])+np.array([.80, .83, .87])*(.86+.2*n2[..., None])*snow[..., None]
    # malha regular em (px, y)
    nx, ny = 1250, 860; PX, YY = np.meshgrid(np.linspace(-26, 762, nx), np.linspace(2350, 6500, ny)); XX = (PX-368)/F*YY; z = bil(h, XX, YY)
    # detalhe fino na resolucao da malha
    q = (Y1-Y0)/2300; e1 = bil(fbm(2300, int((X1-X0)/q), 11, 2, 31, 1, 1), XX, YY)-.5; e2 = bil(fbm(2300, int((X1-X0)/q), 30, 4, 32, 1, 1.6), XX, YY)-.5; e4 = bil(np.random.default_rng(9).random((2300, int((X1-X0)/q)), 'f4'), XX, YY)-.5; e3 = 1-np.abs(bil(fbm(2300, int((X1-X0)/q), 40, 5, 33), XX, YY)*2-1)-.6
    T, S_ = bil(tree, XX, YY), bil(sl, XX, YY); lo = ss(2450, 2700, YY); z = z+T*lo*(e1*15+e4*9+e2*3)+(1-T)*ss(150, 400, z)*(e3*8*ss(.4, .9, S_)+e2*4+e1*5+e4*2.5)-(1-ss(2350, 2480, YY))*40
    vis = (z-2.45)/YY; hid = np.maximum.accumulate(vis, 0)-vis; back = hid > .05     # muito escondido: descarta
    co = np.stack([XX, YY, z], -1).reshape(-1, 3).astype('f4'); cc = np.stack([bil(col[..., i], XX, YY) for i in range(3)]+[np.ones_like(z)], -1); sn = ss(.16, .74, cc[..., 2]+(e1*.75+e2*.30+e4*.65)*(cc[..., 2] > .11)*(cc[..., 2] < .74)); base = np.minimum(cc[..., :3], .14)*(1+1.2*e1+.7*e2+.9*e4)[..., None]; cc[..., :3] = np.clip(base*(1-sn[..., None])+np.array([.80, .83, .87])*(1+.12*e2)[..., None]*sn[..., None], .006, .9); cc = cc.reshape(-1, 4)
    i = np.arange(nx*ny).reshape(ny, nx); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1); keep = ~(back[:-1, :-1] & back[1:, 1:] & back[:-1, 1:] & back[1:, :-1]); f = f[keep]
    used = np.zeros(nx*ny, bool); used[f] = True; re = np.cumsum(used)-1; f = re[f].astype('i4'); co, cc = co[used], cc[used]
    me = bpy.data.meshes.new('Mountain'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype='i4')*4)
    a = me.attributes.new('col', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.clip(cc, 0, 1).astype('f4').ravel()); me.update(calc_edges=True); me.validate(); me.shade_smooth()
    m, nt, out = _nt('Mountain_Rock'); N = nt.nodes.new; at = N('ShaderNodeAttribute'); at.attribute_name = 'col'; d = N('ShaderNodeBsdfDiffuse'); d.inputs['Roughness'].default_value = .6
    g = N('ShaderNodeNewGeometry'); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .06; no.inputs['Detail'].default_value = 4; b = N('ShaderNodeBump'); b.inputs['Distance'].default_value = 9; b.inputs['Strength'].default_value = .55
    L = nt.links.new; L(g.outputs['Position'], no.inputs['Vector']); L(no.outputs[0], b.inputs['Height']); L(b.outputs[0], d.inputs['Normal']); L(at.outputs['Color'], d.inputs['Color']); L(d.outputs[0], out.inputs[0]); me.materials.append(m)
    cl = bpy.data.collections.new('MOUNTAIN'); bpy.context.scene.collection.children.link(cl); o = bpy.data.objects.new('Mountain', me); cl.objects.link(o); print('MOUNTAIN tris', len(f)*2, flush=True); return o

if __name__ == '__main__':
    C.reset(); build(); bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1], compress=True)
