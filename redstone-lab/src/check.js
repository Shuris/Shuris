// Correção dos desafios. Sempre trabalha em um clone: o mundo do jogador não muda.
export function isOn(b) {
  switch (b?.t) {
    case 'bulb': return !!b.lit;
    case 'piston': return !!b.ext;
    case 'wire': case 'target': return b.p > 0;
    case 'moving': return !!b.ext && isOn(b.b);
    default: return !!b?.on;
  }
}
export const keyAt = (w, [x, y, z]) => { const [ox, oz] = w.origin || [0, 0]; return w.key(x + ox, y, z + oz); };
const look = (w, p) => w.get(keyAt(w, p));
const isPulse = b => b.t !== 'lever';

// Meta dos passos `see`; taps = quantos toques já surtiram efeito
export function goalMet(w, goal, taps = 0) {
  if (goal.taps) return taps >= goal.taps;
  if (goal.on) return isOn(look(w, goal.on));
  if (goal.off) return !isOn(look(w, goal.off));
  if (goal.ext) return !!look(w, goal.ext).ext;
  return false;
}

// Alavanca: põe no estado pedido. Botão, placa...: aciona quando v = 1.
function drive(w, p, v) {
  const k = keyAt(w, p), b = w.get(k);
  if (isPulse(b) ? v : !!b.on !== !!v) w.use(k);
}
const bits = s => [...s].map(Number);
const fail = msg => ({ ok: false, msg });
const OK = { ok: true, msg: '' };

export function runCheck(world, check) {
  const w = world.clone();
  w.origin = world.origin; w.fx = [];
  const wait = check.wait || 60;
  const lost = [...(check.in || []), check.press, check.start].filter(Boolean).some(p => look(w, p).t === 'air');
  if (lost) return fail('Falta o botão ou a alavanca.');

  // O jogador pode ter mexido antes de testar: volta alavancas e lâmpadas de cobre ao início
  const from = check.press || check.start;
  const cane = !!from && look(w, from).t === 'cane';
  if (cane) { // espera pistões pararem e poda até a base
    w.run(wait);
    const up = w.nb(keyAt(w, from), 1);
    if (w.get(up).t === 'cane') w.remove(up);
  } else if (from) drive(w, from, 0);
  if (from) w.run(wait);
  if (check.starts != null) {
    for (const [k, b] of [...w.cells]) if (b.t === 'bulb' && b.lit) { w.state(k, { ...b, lit: false }); w.analog(k); }
    w.run(wait);
  }

  if (check.rows) {
    const got = [];
    w.run(wait);
    for (const r of check.rows) {
      const [i, o] = r.split('>').map(bits);
      check.in.forEach((p, n) => drive(w, p, i[n]));
      w.run(wait);
      got.push([i, o, check.out.map(p => +isOn(look(w, p)))]);
    }
    const bad = flip => got.find(([, o, g]) => o.some((v, n) => (v ^ flip) !== g[n]));
    const b = bad(0);
    if (!b || (check.flip && !bad(1))) return OK; // flip: aceita a memória começando invertida
    const n = b[1].findIndex((v, j) => v !== b[2][j]);
    const many = check.in.length > 1, all = b[0].every(Boolean), none = !b[0].some(Boolean);
    const when = none ? 'Com tudo desligado' : all ? (many ? 'Com tudo ligado' : 'Ligado') : 'Com só ' + b[0].filter(Boolean).length + ' de ' + b[0].length + ' ligado';
    const verb = look(w, check.out[n]).t === 'piston' ? ['recolher', 'estender'] : look(w, check.out[n]).t === 'door' ? ['fechar', 'abrir'] : ['apagar', 'acender'];
    return fail(`${when}, deveria ${verb[b[1][n]]}.`);
  }
  if (check.blink) {
    if (check.start) drive(w, check.start, 1);
    let last = isOn(look(w, check.blink)), first = 0, late = 0;
    for (let i = 0; i < 400; i++) { // a 2ª metade pega relógios que morrem (tocha queimada)
      w.tick();
      const v = isOn(look(w, check.blink));
      if (v !== last) { last = v; if (i < 200) first++; else late++; }
    }
    return first >= 2 && late >= 2 ? OK : fail(first >= 4 ? 'Piscou e parou.' : 'Ainda não pisca.');
  }
  if (check.order) {
    drive(w, check.start, 1);
    const at = check.order.map(() => null);
    for (let i = 1; i <= 200; i++) { w.tick(); check.order.forEach((p, n) => { if (at[n] == null && isOn(look(w, p))) at[n] = i; }); }
    if (at.some(t => t == null)) return fail('Nem todos ligaram.');
    return at.every((t, n) => !n || t > at[n - 1]) ? OK : fail('Ligaram fora de ordem.');
  }
  if (check.press) {
    w.run(wait);
    const state = () => isOn(look(w, check.out));
    if (check.toggles) {
      let was = state();
      if (check.starts != null && was !== check.starts) return fail(`Deveria começar ${check.starts ? 'ligado' : 'desligado'}.`);
      for (let i = 0; i < 4; i++) {
        drive(w, check.press, 1); w.run(wait);
        if (state() === was) return fail('O estado não trocou.');
        was = !was;
      }
      return OK;
    }
    if (state()) return fail('Já começa ligado.');
    let on = 0;
    for (let n = cane ? 2 : 1; n > 0 && !on; n--) { // a cana pode precisar crescer duas vezes
      w.use(keyAt(w, check.press));
      for (let i = 0; i < 200; i++) { w.tick(); if (state()) on++; }
    }
    if (!on) return fail('Nada aconteceu.');
    if (state()) return fail('Ligou, mas não desligou.');
    return on >= (check.lasts || 1) ? OK : fail('Durou pouco.');
  }
  w.run(wait);
  if (check.on) return isOn(look(w, check.on)) ? OK : fail('Ainda está desligado.');
  if (check.power) {
    const p = w.level(keyAt(w, check.power));
    if (check.eq != null) return p === check.eq ? OK : fail(`Deu ${p}. Precisa dar ${check.eq}.`);
    return p >= (check.min || 1) ? OK : fail(`Força ${p}: ainda é pouco.`);
  }
  return fail('Desafio sem regra.');
}
