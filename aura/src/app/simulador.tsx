import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { purchaseOps } from '@/data/actions';
import { DuplicateOperation, insert, remove, update } from '@/data/db';
import { invoiceDates, invoiceRefFor } from '@/domain/cards';
import { addMonthsRef, formatDate, formatShort, monthLabel, monthShort, type ISODate } from '@/domain/dates';
import { formatBRL, formatPct, type Cents } from '@/domain/money';
import { compareOptions, defaultSim, evaluatePurchase, firstViableDate, maxCashToday, resolvePurchase, STATUS_LABEL, type Evaluation, type Missing } from '@/domain/simulator';
import type { Card as CardT, PaymentMethod, Pricing, SimParams } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Icon } from '@/ui/icons';
import { Button, buzz, Card, Chips, confirm, DateField, DecimalInput, IconBtn, Input, Item, KeyboardFit, Keypad, Money, MoneyInput, Note, NumberInput, Press, Row, Screen, Section, Select, Sheet, toast, Txt, useAction, useMask, useMoney } from '@/ui/kit';
import { accountOptions, cardOptions, categoryOptions, STATUS_UI, Tag, usualCategory } from '@/ui/shared';
import { C, tint } from '@/ui/theme';

const METHODS: { id: PaymentMethod; label: string; icon: string }[] = [{ id: 'pix', label: 'Pix', icon: 'qr' }, { id: 'debit', label: 'Débito', icon: 'card' }, { id: 'cash', label: 'Dinheiro', icon: 'cash' }, { id: 'credit', label: 'Crédito', icon: 'layers' }];
const GO: Record<Missing['field'], string> = { amount: '', account: '/conta/nova', card: '/cartao/nova', payday: '/renda', salary: '/receber', income: '/renda' };

/** Faturas possíveis para a primeira parcela, a partir de uma antes da prevista. */
const nextRefs = (date: ISODate, n: number, card: CardT) => Array.from({ length: n }, (_, i) => addMonthsRef(invoiceRefFor(card, date), i - 1)).map((ref) => ({ ref, due: invoiceDates(card, ref).due })).filter((x) => x.due >= date);

export default function Simulator() {
  const { data, today } = useApp();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const nav = useRouter();
  const saved = data.simulations.find((s) => s.id === id);
  const [savedId, setSavedId] = useState(saved?.id ?? null);
  // Ao reabrir, a hipótese usa os dados atuais e nunca uma data que já passou.
  const [p, setP] = useState<SimParams>(() => (saved ? { ...saved.params, date: saved.params.date < today ? today : saved.params.date } : { ...defaultSim(today, data), categoryId: usualCategory(data) }));
  const [stage, setStage] = useState<'input' | 'result'>(saved ? 'result' : 'input');
  const set = (x: Partial<SimParams>) => setP((o) => ({ ...o, ...x }));
  const leave = () => (nav.canGoBack() ? nav.back() : nav.replace('/'));
  return stage === 'input'
    ? <InputStage p={p} set={set} onClose={leave} onSimulate={() => { buzz('ok'); setStage('result'); }} />
    : <ResultStage p={p} set={set} savedId={savedId} setSavedId={setSavedId} onEdit={() => setStage('input')} onLeave={leave} />;
}

