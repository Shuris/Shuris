"""Contrato compartilhado da cena: unidades, camera, tempo e utilitarios."""
import bpy, math, os
FPS = 24
FRAMES = 240                      # 10 s
RES = (720, 1280)
F_PX_REF = 1240.0                 # distancia focal em px na referencia (736x1308)
REF = (736, 1308)
HORIZON_REF = 560.0
CAM = (0.0, 0.0, 2.45)            # camera olhando para +Y
FIELD_Z = -10.0                   # nivel do campo / lagoa
WALL_Y = 5.6                      # mureta (topo z=1.0); piso do mirante z=0
SUN_DIR_TO_SUN = (-0.55, -0.35, 0.76)   # sol atras/esquerda/alto da camera
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def ref_to_world(px, py, dist):
    """Pixel da imagem de referencia + distancia em Y -> posicao no mundo."""
    return ((px-REF[0]/2)/F_PX_REF*dist, dist, CAM[2]-(py-HORIZON_REF)/F_PX_REF*dist)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = FPS; s.frame_start = 1; s.frame_end = FRAMES
    return s

def make_camera(s):
    c = bpy.data.cameras.new('Cam'); o = bpy.data.objects.new('Cam', c)
    s.collection.objects.link(o); s.camera = o
    o.location = CAM; o.rotation_euler = (math.pi/2, 0, 0)
    c.sensor_fit = 'VERTICAL'; c.sensor_height = 24.0
    c.lens = 24.0*F_PX_REF/REF[1]
    c.shift_y = (HORIZON_REF-REF[1]/2)/REF[1]   # horizonte acima do centro, verticais retas
    c.clip_end = 30000
    return o

def setup_render(s, samples=32, scale=100, threads=0):
    r = s.render; r.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True
    s.cycles.use_denoising = True
    r.resolution_x, r.resolution_y = RES; r.resolution_percentage = scale
    if threads: r.threads_mode = 'FIXED'; r.threads = threads
    s.view_settings.view_transform = 'AgX'
