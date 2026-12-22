"""Tratamento de cor, limpeza temporal e encode.
  python post.py still in.png out.png
  python post.py video saida.mp4 [A B passo]   -> junta out/v2/{sup,inf}, soma quadros vizinhos ao longo do movimento (tira o granulado) e codifica em 1080x1920"""
import sys, os, functools, subprocess, numpy as np, cv2
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def grade(a, f=0):
    h, w, _ = a.shape; L = a@np.array([.2126, .7152, .0722], a.dtype)
    # bloom suave das altas luzes
    b = np.clip(a-.68, 0, 1)[::4, ::4]; b = np.stack([gaussian_filter(b[..., i], h/4*.022) for i in range(3)], -1)
    b = np.stack([zoom(b[..., i], (h/b.shape[0], w/b.shape[1]), order=1)[:h, :w] for i in range(3)], -1); a = 1-(1-a)*(1-b*.55)
    # contraste em S com pivô nos medios
    a = np.clip(a, 0, 1); s = a*a*(3-2*a); a = a*.62+s*.38
    # sombras azul-esverdeadas, luzes quentes
    L = (a@np.array([.2126, .7152, .0722], a.dtype))[..., None]; sh, hi = (1-L)**2.2, L**1.6
    a = a+sh*np.array([-.012, .006, .016])+hi*np.array([.022, .008, -.022])
    # verde menos digital: puxa para oliva e dessatura um pouco
    g = np.clip(a[..., 1]-np.maximum(a[..., 0], a[..., 2]), 0, 1)[..., None]; a = a+g*np.array([.16, -.20, .05])
    L = (a@np.array([.2126, .7152, .0722]))[..., None]; a = L+(a-L)*1.02
    # nitidez leve e vinheta; sem grao de filme (so um pontilhado de meio nivel de 8 bits, invisivel, contra faixas no ceu)
    a = a+(a-cv2.GaussianBlur(a.astype(np.float32), (0, 0), h/1280))*.18
    y, x = np.mgrid[0:h, 0:w]; r = np.hypot((x/w-.5)*1.0, (y/h-.52)*1.05); a = a*(1-.30*np.clip(r-.30, 0, 1)**1.5*2.2)[..., None]
    return np.clip(a+(np.random.default_rng(f).random((h, w, 1))-.5)/255, 0, 1)
def load(p):
    q = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-'], capture_output=True, check=True).stdout; w, h = Image.open(p).size
    return np.frombuffer(q, '<u2').reshape(h, w, 3).astype(np.float32)/65535
W, H = 1080, 1920; Y0, Y1 = 640*3//2, 704*3//2      # sobreposicao das faixas (assemble.FAIXAS)
def head_x(f): return int(np.interp(f, [1, 60, 120, 180, 240], [156, 148, 124, 96, 84]))//2*2
V2 = os.path.join(ROOT, 'out', 'v2'); N = 240
@functools.lru_cache(9)
def compose(f):
    """Junta as duas faixas do quadro f em 1080x1920 com transicao suave no campo."""
    a = cv2.resize(load(os.path.join(V2, 'sup', f'{f:04d}.png')), (W, Y1), interpolation=cv2.INTER_LANCZOS4); b = load(os.path.join(V2, 'inf', f'{f:04d}.png'))
    m = np.clip((np.arange(Y1-Y0)-8)/(Y1-Y0-16), 0, 1).astype(np.float32); m = (m*m*(3-2*m))[:, None, None]; o = np.empty((H, W, 3), np.float32)
    o[:Y0] = a[:Y0]; o[Y1:] = b[Y1-Y0:]; o[Y0:Y1] = a[Y0:]*(1-m)+b[:Y1-Y0]*m
    p = os.path.join(V2, 'cab', f'{f:04d}.png')
    if os.path.exists(p):   # janela das cabecas, com mais amostras, borda esfumada
        c = load(p); h, w = c.shape[:2]; y, x = 696*3//2, head_x(f)*3//2; r = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1])/16, 0, 1); q = (r(h)[:, None]*r(w)[None])[..., None].astype(np.float32); o[y:y+h, x:x+w] = o[y:y+h, x:x+w]*(1-q)+c*q
    return np.clip(o, 0, 1)
@functools.lru_cache(9)
def gray(f): return cv2.GaussianBlur((compose(f)@np.array([.25, .6, .15], np.float32)*255), (0, 0), .8).clip(0, 255).astype(np.uint8)
def clean(f, R=3, sig=.034):
    """Media ao longo do fluxo optico com +-R quadros; o peso cai onde o vizinho nao casa (movimento, borda descoberta)."""
    c = compose(f); G = gray(f); acc = c.copy(); ws = np.ones((H, W, 1), np.float32); gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); cs = cv2.GaussianBlur(c, (0, 0), 1.6)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setUseSpatialPropagation(True)
    for d in [d for k in range(1, R+1) for d in (-k, k)]:
        if not EXISTS(f+d): continue
        fl = dis.calc(G, gray(f+d), None); n = cv2.remap(compose(f+d), gx+fl[..., 0], gy+fl[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 1)
        e = np.abs(cv2.GaussianBlur(n, (0, 0), 1.6)-cs).max(2); w = np.exp(-(e/sig)**2)[..., None]; acc += n*w; ws += w
    return acc/ws
EXISTS = lambda f: 1 <= f <= N and all(os.path.exists(os.path.join(V2, k, f'{f:04d}.png')) for k in ('sup', 'inf', 'cab'))
def frame(f): return (grade(clean(f), f)*65535+.5).astype('<u2').tobytes()
if __name__ == '__main__':
    if sys.argv[1] == 'still': Image.fromarray((grade(load(sys.argv[2]))*255+.5).astype(np.uint8)).save(sys.argv[3])
    else:
        A, B, st = ([int(v) for v in sys.argv[3:]]+[1, N, 1][len(sys.argv)-3:])[:3]; fs = list(range(A, B+1, st)); miss = [f for f in fs if not EXISTS(f)]; assert not miss, f'faltam quadros: {miss[:10]}'; print(len(fs), 'quadros')
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', f'{W}x{H}', '-r', str(24/st), '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-movflags', '+faststart', sys.argv[2]], stdin=subprocess.PIPE)
        from concurrent.futures import ProcessPoolExecutor
        cv2.setNumThreads(1)
        with ProcessPoolExecutor(4) as ex:
            for o in ex.map(frame, fs, chunksize=6): ff.stdin.write(o)
        ff.stdin.close(); assert ff.wait() == 0
