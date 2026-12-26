import { Tabs, useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/ui/icons';
import { Press, Txt } from '@/ui/kit';
import { LinearGradient } from '@/ui/gradient';
import { C } from '@/ui/theme';

const TABS = [['index', 'Início', 'home'], ['movimentacoes', 'Movimentações', 'list'], ['planejamento', 'Planejamento', 'layers'], ['relatorios', 'Relatórios', 'bars']] as const;

export default function TabsLayout() {
  const nav = useRouter();
  const ins = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }} tabBar={({ state }) => {
      const tab = ([name, label, icon]: (typeof TABS)[number]) => {
        const on = state.routes[state.index].name === name;
        return <Press key={name} testID={`aba-${name}`} role="tab" selected={on} label={label} onPress={() => nav.navigate(name === 'index' ? '/' : `/${name}`)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 52, alignItems: 'center', gap: 4, paddingVertical: 8, minHeight: 52 }}><Icon name={icon} size={22} color={on ? C.text : C.faint} stroke={on ? 2.2 : 1.8} /><Txt v="xs" color={on ? C.text : C.faint} lines={1} fit style={{ fontSize: 10.5, letterSpacing: -0.1 }}>{label}</Txt></Press>;
      };
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#111114', borderTopWidth: 1, borderColor: C.line, paddingBottom: ins.bottom + 6, paddingTop: 6, paddingHorizontal: 6 }}>
          {TABS.slice(0, 2).map(tab)}
          <Press testID="mais" label="Novo lançamento" onPress={() => nav.push('/lancar')} style={{ width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginHorizontal: 6 }}><LinearGradient /><View><Icon name="plus" size={28} color={C.ink} stroke={2.4} /></View></Press>
          {TABS.slice(2).map(tab)}
        </View>
      );
    }}>
      {TABS.map(([name, title]) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
    </Tabs>
  );
}
