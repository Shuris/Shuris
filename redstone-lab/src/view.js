// Visualizador 3D dos circuitos (three.js). Contrato completo em NOTES.md.
import * as T from 'three';
import { DX, DY, DZ, isConductor } from './engine.js';
import { mcState } from './states.js';
import { ATLAS, MODELS } from '../assets-mc/generated.js';

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Cores de céu (cima, baixo) e luz por tema
export const THEMES = {
  grass: { sky: ['#5fb4ee', '#d6f0ff'], line: 0x24401a },
  stone: { sky: ['#6f8fae', '#d3dfe8'], line: 0x2c2f33 },
  copper: { sky: ['#d9834f', '#ffe3c4'], line: 0x2d2c28 },
  deepslate: { sky: ['#4a5f8c', '#b3c3e0'], line: 0x101018, lift: 1.9 }, // lift: clareia o piso para o pó apagado aparecer
  sculk: { sky: ['#0e6f7c', '#8ce0d3'], line: 0x0a0a12, lift: 2 },
  nether: { sky: ['#a3323c', '#ffb27a'], line: 0x120d12, lift: 2.6 },
  end: { sky: ['#54408c', '#d9c8f2'], line: 0x6d6b45 },
  none: { sky: null, line: 0x000000 },
};

// ---------- material: Lambert com brilho próprio por vértice e esmaecimento ----------
let atlasTex = null;
function atlas() {
  if (!atlasTex) {
    atlasTex = new T.Texture(); atlasTex.colorSpace = T.SRGBColorSpace;
    atlasTex.magFilter = T.NearestFilter; atlasTex.minFilter = T.LinearFilter; atlasTex.generateMipmaps = false; atlasTex.flipY = false;
    const img = new Image();
    atlasTex.ready = new Promise(ok => { img.onload = () => { atlasTex.image = img; atlasTex.needsUpdate = true; ok(); }; });
    img.src = ATLAS;
  }
  return atlasTex;
}
function material(dim, clear) {
  const m = new T.MeshLambertMaterial({ map: atlas(), vertexColors: true, alphaTest: clear ? 0.02 : 0.5, transparent: !!clear, depthWrite: !clear, side: T.FrontSide });
  m.onBeforeCompile = s => {
    s.uniforms.uDim = { value: dim }; s.uniforms.uDimColor = m.userData.dimColor;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uDim; uniform vec3 uDimColor;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.08, vGlow);\noutgoingLight = mix(outgoingLight, uDimColor, uDim);\n#include <opaque_fragment>');
  };
  m.userData.dimColor = { value: new T.Color(0.6, 0.66, 0.72) };
  m.customProgramCacheKey = () => 'mc';
  return m;
}

// ---------- geometria ----------
const [AW, AH] = MODELS.size;
class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.g = []; this.i = []; }
  // q = [textura, flags, 12 posições, 8 uvs]; M = função de transformação; tint = [r,g,b]
  quad(q, M, tint, glow, off = [0, 0, 0]) {
    const [tex, fl, P, U] = q, [ax, ay] = MODELS.tex[tex], base = this.p.length / 3, V = [];
    for (let i = 0; i < 4; i++) V.push(M(P[i * 3] / 16 - .5, P[i * 3 + 1] / 16 - .5, P[i * 3 + 2] / 16 - .5));
    const a = V[0], b = V[1], c = V[2];
    let nx = (b[1] - a[1]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[1] - b[1]), ny = (b[2] - a[2]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[2] - b[2]), nz = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (fl & 8) { nx = 0; ny = 1; nz = 0; }
    const col = fl & 2 && tint ? tint : [1, 1, 1], gl = glow != null && fl & 2 ? glow : fl & 1 ? 1 : 0;
    for (let i = 0; i < 4; i++) {
      this.p.push(V[i][0] + .5 + off[0], V[i][1] + .5 + off[1], V[i][2] + .5 + off[2]); this.n.push(nx, ny, nz);
      this.u.push((ax + clamp(U[i * 2], .01, 15.99)) / AW, (ay + clamp(U[i * 2 + 1], .01, 15.99)) / AH);
      this.c.push(...col); this.g.push(gl);
    }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  build() {
    const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('glow', this.g, 1); g.setIndex(this.i);
    return g;
  }
}
// Rotação de variante do Minecraft: X e depois Y, sentido horário
function turner(x, y) {
  const cx = Math.round(Math.cos(-x * RAD)), sx = Math.round(Math.sin(-x * RAD)), cy = Math.round(Math.cos(-y * RAD)), sy = Math.round(Math.sin(-y * RAD));
  return (a, b, c) => { const v = b * cx - c * sx, w = b * sx + c * cx; return [a * cy + w * sy, v, w * cy - a * sy]; };
}
const lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export function dustRGB(p) { // mesma fórmula do jogo
  const f = p / 15;
  return [f * .6 + (f > 0 ? .4 : .3), clamp(f * f * .7 - .5, 0, 1), clamp(f * f * .6 - .7, 0, 1)];
}
const dustTint = p => { const c = new T.Color().setRGB(...dustRGB(p), T.SRGBColorSpace); return [c.r, c.g, c.b]; };
const PLANT = lin('#a6d36a'), SEA = lin('#3f76e4');

