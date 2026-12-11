import { Alert, Platform } from 'react-native';

/** Pede confirmação antes de ações destrutivas (Android/iOS: Alert; web: confirm). */
export function confirm(title: string, message: string, onOk: () => void, okLabel = 'Confirmar') {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    if (window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}
