"""Ceu: recorta e remapeia o HDRI (CC0, Poly Haven 'sunflowers_puresky') para uma lona de fundo com nuvens em deriva."""
import sys
from veg import *
PH = os.path.join(ROOT, 'assets', 'polyhaven')
SKY_Y = 9000.

def bake_sky(src, out, W=1500, H=1500, az=.262, half=27, el0=4, el1=56):
    im = bpy.data.images.load(src); w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]
    x = (np.arange(W)/(W-1)-.5)*2; t = np.arange(H)/(H-1)
    el = np.radians(el0+(el1-el0)*t**.92)[:, None]; th = np.radians(half)*x[None]*(1+.35*t[:, None]**2)
    u = ((az+th/(2*np.pi)) % 1)*(w-1); v = (.5+el/np.pi)*(h-1)*np.ones_like(u)
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = (u-iu)[..., None], (v-iv)[..., None]; iu1 = (iu+1) % w; iv1 = np.minimum(iv+1, h-1)
    o = (a[iv, iu]*(1-fu)+a[iv, iu1]*fu)*(1-fv)+(a[iv1, iu]*(1-fu)+a[iv1, iu1]*fu)*fv
    r = bpy.data.images.new('ceu', W, H, float_buffer=True, alpha=False); px = np.ones((H, W, 4), np.float32); px[..., :3] = np.minimum(o, 20)
    r.pixels.foreach_set(px.ravel()); r.filepath_raw = out; r.file_format = 'OPEN_EXR'; r.save(); print('ceu mediana', np.median(o, (0, 1)), 'p99', np.percentile(o, 99))

def sky_card(C, strength=1.0):
    img = bpy.data.images.load(os.path.join(ROOT, 'assets', 'ceu.exr')); m, t = material('ceu')
    uv = t.n('ShaderNodeUVMap').outputs[0]; sep = t.n('ShaderNodeSeparateXYZ', {0: uv})
    tm = t.n('ShaderNodeValue'); tm.label = 'deriva'
    for f in (1, FRAMES): tm.outputs[0].default_value = (f-1)/(FRAMES-1); tm.outputs[0].keyframe_insert('default_value', frame=f)
    from env import fcurves
    for fc in fcurves(m.node_tree): [setattr(k, 'interpolation', 'LINEAR') for k in fc.keyframe_points]
    # nuvens altas (mais proximas) andam mais; leve ebulicao por ruido
    sp = t.math('MULTIPLY', tm.outputs[0], t.math('ADD', .010, t.math('MULTIPLY', sep.outputs[1], .034)))
    w = t.n('ShaderNodeCombineXYZ', {0: t.math('MULTIPLY', sep.outputs[0], 9), 1: t.math('MULTIPLY', sep.outputs[1], 9), 2: t.math('MULTIPLY', tm.outputs[0], .55)}).outputs[0]
    nz = t.n('ShaderNodeTexNoise', {'Vector': w, 'Scale': 1., 'Detail': 3.}).outputs['Color']; ns = t.n('ShaderNodeSeparateXYZ', {0: nz})
    U = t.math('ADD', t.math('SUBTRACT', sep.outputs[0], sp), t.math('MULTIPLY', t.math('SUBTRACT', ns.outputs[0], .5), .012))
    V = t.math('ADD', sep.outputs[1], t.math('MULTIPLY', t.math('SUBTRACT', ns.outputs[1], .5), .012))
    tx = t.n('ShaderNodeTexImage', {0: t.n('ShaderNodeCombineXYZ', {0: U, 1: V}).outputs[0]}, image=img, interpolation='Cubic', extension='EXTEND')
    e = t.n('ShaderNodeEmission', {0: tx.outputs[0], 1: strength}); t.n('ShaderNodeOutputMaterial', {0: e.outputs[0]})
    hw = SKY_Y*.36; z0, z1 = CAM[2]-SKY_Y*.03, CAM[2]+SKY_Y*.50
    o = mesh_obj('ceu', [(-hw, SKY_Y, z0), (hw, SKY_Y, z0), (hw, SKY_Y, z1), (-hw, SKY_Y, z1)], [(0, 1, 2, 3)], m, [(.08, 0), (.98, 0), (.98, 1), (.08, 1)], coll=C)
    o.visible_diffuse = False; o.visible_shadow = False; return o

def light(s, sun=5.0, world=1.0):
    from mathutils import Vector
    L = bpy.data.lights.new('Sol', 'SUN'); L.energy = sun; L.angle = math.radians(.9); L.color = (1., .93, .82); o = bpy.data.objects.new('Sol', L); s.collection.objects.link(o)
    o.rotation_euler = Vector(SUN_DIR_TO_SUN).to_track_quat('Z', 'Y').to_euler()
    W = bpy.data.worlds.new('Mundo'); s.world = W; t = NT(W.node_tree); bg = W.node_tree.nodes['Background']
    im = bpy.data.images.load(os.path.join(PH, 'sun1k.hdr'))
    mp = t.n('ShaderNodeMapping', {0: t.n('ShaderNodeTexCoord').outputs['Generated'], 'Rotation': (0, 0, math.radians(200))}).outputs[0]
    env = t.n('ShaderNodeTexEnvironment', {0: mp}, image=im).outputs[0]
    lim = t.n('ShaderNodeVectorMath', {0: env, 1: (3., 3., 3.)}, operation='MINIMUM').outputs[0]   # sol do HDRI removido: vem do Sol
    W.node_tree.links.new(lim, bg.inputs[0]); bg.inputs[1].default_value = world; return o

if __name__ == '__main__':
    reset(); bake_sky(sys.argv[1], os.path.join(ROOT, 'assets', 'ceu.exr'))
