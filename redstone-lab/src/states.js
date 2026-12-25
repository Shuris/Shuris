// Bloco do motor -> blockstate do Minecraft. Usado por src/view.js e por tools/assets.mjs.
const F = ['down', 'up', 'north', 'south', 'west', 'east'];
const CONN = ['none', 'side', 'up'];
const FACE = a => (a === 0 ? 'floor' : a === 1 ? 'ceiling' : 'wall');
const look = b => F[b.a > 1 ? b.a ^ 1 : b.f ?? 2];

// Devolve [bloco, 'prop=valor,...'] com as propriedades em ordem alfabética, como no JSON oficial
export function mcState(b, opt = {}) {
  switch (b.t) {
    case 'solid': return [b.m, ''];
    case 'ground': return ['stone', ''];
    case 'torch': return b.a === 0
      ? ['redstone_torch', `lit=${!!b.on}`]
      : ['redstone_wall_torch', `facing=${F[b.a ^ 1]},lit=${!!b.on}`];
    case 'rep': return ['repeater', `delay=${b.d},facing=${F[b.f ^ 1]},locked=${!!b.lock},powered=${!!b.on}`];
    case 'comp': return ['comparator', `facing=${F[b.f ^ 1]},mode=${b.sub ? 'subtract' : 'compare'},powered=${!!b.on}`];
    case 'lever': return ['lever', `face=${FACE(b.a)},facing=${look(b)},powered=${!!b.on}`];
    case 'button': return ['stone_button', `face=${FACE(b.a)},facing=${look(b)},powered=${!!b.on}`];
    case 'plate': return ['stone_pressure_plate', `powered=${!!b.on}`];
    case 'lamp': return ['redstone_lamp', `lit=${!!b.on}`];
    case 'bulb': return ['copper_bulb', `lit=${!!b.lit},powered=${!!b.on}`];
    case 'rblock': return ['redstone_block', ''];
    case 'target': return ['target', ''];
    case 'barrel': return ['barrel', 'facing=up,open=false'];
    case 'note': return ['note_block', ''];
    case 'disp': return ['dispenser', `facing=${F[b.f]}`];
    case 'obs': return ['observer', `facing=${F[b.f]},powered=${!!b.on}`];
    case 'piston': return [b.sticky ? 'sticky_piston' : 'piston', `extended=${!!b.ext},facing=${F[b.f]}`];
    case 'head': return ['piston_head', `facing=${F[b.f]},short=${!!opt.short},type=${b.sticky ? 'sticky' : 'normal'}`];
    case 'door': return ['iron_door', `facing=${F[b.f]},half=${b.h ? 'upper' : 'lower'},hinge=left,open=${!!b.on}`];
    case 'slime': return ['slime_block', ''];
    case 'glass': return ['glass', ''];
    case 'obsidian': return ['obsidian', ''];
    case 'dirt': return ['dirt', ''];
    case 'cane': return ['sugar_cane', ''];
    case 'water': return ['water', ''];
    case 'wire': return ['redstone_wire', ['east', 'north', 'south', 'west'].map(n => `${n}=${CONN[b.c ? b.c[F.indexOf(n)] : 0]}`).join(',')];
  }
  return null;
}

// Todos os estados que o visualizador pode pedir (o pó é montado por partes)
export function* everyBlock(solids) {
  for (const m of solids) yield { t: 'solid', m };
  for (const t of ['ground', 'rblock', 'target', 'barrel', 'note', 'slime', 'glass', 'obsidian', 'dirt', 'cane', 'water']) yield { t };
  for (const on of [false, true]) {
    yield { t: 'plate', on }; yield { t: 'lamp', on };
    for (const lit of [false, true]) yield { t: 'bulb', on, lit };
    for (const a of [0, 2, 3, 4, 5]) yield { t: 'torch', a, on };
    for (const f of [2, 3, 4, 5]) {
      for (const d of [1, 2, 3, 4]) for (const lock of [false, true]) yield { t: 'rep', f, d, lock, on };
      for (const sub of [false, true]) yield { t: 'comp', f, sub, on };
      for (const t of ['lever', 'button']) { yield { t, a: 0, f, on }; yield { t, a: 1, f, on }; yield { t, a: f, on }; }
      for (const h of [0, 1]) yield { t: 'door', f, h, on };
    }
    for (let f = 0; f < 6; f++) {
      yield { t: 'obs', f, on };
      for (const sticky of [false, true]) { yield { t: 'piston', f, sticky, ext: on }; yield { t: 'head', f, sticky, $short: on }; }
    }
  }
  for (let f = 0; f < 6; f++) yield { t: 'disp', f };
}
