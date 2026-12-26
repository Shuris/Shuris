/** Prévia no navegador: baixa pelo próprio navegador. O app Android usa files.ts. */
export type Content = Uint8Array | string;
export class NoSpace extends Error {}
export async function saveToDevice(name: string, mime: string, content: Content): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([content as BlobPart], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}
export const shareFile = async (name: string, mime: string, content: Content) => { await saveToDevice(name, mime, content); };
export async function clearExportCache() {}
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'application/json,.json';
    i.onchange = () => (i.files?.[0] ? i.files[0].text().then(resolve) : resolve(null));
    i.oncancel = () => resolve(null);
    i.click();
  });
}