const cache = new Map();
// Devolve { solid, clear } (geometrias) para um bloco parado
function geometry(b, opt) {
  let key;
  if (b.t === 'wire') key = 'w' + b.p + (b.c ? b.c.join('') : '');
  else { const s = mcState(b, opt); key = s ? s[0] + '|' + s[1] : ''; }
  if (cache.has(key)) return cache.get(key);
  const A = new Builder(), B = new Builder();
  const add = ([m, x, y], tint, glow) => { const M = turner(x, y); for (const q of MODELS.models[m] || []) (q[1] & 4 ? B : A).quad(q, M, tint, glow); };
  if (b.t === 'wire') {
    const t = dustTint(b.p), g = b.p ? .55 + b.p * .03 : 0, [, , n, s, w, e] = b.c || [0, 0, 0, 0, 0, 0];
    const D = (m, y = 0) => add([m, 0, y], t, g);
    if ((!n && !s && !w && !e) || ((n || s) && (w || e))) D('redstone_dust_dot');
    if (n) D('redstone_dust_side0'); if (s) D('redstone_dust_side_alt0');
    if (e) D('redstone_dust_side_alt1', 270); if (w) D('redstone_dust_side1', 270);
    if (n === 2) D('redstone_dust_up'); if (e === 2) D('redstone_dust_up', 90); if (s === 2) D('redstone_dust_up', 180); if (w === 2) D('redstone_dust_up', 270);
  } else for (const v of MODELS.states[key] || []) add(v, b.t === 'cane' ? PLANT : b.t === 'water' ? SEA : null);
  const r = { solid: A.p.length ? A.build() : null, clear: B.p.length ? B.build() : null };
  cache.set(key, r);
  return r;
}

const STATIC = new Set(['solid', 'obsidian', 'dirt']); // agrupados em uma malha só
const FLAT = new Set(['wire', 'plate']);
// Caixa de toque, maior que o modelo em blocos finos
function touchBox(b) {
  switch (b.t) {
    case 'wire': case 'plate': return [0, 0, 0, 1, .22, 1];
    case 'rep': case 'comp': return [0, 0, 0, 1, .42, 1];
    case 'torch': case 'lever': case 'button': {
      const h = b.t === 'button' ? .4 : .85, w = .2;
      if (b.a === 0) return [w, 0, w, 1 - w, h, 1 - w];
      if (b.a === 1) return [w, 1 - h, w, 1 - w, 1, 1 - w];
      const lo = [w, .08, w], hi = [1 - w, .92, 1 - w], ax = b.a < 4 ? 2 : 0;
      if (b.a & 1) { hi[ax] = 1; lo[ax] = .45; } else { lo[ax] = 0; hi[ax] = .55; }
      return [...lo, ...hi];
    }
    case 'cane': return [.12, 0, .12, .88, 1, .88];
    case 'door': {
      const g = geometry(b).solid; if (!g.boundingBox) g.computeBoundingBox();
      const { min, max } = g.boundingBox; // engorda a chapa fina
      return [min.x > .5 ? .6 : 0, 0, min.z > .5 ? .6 : 0, max.x < .5 ? .4 : 1, 1, max.z < .5 ? .4 : 1];
    }
  }
  return [0, 0, 0, 1, 1, 1];
}

// ---------- halos, números e partículas: pontos com tamanho em unidades do mundo ----------
const haloTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, a] of [[0, 1], [.18, .72], [.4, .3], [.7, .08], [1, 0]]) r.addColorStop(o, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
};
const digitTex = () => { // 16 números em 4x4
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.font = '900 42px "Nunito Variable", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (let i = 0; i < 16; i++) {
    const x = i % 4 * 64 + 32, y = (i >> 2) * 64 + 34;
    g.lineWidth = 11; g.strokeStyle = i ? '#4a0805' : '#3a3a3f'; g.strokeText(i, x, y); g.fillStyle = i ? '#fff' : '#c9c9cf'; g.fillText(i, x, y);
  }
  const t = new T.CanvasTexture(c); t.flipY = false; return t;
};
function pointsMaterial(map, mode) {
  return new T.ShaderMaterial({
    uniforms: { map: { value: map }, k: { value: 1 }, pull: { value: mode === 'halo' ? 1 : 0 }, a: { value: 1 } }, transparent: true, depthWrite: false, depthTest: mode !== 'digit',
    ...(mode === 'halo' ? { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } : {}),
    vertexShader: `attribute float size; attribute vec3 tint; attribute float cell; varying vec3 vT; varying float vC; uniform float k, pull;
      void main(){ vT = tint; vC = cell; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * k / -p.z; p.xyz -= normalize(p.xyz) * pull * cell; gl_Position = projectionMatrix * p; }`,
    fragmentShader: mode === 'halo'
      ? 'uniform sampler2D map; uniform float a; varying vec3 vT; void main(){ gl_FragColor = vec4(vT * texture2D(map, gl_PointCoord).a * a, 1.); }'
      : mode === 'digit'
        ? 'uniform sampler2D map; varying float vC; void main(){ vec4 c = texture2D(map, (vec2(mod(vC, 4.), floor(vC / 4.)) + gl_PointCoord) / 4.); if (c.a < .05) discard; gl_FragColor = c; }'
        : 'varying vec3 vT; varying float vC; void main(){ gl_FragColor = vec4(vT, vC); }',
  });
}
class Dots {
  constructor(scene, mat, order) { this.mesh = new T.Points(new T.BufferGeometry(), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh); }
  set(list) { // [x, y, z, tamanho, r, g, b, célula]
    const n = list.length, P = new Float32Array(n * 3), S = new Float32Array(n), C = new Float32Array(n * 3), K = new Float32Array(n);
    list.forEach((d, i) => { P.set(d.slice(0, 3), i * 3); S[i] = d[3]; C.set(d.slice(4, 7), i * 3); K[i] = d[7] || 0; });
    this.mesh.geometry.dispose(); const g = this.mesh.geometry = new T.BufferGeometry();
    for (const [k, a, s] of [['position', P, 3], ['size', S, 1], ['tint', C, 3], ['cell', K, 1]]) g.setAttribute(k, new T.BufferAttribute(a, s));
    this.mesh.visible = n > 0;
  }
}