function InputStage({ p, set, onClose, onSimulate }: { p: SimParams; set: (x: Partial<SimParams>) => void; onClose: () => void; onSimulate: () => void }) {
  const { data, today } = useApp();
  const ins = useSafeAreaInsets();
  const [more, setMore] = useState(false);
  const credit = p.method === 'credit';
  const r = resolvePurchase(p, data);
  const ready = r.total > 0 && (p.pricing !== 'installment' || !credit || p.installmentAmount > 0) && (!credit || p.downPayment < r.total);
  const cards = cardOptions(data);
  return (
    <KeyboardFit style={{ backgroundColor: C.bg, paddingTop: ins.top + 10 }}>
      <Row style={{ paddingHorizontal: 20, justifyContent: 'space-between' }}><IconBtn icon="x" label="Fechar" testID="fechar" onPress={onClose} /><Txt v="h2" accessibilityRole="header">Posso comprar?</Txt><View style={{ width: 44 }} /></Row>
      <ScrollView testID="sim-form" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, gap: 20, flexGrow: 1 }}>
        <Press label={`Valor ${formatBRL(p.amount)}. Toque para digitar`} testID="valor" onPress={() => setMore(false)} style={{ alignItems: 'center', paddingVertical: more ? 2 : 14 }}><Txt v="sm" color={C.muted}>{credit && p.pricing === 'installment' ? 'Preço à vista (opcional)' : 'Preço da compra'}</Txt><Money force v="hero" fit c={p.amount} color={p.amount ? C.text : C.faint} testID="valor-texto" /></Press>
        <Chips testID="forma" options={METHODS} value={p.method} onChange={(method) => set({ method })} />
        {credit && (
          <View style={{ gap: 18 }}>
            {cards.length ? <Chips testID="cartao" options={cards} value={p.cardId} onChange={(cardId) => set({ cardId, firstInvoiceRef: null })} /> : <Note icon="card">Você ainda não cadastrou um cartão.</Note>}
            <Chips testID="parcelas" options={[1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map((n) => ({ id: String(n), label: `${n}x` }))} value={String(p.installments)} onChange={(n) => set({ installments: Number(n) })} />
            {(p.installments > 1 || p.pricing !== 'final') && <>
              <Chips<Pricing> testID="preco" options={[{ id: 'final', label: 'Preço final' }, { id: 'installment', label: 'Valor da parcela' }, { id: 'rate', label: 'Só a taxa' }]} value={p.pricing} onChange={(pricing) => set({ pricing })} />
              {p.pricing === 'installment' && <MoneyInput testID="valor-parcela" label="Valor de cada parcela" value={p.installmentAmount} onChange={(installmentAmount) => set({ installmentAmount })} />}
              {p.pricing === 'rate' && <DecimalInput testID="taxa" label="Juros ao mês (%)" placeholder="Ex.: 1,99" value={p.ratePct} onChange={(ratePct) => set({ ratePct })} />}
            </>}
            {r.total > 0 && <Txt v="sm" color={C.muted} testID="previa">{`${r.installments.length}x de ${formatBRL(r.installments.at(-1)!.amount)} · total ${formatBRL(r.total)}${r.estimate ? ' (estimativa)' : ''}`}</Txt>}
          </View>
        )}
        {more ? (
          <View style={{ gap: 18 }}>
            <DateField label="Data da compra" testID="data" value={p.date} onChange={(d) => d && set({ date: d, firstInvoiceRef: null })} />
            <Select label="Categoria" testID="categoria" none="Sem categoria" value={p.categoryId} options={categoryOptions(data)} onChange={(categoryId) => set({ categoryId })} />
            {(!credit || p.downPayment > 0) && <Select label="Conta" testID="conta" value={p.accountId} options={accountOptions(data)} onChange={(accountId) => set({ accountId })} />}
            <MoneyInput label="Desconto à vista" testID="desconto" value={p.cashDiscount} onChange={(cashDiscount) => set({ cashDiscount: Math.min(cashDiscount, p.amount) })} />
            {credit && <>
              <MoneyInput label="Entrada" testID="entrada" value={p.downPayment} onChange={(downPayment) => set({ downPayment })} error={ready || !p.downPayment ? null : 'A entrada precisa ser menor que o total.'} />
              <MoneyInput label="Tarifas" testID="tarifas" value={p.fees} onChange={(fees) => set({ fees })} />
              <NumberInput label="Número de parcelas" min={1} max={120} value={p.installments} onChange={(n) => set({ installments: n ?? 1 })} />
            </>}
            <Input label="Produto (opcional)" testID="produto" value={p.product} onChangeText={(product) => set({ product })} />
            <Input label="Observações (opcional)" value={p.notes} onChangeText={(notes) => set({ notes })} multiline />
          </View>
        ) : <Press testID="mais-opcoes" label="Mais opções" onPress={() => setMore(true)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}><Icon name="filter" size={16} color={C.muted} /><Txt v="sm" color={C.muted} lines={1} style={{ flexShrink: 1 }}>{[p.date === today ? 'Hoje' : formatDate(p.date), data.categories.find((c) => c.id === p.categoryId)?.name ?? 'Sem categoria', credit ? null : data.accounts.find((a) => a.id === p.accountId)?.name].filter(Boolean).join(' · ')}</Txt><Icon name="chevron-down" size={16} color={C.muted} /></Press>}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingBottom: ins.bottom + 14, paddingTop: 10, gap: 12 }}>
        {!more && <Keypad value={p.amount} onChange={(amount) => set({ amount, cashDiscount: Math.min(p.cashDiscount, amount) })} />}
        <Button testID="simular" title="Simular" kind="glow" disabled={!ready} onPress={onSimulate} />
      </View>
    </KeyboardFit>
  );
}

