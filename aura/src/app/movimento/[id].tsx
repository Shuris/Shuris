import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { refundable, refundOps } from '@/data/actions';
import { DuplicateOperation, remove } from '@/data/db';
import { invoiceDates, invoiceRefFor } from '@/domain/cards';
import { addMonthsRef, formatDate } from '@/domain/dates';
import { METHOD_LABEL, TX_LABEL, INCOME_LABEL } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Badge, Button, Card, Chips, confirm, Empty, Item, Money, MoneyInput, Row, Screen, Section, Select, Sheet, Txt, useAction } from '@/ui/kit';
import { accountOptions, Tag, txView } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function Movement() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const t = data.transactions.find((x) => x.id === id);
  const card = data.cards.find((c) => c.id === t?.cardId);
  const [refund, setRefund] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);
  const [to, setTo] = useState<'card' | 'account'>(card ? 'card' : 'account');
  const [account, setAccount] = useState<string | null>(t?.accountId ?? data.settings.defaultAccountId);
  const [ref, setRef] = useState<string | null>(card ? invoiceRefFor(card, today) : null);
  const { busy, run } = useAction();
  if (!t) return <Screen title="Lançamento"><Empty icon="receipt" title="Este lançamento não existe mais." /></Screen>;
  const v = txView(data, t);
  const inst = data.installments.filter((i) => i.transactionId === t.id);
  const dist = data.distributions.find((d) => d.transactionId === t.id);
  const left = t.type === 'expense' ? refundable(data, t) : 0;
  const back = data.transactions.find((x) => x.id === t.refundOf);
  const del = async () => {
    const extra = inst.length > 1 ? ` As ${inst.length} parcelas também saem das faturas.` : dist ? ' As reservas criadas por ele também são desfeitas.' : t.type === 'invoice_payment' ? ' A fatura volta a ficar em aberto.' : '';
    if (await confirm('Excluir lançamento?', `"${v.title}" será apagado.${extra}`, 'Excluir', true)) await run(async () => { nav.back(); await commit([remove('transactions', t.id)]); }, 'Lançamento excluído.');
  };
  const doRefund = () => run(async () => {
    try { await commit(refundOps(t, { amount, date: today, accountId: account, invoiceRef: to === 'card' ? ref : null, opKey: refund! }, newId)); } catch (e) { if (!(e instanceof DuplicateOperation)) throw e; }
    setRefund(null);
  }, 'Reembolso registrado.');
  return (
    <Screen title={TX_LABEL[t.type]} testID="movimento">
      <View style={{ alignItems: 'center', gap: 10 }}><Badge icon={v.icon} color={v.color} size={64} /><Txt v="h2" center>{v.title}</Txt><Money v="hero" fit c={v.neutral ? t.amount : v.signed} sign={!v.neutral} />{!t.settled && <Tag text="Prevista" color={C.yellow} icon="clock" />}</View>
      <Card style={{ paddingVertical: 8 }}>
        <Item title="Data" right={formatDate(t.date)} />
        {t.cashDate && t.cashDate !== t.date && <Item title="Saída da conta" right={formatDate(t.cashDate)} />}
        {(t.type === 'expense' || t.type === 'refund') && <Item title="Categoria" right={v.cat} />}
        {t.type === 'expense' && <Item title="Pagamento" right={METHOD_LABEL[t.method]} rightSub={t.installments > 1 ? `${t.installments}x` : undefined} />}
        {t.incomeType && <Item title="Tipo" right={INCOME_LABEL[t.incomeType]} />}
        {!!v.where && <Item title={card ? 'Cartão' : 'Conta'} right={v.where} />}
        {t.toAccountId && <Item title="Destino" right={data.accounts.find((a) => a.id === t.toAccountId)?.name} />}
        {t.assetId && <Item title="Ativo" right={data.assets.find((a) => a.id === t.assetId)?.name} onPress={() => nav.push({ pathname: '/ativo/[id]', params: { id: t.assetId! } })} />}
        {t.downPayment > 0 && <Item title="Entrada" right={<Money c={t.downPayment} />} />}
        {t.interest > 0 && <Item title="Juros" right={<Money c={t.interest} />} />}
        {t.fees > 0 && <Item title="Tarifas" right={<Money c={t.fees} />} />}
        {back && <Item title="Compra original" right={back.description} onPress={() => nav.push({ pathname: '/movimento/[id]', params: { id: back.id } })} />}
        {t.type === 'expense' && left < t.amount && <Item title="Reembolsado" right={<Money c={t.amount - left} color={C.green} />} />}
        {!!t.notes && <Item title="Observações" sub={t.notes} />}
      </Card>
      {inst.length > 1 && card && <Section title="Parcelas"><Card style={{ paddingVertical: 8 }}>{inst.map((i) => <Item key={i.id} title={`${i.number} de ${i.total}`} sub={i.settledOutside ? 'Paga antes do app' : `Vence em ${formatDate(invoiceDates(card, i.invoiceRef).due)}`} right={<Money c={i.amount} />} />)}</Card></Section>}
      {dist && <Section title="Distribuição aplicada"><Card style={{ paddingVertical: 8 }}>{data.distributionItems.filter((i) => i.distributionId === dist.id).map((i) => <Item key={i.id} title={i.envelopeName} sub={i.mode === 'fixed' ? 'Valor fixo' : `${(i.value / 100).toString().replace('.', ',')}%`} right={<Money c={i.amount} />} />)}{dist.leftover > 0 && <Item title="Sem destino" right={<Money c={dist.leftover} />} />}</Card></Section>}
      <View style={{ gap: 10 }}>
        {!t.settled && <Button title="Confirmar pagamento" icon="check" onPress={() => nav.push({ pathname: '/pagar', params: { id: `tx:${t.id}` } })} />}
        {t.type !== 'card_opening' && <Row gap={10}><Button testID="editar" small kind="soft" style={{ flex: 1 }} icon="edit" title="Editar" onPress={() => nav.push(t.type === 'income' ? { pathname: '/receber', params: { id: t.id } } : { pathname: '/lancar', params: { id: t.id } })} />{!['invoice_payment', 'refund', 'income'].includes(t.type) && <Button testID="duplicar" small kind="soft" style={{ flex: 1 }} icon="copy" title="Duplicar" onPress={() => nav.push({ pathname: '/lancar', params: { copiar: t.id } })} />}</Row>}
        {t.type === 'expense' && t.settled && left > 0 && <Button testID="reembolso" small kind="soft" icon="undo" title="Registrar reembolso" onPress={() => { setAmount(left); setRefund(newId()); }} />}
        <Button testID="excluir" small kind="danger" icon="trash" title="Excluir" busy={busy} onPress={del} />
      </View>
      <Sheet open={!!refund} onClose={() => setRefund(null)} title="Reembolso">
        <MoneyInput label="Valor devolvido" value={amount} onChange={setAmount} error={amount > left ? 'Passa do valor da compra.' : null} />
        {card && <Chips options={[{ id: 'card', label: 'Crédito na fatura' }, { id: 'account', label: 'Volta para a conta' }]} value={to} onChange={setTo} />}
        {to === 'card' && card ? <Select label="Fatura" value={ref} options={[0, 1, 2].map((k) => addMonthsRef(invoiceRefFor(card, today), k)).map((x) => ({ id: x, label: `Vence em ${formatDate(invoiceDates(card, x).due)}` }))} onChange={setRef} /> : <Select label="Conta" value={account} options={accountOptions(data)} onChange={setAccount} />}
        <Button testID="confirmar-reembolso" title="Confirmar reembolso" busy={busy} disabled={!amount || amount > left || (to === 'account' && !account)} onPress={doRefund} />
      </Sheet>
    </Screen>
  );
}
