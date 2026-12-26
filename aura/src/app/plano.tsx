import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { savePlanOps } from '@/data/actions';
import { update } from '@/data/db';
import { MODEL_PLAN } from '@/data/seed';
import { distribute, fitToIncome } from '@/domain/distribution';
import { INCOME_LABEL, type IncomeType } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { DistributionEditor, draftLines, type Draft } from '@/ui/DistributionEditor';
import { Button, Chips, MoneyInput, Note, Screen, Txt, useAction } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Plan() {
  const { data } = useApp();
  const nav = useRouter();
  const [type, setType] = useState<IncomeType>('salary');
  const [draft, setDraft] = useState<Draft>({});
  const [income, setIncome] = useState(data.settings.expectedSalary ?? 0);
  const { busy, run } = useAction();
  const lines = draftLines(data, type, draft);
  const r = distribute(income, lines);
  const own = data.planItems.some((p) => p.incomeType === type);
  const model = MODEL_PLAN.filter((m) => data.envelopes.some((e) => e.id === m.envelopeId && !e.archived));
  const move = (id: string, dir: -1 | 1) => {
    const ids = data.envelopes.filter((e) => !e.archived).map((e) => e.id);
    const i = ids.indexOf(id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run(() => commit(ids.map((x, sort) => update('envelopes', x, { sort }))));
  };
  return (
    <Screen title="Plano da renda" testID="plano" footer={<Button testID="salvar-plano" title="Salvar plano" busy={busy} disabled={r.percentTotal > 10000 || (income > 0 && r.excess > 0)} onPress={() => run(async () => { await commit(savePlanOps(data, type, lines.filter((l) => l.value > 0), newId)); setDraft({}); nav.back(); }, 'Plano salvo. Recebimentos anteriores não mudam.')} />}>
      <Chips<IncomeType> options={(Object.keys(INCOME_LABEL) as IncomeType[]).map((id) => ({ id, label: INCOME_LABEL[id] }))} value={type} onChange={(t) => { setType(t); setDraft({}); }} />
      {type !== 'salary' && !own && <Note>{`Sem regra própria. ${INCOME_LABEL[type]} segue os percentuais do salário até você salvar outra.`}</Note>}
      <MoneyInput testID="renda-plano" label={type === 'salary' ? 'Renda usada na prévia' : 'Valor de exemplo'} value={income} onChange={setIncome} />
      <DistributionEditor income={income} lines={lines} onChange={(l) => setDraft((d) => ({ ...d, [l.envelopeId]: l }))} onEdit={(id) => nav.push({ pathname: '/verba/[id]', params: { id, editar: '1' } })} onMove={move} />
      {r.excess > 0 && <Button kind="soft" title="Ajustar pela prioridade" onPress={() => setDraft(Object.fromEntries(fitToIncome(income, lines, data.envelopes).map((l) => [l.envelopeId, l])))} />}
      <Button kind="soft" icon="plus" title="Nova verba" testID="nova-verba" onPress={() => nav.push('/verba/nova')} />
      {model.length === MODEL_PLAN.length && <Button kind="ghost" testID="usar-modelo" title="Usar modelo 40/20/10/15/10/5" onPress={() => setDraft({ ...Object.fromEntries(lines.map((l) => [l.envelopeId, { ...l, mode: 'percent' as const, value: 0 }])), ...Object.fromEntries(model.map((m) => [m.envelopeId, m])) })} />}
      <Txt v="sm" color={C.muted} center>Toque no nome para editar ícone, cor, prioridade e proteção.</Txt>
    </Screen>
  );
}
