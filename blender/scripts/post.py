"""Tratamento de cor e encode.  python post.py still in.png out.png | python post.py video saida.mp4 [passo: 2 = previa so com quadros impares]"""
import sys, os, glob, subprocess, numpy as np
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
    # nitidez leve, vinheta, grao
    a = a+(a-np.stack([gaussian_filter(a[..., i], 1.0) for i in range(3)], -1))*.35
    y, x = np.mgrid[0:h, 0:w]; r = np.hypot((x/w-.5)*1.0, (y/h-.52)*1.05); a = a*(1-.30*np.clip(r-.30, 0, 1)**1.5*2.2)[..., None]
    n = gaussian_filter(np.random.default_rng(f).normal(0, 1, (h, w)), .55); return np.clip(a+n[..., None]*.014*(1-.5*L), 0, 1)
def load(p):
    q = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-'], capture_output=True, check=True).stdout; w, h = Image.open(p).size
    return np.frombuffer(q, '<u2').reshape(h, w, 3).astype(np.float32)/65535
PATCH = (216, 448, 480, 744)   # igual a assemble.PATCH
def patched(p):
    """Quadro com o remendo de out/patch aplicado (borda esfumada), se existir."""
    a = load(p); q = os.path.join(ROOT, 'out', 'patch', os.path.basename(p))
    if not os.path.exists(q): return a
    x0, x1, y0, y1 = PATCH; b = load(q); h, w = b.shape[:2]; r = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1])/14, 0, 1)
    m = (r(h)[:, None]*r(w)[None])[..., None].astype(np.float32); a = a.copy(); a[y0:y1, x0:x1] = a[y0:y1, x0:x1]*(1-m)+b*m; return a
def frame(q): return (grade(patched(q[1]), q[0])*65535+.5).astype('<u2').tobytes()
if __name__ == '__main__':
    if sys.argv[1] == 'still': Image.fromarray((grade(load(sys.argv[2]))*255+.5).astype(np.uint8)).save(sys.argv[3])
    else:
        fs = sorted(glob.glob(os.path.join(ROOT, 'out', 'frames', '[0-9]*.png'))); st = int(sys.argv[3]) if len(sys.argv) > 3 else 1; fs = [f for f in fs if (int(os.path.basename(f)[:4])-1) % st == 0]; w, h = Image.open(fs[0]).size; print(len(fs), 'quadros')
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', f'{w}x{h}', '-r', str(24/st), '-i', '-', '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-crf', '15', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sys.argv[2]], stdin=subprocess.PIPE)
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(4) as ex:
            for o in ex.map(frame, list(enumerate(fs)), chunksize=4): ff.stdin.write(o)
        ff.stdin.close(); ff.wait()
