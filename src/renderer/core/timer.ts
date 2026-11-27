import type {
  ActiveTimerState,
  FocusSession,
  GroveStore,
  GrowthStage,
  TimerMode,
  TreeInstance
} from './types';
import { applyFocusToTree } from './growth';

export function getLiveElapsedSeconds(timer: ActiveTimerState, nowMs: number): number {
  if (
    (timer.status === 'running' || timer.status === 'break') &&
    timer.lastResumedEpochMs !== null
  ) {
    const delta = Math.max(0, Math.floor((nowMs - timer.lastResumedEpochMs) / 1000));
    return timer.accumulatedSeconds + delta;
  }
  return timer.accumulatedSeconds;
}

export function getDisplaySeconds(timer: ActiveTimerState, nowMs: number): number {
  const elapsed = getLiveElapsedSeconds(timer, nowMs);
  if (timer.status === 'break') {
    return Math.max(0, timer.plannedSeconds - elapsed);
  }
  if (timer.mode === 'countdown') {
    if (timer.status === 'idle') return timer.plannedSeconds;
    return Math.max(0, timer.plannedSeconds - elapsed);
  }
  return timer.status === 'idle' ? 0 : elapsed;
}

export function isCountdownComplete(timer: ActiveTimerState, nowMs: number): boolean {
  if (timer.status !== 'running' || timer.mode !== 'countdown') return false;
  return getLiveElapsedSeconds(timer, nowMs) >= timer.plannedSeconds;
}

export function isBreakComplete(timer: ActiveTimerState, nowMs: number): boolean {
  if (timer.status !== 'break') return false;
  return getLiveElapsedSeconds(timer, nowMs) >= timer.plannedSeconds;
}

export function startFocusSession(
  timer: ActiveTimerState,
  params: { mode?: TimerMode; plannedSeconds?: number; tag?: string },
  nowMs: number
): ActiveTimerState {
  const mode = params.mode ?? timer.mode;
  const plannedSeconds =
    params.plannedSeconds !== undefined
      ? Math.max(60, Math.min(180 * 60, Math.round(params.plannedSeconds)))
      : timer.plannedSeconds;
  const tag = params.tag ?? timer.tag;

  return {
    ...timer,
    status: 'running',
    mode,
    tag,
    plannedSeconds,
    accumulatedSeconds: 0,
    lastResumedEpochMs: nowMs,
    startedAt: new Date(nowMs).toISOString()
  };
}

export function pauseTimer(timer: ActiveTimerState, nowMs: number): ActiveTimerState {
  if (timer.status !== 'running') return timer;
  const committed = getLiveElapsedSeconds(timer, nowMs);
  return {
    ...timer,
    status: 'paused',
    accumulatedSeconds: committed,
    lastResumedEpochMs: null
  };
}

export function resumeTimer(timer: ActiveTimerState, nowMs: number): ActiveTimerState {
  if (timer.status !== 'paused') return timer;
  return {
    ...timer,
    status: 'running',
    lastResumedEpochMs: nowMs
  };
}

// Drift-free 5s disk checkpoint: advances lastResumedEpochMs only by whole seconds committed
export function checkpointTimer(timer: ActiveTimerState, nowMs: number): ActiveTimerState {
  if (timer.status !== 'running' || timer.lastResumedEpochMs === null) {
    return timer;
  }
  const wholeSeconds = Math.max(0, Math.floor((nowMs - timer.lastResumedEpochMs) / 1000));
  if (wholeSeconds === 0) return timer;
  return {
    ...timer,
    accumulatedSeconds: timer.accumulatedSeconds + wholeSeconds,
    lastResumedEpochMs: timer.lastResumedEpochMs + wholeSeconds * 1000
  };
}

export function startBreakTimer(
  timer: ActiveTimerState,
  breakMinutes: number,
  nowMs: number
): ActiveTimerState {
  return {
    ...timer,
    status: 'break',
    plannedSeconds: Math.max(60, Math.round(breakMinutes * 60)),
    accumulatedSeconds: 0,
    lastResumedEpochMs: nowMs,
    startedAt: new Date(nowMs).toISOString()
  };
}

export function finishBreakTimer(
  timer: ActiveTimerState,
  restorePlannedSeconds: number
): ActiveTimerState {
  return {
    ...timer,
    status: 'idle',
    plannedSeconds: restorePlannedSeconds,
    accumulatedSeconds: 0,
    lastResumedEpochMs: null,
    startedAt: null
  };
}

export interface EndSessionOutcome {
  store: GroveStore;
  session: FocusSession | null;
  elapsedSeconds: number;
  stagedUp: boolean;
  previousStage: GrowthStage | null;
  newStage: GrowthStage | null;
  matured: boolean;
  maturedTree: TreeInstance | null;
}

export function finishFocusSession(
  store: GroveStore,
  options: { completedTarget: boolean; nowMs: number; sessionId?: string }
): EndSessionOutcome {
  const { timer } = store;
  const activeTree = store.trees.find((t) => t.id === store.activeTreeId) ?? null;

  const rawElapsed =
    options.completedTarget && timer.mode === 'countdown'
      ? timer.plannedSeconds
      : getLiveElapsedSeconds(timer, options.nowMs);

  const resetTimerBase: ActiveTimerState = {
    ...timer,
    status: 'idle',
    accumulatedSeconds: 0,
    lastResumedEpochMs: null,
    startedAt: null
  };

  if (rawElapsed <= 0 || !activeTree) {
    return {
      store: { ...store, timer: resetTimerBase },
      session: null,
      elapsedSeconds: 0,
      stagedUp: false,
      previousStage: activeTree?.stage ?? null,
      newStage: activeTree?.stage ?? null,
      matured: false,
      maturedTree: null
    };
  }

  const nowIso = new Date(options.nowMs).toISOString();
  const matureCount = store.trees.filter((t) => t.status === 'mature').length;

  const growthResult = applyFocusToTree(
    activeTree,
    rawElapsed,
    timer.tag || 'General',
    nowIso,
    matureCount
  );

  const session: FocusSession = {
    id:
      options.sessionId ??
      `sess-${options.nowMs.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    treeId: activeTree.id,
    mode: timer.mode,
    plannedSeconds: timer.mode === 'countdown' ? timer.plannedSeconds : undefined,
    elapsedSeconds: rawElapsed,
    tag: timer.tag || 'General',
    startedAt: timer.startedAt ?? nowIso,
    endedAt: nowIso,
    completedTarget: options.completedTarget
  };

  const nextTrees = store.trees.map((t) =>
    t.id === activeTree.id ? growthResult.tree : t
  );

  const nextTimer: ActiveTimerState = {
    ...resetTimerBase,
    carryoverSeconds: timer.carryoverSeconds + growthResult.carryoverSeconds
  };

  const nextStore: GroveStore = {
    ...store,
    activeTreeId: growthResult.matured ? null : activeTree.id,
    trees: nextTrees,
    sessions: [session, ...store.sessions],
    timer: nextTimer
  };

  return {
    store: nextStore,
    session,
    elapsedSeconds: rawElapsed,
    stagedUp: growthResult.stagedUp,
    previousStage: growthResult.previousStage,
    newStage: growthResult.newStage,
    matured: growthResult.matured,
    maturedTree: growthResult.matured ? growthResult.tree : null
  };
}
