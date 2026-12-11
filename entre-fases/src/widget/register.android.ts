/**
 * O módulo do widget só existe no app instalado (APK). No Expo Go ele não está
 * presente, então carregamos sob demanda e ignoramos a falha.
 */
export function registerWidget(): void {
  try {
    (require('./native') as typeof import('./native')).register();
  } catch {
    // Expo Go ou build sem o módulo nativo: sem widget.
  }
}
