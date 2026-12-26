import type { Cents } from './money';
import type { ISODate, MonthRef } from './dates';

export type EnvelopeKind = 'bills' | 'investment' | 'emergency' | 'spending' | 'free';
export type IncomeType = 'salary' | 'extra' | 'thirteenth' | 'vacation' | 'bonus';
export type PaymentMethod = 'pix' | 'debit' | 'cash' | 'credit';
export type TxType =
  | 'income' | 'expense' | 'transfer' | 'contribution' | 'redemption' | 'yield'
  | 'asset_update' | 'invoice_payment' | 'refund' | 'adjustment' | 'card_opening';
export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'yearly';
export type AssetClass = 'box' | 'cdb' | 'treasury' | 'stock' | 'fii' | 'crypto' | 'other';

export interface Account {
  id: string; name: string; institution: string; type: 'checking' | 'savings' | 'cash' | 'other';
  color: string; initialBalance: Cents; openingDate: ISODate;
  /** Entra no "Disponível para gastar". */
  dailyUse: boolean; archived: boolean; sort: number;
}
export interface Card {
  id: string; name: string; institution: string; color: string; limitTotal: Cents;
  closingDay: number; dueDay: number; payAccountId: string | null;
  /** Compra no dia do fechamento entra na fatura seguinte. */
  closingDayGoesNext: boolean; archived: boolean; sort: number;
}
/** Verba: categoria da distribuição da renda, com reserva virtual. */
export interface Envelope {
  id: string; name: string; icon: string; color: string; kind: EnvelopeKind;
  protected: boolean; rollover: boolean; priority: number; sort: number; archived: boolean;
}
export interface Category {
  id: string; name: string; icon: string; color: string; kind: 'expense' | 'income';
  envelopeId: string | null; archived: boolean; sort: number;
}
/** value: centavos (fixed) ou pontos-base (percent; 100 = 1%). */
export interface PlanItem { id: string; incomeType: IncomeType; envelopeId: string; mode: 'fixed' | 'percent'; value: number }
export interface Distribution {
  id: string; transactionId: string; date: ISODate; incomeType: IncomeType;
  incomeAmount: Cents; percentBase: Cents; leftover: Cents;
}
export interface DistributionItem {
  id: string; distributionId: string; envelopeId: string; envelopeName: string;
  mode: 'fixed' | 'percent'; value: number; amount: Cents;
}
export interface EnvelopeMove { id: string; envelopeId: string; date: ISODate; amount: Cents; note: string }
export interface Recurrence {
  id: string; kind: 'expense' | 'income'; name: string; amount: Cents; frequency: Frequency;
  startDate: ISODate; endDate: ISODate | null; anchorDay: number; categoryId: string | null;
  accountId: string | null; cardId: string | null; subscription: boolean; reminder: boolean;
  incomeType: IncomeType; notes: string; archived: boolean;
}
export interface RecurrenceException {
  id: string; recurrenceId: string; originalDate: ISODate; newDate: ISODate | null; newAmount: Cents | null; skipped: boolean;
}
export interface Tx {
  id: string; opKey: string | null; type: TxType;
  /** Total da operação. Só `asset_update` e `adjustment` podem ser negativos. */
  amount: Cents; description: string;
  /** Data de consumo/ocorrência. */
  date: ISODate;
  /** Data em que o dinheiro sai ou entra na conta (null quando vai para a fatura). */
  cashDate: ISODate | null;
  /** false = previsto, ainda não aconteceu. */
  settled: boolean;
  method: PaymentMethod; categoryId: string | null; envelopeId: string | null;
  accountId: string | null; toAccountId: string | null; cardId: string | null;
  assetId: string | null; goalId: string | null;
  recurrenceId: string | null; occurrenceDate: ISODate | null; refundOf: string | null;
  invoiceRef: MonthRef | null; incomeType: IncomeType | null; salaryRef: MonthRef | null;
  downPayment: Cents; interest: Cents; fees: Cents; installments: number;
  notes: string; createdAt: string;
}
export interface Installment {
  id: string; transactionId: string; cardId: string; number: number; total: number; amount: Cents;
  /** Mês de vencimento da fatura. */
  invoiceRef: MonthRef;
  /** Já paga antes de usar o app; não conta na fatura nem no limite. */
  settledOutside: boolean;
}
export interface Asset {
  id: string; name: string; institution: string; assetClass: AssetClass; color: string;
  initialBalance: Cents; openingDate: ISODate; archived: boolean; sort: number;
}
export interface Goal {
  id: string; name: string; icon: string; color: string; target: Cents; deadline: ISODate | null;
  monthlyContribution: Cents; protected: boolean;
  /** Quando vinculada, o acumulado é o saldo do ativo; sem vínculo é uma reserva virtual nas contas. */
  assetId: string | null; archived: boolean; sort: number; createdAt: ISODate;
}
export interface GoalMove { id: string; goalId: string; date: ISODate; amount: Cents; envelopeId: string | null }