function BeforeAfter({ label, before, after, warn, fmt }: { label: string; before: Cents | null; after: Cents | null; warn?: boolean; fmt?: (n: number) => string }) {
  const money = useMoney();
  if (before === null || after === null) return null;
  const f = fmt ?? money;
  const changed = before !== after;
  return (
    <View accessible accessibilityLabel={`${label}. Antes ${f(before)}, depois ${f(after)}`} style={{ paddingVertical: 11, gap: 4 }}>
      <Txt v="sm" color={C.muted}>{label}</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}><Txt color={changed ? C.faint : C.text}>{f(before)}</Txt>{changed && <><Icon name="chevron-right" size={15} color={C.faint} /><Txt color={warn || after < 0 ? C.red : C.text}>{f(after)}</Txt></>}{!changed && <Txt v="sm" color={C.faint}>sem mudança</Txt>}</Row>
    </View>
  );
}
function Impact({ e, p }: { e: Evaluation; p: SimParams }) {
  const money = useMoney();
  const { data, today } = useApp();
  const r = e.purchase;
  const b = e.before.available, a = e.after.available;
  const credit = p.method === 'credit';
  const diff = r.total - r.cashTotal;
  return (
    <View style={{ gap: 22 }} testID="impacto">
      <Section title="Antes e depois"><Card style={{ paddingVertical: 8 }}>
        <BeforeAfter label="Saldo bancário hoje" before={e.before.bank} after={e.after.bank} />
        <BeforeAfter label={b.lastDay ? `Livre até ${formatShort(b.lastDay)}` : 'Dinheiro livre'} before={b.available} after={a.available} />
        <BeforeAfter label="Por dia" before={b.perDay} after={a.perDay} />
        {e.envelope && <BeforeAfter label={`Verba de ${e.envelope.name}`} before={e.before.envelopeRemaining} after={e.after.envelopeRemaining} />}
        {credit && <BeforeAfter label={`Limite do ${r.card?.name ?? 'cartão'}`} before={e.before.cardLimit} after={e.after.cardLimit} />}
        <BeforeAfter label="Reserva de emergência nas contas" before={e.emergencyBefore} after={e.emergencyAfter} />
      </Card></Section>
      <Section title="Custo"><Card style={{ paddingVertical: 8 }}>
        <Item title="Total pago" right={<Money c={r.total} />} />
        {credit && <><Item title="Juros" right={<Money c={r.interest} />} sub={r.estimate ? 'Estimativa pelo sistema Price' : undefined} /><Item title="Tarifas" right={<Money c={r.fees} />} />{r.downPayment > 0 && <Item title="Entrada hoje" right={<Money c={r.downPayment} />} />}<Item title={diff >= 0 ? 'Mais caro que no Pix' : 'Mais barato que no Pix'} right={<Money c={Math.abs(diff)} color={diff > 0 ? C.orange : C.text} />} /></>}
        {e.incomeDays !== null && <Item title="Dias de renda" sub="Renda líquida mensal dividida por 30" right={e.incomeDays.toFixed(1).replace('.', ',')} />}
      </Card></Section>
      {credit && r.installments.length > 0 && (
        <Section title="Parcelas"><Card style={{ paddingVertical: 8 }} testID="parcelas-lista">
          <Item title="Primeira fatura" sub={`Fecha em ${formatDate(r.installments[0].closing)}`} right={formatDate(r.installments[0].due)} />
          {r.installments.length > 1 && <Item title="Última fatura" right={formatDate(r.installments.at(-1)!.due)} />}
          {r.installments.slice(0, 12).map((i) => <Item key={i.number} title={`${i.number} de ${r.installments.length}`} sub={formatDate(i.due)} right={<Money c={i.amount} />} />)}
          {r.installments.length > 12 && <Txt v="sm" color={C.faint}>{`E mais ${r.installments.length - 12} parcelas.`}</Txt>}
        </Card></Section>
      )}
      {!!data.settings.expectedSalary && (
        <Section title="Renda comprometida"><Card style={{ gap: 14 }}>
          {e.commitments.slice(0, 12).map((c) => <View key={c.month} style={{ gap: 6 }} accessible accessibilityLabel={`${monthLabel(c.month)}: ${formatPct(c.after.pct ?? 0)} da renda`}><Row style={{ justifyContent: 'space-between' }}><Txt v="sm" color={C.muted}>{monthShort(c.month)}</Txt><Txt v="sm">{`${formatPct(c.before.pct ?? 0)} para ${formatPct(c.after.pct ?? 0)} · ${money(c.after.total)}`}</Txt></Row><View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden', flexDirection: 'row' }}><View style={{ width: `${Math.min(100, (c.before.pct ?? 0) * 100)}%`, backgroundColor: C.blue }} /><View style={{ width: `${Math.max(0, Math.min(100 - (c.before.pct ?? 0) * 100, ((c.after.pct ?? 0) - (c.before.pct ?? 0)) * 100))}%`, backgroundColor: C.orange }} /></View></View>)}
          <Txt v="xs" color={C.faint}>Projeção com a renda esperada. Laranja é o efeito desta compra.</Txt>
        </Card></Section>
      )}
      {e.adjustments.length > 0 && <Section title="O que precisaria mudar"><Card style={{ paddingVertical: 8 }}>{e.adjustments.map((x, i) => <Item key={i} icon={x.kind === 'category' ? 'tag' : 'shield'} color={C.yellow} title={x.name} sub={x.date && x.date > today ? `Em ${formatDate(x.date)}` : undefined} right={<Money c={x.amount} />} />)}</Card></Section>}
    </View>
  );
}
function Compare({ p, onUse, set }: { p: SimParams; onUse: (x: SimParams) => void; set: (x: Partial<SimParams>) => void }) {
  const { data, today } = useApp();
  const money = useMoney();
  const [n, setN] = useState<number | null>(3);
  const [amt, setAmt] = useState(0);
  const { options, best } = useMemo(() => compareOptions(data, today, p), [data, today, p]);
  const alt = useMemo(() => (best ? null : { max: maxCashToday(data, today, p), date: firstViableDate(data, today, { ...p, amount: p.amount || resolvePurchase(p, data).total }) }), [best, data, today, p]);
  return (
    <Section title="Formas de pagamento">
      {options.map((o) => {
        const ui = STATUS_UI[o.evaluation.status];
        const on = best?.key === o.key;
        return (
          <Card key={o.key} testID={`opcao-${o.key}`} onPress={() => onUse(o.params)} label={`${o.label}, ${formatBRL(o.evaluation.purchase.total)}, ${STATUS_LABEL[o.evaluation.status]}${on ? ', menor custo' : ''}`} style={{ gap: 10, borderWidth: 1.5, borderColor: on ? C.green : 'transparent' }}>
            <Row style={{ justifyContent: 'space-between' }}><Txt>{o.label}</Txt><Money c={o.evaluation.purchase.total} /></Row>
            <Row gap={8} style={{ flexWrap: 'wrap' }}><Tag text={STATUS_LABEL[o.evaluation.status]} color={ui.color} icon={ui.icon} />{on && <Tag text="Menor custo que cabe" color={C.green} icon="star" />}{o.evaluation.purchase.interest > 0 && <Tag text={`Juros ${money(o.evaluation.purchase.interest)}`} color={C.orange} />}</Row>
          </Card>
        );
      })}
      {alt && (
        <Card style={{ gap: 6 }} testID="alternativa">
          {alt.max !== null && <Item title="Máximo à vista hoje" right={<Money c={alt.max} testID="maximo" />} />}
          <Item title="Primeira data viável no Pix" right={alt.date ? formatDate(alt.date) : 'Não em 12 meses'} />
          <Txt v="xs" color={C.faint}>Hipótese: salários na data prevista, contas cadastradas e nenhum outro gasto novo.</Txt>
        </Card>
      )}
      <Card style={{ gap: 14 }}>
        <Txt v="sm" color={C.muted}>Oferta da loja</Txt>
        <Row style={{ alignItems: 'flex-start' }}><View style={{ width: 96 }}><NumberInput testID="oferta-n" label="Parcelas" min={1} max={120} value={n} onChange={setN} /></View><View style={{ flex: 1 }}><MoneyInput testID="oferta-valor" label="Valor da parcela" value={amt} onChange={setAmt} /></View></Row>
        <Button small kind="soft" testID="oferta-add" title="Adicionar oferta" disabled={!n || !amt} onPress={() => { set({ offers: [...p.offers, { installments: n!, installmentAmount: amt }] }); setAmt(0); }} />
        {p.offers.map((o, i) => <Row key={i}><Txt v="sm" style={{ flex: 1 }}>{`${o.installments}x de ${formatBRL(o.installmentAmount)}`}</Txt><IconBtn bg="transparent" icon="trash" color={C.muted} label="Remover oferta" onPress={() => set({ offers: p.offers.filter((_, j) => j !== i) })} /></Row>)}
      </Card>
    </Section>
  );
}
function ResultStage({ p, set, savedId, setSavedId, onEdit, onLeave }: { p: SimParams; set: (x: Partial<SimParams>) => void; savedId: string | null; setSavedId: (s: string | null) => void; onEdit: () => void; onLeave: () => void }) {
  const { data, today } = useApp();
  const nav = useRouter();
  const mask = useMask();
  const e = useMemo(() => evaluatePurchase(data, today, p), [data, today, p]);
  const [impact, setImpact] = useState(false);
  const [compare, setCompare] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const { busy, run } = useAction();
  const ui = STATUS_UI[e.status];
  const r = e.purchase, credit = p.method === 'credit';
  const save = () => run(async () => {
    const now = new Date().toISOString();
    const name = p.product.trim() || `Compra de ${formatBRL(r.total)}`;
    if (savedId && data.simulations.some((s) => s.id === savedId)) await commit([update('simulations', savedId, { name, params: p, updatedAt: now })]);
    else { const id = newId(); await commit([insert('simulations', { id, name, params: p, createdAt: now, updatedAt: now })]); setSavedId(id); }
  }, 'Simulação salva em Planejamento.');
  const register = () => run(async () => {
    try {
      await commit([...purchaseOps(data, p, today, newId, review!), ...(savedId ? [remove('simulations', savedId)] : [])]);
    } catch (x) { if (!(x instanceof DuplicateOperation)) throw x; }
    setReview(null);
    nav.dismissTo('/');
  }, 'Compra registrada.');
  const canRegister = credit ? !!r.card : !!p.accountId;
  const discard = async () => { if (!savedId || await confirm('Descartar simulação?', 'A hipótese salva será apagada. Seu orçamento não muda.', 'Descartar', true)) { if (savedId) await run(() => commit([remove('simulations', savedId)])); onLeave(); } };
  return (
    <Screen title="Resultado" onBack={onEdit} testID="resultado" footer={<>
      <Button testID="registrar" title="Registrar compra" icon="check" onPress={() => (canRegister ? setReview(newId()) : toast(credit ? 'Cadastre um cartão primeiro.' : 'Cadastre uma conta primeiro.', true))} />
      <Row gap={8}><Button testID="alterar" small kind="soft" style={{ flex: 1 }} title="Alterar" icon="edit" onPress={onEdit} /><Button testID="salvar" small kind="soft" style={{ flex: 1 }} title="Salvar" icon="bookmark" busy={busy} onPress={save} /><Button testID="descartar" small kind="ghost" style={{ flex: 1 }} title="Descartar" onPress={discard} /></Row>
    </>}>
      <View style={{ backgroundColor: tint(ui.color, 0.13), borderRadius: 28, padding: 24, gap: 14 }} accessibilityLiveRegion="polite">
        <Row gap={10}><Icon name={ui.icon} color={ui.color} size={28} stroke={2.2} /><Txt v="h1" color={ui.color} testID="veredito" style={{ flex: 1 }}>{e.title}</Txt></Row>
        <Txt testID="motivo" style={{ fontSize: 17, lineHeight: 24 }}>{mask(e.reason)}</Txt>
        {e.key && <View><Txt v="sm" color={C.muted}>{e.key.label}</Txt><Txt v="hero" fit lines={1} testID="valor-chave">{mask(e.key.value)}</Txt></View>}
        <Txt v="sm" color={C.muted}>{mask(`${p.product ? `${p.product} · ` : ''}${formatBRL(r.total)} · ${credit ? `${r.installments.length}x no crédito` : METHODS.find((m) => m.id === p.method)!.label}`)}</Txt>
      </View>
      {e.missing.filter((m) => e.status === 'insufficient').map((m) => <Note key={m.field} icon="circle-help" tone={C.gray} action={m.action} onAction={() => (m.field === 'amount' ? onEdit() : nav.push(GO[m.field] as '/renda'))}>{`Falta ${m.label}.`}</Note>)}
      {e.adjustments.slice(1).map((x, i) => <Note key={i} icon="alert-triangle" tone={C.yellow}>{mask(x.text)}</Note>)}
      {e.futureIncomeDates.length > 0 && <Note icon="calendar" tone={C.blue}>{`Projeção: depende de ${e.futureIncomeDates.length === 1 ? `renda prevista para ${formatDate(e.futureIncomeDates[0])}` : `${e.futureIncomeDates.length} recebimentos futuros, o primeiro em ${formatDate(e.futureIncomeDates[0])}`}.`}</Note>}
      {e.warnings.map((w) => <Note key={w}>{mask(w)}</Note>)}
      {r.onClosingDay && <Note icon="calendar" tone={C.orange}>{`Hoje é o fechamento do ${r.card!.name}. Confira a primeira fatura abaixo.`}</Note>}
      {credit && r.card && <Select label="Primeira fatura" testID="primeira-fatura" value={r.installments[0].ref} options={nextRefs(p.date, 4, r.card).map((x) => ({ id: x.ref, label: `Vence em ${formatDate(x.due)}`, sub: x.ref === invoiceRefFor(r.card!, p.date) ? 'Previsão pelo fechamento' : undefined }))} onChange={(ref) => set({ firstInvoiceRef: ref })} />}
      {e.reduceAlternative && (
        <Card style={{ gap: 6 }}><Txt v="sm" color={C.muted}>Alternativa</Txt><Txt>{mask(`Reduzir ${formatBRL(e.reduceAlternative.amount)} de ${e.reduceAlternative.from} viabiliza a compra.`)}</Txt>{e.reduceAlternative.goals.map((g) => <Txt key={g.goal.id} v="sm" color={C.yellow}>{`${g.goal.name} atrasaria cerca de ${g.months} ${g.months === 1 ? 'mês' : 'meses'}.`}</Txt>)}<Txt v="xs" color={C.faint}>Nada é movido automaticamente.</Txt></Card>
      )}
      <Row gap={8}><Button testID="ver-impacto" small kind="soft" style={{ flex: 1 }} icon={impact ? 'chevron-up' : 'chevron-down'} title={impact ? 'Ocultar impacto' : 'Ver impacto'} onPress={() => setImpact(!impact)} /><Button testID="comparar" small kind="soft" style={{ flex: 1 }} icon="transfer" title={compare ? 'Fechar' : 'Comparar'} onPress={() => setCompare(!compare)} /></Row>
      {compare && <Compare p={p} set={set} onUse={(x) => { set({ ...x, offers: p.offers }); setCompare(false); toast('Condição aplicada à simulação.'); }} />}
      {impact && <Impact e={e} p={p} />}
      <Sheet open={!!review} onClose={() => setReview(null)} title="Revisar compra" testID="revisao">
        <Input label="Descrição" testID="revisao-produto" value={p.product} placeholder="Compra" onChangeText={(product) => set({ product })} />
        <Select label="Categoria" none="Sem categoria" value={p.categoryId} options={categoryOptions(data)} onChange={(categoryId) => set({ categoryId })} />
        <Item title="Total" right={<Money c={r.total} />} />
        <Item title="Data" right={formatDate(p.date)} />
        <Item title={credit ? 'Cartão' : 'Conta'} right={(credit ? r.card?.name : data.accounts.find((a) => a.id === p.accountId)?.name) ?? ''} rightSub={credit ? `${r.installments.length}x, primeira em ${formatDate(r.installments[0]?.due ?? today)}` : undefined} />
        {!credit && p.date > today && <Note>Com data futura, a compra fica como prevista até você confirmar o pagamento.</Note>}
        <Txt v="sm" color={C.muted}>O Aura apenas anota a compra. Nenhum pagamento é feito.</Txt>
        <Button testID="confirmar-compra" title="Confirmar registro" busy={busy} onPress={register} />
      </Sheet>
    </Screen>
  );
}
