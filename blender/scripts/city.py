"""Cidade abandonada + montanha -> assets/city.blend (colecoes CITY e MOUNTAIN).
uso: python city.py [--no-mountain] [--only nome,nome] [--out arquivo]"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
import common as C, citykit as K
from citykit import Geo, Vol, rep, facade, boxes, prism, beam, leaves, fbm, ss, Z, WALL, PANE, HOLE, METAL, SPAN, TRIM, BOARD, BLACK

CONC = (.36, .335, .29); PALE = (.50, .475, .42); GREY = (.27, .265, .25); WARM = (.42, .36, .27); DARK = (.075, .072, .066); FRAME = (.10, .10, .095)
def P(wall, span=None, trim=None, metal=FRAME): return {WALL: wall, SPAN: span or wall, TRIM: trim or wall, METAL: metal, PANE: metal, HOLE: DARK, BOARD: (.21, .15, .09), BLACK: (.03, .03, .028)}
def table(d, default): 
    def f(xt, yt): return d.get(xt+yt) or d.get(xt+'*') or d.get('*'+yt) or default
    return f

# ---------------------------------------------------------------- edificios
def slab_left(G):
    """laje alta nervurada na extrema esquerda, em dois volumes."""
    win = [(.16, 'm'), (1.35, 'w'), (.16, 'm'), (1.35, 'w')]
    def ux(W): return rep(W, [(1.5, 'P')]+win*4+[(.16, 'm')], (), [(1.5, 'P')])
    ye = [(1.15, 'S'), (.12, 'e'), (1.75, 'W'), (.12, 'e')]
    ru = table({'P*': (TRIM, 0), 'mC': (TRIM, .1), 'wC': (TRIM, .1), 'mK': (WALL, .5), 'wK': (BLACK, 1.1), 'm*': (WALL, .42), 'wS': (SPAN, .95), 'we': (METAL, .95), 'wW': (PANE, 1.15)}, (WALL, .3))
    pal = P((.46, .41, .28), (.31, .27, .165), (.60, .55, .44))
    for (v, sd, vines) in ((Vol.px(G, -78, 63, 97, 299, 462, 66), 11, None), (Vol.px(G, -40, 84, 117, 322, 428, 66), 21, 1)):
        ys = rep(v.H, ye, [(4, 'B')], [(3.2, 'K'), (1.7, 'C')])
        v.left(ux(v.WL), ys, ru, pal, sd, missing=.07, dirty=.75, blinds=.35, soot=1.1, moss=.45, black_top=14, rust=.12,
               vine=[(v.WL*.97, 7, 62), (v.WL*.62, 9, 38), (v.WL*.80, 4, 30), (v.WL*.9, 6, -26)] if vines else [(v.WL*.8, 10, -22)], smash=[(v.WL*.7, v.H*.72, 9, 6), (v.WL*.88, v.H*.45, 5, 11)], blown=[(v.WL*.80, v.H*.60, 3.4, 5.2)] if vines else ())
        sx = [(3.5, 'P')]+rep(v.WR-7, [(1.4, 'w'), (.3, 'm')], n=max(3, int((v.WR-7)/1.7)))+[(3.5, 'P')]
        v.right(sx, ys, ru, pal, sd+1, missing=.12, dirty=.7, soot=1.35, moss=.6, black_top=16, vine=[(v.WR*.05, 5, 58), (v.WR*.8, 7, 34), (v.WR*.35, 4, -22)])
        v.shell(3.14*1.0, (.42, .39, .32), seed=sd, base=4); v.roofjunk(sd, 6, big=2, antenna=2)

def dark_tower(G):
    """torre escura com varandas/bandejas e topo danificado."""
    v = Vol.px(G, 136, 171, 195, 385, 520, 47); z = v.z1
    ye = [(.45, 'S'), (.95, 'R'), (.1, 'e'), (1.75, 'W')]; ys = rep(v.H, ye, [(4, 'B')], [(3.0, 'C')])
    pal = P((.135, .128, .118), (.21, .20, .185), (.27, .26, .24), (.05, .05, .05))
    wl = v.WL
    xs = [(.9, 'P')]+rep(wl*.34, [(2.4, 'b')])+[(1.0, 'P')]+rep(wl*.30, [(.8, 'P')])+[(.7, 'P')]+rep(wl*.36-3.4, [(1.3, 'w'), (.14, 'm')])+[(.8, 'P')]
    ru = table({'P*': (WALL, 0), '*C': (TRIM, 0.05), 'bS': (TRIM, 0), 'bR': (SPAN, .12), 'be': (BLACK, 2.0), 'bW': (PANE, 2.0), 'wS': (SPAN, .35), 'wR': (WALL, .45), 'we': (METAL, .5), 'wW': (PANE, .6), 'm*': (METAL, .3)}, (WALL, .2))
    v.left(xs, ys, ru, pal, 31, missing=.2, dirty=.5, blinds=.15, soot=1.0, moss=.3, vine=[(wl*.9, 6, 26), (wl*.2, 5, 16)], blown=[(wl*.93, v.H*.70, 2.6, 5)], smash=[(wl*.8, v.H*.55, 6, 9)])
    xs = [(.8, 'P')]+rep(v.WR-1.6, [(1.25, 'w'), (.16, 'm')])+[(.8, 'P')]
    v.right(xs, ys, ru, pal, 32, missing=.28, dirty=.4, soot=1.1, blown=[(1, v.H*.71, 3.6, 5.2), (v.WR*.7, v.H*.86, 4, 2.6)], vine=[(v.WR*.4, 6, 30)])
    v.shell(3.25, (.13, .125, .115), seed=3, base=4); v.roofjunk(33, 5, big=1, tanks=1, antenna=2)
    u = v.sub(v.WR*.12, v.WR*.8, v.WL*.25, v.WL*.75, v.z1-1, v.z1+5); u.box(0, u.WR, 0, u.WL, u.z0, u.z1, (.15, .145, .13))
    # bandejas projetadas quebradas
    r = np.random.default_rng(5)
    for zf in np.arange(v.z0+4, v.z1-6, 3.25*2): 
        if r.random() < .75: a = r.uniform(.3, 1); v.box(v.WR, v.WR+1.5, 0, v.WL*a*.5, zf, zf+.35, (.24, .23, .21))

def grid_block(G, pl, pc, pr, py, D, a, seed, wall, span, pitch=3.0, fl=3.3, sill=1.1, ratio=.62, dirty=.5, missing=.15, mull=2, soot=1., blown=(), vine=None, depth=.45, top=1.6, tanks=0, ant=0, z0=-10, junk=6, blinds=.25, blown_r=(), moss=.3):
    v = Vol.px(G, pl, pc, pr, py, D, a, z0); ys = rep(v.H, [(sill, 'S'), (.12, 'e'), (fl-sill-.12, 'W')], [(3.5, 'B')], [(top, 'C')]); w = pitch*ratio/mull
    unit = [(pitch*(1-ratio), 'P')]; 
    for i in range(mull): unit += [(w-.12, 'w'), (.12, 'm')]
    ru = table({'P*': (WALL, 0), '*C': (TRIM, 0), '*B': (WALL, .1), 'wS': (SPAN, depth*.35), 'mS': (SPAN, depth*.35), 'we': (TRIM, depth*.1), 'me': (TRIM, depth*.1), 'wW': (PANE, depth), 'mW': (METAL, depth-.12)}, (WALL, 0)); pal = P(wall, span, tuple(min(.7, c*1.15) for c in wall))
    for s, f, W in ((0, v.left, v.WL), (1, v.right, v.WR)):
        f(rep(W, unit, [(pitch*.25, 'P')], [(pitch*.45, 'P')]), ys, ru, pal, seed+s, missing=missing, dirty=dirty, soot=soot, moss=moss, blinds=blinds, blown=[(x*W, y*v.H, rx, ry) for x, y, rx, ry in (blown_r if s else blown)], vine=[(x*W, w_, t) for x, w_, t in vine] if vine else None)
    v.shell(fl, tuple(c*.8 for c in wall), seed=seed, base=3.5); v.roofjunk(seed, junk, big=1, tanks=tanks, antenna=ant); return v

def mural_art(alb, tx, ty, W, H, r):
    """mural abstrato desbotado (sol, ondas, folhas/asas) com tinta descascada."""
    X, Y = np.meshgrid(tx/W, ty/H); h, w = X.shape
    n1 = fbm(h, w, 200, 2, 71)-.5; n2 = fbm(h, w, 160, 2, 72)-.5; A = X+.05*n1; B = Y+.05*n2; asp = H/W
    a = np.broadcast_to(np.array([.60, .37, .15]), alb.shape).copy(); a = a*(1-.5*ss(.2, .9, B)[..., None])+np.array([.66, .50, .28])*.5*ss(.2, .9, B)[..., None]
    def put(m, c, o=1.): nonlocal a; m = (m*o)[..., None]; a = a*(1-m)+np.array(c)*m
    rr = np.hypot(A-.60, (B-.70)*asp); put(ss(.31, .30, rr), (.62, .20, .06)); put(ss(.235, .228, rr), (.74, .44, .13)); put(ss(.13, .125, rr), (.70, .62, .42))
    th = np.arctan2((B-.70)*asp, A-.60); put(ss(.2, .6, np.cos(th*14))*ss(.33, .35, rr)*ss(.62, .40, rr), (.55, .17, .05), .8)
    for i, (y0, c) in enumerate(((.43, (.09, .20, .20)), (.36, (.16, .33, .30)), (.30, (.60, .46, .25)), (.25, (.07, .12, .14)), (.17, (.36, .11, .05)), (.08, (.10, .07, .05)))): put(ss(.0, .008, y0+.055*np.sin(A*7+i*1.9)+.03*np.sin(A*15+i)-B), c)
    for (cx, cy, an, L, c) in ((.28, .50, 1.9, .30, (.10, .07, .05)), (.42, .50, 1.35, .36, (.10, .07, .05)), (.18, .42, 2.3, .26, (.42, .13, .05)), (.60, .44, .95, .30, (.42, .13, .05)), (.35, .62, 1.62, .32, (.68, .55, .33))):
        u = (A-cx)*math.cos(an)+(B-cy)*asp*math.sin(an); q = -(A-cx)*math.sin(an)+(B-cy)*asp*math.cos(an); t = np.clip(u/L/asp**.5, 0, 1); e = .085*np.sin(np.pi*t**.7)*(1+.2*np.sin(40*t)); put(((t > 0) & (t < 1))*ss(.008, 0, np.abs(q)-e), c, .92); put(((t > .05) & (t < .95))*ss(.012, .004, np.abs(q)), (.70, .55, .30), .7)
    a = (a*.88+a.mean(-1, keepdims=True)*.12)*(1+.25*(fbm(h, w, 5, 2, 77, 1, 6)-.5))[..., None]
    peel = ss(.70, .80, fbm(h, w, 60, 6, 73)*.62+.30*fbm(h, w, 9, 3, 74)+.16*(X > .93)+.10*(Y < .3)); plaster = np.array([.46, .40, .31])*(.8+.4*fbm(h, w, 30, 4, 75))[..., None]
    brick = ss(.60, .68, fbm(h, w, 45, 5, 76)); base = plaster*(1-brick[..., None])+np.array([.20, .085, .05])*brick[..., None]
    a = a*(1-peel[..., None])+base*peel[..., None]; edge = (X < .035) | (X > .965) | (Y > .975); a[edge] = np.array([.30, .20, .13]); return a*.92

def brick_block(G):
    v = Vol.px(G, 226, 270, 346, 450, 380, 27); H = v.H
    facade(G, v.C+v.tL*v.WL+Z*v.z0, -v.tL, rep(v.WL, [(2, 'P')]), rep(H, [(2, 'S')]), lambda a, b: (WALL, 0), P(CONC), 41, vary=0, soot=.55, moss=.25, rust=.12, art=mural_art, texel=.06, vine=[(v.WL*.05, 4, 13), (v.WL*.95, 3, 10)], black_top=2.5)
    br = P((.215, .092, .058), (.17, .078, .052), (.37, .33, .27), (.17, .16, .14))
    win = [(.62, 'w'), (.09, 'm')]*3+[(.62, 'w')]
    xs = rep(v.WR, [(1.1, 'P'), (.55, 'q')]+win+[(.55, 'q')], (), [(1.1, 'P')], n=5)
    ys = rep(H, [(1.35, 'S'), (.28, 'L'), (.72, 'W'), (.09, 'e'), (.72, 'W'), (.09, 'e'), (.72, 'W'), (.30, 'l')], [(2.2, 'B')], [(.8, 'S'), (.35, 'C'), (.9, 'S'), (.45, 'C')], n=7)
    ru = table({'P*': (WALL, 0), '*C': (TRIM, -.0), '*S': (SPAN, .22), '*B': (WALL, .1), 'wL': (TRIM, .08), 'mL': (TRIM, .08), 'wl': (TRIM, .18), 'ml': (TRIM, .18), 'q*': (SPAN, .22), 'wW': (PANE, .72), 'mW': (METAL, .62), 'we': (METAL, .62), 'me': (METAL, .62)}, (WALL, .2))
    v.right(xs, ys, ru, br, 42, missing=.38, dirty=.75, blinds=.1, soot=.9, moss=.3, rust=.25, texel=.09, vary=.07, blown=[(v.WR*.80, H*.88, 3.2, 3.0)], vine=[(v.WR*.93, 4.5, 24), (v.WR*.55, 3, 15), (v.WR*.05, 4, 20), (v.WR*.35, 3.5, -8)], shards=.55)
    v.shell(4.27, (.21, .10, .065), seed=4, base=2.2, inner=.8); v.roofjunk(44, 7, big=1, tanks=1, antenna=1)
    v.box(-.35, v.WR+.1, -.35, 0, v.z1-.15, v.z1+.25, (.33, .29, .24)); v.box(-.35, 0, 0, v.WL, v.z1-.15, v.z1+.25, (.33, .29, .24))
    # escada de incendio enferrujada
    ox = v.WR*.215; rc = (.10, .055, .035, 1)
    for i in range(1, 7):
        z = v.z0+2.2+i*4.27; v.box(ox, ox+4.6, -1.15, -.05, z, z+.10, rc[:3]); t = np.linspace(0, 4.6, 12); v.box(ox+t, ox+t+.06, -1.15, -1.09, z, z+1.0, rc); v.box(ox, ox+4.6, -1.17, -1.09, z+.95, z+1.03, rc[:3])
        if i < 6 and i != 4: beam(G, v.pt(ox+.5, -.7, z), v.pt(ox+4.1, -.7, z+4.2), .28, rc)

def classical(G):
    """arranha-ceu de ordem classica com pilastras gigantes, frisos e frontao."""
    st = (.43, .41, .355); pal = P(st, (.20, .185, .155), (.55, .515, .44), (.09, .085, .075))
    ye = [(1.2, 'S'), (.12, 'e'), (2.1, 'W')]
    ru = table({'P*': (WALL, 0), 'Q*': (WALL, 0), '*C': (TRIM, 0), '*F': (WALL, .25), '*A': (BLACK, .9), 'PA': (TRIM, 0), 'QA': (TRIM, 0), 'kA': (TRIM, .15), 'f*': (WALL, .22), 'k*': (WALL, .45), 'wS': (SPAN, .85), 'we': (METAL, .9), 'wW': (PANE, 1.0)}, (WALL, .2))
    def col(W, n=None): return rep(W, [(1.15, 'P'), (.2, 'f'), (1.45, 'w'), (.35, 'k'), (1.45, 'w'), (.2, 'f')], [(2.0, 'Q')], [(1.15, 'P'), (2.0, 'Q')], n=n)
    topy = [(.8, 'C'), (2.4, 'F'), (.6, 'C'), (3.0, 'A'), (.5, 'C'), (1.5, 'F')]
    v = Vol.px(G, 391, 436, 513, 393, 560, 27)
    ys = rep(v.H, ye, [(5, 'B')], topy)
    v.left(col(v.WL), ys, ru, pal, 51, missing=.07, dirty=.6, soot=.7, moss=.3, black_top=9, vine=[(v.WL*.2, 6, 34), (v.WL*.8, 4, 22)], smash=[(v.WL*.3, v.H*.6, 4, 12)])
    v.right(col(v.WR), ys, ru, pal, 52, missing=.08, dirty=.6, soot=.75, moss=.35, black_top=9, vine=[(v.WR*.25, 8, 40), (v.WR*.85, 7, 28), (v.WR*.5, 6, -18)], blown=[(v.WR*.72, v.H*.62, 3.4, 6.5)], smash=[(v.WR*.45, v.H*.78, 6, 5)])
    v.shell(3.42, st, seed=5, base=5); v.box(-.7, v.WR+.7, -.7, v.WL+.7, v.z1-1.9, v.z1-1.2, (.5, .47, .4)); v.roofjunk(55, 6, big=1, antenna=1)
    # corpo central mais alto, com frontao para a esquerda
    t = v.sub(v.WR*.06-2.2, v.WR*.74, v.WL*.22, v.WL*.80, v.z0, 2.45+(560-374)/1240*560)
    ys2 = rep(t.H, ye, [(5, 'B')], [(1, 'C'), (3.4, 'F'), (.8, 'C')])
    t.right(col(t.WR), ys2, ru, pal, 53, missing=.07, dirty=.6, soot=.7, black_top=8); t.left(col(t.WL, 2), ys2, ru, pal, 54, missing=.07, dirty=.6, soot=.7, black_top=8, vine=[(t.WL*.7, 5, 44)])
    t.shell(3.42, st, seed=6, base=5, par=.4); t.box(-.8, t.WR+.8, -.8, t.WL+.8, t.z1, t.z1+.7, (.52, .49, .42)); z = t.z1+.7; c = (.50, .47, .40, 1); m = G.mat(K.generic()); h = 4.4
    for q in (-.8, t.WR+.8):
        T = np.array([[t.pt(q, t.WL+.8, z), t.pt(q, -.8, z), t.pt(q, t.WL/2, z+h)]]); G.tris(T, T[..., [0, 2]]/32, m, (.33, .31, .26, 1))
    for q, s in ((-.8, 1), (t.WL+.8, -1)):
        Q = np.array([[t.pt(-1.1, q, z), t.pt(t.WR+1.1, q, z), t.pt(t.WR+1.1, t.WL/2, z+h), t.pt(-1.1, t.WL/2, z+h)]]); G.quads(Q, Q[..., [0, 1]]/32, m, (.23, .20, .165, 1))
        beam(G, t.pt(-1.0, q, z+.2), t.pt(-1.0, t.WL/2, z+h+.2), .7, c)
    prism(G, t.pt(-.95, t.WL/2, 0)-t.tR*.15, 1.1, 1.1, z+1.0, z+3.0, 12, (.05, .05, .045, 1), cap=True)

def office(G):
    """grande torre de escritorios com faixas de laje, brises e antena."""
    v = Vol.px(G, 517, 612, 698, 283, 520, 40); H = v.H
    pal = P((.235, .245, .245), (.105, .112, .115), (.36, .365, .35), (.09, .095, .095))
    ye = [(.75, 'S'), (.55, 'p'), (.1, 'e'), (1.75, 'W'), (.28, 'h')]
    n = 36; ys = [(5, 'B')]+rep(H*.40, ye)+[(.9, 'C'), (5.2, 'A'), (.9, 'C')]+rep(H*.60-24.5, ye)+[(1.0, 'C'), (6.8, 'A'), (1.6, 'C')]; k = H/sum(w for w, _ in ys); ys = [(w*k, t) for w, t in ys]
    ru = table({'P*': (WALL, 0), 'j*': (BLACK, .8), '*C': (TRIM, .05), 'mA': (WALL, .1), 'wA': (BLACK, 1.6), 'xA': (WALL, .1), '*B': (WALL, .3), '*S': (TRIM, .10), 'mp': (WALL, .30), 'wp': (SPAN, .75), 'xp': (SPAN, .75), '*h': (SPAN, .7), 'we': (METAL, .8), 'wW': (PANE, .95), 'xW': (METAL, .85), 'xe': (METAL, .8), 'me': (WALL, .30), 'mW': (WALL, .30)}, (WALL, .2))
    def xs(W): return [(4.6, 'P'), (.5, 'j')]+rep(W-10.2, [(.34, 'm'), (1.2, 'w'), (.09, 'x'), (1.2, 'w')], (), [(.34, 'm')])+[(.5, 'j'), (4.6, 'P')]
    def yb(f): return f*H
    v.left(xs(v.WL), ys, ru, pal, 61, missing=.06, dirty=.55, blinds=.4, soot=1.0, moss=.2, rust=.2, black_top=16, vary=.08, texel=.15,
           blown=[(v.WL*.72, H*.565, 9, 2.2), (v.WL*.34, H*.30, 5, 3), (v.WL*.18, H*.80, 3, 2.6)], smash=[(v.WL*.5, H*.55, 16, 7), (v.WL*.25, H*.75, 9, 6), (v.WL*.8, H*.86, 8, 3)], vine=[(v.WL*.1, 9, 34), (v.WL*.6, 12, 26)])
    v.right(xs(v.WR), ys, ru, pal, 62, missing=.08, dirty=.55, blinds=.4, soot=1.1, moss=.2, rust=.25, black_top=20, vary=.08, texel=.15,
            blown=[(v.WR*.80, H*.70, 7, 3.6), (v.WR*.2, H*.44, 4, 2.4)], smash=[(v.WR*.6, H*.72, 14, 8)], vine=[(v.WR*.7, 9, 40), (v.WR*.5, 12, -20)])
    v.shell(3.43*k, (.235, .245, .245), seed=7, base=5*k, core=9, inner=1.25); v.roofjunk(66, 9, big=2, antenna=4, m=3)
    # mastro com travessas
    b = v.pt(3.0, 3.0, v.z1-1); c = (.09, .085, .08, 1); beam(G, b, b+Z*15, .42, c); beam(G, b+Z*14, b+Z*19, .2, c)
    for h, w in ((11.5, 1.6), (13.2, 2.6), (15.2, 1.7)): beam(G, b+Z*h-v.tR*w+Z*.18*w, b+Z*h+v.tR*w-Z*.1*w, .2, c)
    for q in (1, -1): beam(G, b+Z*10, b+v.tR*q*4+v.tL*2, .07, c)

def far_right(G):
    """bloco largo em grelha clara, muitos vidros perdidos, canto superior arrancado e torre de radio atras."""
    v = Vol.px(G, 606, 657, 800, 372, 420, 24); H = v.H
    pal = P((.33, .33, .31), (.125, .145, .145), (.40, .395, .36), (.23, .235, .225))
    ye = [(.30, 'S'), (.95, 'p'), (.10, 'e'), (.95, 'W'), (.07, 'x'), (.95, 'W')]; ys = rep(H, ye, [(4, 'B')], [(.5, 'S'), (2.4, 'A'), (1.4, 'C')])
    ru = table({'P*': (WALL, 0), '*C': (TRIM, 0), '*S': (TRIM, .02), '*B': (WALL, .1), 'mA': (WALL, .06), 'wA': (BLACK, 1.2), 'm*': (WALL, .06), 'wp': (SPAN, .28), 'we': (METAL, .3), 'wx': (METAL, .32), 'wW': (PANE, .40)}, (WALL, .1))
    xs = lambda W: [(.9, 'P')]+rep(W-1.8, [(1.75, 'w'), (.22, 'm')])+[(.9, 'P')]
    v.left(xs(v.WL), ys, ru, pal, 71, missing=.09, dirty=.6, blinds=.35, soot=1.0, moss=.3, blown=[(v.WL*.35, H*.86, 7, 1.9), (v.WL*.15, H*.64, 5, 1.7), (v.WL*.97, H*.93, 4, 4.5)], smash=[(v.WL*.5, H*.8, 12, 5), (v.WL*.7, H*.5, 10, 6)], vine=[(v.WL*.1, 9, 30), (v.WL*.7, 10, 20)])
    v.right(xs(v.WR), ys, ru, pal, 72, missing=.10, dirty=.6, blinds=.35, soot=1.1, moss=.35, rust=.3, blown=[(3, H*.94, 7.5, 5.0), (v.WR*.30, H*.70, 6, 2.2), (v.WR*.12, H*.52, 4, 1.8), (v.WR*.42, H*.86, 5, 2)], smash=[(v.WR*.25, H*.75, 9, 10), (v.WR*.4, H*.45, 10, 5)], vine=[(v.WR*.14, 7, 34), (v.WR*.42, 10, 42), (v.WR*.25, 8, -20)])
    v.shell(3.3, (.36, .34, .30), seed=8, base=4, inner=.7); v.roofjunk(77, 12, big=2, tanks=1, antenna=2)
    b = np.array([(705-368)/1240*600, 600, 40.]); c = (.10, .09, .085, 1); h = 2.45+(560-316)/1240*600-40; r = np.random.default_rng(3)
    cs = [np.array([x, y, 0.]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f = lambda t, i: b+cs[i % 4]*(4.2*(1-t)+.35)+Z*h*t; ts = np.linspace(0, 1, 13)
    for i in range(4):
        for t0, t1 in zip(ts[:-1], ts[1:]): beam(G, f(t0, i), f(t1, i), .34, c); beam(G, f(t0, i), f(t1, i+1), .2, c); beam(G, f(t1, i), f(t1, i+1), .2, c)
    for t in (.55, .62, .74, .8, .9): q = b+Z*h*t+cs[r.integers(0, 4)]*2.2*(1.2-t); prism(G, q, .9, .9, q[2], q[2]+1.8, 8, (.30, .29, .27, 1), cap=True)

def skeleton(G):
    """predio reduzido a esqueleto: lajes, pilares, topo desabado e vergalhoes."""
    v = Vol.px(G, 340, 366, 397, 424, 600, 38); r = np.random.default_rng(9); fl = 3.7; nf = int(v.H/fl); nr, nl = 5, 5; R, L = v.WR/nr, v.WL/nl
    top = np.full((nr, nl), nf); 
    for i in range(nr):
        for j in range(nl): top[i, j] = nf-int(max(0, 1.9*i-1.1*j)+r.integers(0, 3)*(i+j > 1))
    c = (.30, .28, .245); sl = [[], [], [], [], [], []]
    for i in range(nr):
        for j in range(nl):
            for f in range(top[i, j]):
                z = v.z0+(f+1)*fl; g = r.uniform(.75, 1.2); s = r.uniform(-.5, .1, 2)*R*.6 if f > top[i, j]-2 else np.zeros(2)
                v.box(i*R, (i+1)*R+s[0], j*L, (j+1)*L+s[1], z-.5, z, tuple(x*g for x in c))
            zt = v.z0+top[i, j]*fl+(r.uniform(.5, 3) if r.random() < .6 else 0); v.box(i*R+.1, i*R+.9, j*L+.1, j*L+.9, v.z0, zt, c)
            for _ in range(6): p = v.pt(i*R+r.uniform(.1, .8), j*L+r.uniform(.1, .8), zt); beam(G, p, p+Z*r.uniform(.6, 2.2)+r.normal(0, .45, 3), .11, (.12, .065, .04, 1))
            for f in range(1, top[i, j]-1):   # restos de vedacao
                z = v.z0+f*fl
                for side in (0, 1):
                    if (j if side == 0 else i) or r.random() > .42: continue
                    a, h = r.uniform(.25, 1), r.uniform(.8, fl-.55); cc = [(.30, .15, .10), (.36, .33, .28), (.42, .40, .35)][r.integers(0, 3)]
                    if side == 0: v.box(i*R+.9, i*R+.9+(R-.95)*a, .12, .32, z, z+h, cc)
                    else: v.box(.12, .32, j*L+.9, j*L+.9+(L-.95)*a, z, z+h, cc)
                    if r.random() < .5:
                        n = 26; q = v.pt(i*R+R*.5, .1, z) if side == 0 else v.pt(.1, j*L+L*.5, z); leaves(G, q+(v.tR if side == 0 else v.tL)*r.normal(0, R*.22, (n, 1))-Z*(r.exponential(.9, (n, 1))-.4), np.broadcast_to(-v.tL if side == 0 else -v.tR, (n, 3)), r, (.4, .9), .3)
    v.box(v.WR*.45, v.WR*.62, v.WL*.45, v.WL*.65, v.z0, v.z1-5, (.27, .25, .22))

# ---------------------------------------------------------------- catedral
ST = (.80, .65, .53)
def arch(G, p, u, n, w, h, col, ring=.35, out=.32, mull=1, dark=.0, r=None):
    """janela ogival: vidro escuro + arquivolta saliente + mainel. p = centro da base."""
    s = h-w*.95; t = np.linspace(0, 1, 7); R = w*1.05
    def outl(w, h0, k):  # contorno
        a = np.arccos(1-(w/2)/(w*1.0)); th = np.linspace(0, a, 8); rx = -w/2+w*(1-np.cos(th)); ry = h0+w*np.sin(th); L = np.stack([rx, ry], -1); Rg = np.stack([-rx, ry], -1)[::-1][1:]; return np.concatenate([[[-w/2, -k]], L, Rg, [[w/2, -k]]])
    i = outl(w, s, 0); o = outl(w+2*ring, s, ring); f = lambda q, d: p+q[:, :1]*u+q[:, 1:]*Z+n*d; g = np.array(col+(1,)); m = G.mat(K.generic())
    I0, I1, O1, O0 = f(i, .04), f(i, out), f(o, out), f(o, 0)
    Q = lambda a, b: np.stack([a[:-1], a[1:], b[1:], b[:-1]], 1)
    for q, c in ((Q(I1, O1), g), (Q(O1, O0), g*.9), (Q(I0, I1), g*.55)): c = c.copy(); c[3] = 1; G.quads(q, np.stack([q@u, q[..., 2]], -1)/32, m, c)
    ctr = np.broadcast_to(p+Z*h*.5+n*.04, (len(i), 3)); T = np.stack([ctr, np.roll(I0, -1, 0), I0], 1); G.tris(T, T[..., :2]*0, G.mat(K.generic()), (.035, .035, .038, 1))
    for q in range(1, mull+1): x = -w/2+w*q/(mull+1); beam(G, p+u*x+n*.12, p+u*x+n*.12+Z*(s+w*.55), .16, tuple(g[:3])+(1,))
    if mull: beam(G, p-u*w/2+n*.12+Z*s*.5, p+u*w/2+n*.12+Z*s*.5, .14, tuple(g[:3])+(1,)); beam(G, p-u*w/2+n*.12+Z*s, p+u*w/2+n*.12+Z*s, .14, tuple(g[:3])+(1,))

def pinnacle(G, c, w, z0, z1, col, crock=True):
    """fuste + piramide com cogulhos."""
    zs = z0+(z1-z0)*.45; boxes(G, np.array([c[0], c[1], 0.]), XA, YA, -w/2, w/2, -w/2, w/2, z0, zs, col+(1,)); boxes(G, np.array([c[0], c[1], 0.]), XA, YA, -w*.62, w*.62, -w*.62, w*.62, zs-.12*w, zs+.12*w, tuple(x*1.05 for x in col)+(1,))
    prism(G, c, w*.72, .04, zs, z1, 4, col+(1,), ROT+math.pi/4); boxes(G, np.array([c[0], c[1], 0.]), XA, YA, -w*.16, w*.16, -w*.16, w*.16, z1-w*.35, z1-w*.05, col+(1,))
    if crock:
        n = max(2, int((z1-zs)/.8)); t = (np.arange(n)+.5)/n
        for q in range(4): an = ROT+math.pi/4+q*math.pi/2; rr = w*.72*(1-t)+.02; boxes(G, np.array([c[0], c[1], 0.]), XA, YA, *sum(([rr*math.cos(an-ROT)+s*.13 for s in (-1, 1)], [rr*math.sin(an-ROT)+s*.13 for s in (-1, 1)]), []), zs+(z1-zs)*t, zs+(z1-zs)*t+.26, col+(1,))

def cathedral(G):
    global XA, YA, ROT
    D = 400.; ROT = math.radians(9); XA = np.array([math.cos(ROT), math.sin(ROT), 0]); YA = np.array([-math.sin(ROT), math.cos(ROT), 0]); O = np.array([(528-368)/1240*D, D, 0.]); r = np.random.default_rng(12)
    zp = lambda py: 2.45+(560-py)/1240*D; c0 = ST
    def bx(*a, col=c0): boxes(G, O, XA, YA, *a, tuple(col)+(1,))
    pt = lambda x, y, z=0.: O+XA*x+YA*y+Z*z
    def tower(x, y, w, zb, ztop, zspire, broken=0, k=1., col=c0):
        h = w/2; bx(x-h, x+h, y-h, y+h, -10, ztop, col=col); H = ztop-zb
        # contrafortes de canto em 3 recuos
        for sx in (-1, 1):
            for sy in (-1, 1):
                for i, (o, t) in enumerate(((1.25, .42), (.85, .70), (.5, 1.0))):
                    e = o*k; X0, X1 = sorted((x+sx*(h-.9*k), x+sx*(h+e))); Y0, Y1 = sorted((y+sy*(h-.9*k), y+sy*(h+e))); bx(X0, X1, Y0, Y1, -10, zb+H*t, col=tuple(q*(1.03-.04*i) for q in col))
                    if sy < 0 or sx < 0: prism(G, pt((X0+X1)/2, (Y0+Y1)/2), (X1-X0)*.72, .15, zb+H*t, zb+H*t+1.6*k, 4, tuple(q*.9 for q in col)+(1,), ROT+math.pi/4)
                if not (broken and sx > 0 and sy < 0): pinnacle(G, pt(x+sx*(h+.05), y+sy*(h+.05)), 1.25*k, ztop-.5, ztop+6.2*k, col)
                pinnacle(G, pt(x+sx*(h+.9*k), y+sy*(h+.9*k)), .8*k, zb+H*.70, zb+H*.70+4.6*k, col)
        for t in (.0, .42, .70, .97): z = zb+H*t; bx(x-h-.4, x+h+.4, y-h-.4, y+h+.4, z-.28, z+.28, col=tuple(q*1.1 for q in col))
        n = max(4, int(w/.8)); q = x-h+(np.arange(n)+.2)*w/n; bx(q, q+w/n*.55, y-h-.42, y-h-.12, ztop, ztop+1.1, col=col); q = y-h+(np.arange(n)+.2)*w/n; bx(x-h-.42, x-h-.12, q, q+w/n*.55, ztop, ztop+1.1, col=col); bx(x-h-.45, x+h+.45, y-h-.45, y-h-.1, ztop+1.1, ztop+1.35, col=col)
        for u, nn, cc in ((XA, -YA, pt(x, y-h)), (-YA, -XA, pt(x-h, y))):
            arch(G, cc+Z*(zb+H*.05), u, nn, w*.36, H*.33, col, mull=2, out=.4*k)
            for s in (-1, 1): arch(G, cc+u*s*w*.17+Z*(zb+H*.46), u, nn, w*.20, H*.20, col, ring=.25, out=.3*k, mull=0)
            for s in (-1, 0, 1): arch(G, cc+u*s*w*.24+Z*(zb+H*.735), u, nn, w*.16, H*.19, col, ring=.2, out=.3*k, mull=0)
            for s in np.linspace(-.38, .38, 9): beam(G, cc+u*s*w+nn*.1+Z*(zb+H*.40), cc+u*s*w+nn*.1+Z*(zb+H*.415), .3, tuple(q*.8 for q in col)+(1,))
        # agulha octogonal
        zz = ztop+(.0); rs = w*.40; hs = zspire-ztop; f1 = .52 if broken else 1.; r1 = rs*(1-f1)+.06
        prism(G, pt(x, y), rs, rs, ztop, ztop+1.8*k, 8, tuple(q*.95 for q in col)+(1,), ROT+math.pi/8); prism(G, pt(x, y), rs*1.02, r1, ztop+1.6*k, ztop+hs*f1, 8, tuple(q*.86 for q in col)+(1,), ROT+math.pi/8)
        for i in range(8):
            an = ROT+math.pi/8+i*math.pi/4; e = np.array([math.cos(an), math.sin(an), 0]); beam(G, pt(x, y, ztop+1.6*k)+e*rs*1.02, pt(x, y, ztop+hs*f1)+e*r1, .3*k, tuple(q*1.08 for q in col)+(1,))
            t = np.arange(.06, f1-.03, .06)
            for tt in t: cpt = pt(x, y, ztop+1.6*k+(hs-1.6*k)*tt)+e*(rs*1.02*(1-tt)+.18); beam(G, cpt-Z*.05, cpt+Z*.38*k, .34*k, tuple(q*1.02 for q in col)+(1,))
        for i in range(4):  # lucarnas
            an = ROT+i*math.pi/2; e = np.array([math.cos(an), math.sin(an), 0]); s = np.cross(Z, e); q = pt(x, y, ztop+1.8*k)+e*rs*.86; boxes(G, q, s, e, -w*.11, w*.11, -.5, .35, 0, w*.34, tuple(col)+(1,)); boxes(G, q, s, e, -w*.05, w*.05, .30, .38, .3, w*.27, (.02, .02, .02, 1)); prism(G, q+e*.0, w*.17, .03, q[2]+w*.34, q[2]+w*.72, 4, tuple(col)+(1,), an+math.pi/4)
        if broken:
            for i in range(9): an = r.uniform(0, 6.28); hh = r.uniform(.4, 3.2); q = pt(x, y, 0)+np.array([math.cos(an), math.sin(an), 0])*r1*.8; prism(G, q, .55, .1, ztop+hs*f1-.6, ztop+hs*f1+hh, 5, tuple(q_*.8 for q_ in col)+(1,), an)
        else: beam(G, pt(x, y, zspire-.3), pt(x, y, zspire+2.0*k), .16, (.2, .16, .08, 1)); beam(G, pt(x-.55*k, y, zspire+1.2*k), pt(x+.55*k, y, zspire+1.2*k), .14, (.2, .16, .08, 1))
    base = -10
    tower(0, 0, 7.6, 0, zp(455), zp(403)); tower(-12.2, 1.5, 6.0, -2, zp(476), zp(429), k=.85); tower(12.4, 1.5, 6.0, -2, zp(476), zp(424), broken=1, k=.85)
    # corpo entre torres
    zb = zp(498); bx(-12, 12, 2, 5, -10, zb)
    for s in (-1, 1):
        n = 7; q = s*6.4-2.4+np.arange(n)*4.8/n; bx(q, q+.4, 1.7, 2.0, zb, zb+1.2); bx(s*6.4-2.6, s*6.4+2.6, 1.6, 2.1, zb+1.2, zb+1.45)
        arch(G, pt(s*6.4, 2, zb-13), XA, -YA, 2.6, 10.5, c0, mull=1); pinnacle(G, pt(s*6.4, 1.8), 1.0, zb, zb+6.5, c0)
    # nave e telhado parcialmente caido
    yn = 48; bx(-9.5, 9.5, 5, yn, -10, zb-2, col=tuple(q*.9 for q in c0)); zr = zb+6.5; m = G.mat(K.generic()); ns = 16
    for s in (-1, 1):
        for i in range(ns):
            if r.random() < .22: 
                for j in range(3): y = 5+(yn-5)*(i+j/3)/ns; beam(G, pt(s*9.7, y, zb-2), pt(0, y, zr), .25, (.09, .06, .04, 1))
                continue
            y0, y1 = 5+(yn-5)*i/ns, 5+(yn-5)*(i+1)/ns; Q = np.array([[pt(s*10, y0, zb-2.2), pt(s*10, y1, zb-2.2), pt(0, y1, zr), pt(0, y0, zr)]]); g = r.uniform(.8, 1.1); G.quads(Q, Q[..., 1:]/32, m, (.13*g, .15*g, .14*g, 1))
        for i in range(8): y = 9+i*(yn-9)/8; bx(*sorted((s*9.4, s*12.2)), y, y+1.3, -10, zb-8); pinnacle(G, pt(s*11.4, y+.6), 1.1, zb-8, zb-2.5, c0); arch(G, pt(s*9.5, y+3.2, zb-15), YA*s, XA*s, 2.4, 11, c0, mull=1)
    dk = tuple(q*.80 for q in c0)
    for s in (-1, 1): tower(s*10.5, 46, 5.4, -2, zp(468), zp(432) if s < 0 else zp(440), k=.8, col=dk)
    # hera subindo
    for (x, y, w, h) in ((-12, -2.2, 5, 22), (0, -4.6, 5, 12), (12.5, -2.2, 5, 30), (6, 1.8, 3, 16), (-6, 1.8, 3, 14)):
        n = int(w*h*16); xx = r.normal(0, w*.33, n); zz = r.random(n)**1.3*h*np.exp(-(xx/w)**2*1.5)*(.55+.45*np.sin(xx*2.1+x)); leaves(G, pt(0, 0)+XA*(x+xx)[:, None]+YA*(y+np.where(np.abs(xx) < 3.2, .6, 0)[:, None])+Z*(-10+zz*1.35)[:, None], -YA, r, (.35, .8), .6)

# ---------------------------------------------------------------- ruinas baixas a 200-250 m
def low_ruins(G):
    r = np.random.default_rng(80); br = P((.225, .10, .062), (.19, .088, .058), (.36, .33, .28), (.15, .14, .12))
    ru = table({'P*': (WALL, 0), '*C': (TRIM, 0), '*S': (SPAN, .1), '*B': (SPAN, .1), 'wL': (TRIM, 0.02), 'mL': (TRIM, .02), 'wW': (PANE, .45), 'mW': (METAL, .38), 'wx': (METAL, .38), 'mx': (METAL, .38)}, (WALL, .1))
    v = Vol.px(G, 352, 437, 463, 571, 228, 71); W, H = v.WL, v.H
    xs = rep(W, [(.7, 'P'), (.62, 'w'), (.07, 'm'), (.62, 'w'), (.07, 'm'), (.62, 'w')], (), [(.7, 'P')]); ys = rep(H, [(1.0, 'S'), (.14, 'L'), (.8, 'W'), (.07, 'x'), (.8, 'W'), (.5, 'S')], [(.4, 'B')], [(.35, 'C')], n=3)
    kw = dict(missing=.45, dirty=.7, blinds=.05, texel=.05, soot=1.0, moss=.45, rust=.3, shards=.7, leafsz=(.14, .34))
    v.left(xs, ys, ru, br, 81, blown=[(W*.30, H*.86, 2.1, 1.7), (W*.70, H*.45, 1.3, 1.2)], vine=[(W*.12, 2.2, 8), (W*.55, 2.5, 6), (W*.9, 1.4, 9), (W*.40, 2.4, -3.5)], **kw)
    v.right(rep(v.WR, [(.7, 'P'), (.62, 'w'), (.07, 'm'), (.62, 'w')], (), [(.7, 'P')]), ys, ru, br, 82, blown=[(v.WR*.9, H*.9, 2.6, 2.4)], vine=[(v.WR*.4, 2.2, 8)], **kw)
    v.shell(3.3, (.21, .10, .065), seed=81, base=3.4, par=.5, core=4, inner=.6); v.roofjunk(83, 7, big=0, par=.5, m=.8)
    v.box(-.25, W*0+v.WR+.25, -.25, 0, v.z1-.05, v.z1+.16, (.34, .31, .27)); v.box(-.25, 0, 0, W*.55, v.z1-.05, v.z1+.16, (.34, .31, .27)); v.box(-.25, 0, W*.74, W, v.z1-.05, v.z1+.16, (.34, .31, .27))
    # galpao baixo a direita, cobertura metalica torta
    v = Vol.px(G, 594, 668, 745, 588, 215, 48); st = P((.30, .285, .25), (.20, .19, .17), (.34, .32, .28), (.13, .10, .07)); W, H = v.WL, v.H
    ys = rep(H, [(1.1, 'S'), (.12, 'L'), (.9, 'W'), (.07, 'x'), (.9, 'W'), (.8, 'S')], [(.3, 'B')], [(.5, 'C')], n=2); xs = lambda W: rep(W, [(1.0, 'P'), (.9, 'w'), (.08, 'm'), (.9, 'w')], (), [(1.0, 'P')])
    v.left(xs(W), ys, ru, st, 85, blown=[(W*.4, H*.6, 2, 1.8)], vine=[(W*.2, 3, 6), (W*.8, 2.5, 7)], **kw); v.right(xs(v.WR), ys, ru, st, 86, blown=[(v.WR*.6, H*.9, 3, 1.6)], vine=[(v.WR*.3, 3, 6), (v.WR*.7, 2.4, -3)], **kw)
    v.shell(3.5, (.27, .25, .22), seed=85, base=3.2, par=.4, core=5, inner=.6); v.roofjunk(87, 5, big=1, par=.4, m=.8)
    for i in range(16):
        a = v.WR*i/16; k = r.uniform(-.25, .25); q = v.pt(a, -.9, v.z1+.45+k*.4); b = v.pt(a, v.WL*.45, v.z1+1.3+k); w = v.tR*v.WR/16*1.02
        if r.random() < .8: Q = np.array([[q, q+w, b+w, b]]); G.quads(Q, Q[..., :2]/32, G.mat(K.generic()), (.20*(1+k), .13*(1+k), .095, 1))

FILL = [ # pl pc pr py D a seed parede vao opcoes
    (205, 237, 277, 404, 560, 36, 101, (.40, .345, .26), (.20, .18, .15), dict(pitch=5.2, ratio=.40, mull=1, missing=.12, tanks=0, ant=1, top=3, soot=1.2)),
    (262, 300, 343, 405, 602, 41, 103, (.105, .11, .105), (.06, .068, .066), dict(pitch=2.4, ratio=.82, mull=1, sill=.9, missing=.3, depth=.7, tanks=1, ant=2, top=2.4, blown=[(.6, .8, 6, 4)])),
    (190, 216, 246, 466, 470, 30, 105, (.50, .49, .455), (.40, .39, .36), dict(pitch=3.6, ratio=.55, missing=.25, soot=1.1, vine=[(.5, 6, 14)])),
    (296, 331, 358, 441, 500, 33, 107, (.47, .36, .28), (.30, .24, .20), dict(pitch=3.4, ratio=.5, missing=.25, top=4, blown=[(.8, .9, 5, 4)])),
    (344, 368, 396, 479, 452, 24, 109, (.50, .46, .40), (.42, .385, .33), dict(pitch=4.6, ratio=.56, mull=3, missing=.4, top=4.5, soot=1.3, vine=[(.3, 6, 13), (.7, 5, -8)])),
    (113, 124, 141, 446, 640, 35, 111, (.30, .24, .20), (.18, .15, .13), dict(pitch=3, ratio=.7, tanks=1)),
    (100, 121, 146, 479, 560, 45, 113, (.24, .215, .19), (.15, .14, .13), dict(pitch=2.8, ratio=.6, missing=.3)),
    (381, 392, 404, 422, 680, 32, 115, (.22, .22, .21), (.12, .12, .115), dict(pitch=2.6, ratio=.8, mull=1, ant=1)),
    (484, 500, 530, 447, 670, 32, 117, (.25, .27, .27), (.13, .15, .15), dict(pitch=2.8, ratio=.7, tanks=1, ant=1)),
    (355, 372, 389, 468, 700, 36, 119, (.46, .38, .27), (.22, .2, .17), dict(pitch=3.2, ratio=.55)),
    (690, 716, 790, 396, 640, 38, 121, (.30, .30, .285), (.16, .165, .16), dict(pitch=2.8, ratio=.75, ant=2)),
    (560, 588, 612, 497, 440, 30, 123, (.37, .33, .28), (.22, .2, .18), dict(pitch=3.2, ratio=.55, missing=.35, vine=[(.5, 8, 14)], blown=[(.7, .9, 6, 4)])),
    (330, 352, 372, 508, 400, 20, 125, (.235, .115, .078), (.2, .1, .07), dict(pitch=3.0, ratio=.5, missing=.45, vine=[(.5, 7, 12)])),
    (440, 456, 482, 503, 430, 25, 127, (.42, .37, .30), (.3, .27, .22), dict(pitch=3.2, ratio=.5, missing=.4, vine=[(.5, 7, 14)], tanks=1)),
]
def filler_a(G): [grid_block(G, *f[:9], **f[9]) for f in FILL[:7]]
def filler_b(G): [grid_block(G, *f[:9], **f[9]) for f in FILL[7:]]

PARTS = dict(slab_left=slab_left, dark_tower=dark_tower, brick=brick_block, classical=classical, office=office, far_right=far_right, skeleton=skeleton, cathedral=cathedral, low_ruins=low_ruins, filler_a=filler_a, filler_b=filler_b)

def build_city(only=None):
    col = bpy.data.collections.new('CITY'); bpy.context.scene.collection.children.link(col); tot = 0
    for n, f in PARTS.items():
        if only and n not in only: continue
        g = Geo('City_'+n); f(g); t = g.build(col); tot += t; print(f'  {n}: {t} tris', flush=True)
    print('CITY tris', tot); return col

if __name__ == '__main__':
    A = sys.argv; opt = lambda k: A[A.index(k)+1] if k in A else None
    C.reset(); only = opt('--only'); build_city(only.split(',') if only else None)
    if '--no-mountain' not in A: import mountain; mountain.build()
    out = opt('--out') or os.path.join(C.ROOT, 'assets', 'city.blend')
    bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('salvo', out, os.path.getsize(out)//2**20, 'MB')
