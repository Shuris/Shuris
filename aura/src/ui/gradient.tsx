import React, { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient as Lin, RadialGradient, Rect, Stop } from 'react-native-svg';
import { C } from './theme';

/** Preenchimento azul → magenta → laranja para o botão principal. */
export function LinearGradient() {
  const id = useId().replace(/:/g, '');
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none"><Defs><Lin id={id} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#8DB4FF" /><Stop offset="0.5" stopColor="#EFA0FA" /><Stop offset="1" stopColor="#FFBE86" /></Lin></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>
  );
}
const BLOBS = [
  { color: C.blue, cx: 40, cy: 50, rx: 230, ry: 170, o: 0.75 }, { color: C.magenta, cx: 235, cy: 20, rx: 220, ry: 165, o: 0.62 }, { color: C.orange, cx: 400, cy: 70, rx: 190, ry: 150, o: 0.6 }, { color: '#7C3AED', cx: 150, cy: 150, rx: 210, ry: 120, o: 0.38 },
];
/** Brilho orgânico do topo. Gradientes radiais dão o desfoque sem custo de blur. */
export function Glow({ calm, height = 380 }: { calm: boolean; height?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = calm ? 0 : withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [calm, t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: -18 + t.value * 36 }, { scale: 1.08 + t.value * 0.08 }], opacity: 0.88 + t.value * 0.12 }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height, overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, a]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 380" preserveAspectRatio="xMidYMin slice">
          <Defs>{BLOBS.map((b, i) => <RadialGradient key={i} id={`b${i}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={b.color} stopOpacity={b.o} /><Stop offset="0.45" stopColor={b.color} stopOpacity={b.o * 0.42} /><Stop offset="1" stopColor={b.color} stopOpacity={0} /></RadialGradient>)}</Defs>
          {BLOBS.map((b, i) => <Ellipse key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} fill={`url(#b${i})`} />)}
        </Svg>
      </Animated.View>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}><Defs><Lin id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.bg} stopOpacity={0.2} /><Stop offset="0.45" stopColor={C.bg} stopOpacity={0.42} /><Stop offset="1" stopColor={C.bg} stopOpacity={1} /></Lin></Defs><Rect width="100%" height="100%" fill="url(#fade)" /></Svg>
    </View>
  );
}
