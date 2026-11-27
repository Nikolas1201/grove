export type {
  SpeciesId,
  TimerMode,
  TimerStatus,
  GrowthStage,
  TreeInstance,
  FocusSession,
  ActiveTimerState,
  AppSettings,
  GroveStore,
  TrayAction,
  GroveAPI
} from '../../shared/types';

import type { GroveAPI } from '../../shared/types';

declare global {
  interface Window {
    groveAPI?: GroveAPI;
  }
}
