"""Monta a cena completa.
  python assemble.py far              -> pre-renderiza CITY+MOUNTAIN (assets/longe.exr)
  python assemble.py blend            -> salva cena.blend
  python assemble.py still F [scale samples threads]
  python assemble.py anim  A B [samples threads step]  -> out/frames/####.png (retomavel)
"""
import sys, time
from env import *
import sky
from mathutils import Vector
A = os.path.join(ROOT, 'assets'); OUT = os.path.join(ROOT, 'out')
FAR_MARGIN = 1.05
PATCH = (216, 448, 480, 744)   # x0, x1, y0, y1 em px a partir do topo
HEAD_W = 192
def head_x(f): return int(np.interp(f, [1, 60, 120, 180, 240], [156, 148, 124, 96, 84]))//2*2     # janela que segue as cabecas: cabelo precisa de mais amostras (igual em post.py)
FAIXAS = {'sup': (0, 704, 100), 'inf': (640, 1280, 150), 'cab': (696, 852, 150)}   # y0, y1 em px de 720x1280 e escala: a de baixo ja' sai em 1080p nativo
HAZE = (.40, .52, .62)

def append(fn, names):
    p = os.path.join(A, fn)
    if not os.path.exists(p): print('ausente:', fn); return []
    with bpy.data.libraries.load(p, link=False) as (src, dst): dst.collections = [n for n in names if n in src.collections]
    for c in dst.collections: bpy.context.scene.collection.children.link(c)
    return dst.collections

