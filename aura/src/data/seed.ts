import { addDays, addMonthsRef, dayInMonth, monthOf, monthStart, type ISODate } from '@/domain/dates';
import type { PlanLine } from '@/domain/distribution';
import { buildInstallments, invoiceOf, invoiceRefFor } from '@/domain/cards';
import { emptyData, makeTx, type Card, type Category, type Data, type Envelope, type Tx } from '@/domain/types';
import { distribute } from '@/domain/distribution';
import type { NewId } from './actions';

export const PALETTE = ['#4F8CFF', '#D946EF', '#FB923C', '#34D399', '#FACC15', '#22D3EE', '#F472B6', '#A78BFA', '#F87171', '#A3E635'];

export const defaultEnvelopes = (): Envelope[] => [
  { id: 'env-bills', name: 'Contas e despesas fixas', icon: 'home', color: '#4F8CFF', kind: 'bills', protected: true, rollover: false, priority: 1, sort: 0, archived: false },
  { id: 'env-invest', name: 'Investimentos', icon: 'trending-up', color: '#D946EF', kind: 'investment', protected: true, rollover: true, priority: 3, sort: 1, archived: false },
  { id: 'env-emergency', name: 'Reserva de emergência', icon: 'shield', color: '#FB923C', kind: 'emergency', protected: true, rollover: true, priority: 2, sort: 2, archived: false },
  { id: 'env-leisure', name: 'Lazer e namoro', icon: 'heart', color: '#F472B6', kind: 'spending', protected: false, rollover: false, priority: 5, sort: 3, archived: false },
  { id: 'env-personal', name: 'Gastos pessoais', icon: 'user', color: '#34D399', kind: 'spending', protected: false, rollover: false, priority: 4, sort: 4, archived: false },
  { id: 'env-free', name: 'Saldo livre', icon: 'wallet', color: '#FACC15', kind: 'free', protected: false, rollover: true, priority: 6, sort: 5, archived: false },
];
/** Modelo de demonstração: 40/20/10/15/10/5. */
export const MODEL_PLAN: PlanLine[] = [
  ['env-bills', 4000], ['env-invest', 2000], ['env-emergency', 1000], ['env-leisure', 1500], ['env-personal', 1000], ['env-free', 500],
].map(([envelopeId, value]) => ({ envelopeId: envelopeId as string, mode: 'percent' as const, value: value as number }));

const cat = (id: string, name: string, icon: string, color: string, envelopeId: string, sort: number): Category => ({ id, name, icon, color, kind: 'expense', envelopeId, archived: false, sort });
export const defaultCategories = (): Category[] => [
  cat('cat-market', 'Mercado', 'shopping-cart', '#34D399', 'env-personal', 0),
  cat('cat-food', 'Alimentação', 'utensils', '#FB923C', 'env-personal', 1),
  cat('cat-transport', 'Transporte', 'bus', '#22D3EE', 'env-personal', 2),
  cat('cat-leisure', 'Lazer', 'ticket', '#F472B6', 'env-leisure', 3),
  cat('cat-dating', 'Namoro', 'heart', '#D946EF', 'env-leisure', 4),
  cat('cat-shopping', 'Compras', 'shopping-bag', '#A78BFA', 'env-personal', 5),
  cat('cat-health', 'Saúde', 'heart-pulse', '#F87171', 'env-personal', 6),
  cat('cat-home', 'Moradia', 'home', '#4F8CFF', 'env-bills', 7),
  cat('cat-bills', 'Contas da casa', 'zap', '#60A5FA', 'env-bills', 8),
  cat('cat-subs', 'Assinaturas', 'repeat', '#818CF8', 'env-bills', 9),
  cat('cat-study', 'Educação', 'book-open', '#FACC15', 'env-personal', 10),
  cat('cat-other', 'Outros', 'circle-dashed', '#A1A1AA', 'env-free', 11),
];
/** Base de um usuário novo: categorias prontas e nenhum dado financeiro. */
export function freshData(): Data {
  return { ...emptyData(), envelopes: defaultEnvelopes(), categories: defaultCategories() };
}

