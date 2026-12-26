import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

const AuraSave = requireOptionalNativeModule<{ saveAs(uri: string, name: string, mime: string): Promise<boolean> }>('AuraSave');
export type Content = Uint8Array | string;
const sizeOf = (c: Content) => (typeof c === 'string' ? c.length * 2 : c.byteLength);
export class NoSpace extends Error { constructor() { super('Não há espaço livre suficiente no aparelho.'); } }

async function toCache(name: string, content: Content): Promise<File> {
  let free = Infinity;
  try { free = Paths.availableDiskSpace; } catch { /* sem informação: segue e trata o erro de escrita */ }
  if (free < sizeOf(content) * 2 + 1_000_000) throw new NoSpace();
  const f = new File(Paths.cache, name);
  if (f.exists) await f.delete();
  try {
    await f.write(content);
  } catch (e) {
    if (/ENOSPC|space/i.test(String(e))) throw new NoSpace();
    throw e;
  }
  return f;
}
const cleanup = async (f: File) => { try { if (f.exists) await f.delete(); } catch { /* o sistema limpa o cache */ } };

/** true quando salvou; false quando a pessoa cancelou. */
export async function saveToDevice(name: string, mime: string, content: Content): Promise<boolean> {
  if (!AuraSave) throw new Error('O seletor de destino não está disponível nesta instalação.');
  const f = await toCache(name, content);
  try { return await AuraSave.saveAs(f.uri, name, mime); } finally { await cleanup(f); }
}
export async function shareFile(name: string, mime: string, content: Content): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('O compartilhamento não está disponível neste aparelho.');
  // O arquivo fica no cache porque o app de destino pode lê-lo depois que o menu fecha.
  const f = await toCache(name, content);
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
}
/** Apaga exportações antigas do cache; roda ao abrir o app. */
export async function clearExportCache(): Promise<void> {
  try {
    for (const e of Paths.cache.list()) if (e instanceof File && e.name.startsWith('aura-')) await cleanup(e);
  } catch { /* não é essencial */ }
}
export async function pickTextFile(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
  if (r.canceled) return null;
  const f = new File(r.assets[0].uri);
  try { return await f.text(); } finally { await cleanup(f); }
}
