import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

/** PIN guardado só como hash com sal, no Keystore do Android via SecureStore. Nunca entra no backup. */
const KEY = 'aura.pin', FAIL = 'aura.pin.fails';
const ROUNDS = 200;
async function derive(pin: string, salt: string): Promise<string> {
  let h = `${salt}:${pin}`;
  for (let i = 0; i < ROUNDS; i++) h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, h + salt);
  return h;
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export async function setPin(pin: string) {
  const salt = hex(await Crypto.getRandomBytesAsync(16));
  await SecureStore.setItemAsync(KEY, `${salt}$${await derive(pin, salt)}`);
  await SecureStore.deleteItemAsync(FAIL);
}
export const clearPin = async () => { await SecureStore.deleteItemAsync(KEY); await SecureStore.deleteItemAsync(FAIL); };
export const hasPin = async () => !!(await SecureStore.getItemAsync(KEY));

/** Após 5 erros, a espera dobra a cada tentativa (30 s, 60 s, 120 s…, até 1 h). */
export async function lockedFor(now = Date.now()): Promise<number> {
  const v = await SecureStore.getItemAsync(FAIL);
  if (!v) return 0;
  const [n, at] = v.split(':').map(Number);
  if (n < 5) return 0;
  return Math.max(0, at + Math.min(3600, 30 * 2 ** (n - 5)) * 1000 - now);
}
export async function checkPin(pin: string): Promise<boolean> {
  if ((await lockedFor()) > 0) return false;
  const saved = await SecureStore.getItemAsync(KEY);
  if (!saved) return true;
  const [salt, hash] = saved.split('$');
  if ((await derive(pin, salt)) === hash) { await SecureStore.deleteItemAsync(FAIL); return true; }
  const n = Number((await SecureStore.getItemAsync(FAIL))?.split(':')[0] ?? 0) + 1;
  await SecureStore.setItemAsync(FAIL, `${n}:${Date.now()}`);
  return false;
}
export const biometricsAvailable = async () => (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
export const askBiometrics = async () =>
  (await LocalAuthentication.authenticateAsync({ promptMessage: 'Desbloquear o Aura', cancelLabel: 'Usar PIN', disableDeviceFallback: true })).success;