def haze(scale, strength=1.0, skip=('ceu',)):
    """Perspectiva aerea: mistura emissao azulada conforme a distancia, so para raios de camera/reflexo."""
    for m in bpy.data.materials:
        if m.name in skip or not m.node_tree: continue
        out = next((n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        if not out or not out.inputs[0].links: continue
        src = out.inputs[0].links[0].from_socket; t = NT(m.node_tree)
        d = t.n('ShaderNodeCameraData').outputs['View Distance']; lp = t.n('ShaderNodeLightPath').outputs['Is Camera Ray']
        z = t.n('ShaderNodeSeparateXYZ', {0: t.n('ShaderNodeNewGeometry').outputs['Position']}).outputs[2]
        f = t.math('SUBTRACT', 1, t.math('EXPONENT', t.math('MULTIPLY', t.math('MAXIMUM', t.math('SUBTRACT', d, 40), 0), -1/scale)))
        f = t.math('MULTIPLY', f, t.math('EXPONENT', t.math('MULTIPLY', t.math('MAXIMUM', z, 0), -1/1500)))   # mais rala no alto
        mx = t.n('ShaderNodeMixShader', {0: t.math('MULTIPLY', f, lp), 1: src, 2: t.n('ShaderNodeEmission', {0: (*HAZE, 1), 1: strength})})
        m.node_tree.links.new(mx.outputs[0], out.inputs[0]); m.cycles.emission_sampling = 'NONE'

def look(s):
    s.view_settings.exposure = .85; s.view_settings.look = 'AgX - Medium High Contrast'

def animate_camera(cam):
    rng = np.random.default_rng(3); ph = rng.uniform(0, 6.3, 6)
    for f in range(1, FRAMES+1, 4):
        t = f/FPS; e = (f-1)/(FRAMES-1); e = e*e*(3-2*e); h = lambda k, w: math.sin(t*w+ph[k])*.6+math.sin(t*w*2.3+ph[k+3])*.4
        cam.location = Vector(CAM)+Vector((-.10+.22*e+.008*h(0, 1.1), -.10+.42*e, .02-.05*e+.006*h(1, 1.3)))
        cam.rotation_euler = (math.pi/2+.0016*h(1, .9), .0010*h(2, .7), -.008*(e-.5)+.0016*h(0, .8))
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)

def perf(s):
    c = s.cycles; c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 3; c.transparent_max_bounces = 12; c.volume_bounces = 0
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.adaptive_threshold = .05; c.use_light_tree = False
    s.render.use_persistent_data = True

def far(scale=200, samples=96, threads=0, layer=0):
    nm, col = [('cidade', 'CITY'), ('montanha', 'MOUNTAIN')][layer]
    s = reset(); setup_render(s, samples, scale, threads); perf(s); append('city.blend', [col]); sky.light(s); haze(4200.)
    cam = make_camera(s); cam.data.lens /= FAR_MARGIN; cam.data.shift_y /= FAR_MARGIN
    s.render.film_transparent = True; s.view_layers[0].cycles.denoising_store_passes = False
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    s.render.filepath = os.path.join(A, nm+'.exr'); bpy.ops.render.render(write_still=True)

def far_card(C, nm, FAR_Y, punch=1.0, pivot=.42):
    p = os.path.join(A, nm+'.exr')
    if not os.path.exists(p): return
    im = bpy.data.images.load(p); im.alpha_mode = 'PREMUL'; m, t = material(nm)
    tx = t.n('ShaderNodeTexImage', {0: t.n('ShaderNodeUVMap').outputs[0]}, image=im, interpolation='Cubic', extension='CLIP')
    # imagem premultiplicada: desfaz para misturar com transparente
    un = t.n('ShaderNodeVectorMath', {0: tx.outputs[0], 1: (punch,)*3}, operation='MULTIPLY').outputs[0]
    un = t.n('ShaderNodeVectorMath', {0: t.n('ShaderNodeVectorMath', {0: un, 1: (pivot*(punch-1),)*3}, operation='SUBTRACT').outputs[0], 1: (.004,)*3}, operation='MAXIMUM').outputs[0]
    mx = t.n('ShaderNodeMixShader', {0: tx.outputs[1], 1: t.n('ShaderNodeBsdfTransparent').outputs[0], 2: t.n('ShaderNodeEmission', {0: un}).outputs[0]})
    t.n('ShaderNodeOutputMaterial', {0: mx.outputs[0]}); m.cycles.emission_sampling = 'NONE'
    k = FAR_MARGIN*FAR_Y/F_PX_REF; w = REF[1]*RES[0]/RES[1]/2*k; cz = CAM[2]-(REF[1]/2-HORIZON_REF)*k/FAR_MARGIN; h = REF[1]/2*k
    o = mesh_obj(nm, [(-w, FAR_Y, cz-h), (w, FAR_Y, cz-h), (w, FAR_Y, cz+h), (-w, FAR_Y, cz+h)], [(0, 1, 2, 3)], m, [(0, 0), (1, 0), (1, 1), (0, 1)], coll=C)
    o.visible_diffuse = False; o.visible_shadow = False

def mist_card(C, y=2300.):
    """Farrapos de nevoa entre a cidade e a montanha, em deriva lenta."""
    m, t = material('nevoa'); uv = t.n('ShaderNodeUVMap').outputs[0]; sp = t.n('ShaderNodeSeparateXYZ', {0: uv}); tm = t.n('ShaderNodeValue')
    for f in (1, FRAMES): tm.outputs[0].default_value = f/FPS; tm.outputs[0].keyframe_insert('default_value', frame=f)
    for fc in fcurves(m.node_tree): [setattr(k, 'interpolation', 'LINEAR') for k in fc.keyframe_points]
    v = t.n('ShaderNodeCombineXYZ', {0: t.math('SUBTRACT', t.math('MULTIPLY', sp.outputs[0], 3.2), t.math('MULTIPLY', tm.outputs[0], .012)), 1: t.math('MULTIPLY', sp.outputs[1], 4.5), 2: t.math('MULTIPLY', tm.outputs[0], .014)}).outputs[0]
    n = t.n('ShaderNodeTexNoise', {'Vector': v, 'Scale': 1.6, 'Detail': 9., 'Roughness': .56, 'Distortion': .35}).outputs[0]
    env = t.math('MULTIPLY', t.ramp(sp.outputs[1], [(.0, .85), (.42, .62), (.72, .22), (1., 0.)]), 1.)
    a = t.math('MULTIPLY', t.ramp(n, [(.40, 0.), (.68, 1.)], 'EASE'), env, True); a = t.math('ADD', a, t.ramp(sp.outputs[1], [(0., .35), (.5, 0.)]), True)
    e = t.n('ShaderNodeEmission', {0: t.mix(n, (.42, .50, .56), (.74, .76, .76)), 1: .95})
    mx = t.n('ShaderNodeMixShader', {0: a, 1: t.n('ShaderNodeBsdfTransparent').outputs[0], 2: e.outputs[0]}); t.n('ShaderNodeOutputMaterial', {0: mx.outputs[0]}); m.cycles.emission_sampling = 'NONE'
    z = lambda py: CAM[2]-(py-HORIZON_REF)/F_PX_REF*y; w = y*.34
    o = mesh_obj('nevoa', [(-w, y, z(600)), (w, y, z(600)), (w, y, z(270)), (-w, y, z(270))], [(0, 1, 2, 3)], m, [(0, 0), (1, 0), (1, 1), (0, 1)], coll=C); o.visible_diffuse = False; o.visible_shadow = False

def cloud_shadow(C):
    """Gobo: sombras de nuvem correndo pelo campo (so afeta raios de sombra)."""
    m, t = material('sombra_nuvem'); ps = t.n('ShaderNodeNewGeometry').outputs['Position']; tm = t.n('ShaderNodeValue')
    for f in (1, FRAMES): tm.outputs[0].default_value = f/FPS; tm.outputs[0].keyframe_insert('default_value', frame=f)
    for fc in fcurves(m.node_tree): [setattr(k, 'interpolation', 'LINEAR') for k in fc.keyframe_points]
    v = t.n('ShaderNodeVectorMath', {0: ps, 1: t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', tm.outputs[0], -5.)}).outputs[0]}, operation='ADD').outputs[0]
    n = t.noise(v, 1/62., 3, .5); y = t.n('ShaderNodeSeparateXYZ', {0: ps}).outputs[1]
    # plano a z=300: o raio do sol que chega em (y, z=-10) cruza em y-310*.35/.76
    far = t.math('MULTIPLY', t.math('SUBTRACT', y, -143.+34), 1/22., True)      # mirante (y<~12) sempre ensolarado
    k = t.math('MULTIPLY', t.ramp(n, [(.44, 0.), (.56, 1.)], 'EASE'), t.math('MULTIPLY', far, .80))
    c = t.math('SUBTRACT', 1, k); t.n('ShaderNodeOutputMaterial', {0: t.n('ShaderNodeBsdfTransparent', {0: t.n('ShaderNodeCombineColor', {0: c, 1: c, 2: c}).outputs[0]}).outputs[0]})
    o = mesh_obj('sombra_nuvem', [(-900, -700, 300), (900, -700, 300), (900, 900, 300), (-900, 900, 300)], [(0, 1, 2, 3)], m, coll=C)
    for a in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter'): setattr(o, 'visible_'+a, False)

def scene():
    s = reset(); C = build(); append('characters.blend', ['CHARACTERS']); append('giraffes.blend', ['GIRAFFES'])
    if 'G4_rig' in bpy.data.objects: bpy.data.objects['G4_rig'].delta_location.x += 2.2   # descola a G4 da cabeca da G3
    haze(2600.); sky.sky_card(C); far_card(C, 'montanha', 5000., 1.22, .40); mist_card(C); far_card(C, 'cidade', 345., 1.12, .30); cloud_shadow(C); sky.light(s); animate_camera(make_camera(s)); look(s); perf(s); return s

if __name__ == '__main__':
    cmd, a = sys.argv[1], [int(x) for x in sys.argv[2:]]; t0 = time.time()
    if cmd == 'far': far(*a)
    elif cmd == 'blend':
        s = scene(); setup_render(s, 64); perf(s); s.cycles.seed = 7; s.frame_set(1); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'cena.blend'), compress=True)
    elif cmd == 'still':
        f, sc, sa, th = (a+[60, 24, 0][len(a)-1:])[:4]; s = scene(); setup_render(s, sa, sc, th); perf(s); s.frame_set(f)
        print('montagem', time.time()-t0); s.render.filepath = os.path.join(OUT, f'still_{f:04d}.png'); bpy.ops.render.render(write_still=True)
    elif cmd == 'anim':
        f0, f1, sa, th, st = (a+[48, 0, 1][len(a)-2:])[:5]; s = scene(); setup_render(s, sa, 100, th); perf(s); D = os.path.join(OUT, 'frames'); os.makedirs(D, exist_ok=True)
        s.render.image_settings.color_depth = '16'; s.cycles.seed = 7
        for f in range(f0, f1+1, st):
            p = os.path.join(D, f'{f:04d}.png')
            if os.path.exists(p): continue
            t1 = time.time(); s.frame_set(f); s.render.filepath = os.path.join(D, f'.tmp{f:04d}.png'); bpy.ops.render.render(write_still=True); os.replace(s.render.filepath, p); print('quadro', f, round(time.time()-t1, 1), flush=True)
    elif cmd == 'faixas':   # python assemble.py faixas A B [passo amostras_sup amostras_inf] -> out/v2/{sup,inf}; ruido muda a cada quadro (post.py acumula no tempo)
        f0, f1, st, sa, sb = (a+[1, 7, 8][len(a)-2:])[:5]; s = scene(); setup_render(s, sa, 100, 0); perf(s); r = s.render; r.image_settings.color_depth = '16'; r.use_border = r.use_crop_to_border = True; 
        for f in range(f0, f1+1, st):
            t1 = time.time(); ok = False
            for nm, (y0, y1, sc) in FAIXAS.items():
                D = os.path.join(OUT, 'v2', nm); os.makedirs(D, exist_ok=True); p = os.path.join(D, f'{f:04d}.png')
                if os.path.exists(p): continue
                if not ok: s.frame_set(f); ok = True
                s.cycles.seed = f; s.cycles.samples = {'sup': sa, 'inf': sb, 'cab': 32}[nm]; x0 = head_x(f); r.border_min_x, r.border_max_x = (x0/RES[0], (x0+HEAD_W)/RES[0]) if nm == 'cab' else (0, 1); r.resolution_percentage = sc; r.border_min_y, r.border_max_y = 1-y1/RES[1], 1-y0/RES[1]
                r.filepath = os.path.join(D, f'.tmp{f:04d}.png'); bpy.ops.render.render(write_still=True); os.replace(r.filepath, p); print('faixa', nm, f, round(time.time()-t1, 1), flush=True)
    elif cmd == 'patch':   # python assemble.py patch 1 3 5 ... -> so a regiao PATCH, em out/patch
        s = scene(); setup_render(s, 16, 100, 0); perf(s); D = os.path.join(OUT, 'patch'); os.makedirs(D, exist_ok=True); r = s.render
        r.image_settings.color_depth = '16'; s.cycles.seed = 7; r.use_border = r.use_crop_to_border = True; x0, x1, y0, y1 = PATCH
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0/RES[0], x1/RES[0], 1-y1/RES[1], 1-y0/RES[1]
        for f in a:
            p = os.path.join(D, f'{f:04d}.png')
            if os.path.exists(p): continue
            t1 = time.time(); s.frame_set(f); r.filepath = os.path.join(D, f'.tmp{f:04d}.png'); bpy.ops.render.render(write_still=True); os.replace(r.filepath, p); print('remendo', f, round(time.time()-t1, 1), flush=True)
    print('total', round(time.time()-t0, 1))
