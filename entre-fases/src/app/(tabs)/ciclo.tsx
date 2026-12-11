import { router } from 'expo-router';
import { CircleAlert, Droplet, Pencil, Settings2, ShieldCheck, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { PhaseArt, SpotArt } from '../../components/art';
import { Button, IconButton } from '../../components/Button';
import { Calendar, CalendarLegend } from '../../components/Calendar';
import { Card } from '../../components/Card';
import { CycleRing } from '../../components/CycleRing';
import { Sheet, toast } from '../../components/Sheet';
import { Bullets, Field, PageTitle, Screen, SectionHeader, Tag } from '../../components/ui';
import { PHASE_ORDER, PHASES } from '../../data/phases';
import type { PeriodLog } from '../../data/types';
import { CONFIDENCE_HINT, CONFIDENCE_LABEL, DayMark, getCycleInfo, sortPeriods } from '../../engine/cycle';
import { useStore } from '../../store';
import { colors, fonts, phaseColors, type } from '../../theme';
import { confirm } from '../../utils/confirm';
import { diffDays, formatFull, formatLong, formatShort, parseBR, relativeLabel, toBR, todayKey } from '../../utils/date';

export default function Cycle() {
  const today = todayKey();
  const profile = useStore((s) => s.profile);
  const periods = useStore((s) => s.periods);
  const { startPeriod, endPeriod, removePeriod, updateProfile } = useStore.getState();
  const [selected, setSelected] = useState<{ key: string; mark: DayMark } | null>(null);
  const [editing, setEditing] = useState<PeriodLog | null>(null);

  const defaults = useMemo(() => ({ cycleLength: profile.cycleLength, periodLength: profile.periodLength }), [profile.cycleLength, profile.periodLength]);
  const info = useMemo(() => getCycleInfo(periods, today, defaults), [periods, today, defaults]);
  const sorted = useMemo(() => sortPeriods(periods).reverse(), [periods]);
  // "Em andamento" só se começou há poucos dias; registros antigos sem fim não contam.
  const isOpen = (p: PeriodLog) => !p.end && p.start <= today && diffDays(p.start, today) < info.stats.avgPeriod + 5;
  const open = sorted.find(isOpen);

  if (!profile.cycleConsent) {
    return (
      <Screen>
        <PageTitle eyebrow="Calendário" title="Ciclo" />
        <Card>
          <View style={{ alignItems: 'center', marginBottom: 8 }}>
            <SpotArt kind="shield" size={84} />
          </View>
          <Text style={[type.h2, { textAlign: 'center' }]}>Só com a participação dela</Text>
          <Text style={[type.body, { textAlign: 'center', color: colors.inkSoft, marginTop: 6, marginBottom: 16 }]}>
            Registrar o ciclo é uma escolha dela. Conversem antes de ativar.
          </Text>
          <Bullets
            items={[
              'Os dados ficam só neste aparelho.',
              'Ela pode ver, editar e apagar tudo quando quiser.',
              'As datas são estimativas — nunca use como contraceptivo.',
              'O app não faz diagnósticos.',
            ]}
          />
          <View style={{ marginTop: 18 }}>
            <Button full icon={ShieldCheck} label="Ela concordou — ativar" onPress={() => { updateProfile({ cycleConsent: true }); toast('Ciclo ativado'); }} />
          </View>
        </Card>
        <PhasesStrip />
      </Screen>
    );
  }

  const selectedInPeriod = selected ? periods.find((p) => p.start <= selected.key && (p.end ? selected.key <= p.end : selected.key <= today && diffDays(p.start, selected.key) < info.stats.avgPeriod + 3)) : undefined;
  const canEnd = selected && open && selected.key >= open.start && selected.key <= today;

  return (
    <Screen>
      <PageTitle eyebrow="Calendário" title="Ciclo" right={<IconButton icon={Settings2} label="Ajustes do ciclo" onPress={() => router.push('/ciclo/ajustes')} />} />

      {info.hasData && !info.stale && info.phase ? (
        <Card color={phaseColors[info.phase].soft}>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <CycleRing day={info.cycleDay} length={info.cycleLength} periodLength={info.periodLength} late={info.late} />
            <View style={{ flex: 1, gap: 8 }}>
              <Stat label="Fase estimada" value={PHASES[info.phase].name} />
              <Stat label="Próxima menstruação" value={info.nextPeriod ? `${formatShort(info.nextPeriod)} · ${relativeLabel(info.daysUntilNext)}` : '—'} />
              <Stat label="Ovulação estimada" value={info.ovulationDate ? formatShort(info.ovulationDate) : '—'} />
              <Stat label="Janela fértil estimada" value={info.fertileStart && info.fertileEnd ? `${formatShort(info.fertileStart)} – ${formatShort(info.fertileEnd)}` : '—'} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
            <Tag label={CONFIDENCE_LABEL[info.confidence]} color={info.confidence === 'boa' ? colors.mint : info.confidence === 'media' ? colors.butter : colors.rose} />
            <Text style={[type.small, { flex: 1 }]}>{CONFIDENCE_HINT[info.confidence]}</Text>
          </View>
        </Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <SpotArt kind="calendar" size={60} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3}>{info.stale ? 'Registros desatualizados' : 'Comece pelo último início'}</Text>
              <Text style={[type.small, { marginTop: 4 }]}>Toque no dia em que a última menstruação começou, ou use o botão abaixo se for hoje.</Text>
            </View>
          </View>
        </Card>
      )}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        {open ? (
          <Button icon={Droplet} label="Terminou hoje" variant="secondary" onPress={() => { endPeriod(today); toast('Fim registrado'); }} />
        ) : (
          <Button icon={Droplet} label="Começou hoje" variant="rose" onPress={() => { startPeriod(today); toast('Início registrado'); }} />
        )}
      </View>

      <Card style={{ marginTop: 18 }} padding={14}>
        <Calendar periods={periods} today={today} defaults={defaults} showEstimates={!info.stale} selected={selected?.key} onSelect={(key, mark) => setSelected({ key, mark })} />
        <CalendarLegend showEstimates={!info.stale && info.hasData} />
      </Card>

      <Card color={colors.white} padding={14} style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <CircleAlert size={18} color={colors.ink} strokeWidth={2.2} />
          <Text style={[type.small, { flex: 1, color: colors.ink }]}>
            Previsões são estimativas baseadas nos registros. A ovulação não acontece sempre no 14º dia e as fases variam. Não use como método contraceptivo.
          </Text>
        </View>
      </Card>

      <PhasesStrip current={info.phase} />

      <SectionHeader label="Histórico" title="Ciclos registrados" />
      {sorted.length === 0 ? (
        <Text style={[type.body, { color: colors.inkSoft }]}>Nenhum registro ainda. Toque num dia do calendário para registrar.</Text>
      ) : (
        <View style={{ gap: 10 }}>
          {sorted.map((p, i) => {
            const prev = sorted[i + 1];
            const interval = prev ? diffDays(prev.start, p.start) : null;
            const duration = p.end ? diffDays(p.start, p.end) + 1 : null;
            return (
              <Pressable key={p.id} onPress={() => setEditing(p)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.cream, borderRadius: 16, borderWidth: 1.6, borderColor: colors.ink, padding: 12 }}>
                <View style={{ width: 10, height: 36, borderRadius: 5, backgroundColor: colors.roseDeep }} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold }]}>
                    {formatLong(p.start)}
                    {p.end ? ` – ${formatLong(p.end)}` : isOpen(p) ? ' · em andamento' : ''}
                  </Text>
                  <Text style={type.small}>
                    {duration ? `${duration} dias de menstruação` : 'Fim não registrado'}
                    {interval ? ` · ciclo anterior: ${interval} dias` : ''}
                  </Text>
                </View>
                <Pencil size={16} color={colors.ink} />
              </Pressable>
            );
          })}
        </View>
      )}

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected ? formatFull(selected.key) : ''}>
        {selected ? (
          <View style={{ gap: 12 }}>
            {selected.mark.phase ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <PhaseArt phase={selected.mark.phase} size={44} />
                <Text style={type.body}>
                  Fase estimada: <Text style={{ fontFamily: fonts.sansBold }}>{PHASES[selected.mark.phase].name}</Text>
                  {selected.mark.ovulation ? ' · ovulação estimada' : selected.mark.fertile ? ' · janela fértil estimada' : ''}
                </Text>
              </View>
            ) : null}
            {selected.key > today ? (
              <Text style={[type.small]}>Datas futuras não podem ser registradas.</Text>
            ) : (
              <>
                {!selectedInPeriod ? (
                  <Button full icon={Droplet} variant="rose" label="Menstruação começou neste dia" onPress={() => { startPeriod(selected.key); setSelected(null); toast('Início registrado'); }} />
                ) : null}
                {canEnd ? (
                  <Button full icon={Droplet} variant="secondary" label="Menstruação terminou neste dia" onPress={() => { endPeriod(selected.key); setSelected(null); toast('Fim registrado'); }} />
                ) : null}
                {selectedInPeriod ? (
                  <Button full icon={Pencil} variant="secondary" label="Editar este registro" onPress={() => { setEditing(selectedInPeriod); setSelected(null); }} />
                ) : null}
              </>
            )}
          </View>
        ) : null}
      </Sheet>

      <EditPeriodSheet
        period={editing}
        onClose={() => setEditing(null)}
        onDelete={(id) =>
          confirm('Apagar registro?', 'Esse registro será removido deste aparelho.', () => {
            removePeriod(id);
            setEditing(null);
            toast('Registro apagado');
          })
        }
      />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={[type.label, { fontSize: 10 }]}>{label}</Text>
      <Text style={{ fontFamily: fonts.sansBold, fontSize: 15, color: colors.ink }}>{value}</Text>
    </View>
  );
}