const RED = [.95, .13, .04], GOLD = [.85, .55, .2];
function halosOf(b, x, y, z, out) {
  const H = (dx, dy, dz, s, c, i, pull = .4) => out.push([x + dx, y + dy, z + dz, s, c[0] * i, c[1] * i, c[2] * i, pull]);
  if (b.t === 'torch' && b.on) { const k = b.a === 0 ? 0 : .27; H(.5 + DX[b.a] * k, b.a === 0 ? .58 : .72, .5 + DZ[b.a] * k, 1.5, RED, .75); }
  else if (b.t === 'wire' && b.p) H(.5, .08, .5, 1.5, RED, .1 + .32 * b.p / 15);
  else if (b.t === 'lamp' && b.on) H(.5, .5, .5, 3.3, GOLD, .62, .95);
  else if (b.t === 'bulb' && b.lit) H(.5, .5, .5, 3.1, GOLD, .6, .95);
  else if (b.t === 'rep' && b.on) H(.5 + DX[b.f] * .31, .42, .5 + DZ[b.f] * .31, .9, RED, .6);
  else if (b.t === 'comp' && b.on) H(.5 - DX[b.f] * .25, .42, .5 - DZ[b.f] * .25, 1, RED, .55);
  else if (b.t === 'rblock') H(.5, .5, .5, 2.2, RED, .28, .95);
  else if (b.t === 'obs' && b.on) H(.5 - DX[b.f] * .5, .5 - DY[b.f] * .5, .5 - DZ[b.f] * .5, 1.1, RED, .8);
  else if (b.t === 'target' && b.p) H(.5, .5, .5, 2.4, RED, .5, .95);
}

