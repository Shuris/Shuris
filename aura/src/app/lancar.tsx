import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { editRecurrenceOps, saveTxOps } from '@/data/actions';
import { DuplicateOperation, insert, type Op } from '@/data/db';
import { invoiceDates, invoiceRefFor } from '@/domain/cards';
import { addDays, addMonthsRef, formatDate, parts } from '@/domain/dates';
import { accountBalances, assetSummaries, findAccount } from '@/domain/ledger';
import { formatBRL, splitCents } from '@/domain/money';
import { nominalDates } from '@/domain/recurrence';
import { FREQ_LABEL, type Frequency, type PaymentMethod, type TxType } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Icon } from '@/ui/icons';
import { Button, Chips, choose, DateField, IconBtn, Input, KeyboardFit, Keypad, Money, Note, NumberInput, Press, Row, Select, Txt, useAction } from '@/ui/kit';
import { accountOptions, cardOptions, categoryOptions, recentCategories } from '@/ui/shared';
import { C } from '@/ui/theme';

const TYPES: { id: TxType; label: string; icon: string }[] = [
  { id: 'expense', label: 'Despesa', icon: 'arrow-up-right' }, { id: 'income', label: 'Receita', icon: 'arrow-down-left' }, { id: 'transfer', label: 'Transferência', icon: 'transfer' }, { id: 'contribution', label: 'Aporte', icon: 'trending-up' },
  { id: 'redemption', label: 'Resgate', icon: 'undo' }, { id: 'yield', label: 'Rendimento', icon: 'sparkles' }, { id: 'asset_update', label: 'Atualizar ativo', icon: 'refresh' }, { id: 'adjustment', label: 'Ajustar saldo', icon: 'wrench' },
];
const METHODS: { id: PaymentMethod; label: string }[] = [{ id: 'pix', label: 'Pix' }, { id: 'debit', label: 'Débito' }, { id: 'cash', label: 'Dinheiro' }, { id: 'credit', label: 'Crédito' }];

