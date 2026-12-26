import type { ISODate } from './dates';
import { cardDebt } from './cards';
import { sum, type Cents } from './money';
import type { Account, Asset, Data, Tx } from './types';

/** Efeito de um lançamento no saldo de cada conta. Única fonte para saldos bancários. */
export function accountEffects(t: Tx): { accountId: string; amount: Cents }[] {
  const out: { accountId: string; amount: Cents }[] = [];
  const add = (id: string | null, amount: Cents) => { if (id && amount) out.push({ accountId: id, amount }); };
  switch (t.type) {
    case 'income': case 'redemption': case 'adjustment': add(t.accountId, t.amount); break;
    case 'yield': if (!t.assetId) add(t.accountId, t.amount); break;
    case 'expense': add(t.accountId, t.method === 'credit' ? -t.downPayment : -t.amount); break;
    case 'refund': if (!t.cardId) add(t.accountId, t.amount); break;
    case 'contribution': case 'invoice_payment': add(t.accountId, -t.amount); break;
    case 'transfer': add(t.accountId, -t.amount); add(t.toAccountId, t.amount); break;
  }
  return out;
}
export const cashDateOf = (t: Tx): ISODate => t.cashDate ?? t.date;

export function accountBalances(data: Data, asOf: ISODate): Map<string, Cents> {
  const m = new Map<string, Cents>();
  for (const a of data.accounts) if (a.openingDate <= asOf) m.set(a.id, a.initialBalance);
  for (const t of data.transactions) {
    if (!t.settled || cashDateOf(t) > asOf) continue;
    for (const e of accountEffects(t)) m.set(e.accountId, (m.get(e.accountId) ?? 0) + e.amount);
  }
  return m;
}
export function dailyBalance(data: Data, asOf: ISODate): Cents {
  const b = accountBalances(data, asOf);
  return sum(data.accounts.filter((a) => a.dailyUse && !a.archived).map((a) => b.get(a.id) ?? 0));
}
export const accountsTotal = (data: Data, asOf: ISODate): Cents => sum([...accountBalances(data, asOf).values()]);

export interface AssetSummary { asset: Asset; balance: Cents; contributed: Cents; redeemed: Cents; yields: Cents; updates: Cents }
export function assetSummaries(data: Data, asOf: ISODate): AssetSummary[] {
  return data.assets.map((asset) => {
    const s: AssetSummary = { asset, balance: asset.openingDate <= asOf ? asset.initialBalance : 0, contributed: 0, redeemed: 0, yields: 0, updates: 0 };
    for (const t of data.transactions) {
      if (t.assetId !== asset.id || !t.settled || t.date > asOf) continue;
      if (t.type === 'contribution') { s.contributed += t.amount; s.balance += t.amount; }
      else if (t.type === 'redemption') { s.redeemed += t.amount; s.balance -= t.amount; }
      else if (t.type === 'yield') { s.yields += t.amount; s.balance += t.amount; }
      else if (t.type === 'asset_update') { s.updates += t.amount; s.balance += t.amount; }
    }
    return s;
  });
}
export interface NetWorth { accounts: Cents; investments: Cents; cardDebt: Cents; total: Cents }
/** Metas não são somadas: ou estão em um ativo, ou são reserva dentro das contas. */
export function netWorth(data: Data, asOf: ISODate): NetWorth {
  const accounts = accountsTotal(data, asOf);
  const investments = sum(assetSummaries(data, asOf).map((a) => a.balance));
  const debt = sum(data.cards.map((c) => cardDebt(data, c, asOf)));
  return { accounts, investments, cardDebt: debt, total: accounts + investments - debt };
}
export const findAccount = (data: Data, id: string | null): Account | undefined => data.accounts.find((a) => a.id === id);
/** Verba de um lançamento: escolha explícita, depois a da categoria; aportes usam a verba de investimentos. */
export function txEnvelopeId(data: Data, t: Pick<Tx, 'envelopeId' | 'categoryId' | 'type'>): string | null {
  if (t.envelopeId) return t.envelopeId;
  if (t.type === 'contribution') return data.envelopes.find((e) => e.kind === 'investment' && !e.archived)?.id ?? null;
  return data.categories.find((c) => c.id === t.categoryId)?.envelopeId ?? null;
}