export class View {
  constructor({ interactive = true } = {}) {
    this.interactive = interactive;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = `display:block;width:100%;height:100%;outline:none;touch-action:${interactive ? 'none' : 'auto'};${interactive ? '' : 'pointer-events:none;'}-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent`;
    const r = this.gl = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'default' });
    r.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(28, 1, .5, 400);
    this.hemi = new T.HemisphereLight(0xffffff, 0xb9c0d0, 1.75);
    const s = this.sun = new T.DirectionalLight(0xfff4e2, 2.05);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0006; s.shadow.normalBias = .035; s.shadow.radius = 3; s.shadow.intensity = .62;
    this.scene.add(this.hemi, s, s.target);
    this.mats = [material(0), material(.72), material(0, true), material(.72, true)]; // normal, esmaecido, translúcido, translúcido esmaecido
    this.root = new T.Group(); this.scene.add(this.root);
    this.halos = new Dots(this.scene, pointsMaterial(haloTex(), 'halo'), 5);
    this.bits = new Dots(this.scene, pointsMaterial(null, 'bit'), 6);
    this.digits = new Dots(this.scene, pointsMaterial(digitTex(), 'digit'), 9);
    this.marks = new T.Group(); this.scene.add(this.marks);
    this.world = null; this.meshes = new Map(); this.parts = [];
    this.cam = { az: -25, el: 42, dist: 12, x: 0, y: 0, z: 0 }; this.goal = { ...this.cam }; this.vel = 0;
    this._alpha = 0; this._power = false; this._spin = false; this.maxY = null; this.focus = false; this.touched = false; this.top = false;
    this.onTap = this.onHold = null;
    if (interactive) this.#gestures();
    this.ro = new ResizeObserver(() => this.resize());
    this.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => { this.gl.shadowMap.needsUpdate = true; this.invalidate(); });
    this.ready = atlas().ready.then(() => { this.gl.shadowMap.needsUpdate = true; this.invalidate(); });
  }

  // ---------- ciclo de vida ----------
  mount(el) {
    if (this.el === el) return;
    if (this.el) this.ro.unobserve(this.el); this.release?.();
    this.el = el; el.appendChild(this.canvas); this.ro.observe(el); this.resize();
  }
  unmount() { this.release?.(); if (this.el) this.ro.unobserve(this.el); this.canvas.remove(); this.el = null; cancelAnimationFrame(this.raf); this.raf = 0; }
  dispose() {
    this.unmount(); this.ro.disconnect(); this.dead = true;
    for (const m of this.mats) m.dispose();
    this.gl.dispose(); this.gl.forceContextLoss();
  }
  resize() {
    const w = this.el?.clientWidth, h = this.el?.clientHeight;
    if (!w || !h) return;
    if (w === this.w && h === this.h) return this.invalidate();
    this.w = w; this.h = h;
    this.gl.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2)); this.gl.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.world && !this.touched) this.fit(true, true);
    this.draw();
  }
  get spin() { return this._spin; }
  set spin(v) { this._spin = !!v; this.last = 0; this.invalidate(); }
  get alpha() { return this._alpha; }
  set alpha(v) { this._alpha = clamp(v, 0, 1); if (this.world?.moving.size) this.invalidate(); }
  get showPower() { return this._power; }
  set showPower(v) { if (this._power !== !!v) { this._power = !!v; this.#dots(); this.invalidate(); } }

  // ---------- mundo ----------
  setWorld(world, { fit = true, ground = true, theme = 'grass' } = {}) {
    this.world = world; this.theme = THEMES[theme] ? theme : 'grass'; this.ground = ground;
    for (const m of this.meshes.values()) this.root.remove(m);
    this.meshes.clear(); this.mark([]); this.parts = []; this.bits.set([]);
    this.maxY = null; this.focus = false;
    this.#sky(); this.#floor();
    world.changed.clear();
    for (const k of world.cells.keys()) this.#cell(k);
    this.#static(); this.#dots(); this.#shadowBox();
    if (fit) { this.touched = false; this.top = false; this.fit(true); }
    this.gl.shadowMap.needsUpdate = true; this.invalidate();
  }
  sync() {
    const w = this.world; if (!w || !w.changed.size) return;
    let st = false;
    for (const k of w.changed) st = this.#cell(k) || st;
    w.changed.clear();
    if (st) this.#static();
    this.#dots(); this.gl.shadowMap.needsUpdate = true; this.invalidate();
  }
  #hidden(y) { return this.maxY != null && y > this.maxY; }
  #dim(y) { return this.maxY != null && this.focus && y < this.maxY; }
  // Atualiza a malha de uma célula; devolve true se mexeu na malha agrupada
  #cell(k) {
    const w = this.world, b = w.get(k), old = this.meshes.get(k), wasStatic = this.statics?.has(k);
    if (old) { this.root.remove(old); this.meshes.delete(k); }
    if (STATIC.has(b.t)) { if (wasStatic && this.statics.get(k) === (b.m || b.t)) return false; return true; }
    if (b.t !== 'air') {
      const [x, y, z] = w.xyz(k);
      if (!this.#hidden(y)) {
        const g = new T.Group(), dim = this.#dim(y);
        const put = (bl, opt, slide) => {
          const geo = geometry(bl, opt), h = new T.Group(); h.userData = { slide, bl };
          for (const [q, m] of [[geo.solid, 0], [geo.clear, 2]]) if (q) {
            const me = new T.Mesh(q, this.mats[m + (dim ? 1 : 0)]); me.castShadow = !m && !FLAT.has(bl.t); me.receiveShadow = true; me.renderOrder = m; h.add(me);
          }
          g.add(h); return h;
        };
        if (b.t === 'moving') {
          g.userData.moving = b;
          if (b.src && !b.ext) { put({ ...b.b, ext: true }); put({ t: 'head', f: b.f, sticky: b.b.sticky }, {}, 'back'); } else put(b.b, b.src ? {} : undefined, 'in');
        } else put(b);
        g.position.set(x, y, z); this.root.add(g); this.meshes.set(k, g);
      }
    }
    return !!wasStatic;
  }
  #static() { // une blocos simples em uma malha, sem as faces escondidas
    const w = this.world, S = this.statics = new Map(), N = new Builder(), D = new Builder();
    const dirs = [0, 1, 2, 3, 4, 5], same = turner(0, 0);
    for (const [k, b] of w.cells) {
      if (!STATIC.has(b.t)) continue;
      S.set(k, b.m || b.t);
      const [x, y, z] = w.xyz(k); if (this.#hidden(y)) continue;
      const v = MODELS.states[mcState(b).join('|')]?.[0]; if (!v) continue;
      const out = this.#dim(y) ? D : N, M = v[1] || v[2] ? turner(v[1], v[2]) : same;
      const open = dirs.map(d => { const n = w.nb(k, d); if (n === -1) return !this.ground; return !(n >= 0 && isConductor(w.get(n)) && !this.#hidden(y + DY[d])); });
      for (const q of MODELS.models[v[0]]) {
        const P = q[2], e = [P[3] - P[0], P[4] - P[1], P[5] - P[2]], f = [P[6] - P[3], P[7] - P[4], P[8] - P[5]];
        const n = M(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
        const d = Math.abs(n[1]) > 1 ? (n[1] > 0 ? 1 : 0) : Math.abs(n[2]) > 1 ? (n[2] > 0 ? 3 : 2) : n[0] > 0 ? 5 : 4;
        if (open[d]) out.quad(q, M, null, null, [x, y, z]);
      }
    }
    for (const [name, B, m] of [['sN', N, 0], ['sD', D, 1]]) {
      if (this[name]) { this.root.remove(this[name]); this[name].geometry.dispose(); this[name] = null; }
      if (B.p.length) { const me = this[name] = new T.Mesh(B.build(), this.mats[m]); me.castShadow = me.receiveShadow = true; this.root.add(me); }
    }
  }
  #sky() {
    const s = THEMES[this.theme].sky;
    this.scene.background?.dispose?.();
    if (!s) { this.scene.background = null; this.gl.setClearColor(0, 0); return; }
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256);
    l.addColorStop(0, s[0]); l.addColorStop(.85, s[1]); g.fillStyle = l; g.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; this.scene.background = t;
    const d = new T.Color(s[1]).lerp(new T.Color(s[0]), .35); for (const m of this.mats) m.userData.dimColor.value.copy(d);
  }
  #floor() { // ilha de blocos do tema, com linhas de grade discretas
    if (this.island) { this.scene.remove(this.island); this.island.traverse(o => o.geometry?.dispose()); this.island = null; }
    if (!this.ground) return;
    const { w, d } = this.world, set = MODELS.ground[this.theme === 'none' ? 'stone' : this.theme], B = new Builder(), M = turner(0, 0);
    const rnd = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const pick = (l, a, b, c) => l[Math.floor(rnd(a, b, c) * l.length)];
    const U = [0, 0, 0, 16, 16, 16, 16, 0], face = {
      1: [0, 16, 0, 0, 16, 16, 16, 16, 16, 16, 16, 0], 2: [16, 16, 0, 16, 0, 0, 0, 0, 0, 0, 16, 0], 3: [0, 16, 16, 0, 0, 16, 16, 0, 16, 16, 16, 16],
      4: [0, 16, 0, 0, 0, 0, 0, 0, 16, 0, 16, 16], 5: [16, 16, 16, 16, 0, 16, 16, 0, 0, 16, 16, 0],
    };
    const deep = Math.max(w, d) > 9 ? 2 : 1, k = THEMES[this.theme].lift || 1;
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
      B.quad([pick(set.top, x, z, 7), 2, face[1], U], M, [k, k, k], null, [x, -1, z]);
      for (const [f, on] of [[2, z === 0], [3, z === d - 1], [4, x === 0], [5, x === w - 1]]) if (on) for (let y = 1; y <= deep; y++) B.quad([pick(y === 1 ? set.side : set.low, x + f * 31, z, y), 0, face[f], U], M, null, null, [x, -y, z]);
    }
    const isl = this.island = new T.Group(), m = new T.Mesh(B.build(), this.mats[0]); m.receiveShadow = true; isl.add(m);
    const L = []; for (let x = 0; x <= w; x++) L.push(x, .004, 0, x, .004, d); for (let z = 0; z <= d; z++) L.push(0, .004, z, w, .004, z);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(L, 3));
    isl.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: THEMES[this.theme].line, transparent: true, opacity: .2, depthWrite: false })));
    this.scene.add(isl);
  }
  #shadowBox() {
    const { w, h, d } = this.world, r = Math.hypot(w, Math.min(h, 8), d) / 2 + .5, s = this.sun, c = s.shadow.camera;
    s.target.position.set(w / 2, 1, d / 2); s.position.set(w / 2 - r * .75, 1 + r * 1.9, d / 2 + r * .95);
    c.left = c.bottom = -r; c.right = c.top = r; c.near = .1; c.far = r * 4.5; c.updateProjectionMatrix();
  }
  #dots() {
    const w = this.world, H = [], N = []; if (!w) return;
    for (const [k, b] of w.cells) {
      const [x, y, z] = w.xyz(k); if (this.#hidden(y)) continue;
      if (!this.#dim(y) && b.t !== 'moving') halosOf(b, x, y, z, H);
      if (this._power && b.t === 'wire') N.push([x + .5, y + .12, z + .5, .62, 1, 1, 1, b.p]);
      if (this._power && b.t === 'barrel') N.push([x + .5, y + 1.05, z + .5, .62, 1, 1, 1, b.n]); // quanto ele vale para o comparador
    }
    this.halos.set(H); this.digits.set(N);
  }

  // ---------- camadas, marcações e efeitos ----------
  setLayer(maxY, focus = false) {
    this.maxY = maxY; this.focus = !!focus;
    if (!this.world) return;
    for (const m of this.meshes.values()) this.root.remove(m);
    this.meshes.clear();
    for (const k of this.world.cells.keys()) this.#cell(k);
    this.#static(); this.#dots(); this.gl.shadowMap.needsUpdate = true; this.invalidate();
  }
  mark(keys = [], color = '#ffd23f', others = []) { // others: também marcados, em branco fraco
    for (const c of [...this.marks.children]) { this.marks.remove(c); c.geometry.dispose(); }
    this.markMat ||= new T.MeshBasicMaterial({ transparent: true, depthTest: false });
    this.markMat.color.set(color); this.markDim ||= new T.MeshBasicMaterial({ transparent: true, depthTest: false, opacity: .45 });
    for (const k of new Set([...others, ...keys])) {
      const mat = keys.includes(k) ? this.markMat : this.markDim;
      if (k == null || k < 0) continue;
      const b = this.world.get(k), [x, y, z] = this.world.xyz(k), t = b.t === 'air' ? [0, 0, 0, 1, .06, 1] : touchBox(b);
      const e = .03, q = .055, a = [t[0] - e, t[1], t[2] - e], c = [t[3] + e, t[4] + e, t[5] + e], g = [];
      for (let ax = 0; ax < 3; ax++) for (const u of [0, 1]) for (const v of [0, 1]) {
        const s = [q, q, q], p = [0, 0, 0], i = (ax + 1) % 3, j = (ax + 2) % 3;
        s[ax] = c[ax] - a[ax] + q; p[ax] = (a[ax] + c[ax]) / 2; p[i] = u ? c[i] : a[i]; p[j] = v ? c[j] : a[j];
        g.push(new T.BoxGeometry(...s).translate(...p));
      }
      for (const bx of g) { const m = new T.Mesh(bx, mat); m.position.set(x, y, z); m.renderOrder = 8; this.marks.add(m); }
    }
    this.invalidate();
  }
  // Partículas: view.burst(k, '#ff3b1f') em um bloco; view.effects(world.fx) cobre os eventos do motor
  burst(k, color = '#ff3b1f', n = 12, up = 1) {
    if (k == null || k < 0 || !this.world) return;
    const [x, y, z] = this.world.xyz(k), [r, g, b] = lin(color).map(v => Math.pow(v, 1 / 2.2));
    for (let i = 0; i < n; i++) this.parts.push({ x: x + .2 + Math.random() * .6, y: y + .2 + Math.random() * .6, z: z + .2 + Math.random() * .6, vx: (Math.random() - .5) * 2.4, vy: up * (1.2 + Math.random() * 2), vz: (Math.random() - .5) * 2.4, s: .08 + Math.random() * .09, t: 0, l: .5 + Math.random() * .4, c: [r, g, b] });
    this.invalidate();
  }
  effects(list) {
    for (const f of list) {
      if (f.e === 'pop') this.burst(f.k, '#d9d2c5', 10);
      else if (f.e === 'burn') this.burst(f.k, '#6b6b70', 14);
      else if (f.e === 'shoot') this.burst(f.k, '#e9e9ee', 10);
      else if (f.e === 'grow') this.burst(f.k, '#7ddc4a', 10);
      else if (f.e === 'note') this.burst(f.k, `hsl(${(100 - f.n * 15 + 360) % 360},90%,55%)`, 6, 1.6);
    }
  }

  // ---------- câmera ----------
  #bounds() {
    const w = this.world; let a = [1e9, 0, 1e9], b = [-1e9, 1, -1e9];
    for (const k of w.cells.keys()) { const p = w.xyz(k); for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], p[i]); b[i] = Math.max(b[i], p[i] + 1); } }
    if (!w.cells.size) { a = [Math.max(0, w.w / 2 - 2), 0, Math.max(0, w.d / 2 - 2)]; b = [Math.min(w.w, w.w / 2 + 2), 1, Math.min(w.d, w.d / 2 + 2)]; }
    if (!this.ground) return [a, b];
    const m = Math.max(w.w - b[0] + a[0], w.d - b[2] + a[2]) <= 5 ? .55 : 1; // ilha pequena: corta só a borda
    return [[Math.max(0, a[0] - m), m < 1 ? -.3 : 0, Math.max(0, a[2] - m)], [Math.min(w.w, b[0] + m), b[1], Math.min(w.d, b[2] + m)]];
  }
  #frame(az, el, [a, b]) { // menor distância que mostra a caixa inteira
    const A = az * RAD, E = el * RAD, f = [-Math.sin(A) * Math.cos(E), -Math.sin(E), -Math.cos(A) * Math.cos(E)], r = [Math.cos(A), 0, -Math.sin(A)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const ty = Math.tan(this.camera.fov * RAD / 2) * .93, tx = ty * this.camera.aspect;
    const pts = []; for (let i = 0; i < 8; i++) { const p = [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]; pts.push([r, u, f].map(v => v[0] * p[0] + v[1] * p[1] + v[2] * p[2])); }
    // Interseção de semiespaços: |x - cx| <= tx (z - cz), idem para y
    const mx = (i, s, t) => Math.max(...pts.map(p => s * p[i] - t * p[2]));
    const xp = mx(0, 1, tx), xm = mx(0, -1, tx), yp = mx(1, 1, ty), ym = mx(1, -1, ty);
    const cz = Math.min(-(xp + xm) / 2 / tx, -(yp + ym) / 2 / ty), cx = (xp - xm) / 2, cy = (yp - ym) / 2;
    const mid = (Math.min(...pts.map(p => p[2])) + Math.max(...pts.map(p => p[2]))) / 2, dist = mid - cz;
    const c = [0, 1, 2].map(i => r[i] * cx + u[i] * cy + f[i] * mid);
    return { az, el, dist, x: c[0], y: c[1], z: c[2] };
  }
  fit(now = false, keep = false) { // keep: mantém o lado (só reajusta a distância quando a tela muda de tamanho)
    if (!this.world || !this.w) return;
    const box = this.#bounds(), want = this.want || []; let best = null;
    if (this.top) best = this.#frame(0, 89.5, box);
    else for (const az of keep ? [this.goal.az] : want.length ? [-20, -30, -42, -55, 20, 30, 42, 55] : [-20, -30, -42, -55]) for (const el of want.length ? [40, 48, 56] : [36, 44, 52]) {
      const g = this.#frame(az, el, box);
      const cost = want.length ? g.dist / Math.sqrt(Math.sin(el * RAD)) * (1 + Math.abs(az + 28) * .0025) * (1 + this.#blind(g, want)) : g.dist * (1 + Math.abs(el - 40) * .004 + Math.abs(az + 28) * .0035);
      if (!best || cost < best.cost) best = { ...g, cost };
    }
    best.dist = Math.max(best.dist, 5); delete best.cost;
    this.base = best.dist; this.goal = { ...best }; if (now) this.cam = { ...best };
    this.invalidate();
  }
  #blind({ az, el, dist, x, y, z }, want) { // quanto dos alvos fica escondido visto daqui (0 = tudo à vista)
    const w = this.world, A = az * RAD, E = el * RAD, o = [x + Math.sin(A) * Math.cos(E) * dist, y + Math.sin(E) * dist, z + Math.cos(A) * Math.cos(E) * dist];
    let hid = 0;
    for (const k of want) {
      const b = w.get(k), p = w.xyz(k), air = b.t === 'air', q = air ? [0, .02, 0, 1, .02, 1] : touchBox(b); let n = 0;
      for (let i = 0; i < 9; i++) { // centro e 8 pontos em volta
        const f = i ? [i & 1, i >> 1 & 1, i >> 2 & 1].map(v => .5 + (v - .5) * .62) : [.5, .5, .5], c = f.map((v, j) => p[j] + q[j] + (q[j + 3] - q[j]) * v), d = c.map((v, j) => v - o[j]), h = this.#cast(o, d);
        if (h && (air ? h.near === k : h.k === k)) n++;
      }
      hid += 1 - n / 9;
    }
    return hid;
  }
  topDown(on) { this.top = !!on; this.touched = false; this.vel = 0; this.fit(); }
  heading() { const a = ((this.goal.az % 360) + 360) % 360; return a < 45 || a >= 315 ? 2 : a < 135 ? 4 : a < 225 ? 3 : 5; }
  #place() {
    const { az, el, dist, x, y, z } = this.cam, A = az * RAD, E = el * RAD, c = this.camera;
    c.position.set(x + Math.sin(A) * Math.cos(E) * dist, y + Math.sin(E) * dist, z + Math.cos(A) * Math.cos(E) * dist);
    c.up.set(el > 85 ? -Math.sin(A) : 0, el > 85 ? 0 : 1, el > 85 ? -Math.cos(A) : 0);
    c.lookAt(x, y, z); c.near = Math.max(.1, dist - 40); c.far = dist + 60; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }

  // ---------- desenho ----------
  invalidate() { if (!this.raf && !this.dead && this.el) this.raf = requestAnimationFrame(t => { this.raf = 0; this.#step(t); }); }
  #step(t) {
    const dt = clamp((t - (this.last || t - 16)) / 1000, .001, .05); this.last = t;
    let more = false; const c = this.cam, g = this.goal;
    if (this._spin && !this.ptrs?.size) { g.az += dt * 14; more = true; }
    if (Math.abs(this.vel) > 2 && !this.ptrs?.size) { g.az += this.vel * dt; this.vel *= Math.exp(-dt * 5); more = true; } else if (!this.ptrs?.size) this.vel = 0;
    const k = 1 - Math.exp(-dt * 16);
    for (const p in c) { const d = g[p] - c[p]; if (Math.abs(d) > .002) { c[p] += d * k; more = true; } else c[p] = g[p]; }
    if (this.marks.children.length) { this.markMat.opacity = .62 + .38 * Math.sin(t / 190); more = true; }
    if (this.parts.length) {
      this.parts = this.parts.filter(p => (p.t += dt) < p.l);
      this.bits.set(this.parts.map(p => { p.vy -= 7 * dt; p.x += p.vx * dt; p.y = Math.max(.04, p.y + p.vy * dt); p.z += p.vz * dt; return [p.x, p.y, p.z, p.s, ...p.c, clamp((p.l - p.t) * 4, 0, 1)]; })); more = true;
    }
    this.draw();
    if (more) this.invalidate(); else this.last = 0;
  }
  draw() {
    if (!this.world || !this.w) return;
    let moved = false;
    for (const k of this.world.moving) {
      const g = this.meshes.get(k), m = g?.userData.moving; if (!m) continue;
      const p = clamp((this.world.time - m.at + this._alpha) / 2, 0, 1);
      for (const h of g.children) {
        const s = h.userData.slide === 'in' ? p - 1 : h.userData.slide === 'back' ? 1 - p : 0;
        h.position.set(DX[m.f] * s, DY[m.f] * s, DZ[m.f] * s);
      }
      moved = true;
    }
    if (moved) this.gl.shadowMap.needsUpdate = true;
    this.#place();
    const k = this.gl.domElement.height / (2 * Math.tan(this.camera.fov * RAD / 2));
    for (const d of [this.halos, this.bits, this.digits]) d.mesh.material.uniforms.k.value = k;
    this.gl.render(this.scene, this.camera);
  }
  // Imagem do mundo atual, independente do elemento montado
  snapshot(w = 320, h = 320, { transparent = this.theme === 'none' } = {}) {
    const keep = [this.w, this.h, this.cam, this.goal, this.touched, this.scene.background, this.gl.getPixelRatio()];
    if (transparent) { this.scene.background = null; this.gl.setClearColor(0, 0); }
    this.w = w; this.h = h; this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.fit(true); this.gl.shadowMap.needsUpdate = true; this.draw();
    const url = this.canvas.toDataURL('image/webp', .88);
    [this.w, this.h, this.cam, this.goal, this.touched, this.scene.background] = keep; this.gl.setPixelRatio(keep[6]);
    if (this.w) { this.gl.setSize(this.w, this.h, false); this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix(); this.draw(); }
    return url;
  }

  // ---------- toque ----------
  pick(cx, cy) {
    if (!this.world) return null;
    const r = this.canvas.getBoundingClientRect(), v = new T.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2);
    this.#place();
    const rc = new T.Raycaster(); rc.setFromCamera(v, this.camera);
    return this.#cast(rc.ray.origin.toArray(), rc.ray.direction.toArray());
  }
  around(cx, cy, ok) { // dedo impreciso: primeiro toque válido em anéis de 9 e 18 px
    for (const r of [9, 18]) for (let i = 0; i < 8; i++) { const h = this.pick(cx + Math.cos(i * Math.PI / 4) * r, cy + Math.sin(i * Math.PI / 4) * r); if (h && ok({ ...h, near: h.near ?? -2 })) return { ...h, near: h.near ?? -2 }; }
    return null;
  }
  #cast(o, d) {
    const w = this.world; let best = null;
    const slab = (lo, hi) => { // entrada do raio na caixa: [t, face]
      let t0 = -1e9, t1 = 1e9, f = 1;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
        let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]; const neg = a <= b; if (!neg) [a, b] = [b, a];
        if (a > t0) { t0 = a; f = [4, 0, 2][i] + (neg ? 0 : 1); }
        t1 = Math.min(t1, b);
      }
      return t0 <= t1 && t1 > 0 ? [t0, f] : null;
    };
    for (const [k, b] of w.cells) {
      const [x, y, z] = w.xyz(k); if (this.#hidden(y)) continue;
      const q = touchBox(b), h = slab([x + q[0], y + q[1], z + q[2]], [x + q[3], y + q[4], z + q[5]]);
      if (h && (!best || h[0] < best.t)) best = { t: h[0], k, face: h[1] };
    }
    if (d[1] < 0) {
      const t = -o[1] / d[1], x = Math.floor(o[0] + d[0] * t), z = Math.floor(o[2] + d[2] * t);
      if (w.inside(x, 0, z) && (!best || t < best.t)) best = { t, k: -1, face: 1, near: w.key(x, 0, z) };
    }
    if (!best) return null;
    let near = best.near ?? w.nb(best.k, best.face); if (near < 0) near = null;
    return { k: best.k, face: best.face, near };
  }
  #gestures() {
    const c = this.canvas, P = this.ptrs = new Map(); let start = null, hold = 0, pinch = null;
    const pair = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const cancel = () => { clearTimeout(hold); start = null; };
    this.release = () => { cancel(); P.clear(); pinch = null; this.pulling = false; }; // a tela fechou com um dedo no 3D: o pointerup nunca chega
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      try { c.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético */ }
      P.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp }); this.vel = 0;
      if (P.size === 1) {
        start = { x: e.clientX, y: e.clientY, t: performance.now() };
        hold = setTimeout(() => { if (!start) return; const h = this.pick(start.x, start.y); if (this.onHold && this.onHold(h) !== false) start = null; }, 400);
      } else { cancel(); pinch = pair(); }
    });
    c.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, dt = Math.max(1, e.timeStamp - p.t);
      if (P.size === 1) {
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 9) return;
        if (start && this.onPull?.(this.pick(start.x, start.y))) this.pulling = true; // começou numa ponta de fio: puxa em vez de girar
        cancel();
        if (this.pulling) {
          const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 10)); for (let i = 1; i <= n; i++) this.onPath(this.pick(p.x + dx * i / n, p.y + dy * i / n));
          p.x = e.clientX; p.y = e.clientY; p.t = e.timeStamp; return;
        }
        this.touched = true; this.top = false;
        const g = this.goal; g.az -= dx * .38; g.el = clamp(g.el + dy * .3, 8, 89.5); this.vel = this.vel * .6 + -dx * .38 / dt * 1000 * .4;
      }
      p.x = e.clientX; p.y = e.clientY; p.t = e.timeStamp;
      if (P.size === 2 && pinch) {
        const n = pair(), g = this.goal, w = this.world; this.touched = true;
        g.dist = clamp(g.dist * pinch.d / n.d, 3.5, Math.max(60, (this.base || 20) * 2.2));
        const s = g.dist * 2 * Math.tan(this.camera.fov * RAD / 2) / this.h, A = g.az * RAD, mx = -(n.x - pinch.x) * s, my = -(n.y - pinch.y) * s / Math.max(.45, Math.sin(g.el * RAD));
        g.x = clamp(g.x + mx * Math.cos(A) + my * Math.sin(A), -2, w.w + 2); g.z = clamp(g.z - mx * Math.sin(A) + my * Math.cos(A), -2, w.d + 2); pinch = n;
      }
      this.invalidate();
    });
    const up = e => {
      if (!P.has(e.pointerId)) return;
      const p = P.get(e.pointerId); if (e.timeStamp - p.t > 60) this.vel = 0;
      P.delete(e.pointerId); if (!P.size) this.pulling = false; pinch = P.size === 2 ? pair() : null;
      const s = start; clearTimeout(hold); start = null;
      if (s && e.type === 'pointerup' && this.onTap) this.onTap(this.pick(s.x, s.y), ok => this.around(s.x, s.y, ok));
      this.invalidate();
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.touched = true; this.goal.dist = clamp(this.goal.dist * Math.exp(e.deltaY * .0012), 3.5, Math.max(60, (this.base || 20) * 2.2)); this.invalidate(); }, { passive: false });
  }
}