export type Pricing = 'final' | 'installment' | 'rate';
export interface Offer { installments: number; installmentAmount: Cents }
export interface SimParams {
  amount: Cents; date: ISODate; method: PaymentMethod; accountId: string | null; categoryId: string | null;
  cardId: string | null; downPayment: Cents; installments: number; pricing: Pricing;
  installmentAmount: Cents; ratePct: number; fees: Cents; cashDiscount: Cents;
  firstInvoiceRef: MonthRef | null; product: string; notes: string; offers: Offer[];
}
export interface Simulation { id: string; name: string; params: SimParams; createdAt: string; updatedAt: string }

export interface Settings {
  name: string; onboardingDone: boolean;
  expectedSalary: Cents | null; payday: number | null;
  /** Primeiro mês cujo salário o app deve esperar. */
  salaryStartRef: MonthRef | null;
  salaryDateOverrides: Record<MonthRef, ISODate>; salarySkipped: MonthRef[];
  /** Saldo que deve sempre permanecer em conta. */
  minMargin: Cents; defaultAccountId: string | null; monthlyInvestTarget: Cents;
  /** true: contas que vencem no dia do salário precisam estar cobertas antes dele. */
  coverPaydayBills: boolean;
  /** Como uma compra parcelada consome a verba. */
  installmentBudget: 'total' | 'monthly';
  hideValues: boolean; reduceMotion: boolean; haptics: boolean;
  lockEnabled: boolean; biometrics: boolean;
  reminders: { enabled: boolean; daysBefore: number; hour: number; bills: boolean; invoices: boolean; salary: boolean };
}
export interface Data {
  settings: Settings; accounts: Account[]; cards: Card[]; envelopes: Envelope[]; categories: Category[];
  planItems: PlanItem[]; distributions: Distribution[]; distributionItems: DistributionItem[];
  envelopeMoves: EnvelopeMove[]; recurrences: Recurrence[]; recurrenceExceptions: RecurrenceException[];
  transactions: Tx[]; installments: Installment[]; assets: Asset[]; goals: Goal[]; goalMoves: GoalMove[];
  simulations: Simulation[];
}
export const DEFAULT_SETTINGS: Settings = {
  name: '', onboardingDone: false, expectedSalary: null, payday: null, salaryStartRef: null,
  salaryDateOverrides: {}, salarySkipped: [], minMargin: 0, defaultAccountId: null, monthlyInvestTarget: 0,
  coverPaydayBills: true, installmentBudget: 'total', hideValues: false, reduceMotion: false, haptics: true,
  lockEnabled: false, biometrics: false,
  reminders: { enabled: false, daysBefore: 1, hour: 9, bills: true, invoices: true, salary: true },
};
export const emptyData = (): Data => ({
  settings: { ...DEFAULT_SETTINGS }, accounts: [], cards: [], envelopes: [], categories: [], planItems: [],
  distributions: [], distributionItems: [], envelopeMoves: [], recurrences: [], recurrenceExceptions: [],
  transactions: [], installments: [], assets: [], goals: [], goalMoves: [], simulations: [],
});
export function makeTx(p: Partial<Tx> & Pick<Tx, 'id' | 'type' | 'amount' | 'date'>): Tx {
  return {
    opKey: null, description: '', cashDate: p.date, settled: true, method: 'pix', categoryId: null, envelopeId: null,
    accountId: null, toAccountId: null, cardId: null, assetId: null, goalId: null, recurrenceId: null,
    occurrenceDate: null, refundOf: null, invoiceRef: null, incomeType: null, salaryRef: null, downPayment: 0,
    interest: 0, fees: 0, installments: 1, notes: '', createdAt: `${p.date}T12:00:00.000Z`, ...p,
  };
}
export const INCOME_LABEL: Record<IncomeType, string> = {
  salary: 'Salário', extra: 'Renda extra', thirteenth: '13º salário', vacation: 'Férias', bonus: 'Bonificação',
};
export const METHOD_LABEL: Record<PaymentMethod, string> = { pix: 'Pix', debit: 'Débito', cash: 'Dinheiro', credit: 'Crédito' };
export const TX_LABEL: Record<TxType, string> = {
  income: 'Receita', expense: 'Despesa', transfer: 'Transferência', contribution: 'Aporte', redemption: 'Resgate',
  yield: 'Rendimento', asset_update: 'Atualização de saldo', invoice_payment: 'Pagamento de fatura',
  refund: 'Reembolso', adjustment: 'Ajuste de saldo', card_opening: 'Fatura anterior ao app',
};
export const ASSET_LABEL: Record<AssetClass, string> = {
  box: 'Caixinha', cdb: 'CDB', treasury: 'Tesouro Direto', stock: 'Ações', fii: 'Fundos imobiliários', crypto: 'Criptomoedas', other: 'Outros',
};
export const FREQ_LABEL: Record<Frequency, string> = {
  weekly: 'Semanal', biweekly: 'Quinzenal', monthly: 'Mensal', bimonthly: 'Bimestral', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual',
};
