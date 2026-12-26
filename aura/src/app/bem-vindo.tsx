import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardOpeningOps, savePlanOps } from '@/data/actions';
import { insert, setSettings, type Op } from '@/data/db';
import { MODEL_PLAN, PALETTE } from '@/data/seed';
import { invoiceRefFor } from '@/domain/cards';
import { addMonthsRef, dayInMonth, monthOf } from '@/domain/dates';
import { distribute, type PlanLine } from '@/domain/distribution';
import { formatBRL } from '@/domain/money';
import type { Account, Card as CardT, Goal, Recurrence } from '@/domain/types';
import { commit, enterDemo, newId, useApp } from '@/state/store';
import { DistributionEditor, draftLines, type Draft } from '@/ui/DistributionEditor';
import { Glow } from '@/ui/gradient';
import { Button, Card, IconBtn, Input, Item, KeyboardFit, MoneyInput, NumberInput, Row, Select, Toggle, Txt, useAction, useCalm } from '@/ui/kit';
import { C } from '@/ui/theme';

const STEPS = ['inicio', 'nome', 'renda', 'outras', 'contas', 'cartoes', 'fixas', 'metas', 'plano'] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, [string, string]> = {
  inicio: ['Seu dinheiro, claro em segundos', 'Tudo fica neste aparelho.'], nome: ['Como quer ser chamado?', ''], renda: ['Quanto você recebe?', 'Valor líquido, já com descontos.'], outras: ['Tem outra renda?', 'Aulas, aluguel, pensão.'],
  contas: ['Quanto tem hoje em cada conta?', ''], cartoes: ['Usa cartão de crédito?', ''], fixas: ['O que vence todo mês?', 'Aluguel, internet, assinaturas.'], metas: ['Está juntando para algo?', ''], plano: ['Como dividir a renda?', 'Você confere a divisão a cada recebimento.'],
};
export default function Welcome() {
  const { data, today } = useApp();
  const nav = useRouter();
  const ins = useSafeAreaInsets();
  const calm = useCalm();
  const { busy, run } = useAction();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const [name, setName] = useState('');
  const [salary, setSalary] = useState(0);
  const [payday, setPayday] = useState<number | null>(null);
  const [incomes, setIncomes] = useState<Recurrence[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cards, setCards] = useState<{ c: CardT; opening: number }[]>([]);
  const [bills, setBills] = useState<Recurrence[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  // Formulário curto reaproveitado pelas listas.
  const [n, setN] = useState(''), [v, setV] = useState(0), [d, setD] = useState<number | null>(null), [d2, setD2] = useState<number | null>(null), [v2, setV2] = useState(0), [daily, setDaily] = useState(true), [via, setVia] = useState<string | null>(null);
  const clear = () => { setN(''); setV(0); setD(null); setD2(null); setV2(0); setDaily(true); setVia(null); };
  const nextOn = (day: number) => { const h = dayInMonth(monthOf(today), day); return h >= today ? h : dayInMonth(addMonthsRef(monthOf(today), 1), day); };
  const rec = (kind: 'income' | 'expense'): Recurrence => ({ id: newId(), kind, name: n.trim(), amount: v, frequency: 'monthly', startDate: nextOn(d!), endDate: null, anchorDay: d!, categoryId: kind === 'expense' ? 'cat-bills' : null, accountId: null, cardId: via, subscription: !!via, reminder: true, incomeType: 'extra', notes: '', archived: false });
  const add = () => {
    if (step === 'outras') setIncomes([...incomes, rec('income')]);
    if (step === 'fixas') setBills([...bills, rec('expense')]);
    if (step === 'contas') setAccounts([...accounts, { id: newId(), name: n.trim(), institution: '', type: 'checking', color: PALETTE[accounts.length % PALETTE.length], initialBalance: v, openingDate: today, dailyUse: daily, archived: false, sort: accounts.length }]);
    if (step === 'cartoes') setCards([...cards, { c: { id: newId(), name: n.trim(), institution: '', color: PALETTE[(cards.length + 7) % PALETTE.length], limitTotal: v, closingDay: d!, dueDay: d2!, payAccountId: null, closingDayGoesNext: true, archived: false, sort: cards.length }, opening: v2 }]);
    if (step === 'metas') setGoals([...goals, { id: newId(), name: n.trim(), icon: 'target', color: PALETTE[(goals.length + 1) % PALETTE.length], target: v, deadline: null, monthlyContribution: v2, protected: true, assetId: null, archived: false, sort: goals.length, createdAt: today }]);
    clear();
  };
  const canAdd = !!n.trim() && (step === 'contas' || (step === 'metas' && v > 0) || (step === 'cartoes' ? v > 0 && !!d && !!d2 : (step === 'outras' || step === 'fixas') && v > 0 && !!d));
  const typing = !!n.trim() || v > 0;
  const lines = draftLines(data, 'salary', draft);
  const r = distribute(salary, lines);
  const finish = () => run(async () => {
    const def = accounts.find((a) => a.dailyUse)?.id ?? null;
    const start = payday ? monthOf(nextOn(payday)) : null;
    const ops: Op[] = [
      ...accounts.map((a) => insert('accounts', a)), ...cards.map(({ c }) => insert('cards', { ...c, payAccountId: def })), ...cards.filter((c) => c.opening > 0).flatMap(({ c, opening }) => cardOpeningOps(c.id, invoiceRefFor(c, today), opening, today, newId)),
      ...[...incomes, ...bills].map((x) => insert('recurrences', { ...x, accountId: x.cardId ? null : def })), ...goals.map((g) => insert('goals', g)),
      ...(r.excess === 0 && lines.some((l) => l.value) ? savePlanOps(data, 'salary', lines.filter((l) => l.value), newId) : []),
      setSettings({ name: name.trim(), expectedSalary: salary || null, payday, salaryStartRef: start, defaultAccountId: def, onboardingDone: true }),
    ];
    await commit(ops);
    nav.replace('/');
  });
  const next = () => { if (canAdd) add(); else clear(); if (i === STEPS.length - 1) finish(); else setI(i + 1); };
  const list = (rows: { id: string; t: string; s?: string; c: number }[], del: (id: string) => void) => rows.length > 0 && <Card style={{ paddingVertical: 8 }}>{rows.map((x) => <Row key={x.id}><View style={{ flex: 1 }}><Item title={x.t} sub={x.s} right={formatBRL(x.c)} /></View><IconBtn bg="transparent" color={C.muted} icon="trash" label={`Remover ${x.t}`} onPress={() => del(x.id)} /></Row>)}</Card>;
  const filled = { inicio: true, nome: !!name.trim(), renda: !!(salary || payday), outras: incomes.length > 0 || canAdd, contas: accounts.length > 0 || canAdd, cartoes: cards.length > 0 || canAdd, fixas: bills.length > 0 || canAdd, metas: goals.length > 0 || canAdd, plano: true }[step];
  return (
    <KeyboardFit style={{ backgroundColor: C.bg }}>
      <Glow calm={calm} height={step === 'inicio' ? 560 : 300} />
      <Row style={{ paddingTop: ins.top + 12, paddingHorizontal: 20, minHeight: 60 }}>
        {i > 0 && <IconBtn bg="#FFFFFF1F" icon="arrow-left" label="Voltar" onPress={() => { clear(); setI(i - 1); }} />}
        {i > 0 && <Row gap={5} style={{ flex: 1 }}>{STEPS.slice(1).map((s, k) => <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: k < i ? C.text : '#FFFFFF33' }} />)}</Row>}
      </Row>
      <ScrollView testID="boas-vindas" key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, flexGrow: 1, justifyContent: step === 'inicio' ? 'flex-end' : 'flex-start' }}>
        <Animated.View entering={calm ? undefined : FadeInRight.duration(240)} style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>{step === 'inicio' && <Txt v="h2" color="#E4E4E7">Aura</Txt>}<Txt v="h1" accessibilityRole="header" style={step === 'inicio' && { fontSize: 38, lineHeight: 44 }}>{TITLE[step][0]}</Txt>{!!TITLE[step][1] && <Txt color="#D4D4D8">{TITLE[step][1]}</Txt>}</View>
          {step === 'nome' && <Input label="Seu nome" testID="bv-nome" autoFocus value={name} onChangeText={setName} />}
          {step === 'renda' && <><MoneyInput testID="bv-renda" label="Salário líquido" value={salary} onChange={setSalary} /><NumberInput testID="bv-dia" label="Cai no dia" suffix="1 a 31" min={1} max={31} value={payday} onChange={setPayday} /></>}
          {step === 'outras' && list(incomes.map((x) => ({ id: x.id, t: x.name, s: `Dia ${x.anchorDay}`, c: x.amount })), (id) => setIncomes(incomes.filter((x) => x.id !== id)))}
          {step === 'contas' && list(accounts.map((x) => ({ id: x.id, t: x.name, s: x.dailyUse ? 'Uso diário' : 'Fora do disponível', c: x.initialBalance })), (id) => setAccounts(accounts.filter((x) => x.id !== id)))}
          {step === 'cartoes' && list(cards.map(({ c }) => ({ id: c.id, t: c.name, s: `Fecha dia ${c.closingDay}, vence dia ${c.dueDay}`, c: c.limitTotal })), (id) => { setCards(cards.filter((x) => x.c.id !== id)); setBills(bills.map((b) => (b.cardId === id ? { ...b, cardId: null, subscription: false } : b))); })}
          {step === 'fixas' && list(bills.map((x) => ({ id: x.id, t: x.name, s: `Dia ${x.anchorDay}`, c: x.amount })), (id) => setBills(bills.filter((x) => x.id !== id)))}
          {step === 'metas' && list(goals.map((x) => ({ id: x.id, t: x.name, s: x.monthlyContribution ? `${formatBRL(x.monthlyContribution)} por mês` : undefined, c: x.target })), (id) => setGoals(goals.filter((x) => x.id !== id)))}
          {['outras', 'contas', 'cartoes', 'fixas', 'metas'].includes(step) && (
            <View style={{ gap: 14 }}>
              <Input testID="bv-item-nome" label="Nome" value={n} onChangeText={setN} placeholder={{ outras: 'Ex.: Aulas', contas: 'Ex.: Conta principal', cartoes: 'Ex.: Cartão do banco', fixas: 'Ex.: Internet', metas: 'Ex.: Viagem' }[step as 'outras']} />
              <MoneyInput testID="bv-item-valor" label={{ outras: 'Valor por mês', contas: 'Saldo de hoje', cartoes: 'Limite total', fixas: 'Valor', metas: 'Quanto quer juntar' }[step as 'outras']} value={v} onChange={setV} />
              {(step === 'outras' || step === 'fixas') && <NumberInput testID="bv-item-dia" label={step === 'outras' ? 'Dia do recebimento' : 'Dia do vencimento'} suffix="1 a 31" min={1} max={31} value={d} onChange={setD} />}
              {step === 'fixas' && cards.length > 0 && <Select label="Pago com" none="Conta" value={via} options={cards.map(({ c }) => ({ id: c.id, label: c.name, icon: 'card', color: c.color }))} onChange={setVia} />}
              {step === 'contas' && <Toggle label="Uso diário" sub="Entra no disponível para gastar" value={daily} onChange={setDaily} />}
              {step === 'cartoes' && <><Row style={{ alignItems: 'flex-start' }}><View style={{ flex: 1 }}><NumberInput testID="bv-fecha" label="Fecha no dia" min={1} max={31} value={d} onChange={setD} /></View><View style={{ flex: 1 }}><NumberInput testID="bv-vence" label="Vence no dia" min={1} max={31} value={d2} onChange={setD2} /></View></Row><MoneyInput label="Fatura atual em aberto (opcional)" value={v2} onChange={setV2} /></>}
              {step === 'metas' && <MoneyInput label="Quanto pretende guardar por mês" value={v2} onChange={setV2} />}
              {typing && <Button testID="bv-adicionar" small kind="soft" icon="plus" title="Adicionar e continuar aqui" disabled={!canAdd} onPress={add} />}
            </View>
          )}
          {step === 'plano' && (salary > 0 ? <><Button testID="bv-modelo" kind="soft" small title="Usar modelo 40/20/10/15/10/5" onPress={() => setDraft(Object.fromEntries(MODEL_PLAN.map((m) => [m.envelopeId, m])))} /><DistributionEditor income={salary} lines={lines} onChange={(l: PlanLine) => setDraft((x) => ({ ...x, [l.envelopeId]: l }))} /></> : <Txt color={C.muted}>Sem a renda informada, monte o plano depois em Planejamento.</Txt>)}
        </Animated.View>
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: ins.bottom + 18, gap: 10 }}>
        <Button testID="bv-continuar" kind={step === 'inicio' ? 'glow' : 'primary'} busy={busy} disabled={typing && !canAdd && ['outras', 'contas', 'cartoes', 'fixas', 'metas'].includes(step) || (step === 'plano' && r.excess > 0)} title={step === 'inicio' ? 'Começar' : i === STEPS.length - 1 ? 'Concluir' : filled ? 'Continuar' : 'Pular'} onPress={next} />
        {step === 'inicio' && <Button testID="bv-demo" kind="ghost" title="Ver demonstração" busy={busy} onPress={() => run(async () => { await enterDemo(); nav.replace('/'); })} />}
      </View>
    </KeyboardFit>
  );
}
