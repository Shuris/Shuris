import { BedDouble, CloudSun, Flame, FlaskConical, Hand, Heart, LucideIcon, RefreshCw, Utensils, Zap } from 'lucide-react-native';
import type { Topic } from '../data/understand';
import { colors } from '../theme';

export const TOPIC_ICON: Record<Topic['icon'], { icon: LucideIcon; color: string }> = {
  cycle: { icon: RefreshCw, color: colors.mint },
  hormone: { icon: FlaskConical, color: colors.lavender },
  pms: { icon: CloudSun, color: colors.sky },
  cramp: { icon: Flame, color: colors.rose },
  energy: { icon: Zap, color: colors.butter },
  sleep: { icon: BedDouble, color: colors.lavender },
  appetite: { icon: Utensils, color: colors.peach },
  touch: { icon: Hand, color: colors.sage },
  heart: { icon: Heart, color: colors.rose },
};

