import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetSnapshot } from './snapshot';

export const WIDGET_NAME = 'Hoje';

type Hex = `#${string}`;
const C = {
  bg: '#A9D7CF' as Hex,
  cream: '#FBF4E3' as Hex,
  white: '#FFFFFF' as Hex,
  ink: '#1D2524' as Hex,
  inkSoft: '#4B5755' as Hex,
  mint: '#8EE6C2' as Hex,
};
const PHASE_FILL: Record<string, Hex> = {
  menstrual: '#F7C4CE',
  folicular: '#CFEBC8',
  ovulatoria: '#FBE3A0',
  lutea: '#D9D0F4',
};
const SERIF = 'Fraunces_600SemiBold';
const SANS = 'DMSans_500Medium';

/** Widget "Hoje": fase do dia + surpresa de hoje, no estilo dos cartões do app. */
export function TodayWidget({ data, compact = false }: { data: WidgetSnapshot; compact?: boolean }) {
  const pill = data.phaseId ? PHASE_FILL[data.phaseId] : C.mint;
  const surpriseUri = data.surpriseId ? `entrefases://item/${encodeURIComponent(data.surpriseId)}` : 'entrefases://';

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: C.bg, borderRadius: 28, padding: 6 }}
    >
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          height: 'match_parent', width: 'match_parent', backgroundColor: C.white, borderRadius: 24,
          borderWidth: 2, borderColor: C.ink, padding: 4,
        }}
      >
        <FlexWidget
          clickAction="OPEN_APP"
          style={{
            height: 'match_parent', width: 'match_parent', backgroundColor: C.cream, borderRadius: 20,
            paddingHorizontal: 14, paddingVertical: compact ? 8 : 12, flexDirection: 'column', justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TextWidget text={data.dateLabel} maxLines={1} truncate="END" style={{ fontSize: 11, color: C.inkSoft, fontFamily: SANS }} />
            <FlexWidget style={{ backgroundColor: pill, borderRadius: 10, borderWidth: 1, borderColor: C.ink, paddingHorizontal: 8, paddingVertical: 2 }}>
              <TextWidget text="Entre Fases" style={{ fontSize: 10, color: C.ink, fontFamily: SANS }} />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
            {data.phaseLabel ? (
              <TextWidget text={data.phaseLabel} maxLines={1} truncate="END" style={{ fontSize: compact ? 16 : 18, color: C.ink, fontFamily: SERIF }} />
            ) : (
              <TextWidget text="Hoje" style={{ fontSize: compact ? 16 : 18, color: C.ink, fontFamily: SERIF }} />
            )}
            {compact ? null : (
              <TextWidget text={data.phaseLine} maxLines={1} truncate="END" style={{ fontSize: 12, color: C.inkSoft, fontFamily: SANS }} />
            )}
          </FlexWidget>

          {data.ready ? (
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: surpriseUri }}
              style={{
                width: 'match_parent', backgroundColor: C.mint, borderRadius: 14, borderWidth: 1.5, borderColor: C.ink,
                paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'column',
              }}
            >
              <TextWidget text="SURPRESA DE HOJE" style={{ fontSize: 9, letterSpacing: 0.08, color: C.ink, fontFamily: SANS }} />
              <TextWidget
                text={data.surpriseTitle ?? 'Abra o app para ver a ideia de hoje'}
                maxLines={compact ? 1 : 2}
                truncate="END"
                style={{ fontSize: 13, color: C.ink, fontFamily: SANS }}
              />
            </FlexWidget>
          ) : (
            <FlexWidget style={{ backgroundColor: C.mint, borderRadius: 14, borderWidth: 1.5, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 6 }}>
              <TextWidget text={data.phaseLine} style={{ fontSize: 13, color: C.ink, fontFamily: SANS }} />
            </FlexWidget>
          )}
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
