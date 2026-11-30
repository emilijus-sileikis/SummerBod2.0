import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState } from '../types';
import { createInitialState, hydrateState } from './backup';

export {
  CURRENT_VERSION,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  createInitialState,
  escapeCSVCell,
  exportStateJSON,
  exportWorkoutsCSV,
  hydrateState,
  parseImportedJSON,
} from './backup';

const STORAGE_KEY = 'summerbod_mobile_state_v1';

export async function loadStateAsync(): Promise<AppState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return hydrateState(parsed);
  } catch {
    return createInitialState();
  }
}

export async function saveStateAsync(state: AppState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors gracefully
  }
}
