import Constants from 'expo-constants';
import { Platform } from 'expo-modules-core';

/**
 * Where the app's own server routes live (/voice, /dz). Set EXPO_PUBLIC_API_URL for an installed build;
 * during development it is the Expo dev server the phone loaded the app from.
 */
export const API =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : `http://${Constants.expoConfig?.hostUri ?? 'localhost:8081'}`);
