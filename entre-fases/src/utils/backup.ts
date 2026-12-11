import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { AppData } from '../store';
import { useStore } from '../store';
import { todayKey } from './date';

/**
 * Backup manual em arquivo JSON. Nada é enviado a servidores:
 * o arquivo é gerado no aparelho e você escolhe onde guardar.
 */

const KEYS: (keyof AppData)[] = ['profile', 'settings', 'periods', 'importantDates', 'memories', 'favorites', 'future', 'done', 'shown', 'daily'];

export function snapshot(): AppData & { app: string; exportedAt: string } {
  const s = useStore.getState();
  const data = Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as AppData;
  return { app: 'entre-fases', exportedAt: new Date().toISOString(), ...data };
}

export async function exportBackup(): Promise<'shared' | 'downloaded' | 'unavailable'> {
  const json = JSON.stringify(snapshot(), null, 2);
  const name = `entre-fases-backup-${todayKey()}.json`;
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return 'downloaded';
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(json);
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Salvar backup do Entre Fases' });
  return 'shared';
}

export async function pickBackup(): Promise<Partial<AppData> | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const text = asset.file ? await asset.file.text() : await new File(asset.uri).text();
  const data = JSON.parse(text);
  if (!data || data.app !== 'entre-fases' || typeof data.profile !== 'object') throw new Error('Arquivo não reconhecido');
  const out: Partial<AppData> = {};
  for (const k of KEYS) if (k in data) (out as Record<string, unknown>)[k] = data[k];
  return out;
}
