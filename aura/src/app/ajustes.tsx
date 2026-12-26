import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { createBackup, parseBackup, type BackupPreview } from '@/data/backup';
import { formatDate } from '@/domain/dates';
import { biometricsAvailable, clearPin, setPin } from '@/platform/lock';
import { pickTextFile, saveToDevice, shareFile } from '@/platform/files';
import { askPermission } from '@/platform/notify';
import { enterDemo, patchSettings, restore, useApp, wipe } from '@/state/store';
import { Button, Card, Chips, confirm, Input, Item, MoneyInput, Note, NumberInput, Row, Screen, Section, Sheet, toast, Toggle, Txt, useAction } from '@/ui/kit';
import { PinPad } from '@/ui/PinPad';
import { C } from '@/ui/theme';

export default function Settings() {
  const { data, today, demo } = useApp();
  const nav = useRouter();
  const s = data.settings;
  const { busy, run } = useAction();
  const [name, setName] = useState(s.name);
  const [margin, setMargin] = useState(s.minMargin);
  const [bio, setBio] = useState(false);
  const [pin, setPinText] = useState<{ step: 1 | 2; first: string; value: string } | null>(null);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  useEffect(() => { biometricsAvailable().then(setBio).catch(() => setBio(false)); }, []);
  const patch = (p: Parameters<typeof patchSettings>[0]) => { run(() => patchSettings(p)); };
  const rem = (p: Partial<typeof s.reminders>) => patch({ reminders: { ...s.reminders, ...p } });
  const pinChange = async (value: string) => {
    if (!pin) return;
    if (value.length < 6) { setPinText({ ...pin, value }); return; }
    if (pin.step === 1) { setPinText({ step: 2, first: value, value: '' }); return; }
    if (value !== pin.first) { toast('Os PINs não são iguais.', true); setPinText({ step: 1, first: '', value: '' }); return; }
    setPinText(null);
    await run(async () => { await setPin(value); await patchSettings({ lockEnabled: true }); }, 'Bloqueio ativado.');
  };
  const file = () => ({ name: `aura-backup-${today}.json`, text: createBackup(data) });
  const importFile = () => run(async () => { const text = await pickTextFile(); if (text) setPreview(parseBackup(text)); });
  return (
    <Screen title="Ajustes" testID="ajustes">
      <View style={{ gap: 16 }}><Input label="Seu nome" testID="ajuste-nome" value={name} onChangeText={setName} onBlur={() => name !== s.name && patch({ name: name.trim() })} /></View>
      <Section title="Orçamento">
        <MoneyInput testID="margem" label="Saldo que deve sempre ficar em conta" value={margin} onChange={setMargin} />
        {margin !== s.minMargin && <Button testID="salvar-margem" small title="Salvar margem" onPress={() => patch({ minMargin: margin })} />}
        <Card style={{ paddingVertical: 8 }}>
          <Toggle label="Cobrir contas do dia do salário" sub="Contas que vencem nesse dia são reservadas antes dele cair" value={s.coverPaydayBills} onChange={(coverPaydayBills) => patch({ coverPaydayBills })} />
          <Toggle label="Parcelas mês a mês na verba" sub="Desligado, a compra inteira consome a verba no dia" value={s.installmentBudget === 'monthly'} onChange={(on) => patch({ installmentBudget: on ? 'monthly' : 'total' })} />
          <Item title="Renda e dia do salário" chevron onPress={() => nav.push('/renda')} /><Item title="Plano da renda" chevron onPress={() => nav.push('/plano')} />
        </Card>
      </Section>
      <Section title="Lembretes"><Card style={{ paddingVertical: 8 }}>
        <Toggle testID="lembretes" label="Avisar sobre vencimentos" sub="Avisos locais, sem internet" value={s.reminders.enabled} onChange={async (on) => { if (on && !demo && !(await askPermission())) { toast('Permita notificações nas configurações do Android.', true); return; } rem({ enabled: on }); }} />
        {s.reminders.enabled && <>
          <Toggle label="Contas fixas" value={s.reminders.bills} onChange={(bills) => rem({ bills })} /><Toggle label="Faturas" value={s.reminders.invoices} onChange={(invoices) => rem({ invoices })} /><Toggle label="Dia do salário" value={s.reminders.salary} onChange={(salary) => rem({ salary })} />
          <Txt v="sm" color={C.muted} style={{ paddingVertical: 8 }}>Antecedência</Txt><Chips scroll={false} options={[['0', 'No dia'], ['1', '1 dia'], ['3', '3 dias'], ['7', '7 dias']].map(([id, label]) => ({ id, label }))} value={String(s.reminders.daysBefore)} onChange={(d) => rem({ daysBefore: Number(d) })} />
          <View style={{ height: 14 }} /><NumberInput label="Hora do aviso" min={0} max={23} value={s.reminders.hour} onChange={(h) => rem({ hour: h ?? 9 })} /><View style={{ height: 8 }} />
        </>}
      </Card></Section>
      <Section title="Privacidade"><Card style={{ paddingVertical: 8 }}>
        <Toggle label="Ocultar valores" value={s.hideValues} onChange={(hideValues) => patch({ hideValues })} />
        <Toggle testID="bloqueio" label="Bloquear com PIN" sub={demo ? 'Indisponível na demonstração' : 'Pedido ao abrir e após 30 segundos fora'} value={s.lockEnabled} onChange={async (on) => { if (demo) { toast('Saia da demonstração para ativar o bloqueio.', true); return; } if (on) setPinText({ step: 1, first: '', value: '' }); else if (await confirm('Desativar bloqueio?', 'Qualquer pessoa com o aparelho poderá abrir o Aura.', 'Desativar', true)) run(async () => { await patchSettings({ lockEnabled: false, biometrics: false }); await clearPin(); }); }} />
        {s.lockEnabled && bio && <Toggle label="Usar biometria" value={s.biometrics} onChange={(biometrics) => patch({ biometrics })} />}
      </Card></Section>
      <Section title="Seus dados">
        <Note icon="lock" tone={C.yellow}>Backups e planilhas contêm dados financeiros e não têm senha.</Note>
        <Row><Button testID="backup-salvar" small kind="soft" style={{ flex: 1 }} icon="download" title="Salvar backup" busy={busy} onPress={() => run(async () => { const f = file(); toast((await saveToDevice(f.name, 'application/json', f.text)) ? 'Backup salvo.' : 'Backup cancelado.'); })} /><Button small kind="soft" style={{ flex: 1 }} icon="share" title="Compartilhar" busy={busy} onPress={() => run(async () => { const f = file(); await shareFile(f.name, 'application/json', f.text); })} /></Row>
        <Button testID="restaurar" small kind="soft" icon="upload" title="Restaurar backup" busy={busy} onPress={importFile} />
        <Button small kind="soft" icon="file" title="Exportar planilha" onPress={() => nav.push('/exportar')} />
      </Section>
      <Section title="Aparência"><Card style={{ paddingVertical: 8 }}><Toggle label="Reduzir animações" value={s.reduceMotion} onChange={(reduceMotion) => patch({ reduceMotion })} /><Toggle label="Resposta tátil" value={s.haptics} onChange={(haptics) => patch({ haptics })} /></Card></Section>
      {!demo && <Section title="Mais">
        <Button testID="abrir-demo" small kind="soft" icon="sparkles" title="Abrir demonstração" onPress={() => run(async () => { await enterDemo(); nav.dismissTo('/'); }, 'Demonstração aberta. Seus dados não mudam.')} />
        <Button small kind="danger" icon="trash" title="Apagar todos os dados" onPress={async () => { if (await confirm('Apagar tudo?', 'Contas, lançamentos, metas e simulações serão apagados deste aparelho. Faça um backup antes.', 'Apagar', true) && await confirm('Tem certeza?', 'Não há como desfazer sem um backup.', 'Apagar definitivamente', true)) await run(async () => { await clearPin(); await wipe(); nav.dismissTo('/'); }); }} />
      </Section>}
      <Sheet open={!!pin} onClose={() => setPinText(null)} title={pin?.step === 2 ? 'Repita o PIN' : 'Crie um PIN de 6 dígitos'}>{pin && <PinPad value={pin.value} onChange={pinChange} />}<Txt v="sm" center color={C.muted}>Sem o PIN não há como recuperar o acesso. Tenha um backup.</Txt></Sheet>
      <Sheet open={!!preview} onClose={() => setPreview(null)} title="Conferir backup" testID="previa-backup">
        {preview && <>
          <Txt color={C.muted}>{preview.exportedAt ? `Criado em ${new Date(preview.exportedAt).toLocaleDateString('pt-BR')}` : 'Sem data de criação'}</Txt>
          {preview.from && <Txt color={C.muted}>{`Lançamentos de ${formatDate(preview.from)} a ${formatDate(preview.to!)}`}</Txt>}
          {preview.counts.map((c) => <Item key={c.label} title={c.label} right={String(c.n)} />)}
          <Note icon="alert-triangle" tone={C.red}>Restaurar substitui todos os dados atuais.</Note>
          <Button testID="confirmar-restauracao" kind="danger" title="Substituir e restaurar" busy={busy} onPress={() => run(async () => { await restore(preview.data); setPreview(null); nav.dismissTo('/'); }, 'Backup restaurado.')} />
        </>}
      </Sheet>
    </Screen>
  );
}