function PhasesStrip({ current }: { current?: string | null }) {
  return (
    <>
      <SectionHeader label="Guia" title="As quatro fases" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 4 }}>
        {PHASE_ORDER.map((id) => (
          <Card
            key={id}
            color={phaseColors[id].soft}
            padding={12}
            style={{ width: '48.5%' }}
            onPress={() => router.push({ pathname: '/fase/[id]', params: { id } })}
            accessibilityLabel={`Fase ${PHASES[id].name}`}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Text style={[type.label, { fontSize: 10 }]}>Fase {PHASES[id].number}</Text>
              {current === id ? <Tag label="Agora" color={colors.white} /> : null}
            </View>
            <PhaseArt phase={id} size={56} />
            <Text style={[type.h3, { marginTop: 4 }]}>{PHASES[id].name}</Text>
            <Text style={type.small} numberOfLines={2}>{PHASES[id].tagline}</Text>
          </Card>
        ))}
      </View>
    </>
  );
}

function EditPeriodSheet({ period, onClose, onDelete }: { period: PeriodLog | null; onClose: () => void; onDelete: (id: string) => void }) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');
  const updatePeriod = useStore((s) => s.updatePeriod);
  const [lastId, setLastId] = useState<string | null>(null);
  if (period && period.id !== lastId) {
    setLastId(period.id);
    setStart(toBR(period.start));
    setEnd(period.end ? toBR(period.end) : '');
    setError('');
  }
  const save = () => {
    if (!period) return;
    const s = parseBR(start);
    const e = end.trim() ? parseBR(end) : undefined;
    if (!s) return setError('Data de início inválida. Use DD/MM/AAAA.');
    if (end.trim() && !e) return setError('Data de fim inválida. Use DD/MM/AAAA.');
    if (s > todayKey()) return setError('O início não pode ser no futuro.');
    if (e && e < s) return setError('O fim precisa ser depois do início.');
    if (e && diffDays(s, e) > 14) return setError('Período longo demais (mais de 15 dias). Confira as datas.');
    updatePeriod(period.id, { start: s, end: e ?? undefined });
    toast('Registro atualizado');
    onClose();
  };
  return (
    <Sheet visible={!!period} onClose={onClose} title="Editar registro">
      <Field label="Início" value={start} onChangeText={setStart} placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" maxLength={10} />
      <Field label="Fim (opcional)" value={end} onChangeText={setEnd} placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" maxLength={10} />
      {error ? <Text style={[type.small, { color: colors.danger, marginBottom: 12 }]}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button label="Salvar" onPress={save} />
        {period ? <Button icon={Trash2} variant="danger" label="Apagar" onPress={() => onDelete(period.id)} /> : null}
      </View>
    </Sheet>
  );
}
