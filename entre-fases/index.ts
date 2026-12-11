import 'expo-router/entry';
import { registerWidget } from './src/widget/register';

// Widget da tela inicial (só Android; nos outros sistemas não faz nada).
registerWidget();
