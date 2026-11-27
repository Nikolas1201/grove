import type { GrowthStage, SpeciesId, TreeInstance } from './types';
import { getSpecies, STAGE_NAMES, STAGE_THRESHOLDS } from './species';

export interface GrowthSnapshot {
  stage: GrowthStage;
  stageName: string;
  overallProgress: number; // 0..1
  stageProgress: number; // 0..1 within current stage
  remainingSeconds: number;
  percentInt: number; // 0..100
}

export interface GrowthApplicationResult {
  tree: TreeInstance;
  previousStage: GrowthStage;
  newStage: GrowthStage;
  stagedUp: boolean;
  matured: boolean;
  carryoverSeconds: number;
}

export interface PlantTreeResult {
  tree: TreeInstance;
  remainingCarryoverSeconds: number;
  maturedImmediately: boolean;
}

export function calculateStage(growthSeconds: number, maturitySeconds: number): GrowthStage {
  if (maturitySeconds <= 0) return 5;
  const ratio = Math.max(0, growthSeconds) / maturitySeconds;
  if (ratio >= STAGE_THRESHOLDS[5]) return 5;
  if (ratio >= STAGE_THRESHOLDS[4]) return 4;
  if (ratio >= STAGE_THRESHOLDS[3]) return 3;
  if (ratio >= STAGE_THRESHOLDS[2]) return 2;
  if (ratio >= STAGE_THRESHOLDS[1]) return 1;
  return 0;
}

export function getGrowthSnapshot(growthSeconds: number, maturitySeconds: number): GrowthSnapshot {
  const safeTarget = Math.max(1, maturitySeconds);
  const clamped = Math.max(0, Math.min(growthSeconds, safeTarget));
  const overallProgress = clamped / safeTarget;
  const stage = calculateStage(clamped, safeTarget);

  let stageProgress = 1;
  if (stage < 5) {
    const start = STAGE_THRESHOLDS[stage];
    const end = STAGE_THRESHOLDS[stage + 1];
    const span = Math.max(0.0001, end - start);
    stageProgress = Math.max(0, Math.min(1, (overallProgress - start) / span));
  }

  return {
    stage,
    stageName: STAGE_NAMES[stage],
    overallProgress,
    stageProgress,
    remainingSeconds: Math.max(0, safeTarget - clamped),
    percentInt: Math.min(100, Math.floor(overallProgress * 100))
  };
}

export function assignForestSlot(
  matureIndex: number,
  visualSeed: number
): { x: number; layer: 0 | 1 | 2 } {
  const layer = (matureIndex % 3) as 0 | 1 | 2;
  // Deterministic jitter so trees never look stamped on a rigid grid
  const jitter = ((visualSeed % 47) - 23) * 0.9;
  const baseSpacing = 128;
  const layerOffset = layer === 0 ? 18 : layer === 1 ? 62 : 34;
  const x = Math.max(54, Math.round(78 + matureIndex * baseSpacing + layerOffset + jitter));
  return { x, layer };
}

export function applyFocusToTree(
  tree: TreeInstance,
  addedSeconds: number,
  tag: string,
  nowIso: string,
  existingMatureCount: number
): GrowthApplicationResult {
  const safeAdded = Math.max(0, Math.floor(addedSeconds));
  const previousStage = tree.stage;

  if (safeAdded === 0) {
    return {
      tree,
      previousStage,
      newStage: previousStage,
      stagedUp: false,
      matured: false,
      carryoverSeconds: 0
    };
  }

  const rawGrowth = tree.growthSeconds + safeAdded;
  const updatedTagSeconds: Record<string, number> = {
    ...tree.tagSeconds,
    [tag]: (tree.tagSeconds[tag] ?? 0) + safeAdded
  };

  if (rawGrowth >= tree.maturitySeconds) {
    const carryoverSeconds = rawGrowth - tree.maturitySeconds;
    const maturedTree: TreeInstance = {
      ...tree,
      growthSeconds: tree.maturitySeconds,
      stage: 5,
      status: 'mature',
      maturedAt: tree.maturedAt ?? nowIso,
      sessionCount: tree.sessionCount + 1,
      tagSeconds: updatedTagSeconds,
      forestSlot: tree.forestSlot ?? assignForestSlot(existingMatureCount, tree.visualSeed)
    };

    return {
      tree: maturedTree,
      previousStage,
      newStage: 5,
      stagedUp: previousStage < 5,
      matured: true,
      carryoverSeconds
    };
  }

  const newStage = calculateStage(rawGrowth, tree.maturitySeconds);
  const updatedTree: TreeInstance = {
    ...tree,
    growthSeconds: rawGrowth,
    stage: newStage,
    sessionCount: tree.sessionCount + 1,
    tagSeconds: updatedTagSeconds
  };

  return {
    tree: updatedTree,
    previousStage,
    newStage,
    stagedUp: newStage > previousStage,
    matured: false,
    carryoverSeconds: 0
  };
}

export function plantNewTree(
  speciesId: SpeciesId,
  carryoverSeconds: number,
  nowIso: string,
  existingMatureCount: number,
  options?: { id?: string; visualSeed?: number }
): PlantTreeResult {
  const spec = getSpecies(speciesId);
  const safeCarry = Math.max(0, Math.floor(carryoverSeconds));
  const appliedCarry = Math.min(safeCarry, spec.maturitySeconds);
  const remainingCarryoverSeconds = Math.max(0, safeCarry - appliedCarry);
  const visualSeed =
    options?.visualSeed ?? Math.floor(Math.random() * 900000) + 100000;
  const id =
    options?.id ??
    `tree-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const maturedImmediately = appliedCarry >= spec.maturitySeconds;
  const stage = calculateStage(appliedCarry, spec.maturitySeconds);

  const tree: TreeInstance = {
    id,
    speciesId,
    visualSeed,
    growthSeconds: appliedCarry,
    maturitySeconds: spec.maturitySeconds,
    stage,
    status: maturedImmediately ? 'mature' : 'growing',
    plantedAt: nowIso,
    maturedAt: maturedImmediately ? nowIso : undefined,
    sessionCount: 0,
    tagSeconds: {},
    forestSlot: maturedImmediately
      ? assignForestSlot(existingMatureCount, visualSeed)
      : undefined
  };

  return {
    tree,
    remainingCarryoverSeconds,
    maturedImmediately
  };
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatMinutesSummary(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  if (clamped < 60) {
    return clamped === 0 ? '0m' : '< 1m';
  }
  const totalMinutes = Math.floor(clamped / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}
