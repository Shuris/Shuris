import { isValidDate, type ISODate } from '@/domain/dates';
import { DEFAULT_SETTINGS, emptyData, type Data, type Settings } from '@/domain/types';
import { SCHEMA_VERSION, splitType, TABLE_ORDER, TABLES } from './schema';

export interface BackupFile { app: 'aura'; schemaVersion: number; exportedAt: string; data: Data }
export function createBackup(data: Data, now = new Date()): string {
  const f: BackupFile = { app: 'aura', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data };
  return JSON.stringify(f);
}
export interface BackupPreview { data: Data; exportedAt: string; counts: { label: string; n: number }[]; from: ISODate | null; to: ISODate | null }

const DATES = new Set(['date', 'cashDate', 'openingDate', 'startDate', 'endDate', 'originalDate', 'newDate', 'occurrenceDate', 'deadline']);
const MONTHS = new Set(['invoiceRef', 'salaryRef']);
const INCOME = ['salary', 'extra', 'thirteenth', 'vacation', 'bonus'];
const ENUMS: Record<string, string[]> = {
  'accounts.type': ['checking', 'savings', 'cash', 'other'], 'envelopes.kind': ['bills', 'investment', 'emergency', 'spending', 'free'], 'categories.kind': ['expense', 'income'],
  'planItems.mode': ['fixed', 'percent'], 'planItems.incomeType': INCOME, 'recurrences.kind': ['expense', 'income'], 'recurrences.incomeType': INCOME,
  'recurrences.frequency': ['weekly', 'biweekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly'], 'assets.assetClass': ['box', 'cdb', 'treasury', 'stock', 'fii', 'crypto', 'other'],
  'transactions.type': ['income', 'expense', 'transfer', 'contribution', 'redemption', 'yield', 'asset_update', 'invoice_payment', 'refund', 'adjustment', 'card_opening'],
  'transactions.method': ['pix', 'debit', 'cash', 'credit'],
};
const LABELS: [keyof Data, string][] = [['accounts', 'Contas'], ['cards', 'Cartões'], ['transactions', 'Movimentações'], ['recurrences', 'Contas fixas e assinaturas'], ['assets', 'Investimentos'], ['goals', 'Metas'], ['simulations', 'Simulações']];

export class InvalidBackup extends Error {}
const fail = (m: string): never => { throw new InvalidBackup(m); };
const isMonth = (v: unknown) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** Valida estrutura, tipos, datas e valores antes de oferecer a restauração. */
export function parseBackup(text: string): BackupPreview {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return fail('O arquivo não é um JSON válido.'); }
  const f = raw as Partial<BackupFile> | null;
  if (!f || typeof f !== 'object' || f.app !== 'aura' || !f.data || typeof f.data !== 'object') return fail('Este arquivo não é um backup do Aura.');
  if (typeof f.schemaVersion !== 'number' || f.schemaVersion > SCHEMA_VERSION) return fail('Backup criado por uma versão mais nova do Aura.');
  const src = f.data as unknown as Record<string, unknown>;
  const data = emptyData();
  const out = data as unknown as Record<string, unknown[]>;
  const ids = new Map<string, Set<string>>();
  for (const name of TABLE_ORDER) {
    const rows = src[name];
    if (!Array.isArray(rows)) return fail(`Faltam dados de "${name}" no backup.`);
    const seen = new Set<string>();
    out[name] = rows.map((r: Record<string, unknown>, i) => {
      const at = `${name}, registro ${i + 1}`;
      if (!r || typeof r !== 'object') return fail(`Registro inválido em ${at}.`);
      const clean: Record<string, unknown> = {};
      for (const [c, t] of Object.entries(TABLES[name].cols)) {
        const { kind, nullable } = splitType(t);
        const v = r[c] ?? null;
        if (v === null) { if (!nullable) return fail(`Campo "${c}" ausente em ${at}.`); clean[c] = null; continue; }
        const ok = kind === 'text' ? typeof v === 'string' : kind === 'int' ? Number.isSafeInteger(v) : kind === 'real' ? Number.isFinite(v) : kind === 'bool' ? typeof v === 'boolean' : typeof v === 'object';
        if (!ok) return fail(`Campo "${c}" inválido em ${at}.`);
        if (DATES.has(c) && !isValidDate(v)) return fail(`Data inválida em ${at}.`);
        if (MONTHS.has(c) && !isMonth(v)) return fail(`Mês inválido em ${at}.`);
        const en = ENUMS[`${name}.${c}`];
        if (en && !en.includes(v as string)) return fail(`Valor desconhecido em "${c}", ${at}.`);
        clean[c] = v;
      }
      if (seen.has(clean.id as string)) return fail(`Identificador repetido em ${at}.`);
      seen.add(clean.id as string);
      return clean;
    });
    ids.set(name, seen);
  }
  // Parcelas precisam fechar com a compra.
  const byTx = new Map<string, number>();
  for (const i of data.installments) byTx.set(i.transactionId, (byTx.get(i.transactionId) ?? 0) + i.amount);
  for (const t of data.transactions) {
    const s = byTx.get(t.id);
    if (s !== undefined && s !== t.amount - t.downPayment) return fail(`As parcelas de "${t.description}" não somam o valor da compra.`);
  }
  const st = src.settings as Record<string, unknown> | undefined;
  if (!st || typeof st !== 'object') return fail('Faltam as configurações no backup.');
  const settings = { ...DEFAULT_SETTINGS } as unknown as Record<string, unknown>;
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    const v = st[k];
    if (v === undefined) continue;
    if (def !== null && v !== null && typeof v !== typeof def) return fail(`Configuração "${k}" inválida.`);
    settings[k] = v;
  }
  data.settings = settings as unknown as Settings;
  const { payday, expectedSalary } = data.settings;
  if (payday !== null && !(Number.isInteger(payday) && payday >= 1 && payday <= 31)) return fail('Dia de recebimento inválido.');
  if (expectedSalary !== null && !Number.isSafeInteger(expectedSalary)) return fail('Renda inválida.');
  const dates = data.transactions.map((t) => t.date).sort();
  return {
    data, exportedAt: String(f.exportedAt ?? ''), from: dates[0] ?? null, to: dates.at(-1) ?? null,
    counts: LABELS.map(([k, label]) => ({ label, n: (data[k] as unknown[]).length })),
  };
}
