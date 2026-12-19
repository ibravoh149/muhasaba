import { Platform } from 'react-native';

/** One push transition on both platforms: Android's default is abrupt next to iOS. */
export const STACK_ANIMATION = Platform.OS === 'android' ? ('ios_from_right' as const) : ('default' as const);
