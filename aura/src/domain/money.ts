/** Dinheiro é sempre um inteiro em centavos. */
export type Cents = number;

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function formatBRL(c: Cents, opts: { sign?: boolean; noCents?: boolean } = {}): string {
  const v = Math.round(c);
  const abs = Math.abs(v);
  const dec = String(abs % 100).padStart(2, '0');
  const body = group(Math.floor(abs / 100)) + (opts.noCents && abs % 100 === 0 ? '' : ',' + dec);
  const sign = v < 0 ? '-' : opts.sign && v > 0 ? '+' : '';
  return `${sign}R$\u00a0${body}`;
}

/** Aceita "1.234,56", "1234.56", "R$ 10" e devolve centavos; null se inválido. */
export function parseBRL(text: string): Cents | null {
  let s = text.replace(/[R$\s\u00a0]/g, '');
  if (!s) return null;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [i, d = ''] = s.split('.');
  const v = Number(i) * 100 + Number(d.padEnd(2, '0'));
  return Number.isSafeInteger(v) ? (neg ? -v : v) : null;
}

/** Divide em n partes inteiras cuja soma fecha exatamente; os centavos extras vão para as primeiras. */
export function splitCents(total: Cents, n: number): Cents[] {
  const parts = Math.max(1, Math.floor(n));
  const base = Math.floor(total / parts);
  const rest = total - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < rest ? 1 : 0));
}

/** Rateio proporcional pelo método dos maiores restos: soma exatamente `total`. */
export function allocate(total: Cents, weights: number[]): Cents[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    if (weights[i] > 0) { out[i] += 1; rest -= 1; }
  }
  return out;
}

/** Total de um financiamento em prestações fixas (Price). `ratePct` é a taxa mensal em %. */
export function priceTotal(principal: Cents, ratePct: number, n: number): Cents {
  if (ratePct <= 0) return principal;
  const i = ratePct / 100;
  return Math.round(((principal * i) / (1 - Math.pow(1 + i, -n))) * n);
}

export const formatPct = (ratio: number, digits = 0) =>
  `${(ratio * 100).toFixed(digits).replace('.', ',')}%`;
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
