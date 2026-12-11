import { router } from 'expo-router';
import { Bell, Download, Lock, Trash2, Upload } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import { SpotArt } from '../../components/art';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { toast } from '../../components/Sheet';
import { Bullets, Header, Screen, SectionHeader, Segmented, Stepper } from '../../components/ui';
import type { Cost, Settings } from '../../data/types';
import { useStore } from '../../store';
import { colors, type } from '../../theme';
import { exportBackup, pickBackup } from '../../utils/backup';
import { confirm } from '../../utils/confirm';
import { ensurePermission } from '../../utils/notifications';

function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={type.bodyMedium}>{label}</Text>
        {hint ? <Text style={type.small}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: '#D8D2C4', true: colors.mintDeep }}
        thumbColor={colors.white}
        accessibilityLabel={label}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const settings = useStore((s) => s.settings);
  const consent = useStore((s) => s.profile.cycleConsent);
  const { updateSettings, importData, resetAll } = useStore.getState();
  const [busy, setBusy] = useState(false);
  const web = Platform.OS === 'web';

  const setNotify = async (patch: Partial<Settings>) => {
    const turningOn = Object.values(patch).some((v) => v === true);
    if (turningOn && !web) {
      const ok = await ensurePermission();
      if (!ok) {
        toast('Permita notificações nas configurações do Android');
        return;
      }
    }
    updateSettings(patch);
  };

  return (
    <Screen bottomGap={60}>
      <Header title="Ajustes" subtitle="Preferências" />

      <SectionHeader title="Orçamento" label="Para surpresas e dates" style={{ marginTop: 4 }} />
      <Segmented<string>
        options={[
          { id: '0', label: 'Grátis' },
          { id: '1', label: '≤ R$50' },
          { id: '2', label: '≤ R$150' },
          { id: '3', label: 'Livre' },
        ]}
        value={String(settings.budget)}
        onChange={(v) => updateSettings({ budget: Number(v) as Cost })}
      />
      <Text style={[type.small, { marginTop: 8, color: colors.ink }]}>As sugestões do dia respeitam esse limite (com folga quando faltam opções).</Text>

      <SectionHeader title="Tempo para preparar" label="Surpresa do dia" />
      <Segmented<string>
        options={[
          { id: '30', label: 'Até 30 min' },
          { id: '90', label: 'Até 1h30' },
          { id: '240', label: 'Bastante' },
        ]}
        value={String(settings.timeAvailable)}
        onChange={(v) => updateSettings({ timeAvailable: Number(v) as Settings['timeAvailable'] })}
      />

      <SectionHeader title="Lembretes" label="Notificações opcionais" />
      <Card>
        {web ? <Text style={[type.small, { marginBottom: 6 }]}>Notificações funcionam no app instalado no Android.</Text> : null}
        <Toggle label="Ideia do dia" hint="Um aviso diário de que há uma nova ideia" value={settings.notifyDaily} onChange={(v) => setNotify({ notifyDaily: v })} disabled={web} />
        {settings.notifyDaily ? <Stepper label="Horário" value={settings.notifyHour} min={6} max={22} suffix="h" onChange={(n) => updateSettings({ notifyHour: n })} /> : null}
        <Toggle label="Datas importantes" hint="Um dia antes de cada data marcada" value={settings.notifyDates} onChange={(v) => setNotify({ notifyDates: v })} disabled={web} />
        <Toggle
          label="Aviso discreto de cuidado"
          hint={consent ? '2 dias antes da próxima menstruação estimada, sem citar o ciclo na tela' : 'Disponível com o ciclo ativado'}
          value={settings.notifyPeriod && consent}
          onChange={(v) => setNotify({ notifyPeriod: v })}
          disabled={web || !consent}
        />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 }}>
          <Bell size={14} color={colors.inkSoft} />
          <Text style={[type.small, { flex: 1 }]}>Agendados no próprio aparelho. Nenhum servidor envolvido.</Text>
        </View>
      </Card>

      <SectionHeader title="Widget" label="Tela inicial do Android" />
      <Card>
        <Toggle
          label="Mostrar a fase no widget"
          hint={consent ? 'Desligue para o widget mostrar só a surpresa do dia, sem citar o ciclo' : 'Disponível com o ciclo ativado'}
          value={settings.widgetPhase && consent}
          onChange={(v) => updateSettings({ widgetPhase: v })}
          disabled={!consent}
        />
        <Text style={[type.small, { marginTop: 6 }]}>
          Para adicionar: segure um espaço vazio da tela inicial, toque em Widgets e procure “Entre Fases”.
        </Text>
      </Card>

      <SectionHeader title="Privacidade" label="Seus dados" />
      <Card color={colors.sage}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10 }}>
          <SpotArt kind="shield" size={52} />
          <Text style={[type.h3, { flex: 1 }]}>Tudo fica neste aparelho</Text>
        </View>
        <Bullets
          items={[
            'Sem contas, sem nuvem, sem servidores.',
            'Sem rastreamento, anúncios ou análises de uso.',
            'Nada é compartilhado sem você exportar.',
            'Dados do ciclo só com o consentimento dela.',
          ]}
          color={colors.white}
        />
      </Card>

      <SectionHeader title="Backup" label="Trocar de celular" />
      <Card>
        <Text style={[type.small, { color: colors.ink, marginBottom: 12 }]}>
          Gera um arquivo com seus dados para guardar onde quiser. Atenção: ele contém informações sensíveis — guarde em local seguro.
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <Button
            icon={Download}
            variant="secondary"
            label="Exportar"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              try {
                const r = await exportBackup();
                toast(r === 'unavailable' ? 'Compartilhamento indisponível neste aparelho' : 'Backup gerado');
              } catch {
                toast('Não foi possível gerar o backup');
              } finally {
                setBusy(false);
              }
            }}
          />
          <Button
            icon={Upload}
            variant="secondary"
            label="Importar"
            disabled={busy}
            onPress={async () => {
              try {
                const data = await pickBackup();
                if (!data) return;
                confirm('Importar backup?', 'Os dados atuais serão substituídos pelos do arquivo.', () => {
                  importData(data);
                  toast('Backup importado');
                }, 'Importar');
              } catch {
                toast('Arquivo inválido ou corrompido');
              }
            }}
          />
        </View>
      </Card>

      <SectionHeader title="Apagar tudo" label="Recomeçar" />
      <Card color="#FDEBEE">
        <Text style={[type.small, { color: colors.ink, marginBottom: 12 }]}>Remove perfil, ciclo, anotações, favoritos e histórico deste aparelho. Não dá para desfazer.</Text>
        <Button
          icon={Trash2}
          variant="danger"
          label="Apagar todos os dados"
          onPress={() =>
            confirm('Apagar todos os dados?', 'Tudo será removido deste aparelho. Considere exportar um backup antes.', () => {
              resetAll();
              router.replace('/boas-vindas');
            }, 'Apagar tudo')
          }
        />
      </Card>

      <View style={{ alignItems: 'center', marginTop: 28, gap: 6 }}>
        <Lock size={16} color={colors.inkSoft} />
        <Text style={[type.small, { textAlign: 'center', maxWidth: 320 }]}>
          Entre Fases · v1.0 · Conteúdo educativo. Não faz diagnósticos, não substitui orientação profissional e não é método contraceptivo.
        </Text>
      </View>
    </Screen>
  );
}
