import { useIsFocused } from 'expo-router';

/**
 * Entering animation only when the screen is visible at mount.
 *
 * On Android, a Reanimated entering animation started while the screen is
 * covered (e.g. a list that appears behind the form that created its first
 * item) can stall and leave the view untouchable. Views that mount in the
 * background therefore appear without animation.
 */
export function useEntering<T>(animation: T): T | undefined {
  const focused = useIsFocused();
  return focused ? animation : undefined;
}
