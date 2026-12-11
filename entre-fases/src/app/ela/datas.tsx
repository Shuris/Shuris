import { Bell, BellOff, CalendarHeart, Plus, Repeat, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SpotArt } from '../../components/art';
import { Button, IconButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { Sheet, toast } from '../../components/Sheet';
import { Chip, ChipRow, Field, Header, Screen } from '../../components/ui';
import type { ImportantDate } from '../../data/types';
import { useStore } from '../../store';
import { colors, fonts, radius, stroke, type } from '../../theme';
import { confirm } from '../../utils/confirm';
import { diffDays, formatFull, formatLong, nextAnnual, parseBR, relativeLabel, toBR, todayKey } from '../../utils/date';
import { ensurePermission } from '../../utils/notifications';

const SUGGESTIONS = ['Aniversário dela', 'Aniversário de namoro', 'Primeiro encontro', 'Primeiro beijo', 'Dia em que nos conhecemos'];

export default function ImportantDates() {
  const dates = useStore((s) => s.importantDates);
  const notifyDates = useStore((s) => s.settings.notifyDates);
  const { saveImportantDate, removeImportantDate, updateSettings } = useStore.getState();
  const [editing, setEditing] = useState<Partial<ImportantDate> | null>(null);
  const today = todayKey();

  const sorted = useMemo(
    () =>
      dates
        .map((d) => {
          const next = d.yearly ? nextAnnual(d.date, today) : d.date;
          return { d, next, days: diffDays(today, next) };
        })
        .sort((a, b) => (a.days < 0 ? 9999 - a.days : a.days) - (b.days < 0 ? 9999 - b.days : b.days)),
    [dates, today],
  );

  return (
    <Screen bottomGap={60}>
      <Header title="Datas importantes" subtitle="Lembretes" right={<IconButton icon={Plus} label="Nova data" color={colors.mint} onPress={() => setEditing({ yearly: true, remind: true })} />} />

      <Card color={colors.rose}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <SpotArt kind="calendar" size={60} />
          <View style={{ flex: 1 }}>
            <Text style={type.body}>Avisamos um dia antes, para dar tempo de preparar algo.</Text>
            <View style={{ marginTop: 10 }}>
              <Chip
                icon={notifyDates ? Bell : BellOff}
                label={notifyDates ? 'Lembretes ligados' : 'Lembretes desligados'}
                selected={notifyDates}
                onPress={async () => {
                  if (!notifyDates) {
                    const ok = await ensurePermission();
                    if (!ok) toast('Permita notificações nas configurações do Android');
                  }
                  updateSettings({ notifyDates: !notifyDates });
                }}
              />
            </View>
          </View>
        </View>
      </Card>

      {sorted.length === 0 ? (
        <View style={{ marginTop: 20 }}>
          <Text style={[type.label, { marginBottom: 10 }]}>Sugestões</Text>
          <ChipRow>
            {SUGGESTIONS.map((s) => (
              <Chip key={s} icon={Plus} label={s} onPress={() => setEditing({ title: s, yearly: true, remind: true })} />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <View style={{ gap: 10, marginTop: 18 }}>
        {sorted.map(({ d, next, days }) => (
          <Pressable key={d.id} onPress={() => setEditing(d)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.cream, borderRadius: radius.lg, borderWidth: stroke, borderColor: colors.ink, padding: 12 }}>
            <View style={{ width: 54, alignItems: 'center', backgroundColor: days >= 0 && days <= 7 ? colors.butter : colors.white, borderRadius: 12, borderWidth: 1.2, borderColor: colors.ink, paddingVertical: 6 }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.ink }}>{next.slice(8, 10)}</Text>
              <Text style={{ fontFamily: fonts.sansBold, fontSize: 10, color: colors.ink, textTransform: 'uppercase' }}>{formatLong(next).split(' de ')[1]?.slice(0, 3)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold }]}>{d.title}</Text>
              <Text style={type.small}>
                {days >= 0 ? relativeLabel(days) : 'já passou'}
                {d.yearly ? ' · todo ano' : ''}
              </Text>
            </View>
            {d.yearly ? <Repeat size={15} color={colors.ink} /> : null}
            {d.remind ? <Bell size={15} color={colors.ink} /> : <BellOff size={15} color={colors.inkMuted} />}
          </Pressable>
        ))}
      </View>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar data' : 'Nova data'}>
        {editing ? (
          <DateForm
            initial={editing}
            onSave={(d) => {
              saveImportantDate(d);
              setEditing(null);
              toast('Data salva');
            }}
            onDelete={
              editing.id
                ? () =>
                    confirm('Apagar data?', 'Ela e o lembrete serão removidos.', () => {
                      removeImportantDate(editing.id as string);
                      setEditing(null);
                      toast('Data apagada');
                    }, 'Apagar')
                : undefined
            }
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function DateForm({ initial, onSave, onDelete }: { initial: Partial<ImportantDate>; onSave: (d: Omit<ImportantDate, 'id'> & { id?: string }) => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(initial.title ?? '');
  const [date, setDate] = useState(initial.date ? toBR(initial.date) : '');
  const [yearly, setYearly] = useState(initial.yearly ?? true);
  const [remind, setRemind] = useState(initial.remind ?? true);
  const [error, setError] = useState('');
  const parsed = parseBR(date);
  return (
    <View>
      <Field label="Nome da data" value={title} onChangeText={setTitle} placeholder="Ex.: Aniversário de namoro" />
      <Field label="Data" value={date} onChangeText={setDate} placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" maxLength={10} hint={parsed ? formatFull(parsed) : undefined} />
      <ChipRow style={{ marginBottom: 16 }}>
        <Chip icon={Repeat} label="Repete todo ano" selected={yearly} onPress={() => setYearly(!yearly)} />
        <Chip icon={Bell} label="Lembrar um dia antes" selected={remind} onPress={() => setRemind(!remind)} />
      </ChipRow>
      {error ? <Text style={[type.small, { color: colors.danger, marginBottom: 10 }]}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button
          icon={CalendarHeart}
          label="Salvar"
          onPress={() => {
            if (!title.trim()) return setError('Dê um nome para a data.');
            if (!parsed) return setError('Data inválida. Use DD/MM/AAAA.');
            onSave({ id: initial.id, title: title.trim(), date: parsed, yearly, remind });
          }}
        />
        {onDelete ? <Button icon={Trash2} variant="danger" label="Apagar" onPress={onDelete} /> : null}
      </View>
    </View>
  );
}
