import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import type { IconName } from '@/features/timeline/categories';
import { useEntering } from './motion';
import { T } from './Text';
import { Tile } from './Tile';
import { colors, space, type Tone } from './theme';

export function EmptyState({
  icon,
  tone = 'lime',
  title,
  message,
  action,
}: {
  icon: IconName;
  tone?: Tone;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const enter = useEntering(FadeInDown.duration(420));
  return (
    <Animated.View entering={enter} style={styles.wrap}>
      <Tile tone={tone} icon={icon} size={84} style={styles.tile} />
      <T variant="title" align="center" style={{ fontSize: 24, lineHeight: 30 }}>
        {title}
      </T>
      {message ? (
        <T variant="bodySmall" align="center" style={styles.message}>
          {message}
        </T>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: space.xxxl, gap: space.md },
  tile: { marginBottom: space.md, transform: [{ rotate: '-4deg' }] },
  message: { color: colors.muted, maxWidth: 280 },
  action: { marginTop: space.lg, alignSelf: 'stretch' },
});