/** Dados fictícios relativos a hoje, para o modo demonstração. */
export function demoData(today: ISODate, newId: NewId): Data {
  const d = freshData();
  const m0 = monthOf(today);
  const payday = 5;
  // Último salário já caiu; o próximo ainda não.
  const last = today >= dayInMonth(m0, payday) ? m0 : addMonthsRef(m0, -1);
  const refs = [-3, -2, -1, 0].map((n) => addMonthsRef(last, n));
  const open = monthStart(refs[0]);
  Object.assign(d.settings, { name: 'Lia', onboardingDone: true, expectedSalary: 200000, payday, salaryStartRef: refs[0], defaultAccountId: 'acc-1', monthlyInvestTarget: 40000 });
  d.accounts = [
    { id: 'acc-1', name: 'Conta principal', institution: 'Banco Azul', type: 'checking', color: '#4F8CFF', initialBalance: 42000, openingDate: open, dailyUse: true, archived: false, sort: 0 },
    { id: 'acc-2', name: 'Carteira', institution: '', type: 'cash', color: '#34D399', initialBalance: 16000, openingDate: open, dailyUse: true, archived: false, sort: 1 },
  ];
  const card: Card = { id: 'card-1', name: 'Roxo', institution: 'Banco Roxo', color: '#A78BFA', limitTotal: 250000, closingDay: 28, dueDay: 6, payAccountId: 'acc-1', closingDayGoesNext: true, archived: false, sort: 0 };
  d.cards = [card, { ...card, id: 'card-2', name: 'Laranja', institution: 'Banco Laranja', color: '#FB923C', limitTotal: 90000, closingDay: 15, dueDay: 25, sort: 1 }];
  d.planItems = MODEL_PLAN.map((p) => ({ id: newId(), incomeType: 'salary', ...p }));
  d.assets = [
    { id: 'as-1', name: 'Reserva', institution: 'Banco Azul', assetClass: 'box', color: '#FB923C', initialBalance: 120000, openingDate: open, archived: false, sort: 0 },
    { id: 'as-2', name: 'Tesouro Selic', institution: 'Tesouro Direto', assetClass: 'treasury', color: '#4F8CFF', initialBalance: 80000, openingDate: open, archived: false, sort: 1 },
    { id: 'as-3', name: 'Fundos imobiliários', institution: 'Corretora', assetClass: 'fii', color: '#D946EF', initialBalance: 30000, openingDate: open, archived: false, sort: 2 },
  ];
  d.goals = [
    { id: 'goal-1', name: 'Reserva de emergência', icon: 'shield', color: '#FB923C', target: 600000, deadline: null, monthlyContribution: 20000, protected: true, assetId: 'as-1', archived: false, sort: 0, createdAt: open },
    { id: 'goal-2', name: 'Viagem', icon: 'plane', color: '#22D3EE', target: 180000, deadline: dayInMonth(addMonthsRef(last, 10), 30), monthlyContribution: 12000, protected: true, assetId: null, archived: false, sort: 1, createdAt: open },
  ];
  const rec = (id: string, name: string, amount: number, day: number, categoryId: string, cardId: string | null, subscription = false) => ({
    id, kind: 'expense' as const, name, amount, frequency: 'monthly' as const, startDate: dayInMonth(refs[0], day), endDate: null, anchorDay: day, categoryId, accountId: cardId ? null : 'acc-1', cardId, subscription, reminder: true, incomeType: 'extra' as const, notes: '', archived: false,
  });
  d.recurrences = [
    rec('rec-1', 'Aluguel do quarto', 52000, 10, 'cat-home', null), rec('rec-2', 'Internet', 9000, 18, 'cat-bills', null), rec('rec-3', 'Energia', 8000, 22, 'cat-bills', null),
    rec('rec-4', 'Streaming', 3990, 14, 'cat-subs', 'card-1', true), rec('rec-5', 'Música', 2190, 20, 'cat-subs', 'card-1', true),
  ];
  const add = (p: Partial<Tx> & Pick<Tx, 'type' | 'amount' | 'date'>) => {
    if (p.date > today || p.date < open) return null;
    const t = makeTx({ id: newId(), accountId: 'acc-1', ...p });
    d.transactions.push(t);
    return t;
  };
  const buy = (amount: number, date: ISODate, description: string, categoryId: string, n = 1, c = card) => {
    const t = add({ type: 'expense', amount, date, description, categoryId, method: 'credit', cardId: c.id, accountId: null, cashDate: null, installments: n });
    if (t) d.installments.push(...buildInstallments({ txId: t.id, cardId: c.id, total: amount, n, firstRef: invoiceRefFor(c, date) }, newId));
  };
  const spend: [number, number, string, string, 'pix' | 'debit' | 'cash'][] = [
    [6, 6240, 'Mercado da semana', 'cat-market', 'debit'], [8, 1880, 'Lanche', 'cat-food', 'pix'], [9, 2600, 'Recarga do ônibus', 'cat-transport', 'pix'], [12, 7400, 'Cinema', 'cat-leisure', 'debit'],
    [16, 2150, 'Padaria', 'cat-food', 'cash'], [20, 6900, 'Jantar', 'cat-dating', 'pix'], [24, 3500, 'Farmácia', 'cat-health', 'debit'],
  ];
  refs.forEach((ref, k) => {
    const pay = dayInMonth(ref, payday);
    const s = add({ type: 'income', amount: 200000, date: pay, description: 'Salário', incomeType: 'salary', salaryRef: ref });
    if (s) {
      const r = distribute(200000, MODEL_PLAN);
      const did = newId();
      d.distributions.push({ id: did, transactionId: s.id, date: pay, incomeType: 'salary', incomeAmount: 200000, percentBase: r.percentBase, leftover: 0 });
      for (const l of r.lines) d.distributionItems.push({ id: newId(), distributionId: did, envelopeId: l.envelopeId, envelopeName: d.envelopes.find((e) => e.id === l.envelopeId)!.name, mode: l.mode, value: l.value, amount: l.amount });
    }
    add({ type: 'contribution', amount: 20000, date: addDays(pay, 1), assetId: 'as-1', envelopeId: 'env-emergency', description: 'Aporte na reserva' });
    if (k < 3) add({ type: 'contribution', amount: 28000, date: addDays(pay, 1), assetId: 'as-2', description: 'Aporte no Tesouro' });
    if (addDays(pay, 2) <= today) d.goalMoves.push({ id: newId(), goalId: 'goal-2', date: addDays(pay, 2), amount: 12000, envelopeId: 'env-invest' });
    add({ type: 'yield', amount: 900 + k * 130, date: addDays(pay, 20), assetId: 'as-2', accountId: null, description: 'Rendimento' });
    for (const x of d.recurrences.filter((q) => !q.cardId)) {
      const date = dayInMonth(ref, x.anchorDay);
      add({ type: 'expense', amount: x.amount, date, description: x.name, categoryId: x.categoryId, recurrenceId: x.id, occurrenceDate: date });
    }
    spend.forEach(([day, amount, description, categoryId, method], i) => add({ type: 'expense', amount: amount + ((k * 7 + i * 3) % 5) * 90, date: dayInMonth(ref, day), description, categoryId, method, accountId: method === 'cash' ? 'acc-2' : 'acc-1' }));
  });
  buy(36000, dayInMonth(refs[1], 12), 'Tênis', 'cat-shopping', 6);
  buy(18990, dayInMonth(refs[2], 21), 'Fone de ouvido', 'cat-shopping', 3);
  buy(4590, dayInMonth(refs[2], 23), 'Livro', 'cat-study', 1, d.cards[1]);
  for (const x of d.recurrences.filter((q) => q.cardId)) for (const ref of [...refs, addMonthsRef(last, 1)]) {
    const date = dayInMonth(ref, x.anchorDay);
    const t = add({ type: 'expense', amount: x.amount, date, description: x.name, categoryId: x.categoryId, method: 'credit', cardId: card.id, accountId: null, cashDate: null, recurrenceId: x.id, occurrenceDate: date, opKey: `rec:${x.id}:${date}` });
    if (t) d.installments.push(...buildInstallments({ txId: t.id, cardId: card.id, total: x.amount, n: 1, firstRef: invoiceRefFor(card, date) }, newId));
  }
  // Faturas vencidas já pagas.
  for (const c of d.cards) for (const ref of refs.concat(addMonthsRef(last, 1))) {
    const inv = invoiceOf(d, c, ref);
    if (inv.remaining > 0) add({ type: 'invoice_payment', amount: inv.remaining, date: inv.due, cardId: c.id, invoiceRef: ref, description: `Pagamento Fatura ${c.name}` });
  }
  d.transactions.sort((a, b) => (a.date < b.date ? -1 : 1));
  return d;
}
