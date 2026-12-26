// Correção dos desafios. Sempre trabalha em um clone: o mundo do jogador não muda.
export function isOn(b) {
  switch (b?.t) {
    case 'bulb': return !!b.lit;
    case 'piston': return !!b.ext;
    case 'wire': case 'target': return b.p > 0;
    case 'moving': return !!b.ext && isOn(b.b);
    case 'solid': return true; // em `out`: há um bloco nesta célula (porta de pistão)
    default: return !!b?.on;
  }
}
export const keyAt = (w, [x, y, z]) => { const [ox, oz] = w.origin || [0, 0]; return w.key(x + ox, y, z + oz); };
const look = (w, p) => w.get(keyAt(w, p));
const isPulse = b => b.t !== 'lever';

// Meta dos passos `see`. taps = toques que surtiram efeito; used = Map(chave -> toques); since = gt desde o último toque
export function goalMet(w, goal, { taps = 0, used = new Map(), since = 0 } = {}) {
  if (since < (goal.after || 0)) return false;
  if (goal.touch) return goal.touch.every(([x, y, z, n = 1]) => (used.get(keyAt(w, [x, y, z])) || 0) >= n);
  if (goal.taps) return taps >= goal.taps;
  if (goal.on) return isOn(look(w, goal.on));
  if (goal.off) return !isOn(look(w, goal.off));
  if (goal.ext) return !!look(w, goal.ext).ext;
  return false;
}

// Alavanca: põe no estado pedido. Botão, placa...: aciona quando v = 1.
export function drive(w, p, v) {
  const k = keyAt(w, p), b = w.get(k);
  if (isPulse(b) ? v : !!b.on !== !!v) w.use(k);
}
const bits = s => [...s].map(Number);
// at = célula errada; show = como repetir a falha na tela: { in, path } (alavancas, estado a estado) ou { use } (o que apertar)
const fail = (msg, at, show) => ({ ok: false, msg, at, show });
const NOUN = { piston: ['o pistão', 'recolher', 'estender'], door: ['a porta', 'fechar', 'abrir'], note: ['a nota', 'parar', 'tocar'], air: ['o bloco', 'voltar', 'avançar'], solid: ['o bloco', 'voltar', 'avançar'] };
const should = (w, p, v) => { const n = NOUN[look(w, p).t] || ['a luz', 'apagar', 'acender']; return `${n[0]} deveria ${n[v ? 2 : 1]}.`; };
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
      got.push([i, o, check.out.map(p => +isOn(look(w, p))), check.out.map((p, n) => should(w, p, o[n]))]);
    }
    const bad = flip => got.find(([, o, g]) => o.some((v, n) => (v ^ flip) !== g[n]));
    const b = bad(0);
    if (!b || (check.flip && !bad(1))) return OK; // flip: aceita a memória começando invertida
    const n = b[1].findIndex((v, j) => v !== b[2][j]);
    const on = b[0].filter(Boolean).length, tot = b[0].length;
    const when = tot === 1 ? (on ? 'Alavanca ligada' : 'Alavanca desligada') : !on ? 'Todas desligadas' : on === tot ? 'Todas ligadas' : on === 1 ? 'Só uma ligada' : `Só ${on} ligadas`;
    return fail(check.say || `${when}: ${b[3][n]}`, check.out[n], { in: check.in, path: got.slice(0, got.indexOf(b) + 1).map(g => g[0]) });
  }
  if (check.blink) {
    if (check.start) drive(w, check.start, 1);
    let last = isOn(look(w, check.blink)), first = 0, late = 0;
    for (let i = 0; i < 400; i++) { // a 2ª metade pega relógios que morrem (tocha queimada)
      w.tick();
      const v = isOn(look(w, check.blink));
      if (v !== last) { last = v; if (i < 200) first++; else late++; }
    }
    const show = { use: check.start };
    if (w.fx.some(f => f.e === 'burn')) return fail('A tocha queimou: piscou rápido demais.', check.blink, show);
    return first >= 2 && late >= 2 ? OK : fail(first >= 4 ? 'Piscou e parou.' : 'Ainda não pisca.', check.blink, show);
  }
  if (check.order) {
    drive(w, check.start, 1);
    const at = check.order.map(() => null), show = { use: check.start };
    for (let i = 1; i <= 200; i++) { w.tick(); check.order.forEach((p, n) => { if (at[n] == null && isOn(look(w, p))) at[n] = i; }); }
    if (at.some(t => t == null)) return fail('O sinal não chegou até o fim.', check.order[at.indexOf(null)], show);
    const n = at.findIndex((t, i) => i && t <= at[i - 1]);
    return n < 0 ? OK : fail('Precisa ligar um de cada vez.', check.order[n], show);
  }
  if (check.count) { // contador: cada aperto soma 1 e, cheio, volta ao zero. Casas da maior para a menor
    const read = () => check.count.map(q => +isOn(look(w, q))), num = a => a.reduce((n, b) => n * 2 + b, 0), top = 2 ** check.count.length;
    for (let i = 0, n = num(read()); i < top; i++) {
      drive(w, check.press, 1); w.run(wait); n = (n + 1) % top;
      const got = read(), at = check.count.find((q, j) => got[j] !== (n >> (got.length - 1 - j) & 1));
      if (at) return fail(`Era para mostrar ${n}, mas deu ${num(got)}.`, at, { use: check.press, times: i + 1 });
    }
    return OK;
  }
  if (check.press) {
    w.run(wait);
    const state = () => isOn(look(w, check.out)), show = { use: check.press };
    if (check.toggles) {
      let was = state();
      if (check.starts != null && was !== check.starts) return fail(`Sem apertar nada, ${should(w, check.out, check.starts)}`, check.out);
      for (let i = 0; i < 4; i++) {
        drive(w, check.press, 1); w.run(wait);
        if (state() === was) return fail(i ? 'Trocou uma vez e parou.' : 'Apertei e nada trocou.', check.out, show);
        was = !was;
      }
      return OK;
    }
    if (state()) return fail('Já começa ligado, sem apertar.', check.out);
    let on = 0;
    for (let n = cane ? 2 : 1; n > 0 && !on; n--) { // a cana pode precisar crescer duas vezes
      w.use(keyAt(w, check.press));
      for (let i = 0; i < 200; i++) { w.tick(); if (state()) on++; }
    }
    if (!on) return fail(`${{ cane: 'A cana cresceu', lever: 'Liguei' }[look(w, check.press).t] || 'Apertei'} e nada aconteceu.`, check.out, show);
    if (state()) return fail('Ligou, mas não desligou.', check.out, show);
    return on >= (check.lasts || 1) ? OK : fail('Ligou, mas durou pouco.', check.out, show);
  }
  w.run(wait);
  if (check.on) return isOn(look(w, check.on)) ? OK : fail('A luz ainda está apagada.', check.on);
  if (check.power) {
    const p = w.level(keyAt(w, check.power));
    if (check.eq != null) return p === check.eq ? OK : fail(`Deu ${p}. Precisa dar ${check.eq}.`, check.power);
    return p >= (check.min || 1) ? OK : fail(`Força ${p}: ainda é pouco.`, check.power);
  }
  return fail('Desafio sem regra.');
}
