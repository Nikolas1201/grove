export type SpeciesId =
  | 'silver_birch'
  | 'coast_oak'
  | 'scots_pine'
  | 'japanese_maple'
  | 'cherry_blossom'
  | 'giant_redwood';

export type TimerMode = 'countdown' | 'stopwatch';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'break';

export type GrowthStage = 0 | 1 | 2 | 3 | 4 | 5;

export interface TreeInstance {
  id: string;
  speciesId: SpeciesId;
  nickname?: string;
  visualSeed: number;
  growthSeconds: number;
  maturitySeconds: number;
  stage: GrowthStage;
  status: 'growing' | 'mature';
  plantedAt: string; // ISO-8601
  maturedAt?: string; // ISO-8601
  sessionCount: number;
  tagSeconds: Record<string, number>;
  forestSlot?: { x: number; layer: 0 | 1 | 2 };
}

export interface FocusSession {
  id: string;
  treeId: string;
  mode: TimerMode;
  plannedSeconds?: number;
  elapsedSeconds: number;
  tag: string;
  startedAt: string;
  endedAt: string;
  completedTarget: boolean;
}

export interface ActiveTimerState {
  status: TimerStatus;
  mode: TimerMode;
  tag: string;
  plannedSeconds: number;
  accumulatedSeconds: number;
  lastResumedEpochMs: number | null;
  startedAt: string | null;
  carryoverSeconds: number;
}

export interface AppSettings {
  theme: 'system' | 'light' | 'dark';
  defaultMode: TimerMode;
  defaultMinutes: number;
  autoStartBreaks: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  notificationsEnabled: boolean;
  minimizeToTray: boolean;
  tags: string[];
}

export interface GroveStore {
  schemaVersion: 1;
  activeTreeId: string | null;
  trees: TreeInstance[];
  sessions: FocusSession[];
  timer: ActiveTimerState;
  settings: AppSettings;
}

export type TrayAction = 'toggle' | 'mini' | 'quick25';

export interface GroveAPI {
  store: {
    load: () => Promise<GroveStore>;
    save: (data: GroveStore) => Promise<void>;
    exportBackup: () => Promise<{ savedPath: string | null }>;
    importBackup: () => Promise<{ store: GroveStore | null; error?: string }>;
  };
  window: {
    setMiniMode: (enabled: boolean) => Promise<void>;
    getMiniMode: () => Promise<boolean>;
    hideToTray: () => Promise<void>;
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<void>;
    close: () => Promise<void>;
  };
  tray: {
    update: (payload: { status: TimerStatus; tooltip: string }) => void;
  };
  notify: {
    show: (payload: { title: string; body: string }) => void;
  };
  onTrayAction: (cb: (action: TrayAction) => void) => () => void;
  onPowerSuspend: (cb: () => void) => () => void;
  onMiniModeChanged: (cb: (enabled: boolean) => void) => () => void;
}
