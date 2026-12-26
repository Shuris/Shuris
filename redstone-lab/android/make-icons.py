#!/usr/bin/env python3
"""Gera os ícones em .gen/res (fora do git): lâmpada de redstone acesa com carinha.
Uso: make-icons.py SAIDA [redstone_lamp_on.png]. Sem a textura do jogo, desenha uma lâmpada própria."""
import os, sys
from PIL import Image

out = sys.argv[1]
tex = sys.argv[2] if len(sys.argv) > 2 else ''
BG, DARK, SHADE, SHINE = (0xb3, 0x17, 0x0c, 255), (0x3b, 0x14, 0x06, 255), (0x7d, 0x0e, 0x07, 255), (255, 255, 255, 255)

def own_lamp():
    im = Image.new('RGBA', (16, 16), (0x6b, 0x3a, 0x1c, 255))
    for y in range(16):
        for x in range(16):
            edge = min(x, y, 15 - x, 15 - y)
            if edge == 0: c = (0x4a, 0x25, 0x12) if (x + y) % 3 else (0x7a, 0x46, 0x22)
            elif edge == 1: c = (0xc9, 0x7a, 0x35)
            else:
                r = ((x - 7.5) ** 2 + (y - 7.5) ** 2) ** .5
                c = (0xff, 0xf0, 0xb8) if r < 3 else (0xff, 0xd9, 0x7a) if r < 5 else (0xf2, 0xb2, 0x50)
            im.putpixel((x, y), (*c, 255))
    return im

# a mesma carinha da Lumi no app (src/ui.js, FACES.wow): e = olho, w = brilho do olho, s = boca
FACE = ['................', '................', '................', '................',
        '................', '....we....we....', '....ee....ee....', '....ee....ee....',
        '................', '................', '....ssssssss....', '....ssssssss....',
        '.....ssssss.....', '................', '................', '................']
GLOW = (255, 226, 150)

def lamp(mono=False):
    if mono: im = Image.new('RGBA', (16, 16), (255, 255, 255, 255))
    elif tex and os.path.exists(tex): # clareia o miolo para a carinha aparecer; a moldura fica como no jogo
        im = Image.open(tex).convert('RGBA').crop((0, 0, 16, 16))
        for y in range(4, 14):
            for x in range(2, 14):
                p = im.getpixel((x, y)); im.putpixel((x, y), (*(int(v * .18 + g * .82) for v, g in zip(p, GLOW)), 255))
    else: im = own_lamp()
    for y, row in enumerate(FACE):
        for x, c in enumerate(row):
            if c == '.': continue
            if mono: im.putpixel((x, y), (255, 255, 255, 255) if c == 'w' else (0, 0, 0, 0))
            else: im.putpixel((x, y), SHINE if c == 'w' else DARK)
    return im

def layer(size, px, mono=False, bg=None):
    im = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0))
    big = lamp(mono).resize((16 * px, 16 * px), Image.NEAREST)
    o = (size - 16 * px) // 2
    if not mono: # sombra dura embaixo, como um botão
        im.paste(Image.new('RGBA', (16 * px, 16 * px), SHADE), (o, o + px))
    im.alpha_composite(big, (o, o))
    return im

def save(im, dpi, name):
    d = os.path.join(out, 'mipmap-' + dpi); os.makedirs(d, exist_ok=True); im.save(os.path.join(d, name + '.png'), optimize=True)

# densidade: (camada adaptativa 108dp, px por pixel da textura), (ícone antigo 48dp, px)
for dpi, (a, pa), (l, pl) in [('mdpi', (108, 3), (48, 2)), ('hdpi', (162, 4), (72, 4)), ('xhdpi', (216, 6), (96, 5)),
                              ('xxhdpi', (324, 9), (144, 8)), ('xxxhdpi', (432, 12), (192, 10))]:
    save(layer(a, pa), dpi, 'ic_launcher_fg')
    save(layer(a, pa, mono=True), dpi, 'ic_launcher_mono')
    save(layer(l, pl, bg=BG), dpi, 'ic_launcher')
print('ícone:', 'textura do jogo' if tex and os.path.exists(tex) else 'desenho próprio')
