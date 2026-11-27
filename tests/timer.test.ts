import { describe, expect, it } from 'vitest';
import type { GroveStore } from '../src/renderer/core/types';
import {
  checkpointTimer,
  finishBreakTimer,
  finishFocusSession,
  getDisplaySeconds,
  getLiveElapsedSeconds,
  isBreakComplete,
  isCountdownComplete,
  pauseTimer,
  resumeTimer,
  startBreakTimer,
  startFocusSession
} from '../src/renderer/core/timer';
import { plantNewTree } from '../src/renderer/core/growth';

function makeStore(): GroveStore {
  const { tree } = plantNewTree('coast_oak', 0, '2026-11-27T09:00:00.000Z', 0, {
    id: 'tree-1',
    visualSeed: 123456
  });
  return {
    schemaVersion: 1,
    activeTreeId: tree.id,
    trees: [tree],
    sessions: [],
    timer: {
      status: 'idle',
      mode: 'countdown',
      tag: 'Deep Work',
      plannedSeconds: 1500,
      accumulatedSeconds: 0,
      lastResumedEpochMs: null,
      startedAt: null,
      carryoverSeconds: 0
    },
    settings: {
      theme: 'system',
      defaultMode: 'countdown',
      defaultMinutes: 25,
      autoStartBreaks: false,
      soundEnabled: true,
      soundVolume: 0.5,
      notificationsEnabled: true,
      minimizeToTray: true,
      tags: ['Deep Work', 'Coding']
    }
  };
}

describe('drift-free timer engine', () => {
  it('pauses and resumes without losing or drifting seconds', () => {
    const t0 = 1_700_000_000_000;
    const base = makeStore().timer;

    // Start 25m countdown
    let timer = startFocusSession(base, { mode: 'countdown', plannedSeconds: 1500, tag: 'Coding' }, t0);
    expect(getLiveElapsedSeconds(timer, t0 + 125_400)).toBe(125);
    expect(getDisplaySeconds(timer, t0 + 125_400)).toBe(1375);

    // Checkpoint every 5s without sub-second drift
    timer = checkpointTimer(timer, t0 + 125_400);
    expect(timer.accumulatedSeconds).toBe(125);
    expect(timer.lastResumedEpochMs).toBe(t0 + 125_000);
    // 0.7s later (total 126.1s from start) should read 126s
    expect(getLiveElapsedSeconds(timer, t0 + 126_100)).toBe(126);

    // Pause at +300s
    timer = pauseTimer(timer, t0 + 300_000);
    expect(timer.status).toBe('paused');
    expect(timer.accumulatedSeconds).toBe(300);
    expect(timer.lastResumedEpochMs).toBeNull();

    // Waiting 10 minutes while paused must NOT advance timer
    expect(getLiveElapsedSeconds(timer, t0 + 900_000)).toBe(300);
    expect(getDisplaySeconds(timer, t0 + 900_000)).toBe(1200);

    // Resume at +900s and run another 1200s -> hits exact 1500s target
    timer = resumeTimer(timer, t0 + 900_000);
    expect(isCountdownComplete(timer, t0 + 2_099_000)).toBe(false);
    expect(isCountdownComplete(timer, t0 + 2_100_000)).toBe(true);
    expect(getDisplaySeconds(timer, t0 + 2_105_000)).toBe(0);
  });

  it('banks exact earned seconds on early stop with zero penalty', () => {
    const t0 = 1_700_000_000_000;
    const store = makeStore();
    const running = startFocusSession(
      store.timer,
      { mode: 'countdown', plannedSeconds: 1500, tag: 'Coding' },
      t0
    );
    const paused = pauseTimer(running, t0 + 487_000); // 8m 7s earned

    const outcome = finishFocusSession(
      { ...store, timer: paused },
      { completedTarget: false, nowMs: t0 + 490_000, sessionId: 'sess-early-1' }
    );

    expect(outcome.elapsedSeconds).toBe(487);
    expect(outcome.session?.completedTarget).toBe(false);
    expect(outcome.session?.elapsedSeconds).toBe(487);
    expect(outcome.store.trees[0].growthSeconds).toBe(487);
    expect(outcome.store.trees[0].status).toBe('growing');
    expect(outcome.store.timer.status).toBe('idle');
    expect(outcome.store.sessions).toHaveLength(1);
  });

  it('supports flow / stopwatch mode and banks all elapsed seconds', () => {
    const t0 = 1_700_000_000_000;
    const store = makeStore();
    const running = startFocusSession(store.timer, { mode: 'stopwatch', tag: 'Study' }, t0);

    expect(getDisplaySeconds(running, t0 + 920_000)).toBe(920);
    expect(isCountdownComplete(running, t0 + 9_999_000)).toBe(false);

    const outcome = finishFocusSession(
      { ...store, timer: running },
      { completedTarget: false, nowMs: t0 + 920_000 }
    );
    expect(outcome.elapsedSeconds).toBe(920);
    expect(outcome.store.trees[0].growthSeconds).toBe(920);
    expect(outcome.store.trees[0].tagSeconds.Study).toBe(920);
  });

  it('handles break timer countdown and completion cleanly', () => {
    const t0 = 1_700_000_000_000;
    const base = makeStore().timer;
    const onBreak = startBreakTimer(base, 5, t0);
    expect(onBreak.status).toBe('break');
    expect(getDisplaySeconds(onBreak, t0 + 120_000)).toBe(180);
    expect(isBreakComplete(onBreak, t0 + 299_000)).toBe(false);
    expect(isBreakComplete(onBreak, t0 + 300_000)).toBe(true);

    const backIdle = finishBreakTimer(onBreak, 1500);
    expect(backIdle.status).toBe('idle');
    expect(backIdle.plannedSeconds).toBe(1500);
  });

  it('auto-completes countdown at exact plannedSeconds, matures tree, and preserves carryover', () => {
    const t0 = 1_700_000_000_000;
    const base = makeStore();
    // Put tree 10 minutes (600s) away from maturity (10800s target)
    base.trees[0].growthSeconds = 10200;
    base.trees[0].stage = 4;

    const running = startFocusSession(
      base.timer,
      { mode: 'countdown', plannedSeconds: 1500, tag: 'Deep Work' },
      t0
    );
    const outcome = finishFocusSession(
      { ...base, timer: running },
      { completedTarget: true, nowMs: t0 + 1_501_200, sessionId: 'sess-mature-1' }
    );

    expect(outcome.elapsedSeconds).toBe(1500);
    expect(outcome.matured).toBe(true);
    expect(outcome.maturedTree?.status).toBe('mature');
    expect(outcome.store.activeTreeId).toBeNull();
    expect(outcome.store.timer.carryoverSeconds).toBe(900); // 15m overflow
  });
});