export default function Launch() {
  const q = useLocalSearchParams<{ id?: string; copiar?: string; tipo?: TxType; ativo?: string; meta?: string; conta?: string; categoria?: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const ins = useSafeAreaInsets();
  const editing = data.transactions.find((t) => t.id === q.id);
  const src = editing ?? data.transactions.find((t) => t.id === q.copiar);
  const own = editing ? data.installments.filter((i) => i.transactionId === editing.id) : [];
  const [type, setType] = useState<TxType>(src?.type ?? q.tipo ?? 'expense');
  const [amount, setAmount] = useState(src?.amount ?? 0);
  const [method, setMethod] = useState<PaymentMethod>(src?.method ?? 'pix');
  const [categoryId, setCategory] = useState<string | null>(src?.categoryId ?? q.categoria ?? null);
  const [accountId, setAccount] = useState<string | null>(src?.accountId ?? q.conta ?? data.settings.defaultAccountId ?? accountOptions(data)[0]?.id ?? null);
  const [toChosen, setTo] = useState<string | null>(src?.toAccountId ?? null);
  // Com só duas contas, o destino é óbvio.
  const others = accountOptions(data).filter((a) => a.id !== accountId);
  const toAccountId = toChosen && toChosen !== accountId ? toChosen : others.length === 1 ? others[0].id : null;
  const [cardId, setCard] = useState<string | null>(src?.cardId ?? cardOptions(data)[0]?.id ?? null);
  const [target, setTarget] = useState<string | null>(src?.assetId ?? q.ativo ?? q.meta ?? null);
  const [envelopeId, setEnvelope] = useState<string | null>(src?.envelopeId ?? null);
  const [date, setDate] = useState(editing?.date ?? today);
  const [n, setN] = useState(src?.installments ?? 1);
  const [firstRef, setFirstRef] = useState<string | null>(own[0]?.invoiceRef ?? null);
  const [paid, setPaid] = useState<number | null>(own.filter((i) => i.settledOutside).length);
  const [repeat, setRepeat] = useState<Frequency | null>(null);
  const [description, setDescription] = useState(src?.description ?? '');
  const [notes, setNotes] = useState(src?.notes ?? '');
  const [more, setMore] = useState(!!editing);
  const [allCats, setAllCats] = useState(false);
  const [opKey] = useState(newId);
  const { busy, run } = useAction();
  const close = () => (nav.canGoBack() ? nav.back() : nav.replace('/'));

  const expense = type === 'expense', credit = expense && method === 'credit';
  const card = data.cards.find((c) => c.id === cardId);
  const assets = data.assets.filter((a) => !a.archived).map((a) => ({ id: a.id, label: a.name, sub: a.institution, icon: 'trending-up', color: a.color }));
  const goals = data.goals.filter((g) => !g.archived && !g.assetId).map((g) => ({ id: g.id, label: g.name, sub: 'Reserva nas contas', icon: g.icon, color: g.color }));
  const summary = useMemo(() => new Map(assetSummaries(data, today).map((s) => [s.asset.id, s.balance])), [data, today]);
  const balance = accountId ? accountBalances(data, today).get(accountId) ?? 0 : 0;
  const goal = data.goals.find((g) => g.id === target && !g.assetId);
  const outOfDaily = type === 'transfer' && findAccount(data, accountId)?.dailyUse && toAccountId && !findAccount(data, toAccountId)?.dailyUse;
  const cats = recentCategories(data);
  const chosen = categoryOptions(data).find((c) => c.id === categoryId);
  const catList = allCats ? categoryOptions(data) : chosen && !cats.some((c) => c.id === chosen.id) ? [chosen, ...cats.slice(0, 5)] : cats;

  const zeroOk = type === 'asset_update' || type === 'adjustment';
  const problem = !amount && !zeroOk ? 'Digite o valor.'
    : credit && !card ? 'Escolha um cartão.'
      : !credit && !['yield', 'asset_update', 'income'].includes(type) && !accountId ? 'Cadastre uma conta.'
        : type === 'transfer' && (!toAccountId || toAccountId === accountId) ? 'Escolha a conta de destino.'
          : ['contribution', 'redemption', 'yield', 'asset_update'].includes(type) && !target ? 'Escolha o investimento.'
            : type === 'redemption' && !editing && amount > (summary.get(target!) ?? 0) ? 'O resgate passa do saldo do ativo.'
              : null;

  const save = async () => {
    if (type === 'income') { nav.replace({ pathname: '/receber', params: { valor: String(amount), tipo: 'extra', nome: description } }); return; }
    const name = description.trim() || (expense ? chosen?.label ?? 'Despesa' : TYPES.find((t) => t.id === type)?.label ?? '');
    let value = amount;
    const asset = data.assets.find((a) => a.id === target);
    if (type === 'asset_update' && !editing) value = amount - (summary.get(target!) ?? 0);
    if (type === 'adjustment' && !editing) value = amount - balance;
    let ops: Op[];
    if (type === 'contribution' && goal) ops = [insert('goalMoves', { id: newId(), goalId: goal.id, date, amount, envelopeId: envelopeId ?? data.envelopes.find((e) => e.kind === 'investment' && !e.archived)?.id ?? null })];
    else {
      const usesAccount = !['yield', 'asset_update'].includes(type);
      const input = {
        type, amount: value, date, description: name, notes, method: expense ? method : 'pix' as const, categoryId: expense ? categoryId : editing?.categoryId ?? null, envelopeId: ['transfer', 'contribution'].includes(type) ? envelopeId : editing?.envelopeId ?? null,
        accountId: usesAccount && !(credit && !editing?.downPayment) ? accountId : null, toAccountId: type === 'transfer' ? toAccountId : null, cardId: credit ? cardId : editing?.cardId && !expense ? editing.cardId : null,
        assetId: ['contribution', 'redemption', 'yield', 'asset_update'].includes(type) ? asset?.id ?? null : null, installments: credit ? n : 1, settled: credit || date <= today || (!!editing?.settled && editing.date === date),
        firstInvoiceRef: credit ? firstRef : null, alreadyPaid: credit ? paid ?? 0 : undefined, opKey: editing ? editing.opKey : opKey,
        downPayment: credit ? editing?.downPayment ?? 0 : 0, interest: credit ? editing?.interest ?? 0 : 0, fees: credit ? editing?.fees ?? 0 : 0,
      };
      const recId = repeat && expense && !editing ? newId() : null;
      ops = [
        ...(recId ? [insert('recurrences', { id: recId, kind: 'expense', name, amount, frequency: repeat!, startDate: date, endDate: null, anchorDay: parts(date).d, categoryId, accountId: credit ? null : accountId, cardId: credit ? cardId : null, subscription: credit, reminder: true, incomeType: 'extra', notes, archived: false })] : []),
        ...saveTxOps(data, recId ? { ...input, recurrenceId: recId, occurrenceDate: date } : input, newId, editing),
      ];
      const rec = editing?.recurrenceId ? data.recurrences.find((r) => r.id === editing.recurrenceId) : null;
      if (rec && editing && (value !== editing.amount || categoryId !== editing.categoryId || name !== editing.description)) {
        const scope = await choose('Alterar recorrência', [{ id: 'one', label: 'Só esta ocorrência', kind: 'primary' }, { id: 'future', label: 'Esta e as futuras' }]);
        if (!scope) return;
        if (scope === 'future') {
          const next = nominalDates(rec, addDays(editing.occurrenceDate ?? editing.date, 1), addDays(editing.date, 800))[0];
          if (next) ops.push(...editRecurrenceOps(data, rec, { ...rec, amount: value, name, categoryId }, 'future', { originalDate: next, date: next }, newId));
        }
      }
    }
    await run(async () => { try { await commit(ops); } catch (e) { if (!(e instanceof DuplicateOperation)) throw e; } close(); }, editing ? 'Alteração salva.' : 'Registrado.');
  };
  const amountLabel = type === 'asset_update' && !editing ? 'Saldo atual do ativo' : type === 'adjustment' && !editing ? 'Saldo real da conta' : 'Valor';
  return (
    <KeyboardFit style={{ justifyContent: 'flex-end' }}>
      <Pressable accessibilityLabel="Fechar" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: '#000000A6' }]} />
      <View testID="painel" accessibilityViewIsModal style={{ backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '94%', borderTopWidth: 1, borderColor: C.line, paddingBottom: ins.bottom + 14 }}>
        <Row style={{ justifyContent: 'space-between', padding: 16 }}><IconBtn icon="x" label="Fechar" testID="fechar-painel" onPress={close} /><Txt v="h2" accessibilityRole="header">{editing ? 'Editar' : 'Novo lançamento'}</Txt><View style={{ width: 44 }} /></Row>
        <ScrollView testID="painel-form" keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 14, gap: 16 }}>
          {!editing && <Chips testID="tipo" options={TYPES} value={type} onChange={(t) => { setType(t); setTarget(null); }} />}
          <Press label={`${amountLabel} ${formatBRL(amount)}`} testID="lanc-valor" onPress={() => setMore(false)} style={{ alignItems: 'center', paddingVertical: 2 }}><Txt v="sm" color={C.muted}>{amountLabel}</Txt><Money force v="hero" fit c={amount} color={amount ? C.text : C.faint} /></Press>
          {expense && <>
            <Chips testID="cat" options={catList} value={categoryId} onChange={setCategory} />
            {!allCats && <Press label="Todas as categorias" onPress={() => setAllCats(true)} style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}><Txt v="sm" color={C.muted}>Todas as categorias</Txt></Press>}
            <Chips testID="metodo" options={METHODS} value={method} onChange={setMethod} />
            {credit ? (card ? <Chips options={cardOptions(data)} value={cardId} onChange={(c) => { setCard(c); setFirstRef(null); }} /> : <Note icon="card" action="Cadastrar" onAction={() => nav.push('/cartao/nova')}>Nenhum cartão cadastrado.</Note>) : <Chips options={accountOptions(data)} value={accountId} onChange={setAccount} />}
            {credit && <Chips testID="lanc-parcelas" options={[1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map((x) => ({ id: String(x), label: `${x}x` }))} value={String(n)} onChange={(x) => setN(Number(x))} />}
            {credit && n > 1 && amount > 0 && <Txt v="sm" color={C.muted}>{`${n}x de ${formatBRL(splitCents(amount, n).at(-1)!)}`}</Txt>}
          </>}
          {type === 'transfer' && <><Select label="De" value={accountId} options={accountOptions(data)} onChange={setAccount} /><Select label="Para" testID="para" value={toAccountId} options={accountOptions(data).filter((a) => a.id !== accountId)} onChange={setTo} />
            {outOfDaily && <Select label="Usar reserva de" none="Nenhuma" value={envelopeId} options={data.envelopes.filter((e) => e.protected && !e.archived).map((e) => ({ id: e.id, label: e.name, icon: e.icon, color: e.color }))} onChange={setEnvelope} />}</>}
          {type === 'contribution' && <><Select label="Destino" testID="destino" value={target} options={editing ? assets : [...assets, ...goals]} onChange={setTarget} />{!goal && <Select label="Sai de" value={accountId} options={accountOptions(data)} onChange={setAccount} />}
            <Select label="Usar reserva de" none="Investimentos" value={envelopeId} options={data.envelopes.filter((e) => e.protected && !e.archived).map((e) => ({ id: e.id, label: e.name, icon: e.icon, color: e.color }))} onChange={setEnvelope} /></>}
          {['redemption', 'yield', 'asset_update'].includes(type) && <Select label="Ativo" testID="ativo" value={target} options={assets} onChange={setTarget} />}
          {['redemption', 'adjustment', 'invoice_payment', 'refund'].includes(type) && !(type === 'refund' && editing?.cardId) && <Select label={type === 'redemption' ? 'Entra em' : 'Conta'} value={accountId} options={accountOptions(data)} onChange={setAccount} />}
          {['contribution', 'redemption', 'yield', 'asset_update'].includes(type) && !assets.length && <Note icon="trending-up" action="Cadastrar" onAction={() => nav.push('/ativo/nova')}>Nenhum investimento cadastrado.</Note>}
          {type === 'asset_update' && target && !editing && <Txt v="sm" color={C.muted}>{`Saldo registrado: ${formatBRL(summary.get(target) ?? 0)}`}</Txt>}
          {type === 'adjustment' && accountId && !editing && <Txt v="sm" color={C.muted}>{`Saldo no app: ${formatBRL(balance)}. A diferença não vira receita nem gasto.`}</Txt>}
          {type === 'income' && <Txt v="sm" color={C.muted}>Na próxima etapa você confere a distribuição.</Txt>}
          {more ? <View style={{ gap: 16 }}>
            <Input label="Descrição" testID="descricao" value={description} onChangeText={setDescription} placeholder={chosen?.label ?? 'Opcional'} />
            {type !== 'income' && <DateField label="Data" testID="lanc-data" value={date} max={expense && !credit ? undefined : today} onChange={(d) => { if (d) { setDate(d); setFirstRef(null); } }} />}
            {expense && !credit && date > today && <Txt v="sm" color={C.muted}>Fica como prevista até você confirmar o pagamento.</Txt>}
            {credit && card && <Select label="Primeira fatura" value={firstRef ?? invoiceRefFor(card, date)} options={[-1, 0, 1, 2].map((k) => addMonthsRef(invoiceRefFor(card, date), k)).map((ref) => ({ id: ref, label: `Vence em ${formatDate(invoiceDates(card, ref).due)}` }))} onChange={setFirstRef} />}
            {credit && n > 1 && <NumberInput label="Parcelas pagas antes do app" min={0} max={n - 1} value={paid} onChange={setPaid} />}
            {expense && !editing && n === 1 && <Select<Frequency> label="Repetir" testID="repetir" none="Não repetir" value={repeat} options={(Object.keys(FREQ_LABEL) as Frequency[]).map((id) => ({ id, label: FREQ_LABEL[id] }))} onChange={setRepeat} />}
            {type !== 'income' && <Input label="Observações" value={notes} onChangeText={setNotes} multiline />}
          </View> : <Press testID="lanc-mais" label="Mais detalhes" onPress={() => setMore(true)} style={{ flexDirection: 'row', gap: 8, alignSelf: 'center', alignItems: 'center', minHeight: 44 }}><Icon name="filter" size={16} color={C.muted} /><Txt v="sm" color={C.muted}>{`${date === today ? 'Hoje' : formatDate(date)} · Descrição e detalhes`}</Txt></Press>}
        </ScrollView>
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {!more && <Keypad value={amount} onChange={setAmount} />}
          <Button testID="salvar-lancamento" title={type === 'income' ? 'Continuar' : problem && amount ? problem : 'Salvar'} disabled={!!problem} busy={busy} onPress={save} />
        </View>
      </View>
    </KeyboardFit>
  );
}
