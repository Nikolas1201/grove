import { describe, expect, it } from 'vitest';
import {
  applyFocusToTree,
  calculateStage,
  formatClock,
  formatMinutesSummary,
  getGrowthSnapshot,
  plantNewTree
} from '../src/renderer/core/growth';
import {
  getNextLockedSpecies,
  getSpecies,
  getUnlockedSpecies,
  isSpeciesUnlocked
} from '../src/renderer/core/species';

describe('growth progression & species unlocks', () => {
  it('computes exact 6-stage thresholds (0..5)', () => {
    const target = 1000;
    expect(calculateStage(0, target)).toBe(0);
    expect(calculateStage(79, target)).toBe(0);
    expect(calculateStage(80, target)).toBe(1);
    expect(calculateStage(219, target)).toBe(1);
    expect(calculateStage(220, target)).toBe(2);
    expect(calculateStage(449, target)).toBe(2);
    expect(calculateStage(450, target)).toBe(3);
    expect(calculateStage(719, target)).toBe(3);
    expect(calculateStage(720, target)).toBe(4);
    expect(calculateStage(999, target)).toBe(4);
    expect(calculateStage(1000, target)).toBe(5);
    expect(calculateStage(1500, target)).toBe(5);
  });

  it('interpolates intra-stage progress smoothly between 0 and 1', () => {
    // Stage 1 spans 8% to 22% (width = 14%) -> 15% overall = 0.5 stageProgress
    const snap = getGrowthSnapshot(150, 1000);
    expect(snap.stage).toBe(1);
    expect(snap.overallProgress).toBeCloseTo(0.15, 4);
    expect(snap.stageProgress).toBeCloseTo(0.5, 4);
    expect(snap.percentInt).toBe(15);

    const matureSnap = getGrowthSnapshot(1000, 1000);
    expect(matureSnap.stage).toBe(5);
    expect(matureSnap.stageProgress).toBe(1);
    expect(matureSnap.remainingSeconds).toBe(0);
  });

  it('banks focus seconds across multiple sessions and matures with exact carryover', () => {
    const planted = plantNewTree('silver_birch', 0, '2026-11-27T10:00:00.000Z', 0, {
      id: 'tree-birch-1',
      visualSeed: 424242
    });
    expect(planted.tree.maturitySeconds).toBe(7200);
    expect(planted.tree.stage).toBe(0);

    // Session 1: 30 min (1800s -> 25% -> stage 2)
    const r1 = applyFocusToTree(planted.tree, 1800, 'Coding', '2026-11-27T10:30:00.000Z', 0);
    expect(r1.matured).toBe(false);
    expect(r1.stagedUp).toBe(true);
    expect(r1.newStage).toBe(2);
    expect(r1.carryoverSeconds).toBe(0);
    expect(r1.tree.sessionCount).toBe(1);
    expect(r1.tree.tagSeconds.Coding).toBe(1800);

    // Session 2: 100 min (6000s -> total 7800s -> matures at 7200s with 600s carryover)
    const r2 = applyFocusToTree(r1.tree, 6000, 'Deep Work', '2026-11-27T12:10:00.000Z', 0);
    expect(r2.matured).toBe(true);
    expect(r2.newStage).toBe(5);
    expect(r2.tree.status).toBe('mature');
    expect(r2.tree.growthSeconds).toBe(7200);
    expect(r2.carryoverSeconds).toBe(600);
    expect(r2.tree.forestSlot).toBeDefined();
    expect(r2.tree.maturedAt).toBe('2026-11-27T12:10:00.000Z');

    // Plant next seed (Scots Pine unlocked now with 1 mature tree) and apply 600s carryover
    const next = plantNewTree('scots_pine', r2.carryoverSeconds, '2026-11-27T12:12:00.000Z', 1, {
      id: 'tree-pine-2',
      visualSeed: 999999
    });
    expect(next.tree.growthSeconds).toBe(600);
    expect(next.remainingCarryoverSeconds).toBe(0);
    expect(next.maturedImmediately).toBe(false);
    expect(next.tree.maturitySeconds).toBe(240 * 60);
  });

  it('enforces local species unlock thresholds (0, 0, 1, 2, 4, 6)', () => {
    expect(getUnlockedSpecies(0).map((s) => s.id)).toEqual(['silver_birch', 'coast_oak']);
    expect(getNextLockedSpecies(0)?.id).toBe('scots_pine');

    expect(isSpeciesUnlocked('scots_pine', 0)).toBe(false);
    expect(isSpeciesUnlocked('scots_pine', 1)).toBe(true);
    expect(isSpeciesUnlocked('japanese_maple', 2)).toBe(true);
    expect(isSpeciesUnlocked('cherry_blossom', 3)).toBe(false);
    expect(isSpeciesUnlocked('cherry_blossom', 4)).toBe(true);
    expect(isSpeciesUnlocked('giant_redwood', 5)).toBe(false);
    expect(isSpeciesUnlocked('giant_redwood', 6)).toBe(true);
    expect(getNextLockedSpecies(6)).toBeNull();
    expect(getSpecies('giant_redwood').maturityMinutes).toBe(360);
  });

  it('formats clock and summary durations accurately', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(1500)).toBe('25:00');
    expect(formatClock(3665)).toBe('1:01:05');
    expect(formatMinutesSummary(0)).toBe('0m');
    expect(formatMinutesSummary(45)).toBe('< 1m');
    expect(formatMinutesSummary(1500)).toBe('25m');
    expect(formatMinutesSummary(7200)).toBe('2h');
    expect(formatMinutesSummary(8100)).toBe('2h 15m');
  });
});
