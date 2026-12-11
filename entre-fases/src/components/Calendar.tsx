import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { PeriodLog } from '../data/types';
import { DayMark, markDay, predictCycles } from '../engine/cycle';
import { colors, fonts, phaseColors, radius, type } from '../theme';
import { MONTHS, toKey, WEEKDAYS_SHORT } from '../utils/date';
import { IconButton } from './Button';
import { tap } from './Tactile';

interface Props {
  periods: PeriodLog[];
  today: string;
  defaults: { cycleLength: number; periodLength: number };
  showEstimates: boolean;
  onSelect: (key: string, mark: DayMark) => void;
  selected?: string | null;
}

export function Calendar({ periods, today, defaults, showEstimates, onSelect, selected }: Props) {
  const [cursor, setCursor] = useState(() => {
    const [y, m] = today.split('-').map(Number);
    return { y, m: m - 1 };
  });
  const predicted = useMemo(() => predictCycles(periods, today, defaults, 6), [periods, today, defaults]);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1, 12);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const out: ({ key: string; day: number; mark: DayMark } | null)[] = [];
    for (let i = 0; i < startWeekday; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const key = toKey(new Date(cursor.y, cursor.m, d, 12));
      const mark = markDay(key, periods, today, defaults, showEstimates ? predicted : { upcoming: [] });
      if (!showEstimates) {
        mark.fertile = false;
        mark.ovulation = false;
        mark.phase = null;
      }
      out.push({ key, day: d, mark });
    }
    while (out.length % 7) out.push(null);
    return out;
  }, [cursor, periods, today, defaults, predicted, showEstimates]);

  const move = (delta: number) => {
    setCursor((c) => {
      const m = c.m + delta;
      return { y: c.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });
  };

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <IconButton icon={ChevronLeft} label="Mês anterior" onPress={() => move(-1)} size={38} />
        <Text style={[type.h3, { textTransform: 'capitalize' }]}>
          {MONTHS[cursor.m]} {cursor.y}
        </Text>
        <IconButton icon={ChevronRight} label="Próximo mês" onPress={() => move(1)} size={38} />
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        {WEEKDAYS_SHORT.map((w, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: fonts.sansBold, fontSize: 11, color: colors.inkSoft }}>{w}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((c, i) => (
          <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
            {c ? <DayCell {...c} isToday={c.key === today} isSelected={selected === c.key} onPress={() => onSelect(c.key, c.mark)} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

function DayCell({ day, mark, isToday, isSelected, onPress }: { day: number; mark: DayMark; isToday: boolean; isSelected: boolean; onPress: () => void }) {
  const tint = mark.phase ? phaseColors[mark.phase].soft : 'transparent';
  const logged = mark.period === 'logged';
  const predictedP = mark.period === 'predicted';
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Dia ${day}${logged ? ', menstruação registrada' : ''}${predictedP ? ', menstruação prevista' : ''}${mark.ovulation ? ', ovulação estimada' : ''}${mark.fertile ? ', janela fértil estimada' : ''}`}
      style={{ flex: 1, borderRadius: radius.sm, backgroundColor: isSelected ? colors.white : tint, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: '78%',
          aspectRatio: 1,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: logged ? colors.roseDeep : mark.ovulation ? colors.butter : 'transparent',
          borderWidth: isToday ? 2.2 : predictedP ? 1.6 : mark.ovulation ? 1.2 : 0,
          borderColor: isToday ? colors.ink : predictedP ? colors.roseDeep : colors.ink,
          borderStyle: predictedP && !isToday ? 'dashed' : 'solid',
        }}
      >
        <Text style={{ fontFamily: isToday || logged ? fonts.sansBold : fonts.sansMedium, fontSize: 14, color: colors.ink }}>{day}</Text>
      </View>
      {mark.fertile && !mark.ovulation ? (
        <View style={{ position: 'absolute', bottom: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.mintDeep }} />
      ) : null}
    </Pressable>
  );
}

export function CalendarLegend({ showEstimates }: { showEstimates: boolean }) {
  const items: { label: string; node: React.ReactNode }[] = [
    { label: 'Menstruação registrada', node: <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: colors.roseDeep }} /> },
  ];
  if (showEstimates) {
    items.push(
      { label: 'Prevista', node: <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.6, borderStyle: 'dashed', borderColor: colors.roseDeep }} /> },
      { label: 'Ovulação estimada', node: <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: colors.butter, borderWidth: 1.2, borderColor: colors.ink }} /> },
      { label: 'Janela fértil estimada', node: <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mintDeep, margin: 4 }} /> },
    );
  }
  items.push({ label: 'Hoje', node: <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.ink }} /> });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
      {items.map((i) => (
        <View key={i.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {i.node}
          <Text style={type.small}>{i.label}</Text>
        </View>
      ))}
      {showEstimates ? (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {(['menstrual', 'folicular', 'ovulatoria', 'lutea'] as const).map((p) => (
            <View key={p} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: phaseColors[p].fill }} />
          ))}
          <Text style={type.small}>Fases (fundo)</Text>
        </View>
      ) : null}
    </View>
  );
}
