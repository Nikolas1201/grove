import { app, dialog, BrowserWindow } from 'electron';
import { promises as fs } from 'fs';
import { join } from 'path';
import type { GroveStore, SpeciesId, TreeInstance } from '../shared/types';

const DEFAULT_TAGS = ['Deep Work', 'Coding', 'Study', 'Writing', 'Reading', 'General'];

const VALID_SPECIES = new Set<SpeciesId>([
  'silver_birch',
  'coast_oak',
  'scots_pine',
  'japanese_maple',
  'cherry_blossom',
  'giant_redwood'
]);

function getStoreDir(): string {
  return process.env.GROVE_USER_DATA_DIR || app.getPath('userData');
}

export function getStorePath(): string {
  return join(getStoreDir(), 'grove-data.json');
}

export function createInitialStore(): GroveStore {
  const now = new Date().toISOString();
  const initialTree: TreeInstance = {
    id: `tree-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    speciesId: 'coast_oak',
    visualSeed: Math.floor(Math.random() * 900000) + 100000,
    growthSeconds: 0,
    maturitySeconds: 180 * 60,
    stage: 0,
    status: 'growing',
    plantedAt: now,
    sessionCount: 0,
    tagSeconds: {}
  };

  return {
    schemaVersion: 1,
    activeTreeId: initialTree.id,
    trees: [initialTree],
    sessions: [],
    timer: {
      status: 'idle',
      mode: 'countdown',
      tag: 'Deep Work',
      plannedSeconds: 25 * 60,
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
      soundVolume: 0.55,
      notificationsEnabled: true,
      minimizeToTray: true,
      tags: [...DEFAULT_TAGS]
    }
  };
}

function isValidStore(candidate: unknown): candidate is GroveStore {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  if (obj.schemaVersion !== 1) return false;
  if (!Array.isArray(obj.trees) || !Array.isArray(obj.sessions)) return false;
  if (!obj.timer || typeof obj.timer !== 'object') return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;

  for (const tree of obj.trees) {
    if (!tree || typeof tree !== 'object') return false;
    const t = tree as Record<string, unknown>;
    if (typeof t.id !== 'string' || !VALID_SPECIES.has(t.speciesId as SpeciesId)) return false;
    if (typeof t.growthSeconds !== 'number' || typeof t.maturitySeconds !== 'number') return false;
  }

  return true;
}

function recoverStoreAfterRestart(store: GroveStore): GroveStore {
  // Normalize optional settings introduced across versions
  const settings = {
    theme: store.settings.theme ?? 'system',
    defaultMode: store.settings.defaultMode ?? 'countdown',
    defaultMinutes:
      typeof store.settings.defaultMinutes === 'number' && store.settings.defaultMinutes >= 1
        ? Math.min(180, Math.round(store.settings.defaultMinutes))
        : 25,
    autoStartBreaks: Boolean(store.settings.autoStartBreaks),
    soundEnabled: store.settings.soundEnabled ?? true,
    soundVolume:
      typeof store.settings.soundVolume === 'number'
        ? Math.min(1, Math.max(0, store.settings.soundVolume))
        : 0.55,
    notificationsEnabled: store.settings.notificationsEnabled ?? true,
    minimizeToTray: store.settings.minimizeToTray ?? true,
    tags:
      Array.isArray(store.settings.tags) && store.settings.tags.length > 0
        ? store.settings.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : [...DEFAULT_TAGS]
  };

  let timer = { ...store.timer };

  // Reopening after crash/close restores an unfinished running focus session in paused state
  if (timer.status === 'running') {
    timer = {
      ...timer,
      status: 'paused',
      lastResumedEpochMs: null
    };
  } else if (timer.status === 'break') {
    timer = {
      ...timer,
      status: 'idle',
      accumulatedSeconds: 0,
      lastResumedEpochMs: null,
      startedAt: null,
      plannedSeconds: settings.defaultMinutes * 60
    };
  }

  return {
    ...store,
    timer,
    settings
  };
}

let writeChain: Promise<void> = Promise.resolve();

export function saveStoreAtomic(data: GroveStore): Promise<void> {
  writeChain = writeChain.then(async () => {
    const dir = getStoreDir();
    await fs.mkdir(dir, { recursive: true });
    const target = getStorePath();
    const tmp = `${target}.tmp`;
    const serialized = JSON.stringify(data, null, 2);
    await fs.writeFile(tmp, serialized, 'utf-8');
    try {
      await fs.rename(tmp, target);
    } catch {
      // On Windows, brief antivirus/file handle locks can reject atomic rename; retry once via copy+unlink fallback.
      await fs.copyFile(tmp, target);
      await fs.unlink(tmp).catch(() => undefined);
    }
  });
  return writeChain;
}

export async function loadStore(): Promise<GroveStore> {
  const filePath = getStorePath();
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed: unknown = JSON.parse(raw);
    if (isValidStore(parsed)) {
      const recovered = recoverStoreAfterRestart(parsed);
      await saveStoreAtomic(recovered);
      return recovered;
    }
  } catch {
    // Missing or unreadable file -> initialize fresh store
  }

  const fresh = createInitialStore();
  await saveStoreAtomic(fresh);
  return fresh;
}

export async function exportStoreBackup(
  win: BrowserWindow | null
): Promise<{ savedPath: string | null }> {
  const current = await loadStore();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const result = await dialog.showSaveDialog(win ?? undefined!, {
    title: 'Export Grove Backup',
    defaultPath: `grove-backup-${dateStamp}.json`,
    filters: [{ name: 'Grove JSON Backup', extensions: ['json'] }]
  });

  if (result.canceled || !result.filePath) {
    return { savedPath: null };
  }

  await fs.writeFile(result.filePath, JSON.stringify(current, null, 2), 'utf-8');
  return { savedPath: result.filePath };
}

export async function importStoreBackup(
  win: BrowserWindow | null
): Promise<{ store: GroveStore | null; error?: string }> {
  const result = await dialog.showOpenDialog(win ?? undefined!, {
    title: 'Import Grove Backup',
    properties: ['openFile'],
    filters: [{ name: 'Grove JSON Backup', extensions: ['json'] }]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { store: null };
  }

  try {
    const raw = await fs.readFile(result.filePaths[0], 'utf-8');
    const parsed: unknown = JSON.parse(raw);
    if (!isValidStore(parsed)) {
      return { store: null, error: 'Selected file is not a valid Grove backup (schemaVersion 1).' };
    }
    const recovered = recoverStoreAfterRestart(parsed);
    await saveStoreAtomic(recovered);
    return { store: recovered };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse backup JSON.';
    return { store: null, error: message };
  }
}
