import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Minimize2,
  Minus,
  Settings,
  Sprout,
  Square,
  Trees,
  X
} from 'lucide-react';
import type { AppSettings, GroveStore, SpeciesId, TimerMode, TreeInstance } from './core/types';
import {
  calculateStage,
  formatClock,
  getGrowthSnapshot,
  plantNewTree
} from './core/growth';
import { getSpecies, SPECIES_LIST, STAGE_NAMES } from './core/species';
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
} from './core/timer';
import { playChime, type ChimeKind } from './core/audio';
import { GrowView } from './components/GrowView';
import { MiniTimerView } from './components/MiniTimerView';
import { ForestView } from './components/ForestView';
import { StatsView } from './components/StatsView';
import { SettingsView } from './components/SettingsView';
import { SpeciesModal } from './components/SpeciesModal';
import { MaturityModal } from './components/MaturityModal';

type NavView = 'grow' | 'forest' | 'stats' | 'settings';

const FALLBACK_STORAGE_KEY = 'grove-local-store-v1';

function createFallbackStore(): GroveStore {
  const { tree } = plantNewTree('coast_oak', 0, new Date().toISOString(), 0);
  return {
    schemaVersion: 1,
    activeTreeId: tree.id,
    trees: [tree],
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
      tags: ['Deep Work', 'Coding', 'Study', 'Writing', 'Reading', 'General']
    }
  };
}

export const App: React.FC = () => {
  const [store, setStore] = useState<GroveStore | null>(null);
  const [activeView, setActiveView] = useState<NavView>('grow');
  const [isMiniMode, setIsMiniMode] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [speciesModalOpen, setSpeciesModalOpen] = useState(false);
  const [maturedModalTree, setMaturedModalTree] = useState<TreeInstance | null>(null);
  const [newlyUnlockedName, setNewlyUnlockedName] = useState<string | null>(null);
  const [recentCompletion, setRecentCompletion] = useState<{
    elapsedSeconds: number;
    completedTarget: boolean;
  } | null>(null);

  const storeRef = useRef<GroveStore | null>(null);
  storeRef.current = store;

  const lastNotifiedStageRef = useRef<number | null>(null);
  const lastTrayTickRef = useRef<number>(0);

  const persistStore = useCallback((next: GroveStore) => {
    setStore(next);
    storeRef.current = next;
    if (window.groveAPI) {
      void window.groveAPI.store.save(next);
    } else {
      try {
        localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors in browser fallback
      }
    }
  }, []);

  // Initial load
  useEffect(() => {
    let active = true;
    const init = async () => {
      if (window.groveAPI) {
        const [loaded, mini] = await Promise.all([
          window.groveAPI.store.load(),
          window.groveAPI.window.getMiniMode()
        ]);
        if (!active) return;
        setStore(loaded);
        storeRef.current = loaded;
        setIsMiniMode(mini);
      } else {
        const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
        const loaded = raw ? (JSON.parse(raw) as GroveStore) : createFallbackStore();
        if (!active) return;
        setStore(loaded);
        storeRef.current = loaded;
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  // Theme sync (System / Light / Dark)
  useEffect(() => {
    const pref = store?.settings.theme ?? 'system';
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark = pref === 'dark' || (pref === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [store?.settings.theme]);

  const notify = useCallback((title: string, body: string) => {
    const current = storeRef.current;
    if (!current?.settings.notificationsEnabled) return;
    window.groveAPI?.notify.show({ title, body });
  }, []);

  const chime = useCallback((kind: ChimeKind) => {
    const current = storeRef.current;
    if (!current) return;
    playChime(kind, current.settings.soundVolume, current.settings.soundEnabled);
  }, []);

  const handleFinishSession = useCallback(
    (completedTarget: boolean, atMs: number = Date.now()) => {
      const current = storeRef.current;
      if (!current) return;

      const prevMatureCount = current.trees.filter((t) => t.status === 'mature').length;
      const outcome = finishFocusSession(current, {
        completedTarget,
        nowMs: atMs
      });
      let nextStore = outcome.store;

      if (outcome.matured && outcome.maturedTree) {
        const nextMatureCount = nextStore.trees.filter((t) => t.status === 'mature').length;
        const unlockedNow = SPECIES_LIST.find(
          (s) => s.unlockMatureCount > prevMatureCount && s.unlockMatureCount <= nextMatureCount
        );
        setNewlyUnlockedName(unlockedNow?.name ?? null);
        setMaturedModalTree(outcome.maturedTree);
        setRecentCompletion(null);
        chime('treeMatured');
        notify(
          `${getSpecies(outcome.maturedTree.speciesId).name} matured`,
          'Your tree has joined your permanent Forest. Pick a new seed when ready.'
        );
        if (isMiniMode && window.groveAPI) {
          void window.groveAPI.window.setMiniMode(false);
        }
      } else if (outcome.elapsedSeconds > 0) {
        if (outcome.stagedUp && outcome.newStage !== null) {
          chime('stageUp');
          notify(
            `Tree reached ${STAGE_NAMES[outcome.newStage]}`,
            `Banked ${Math.max(1, Math.round(outcome.elapsedSeconds / 60))}m into your active tree.`
          );
        } else if (completedTarget) {
          chime('sessionComplete');
          notify(
            'Focus session complete',
            `Banked ${Math.round(outcome.elapsedSeconds / 60)}m into your active tree.`
          );
        }

        if (completedTarget && current.settings.autoStartBreaks) {
          nextStore = {
            ...nextStore,
            timer: startBreakTimer(nextStore.timer, 5, atMs)
          };
          setRecentCompletion(null);
        } else {
          setRecentCompletion({
            elapsedSeconds: outcome.elapsedSeconds,
            completedTarget
          });
        }
      }

      lastNotifiedStageRef.current = null;
      persistStore(nextStore);
    },
    [chime, isMiniMode, notify, persistStore]
  );

  const handleStart = useCallback(() => {
    const current = storeRef.current;
    if (!current || !current.activeTreeId) {
      setSpeciesModalOpen(true);
      return;
    }
    const now = Date.now();
    const active = current.trees.find((t) => t.id === current.activeTreeId);
    lastNotifiedStageRef.current = active?.stage ?? 0;
    setRecentCompletion(null);
    setNowMs(now);
    persistStore({
      ...current,
      timer: startFocusSession(current.timer, {}, now)
    });
  }, [persistStore]);

  const handlePause = useCallback(() => {
    const current = storeRef.current;
    if (!current || current.timer.status !== 'running') return;
    const now = Date.now();
    setNowMs(now);
    persistStore({
      ...current,
      timer: pauseTimer(current.timer, now)
    });
  }, [persistStore]);

  const handleResume = useCallback(() => {
    const current = storeRef.current;
    if (!current || current.timer.status !== 'paused') return;
    const now = Date.now();
    setNowMs(now);
    persistStore({
      ...current,
      timer: resumeTimer(current.timer, now)
    });
  }, [persistStore]);

  const handleStartBreak = useCallback(
    (minutes: number) => {
      const current = storeRef.current;
      if (!current) return;
      const now = Date.now();
      setRecentCompletion(null);
      setNowMs(now);
      persistStore({
        ...current,
        timer: startBreakTimer(current.timer, minutes, now)
      });
    },
    [persistStore]
  );

  const handleSkipBreak = useCallback(() => {
    const current = storeRef.current;
    if (!current || current.timer.status !== 'break') return;
    persistStore({
      ...current,
      timer: finishBreakTimer(current.timer, current.settings.defaultMinutes * 60)
    });
  }, [persistStore]);

  const handleToggleMini = useCallback(() => {
    const next = !isMiniMode;
    setIsMiniMode(next);
    void window.groveAPI?.window.setMiniMode(next);
  }, [isMiniMode]);

  // Live UI tick (250ms while running or on break)
  useEffect(() => {
    if (!store) return;
    if (store.timer.status !== 'running' && store.timer.status !== 'break') return;

    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const current = storeRef.current;
      if (!current) return;

      if (isCountdownComplete(current.timer, now)) {
        handleFinishSession(true, now);
        return;
      }

      if (isBreakComplete(current.timer, now)) {
        chime('breakComplete');
        notify('Break complete', 'Ready for your next focus session whenever you are.');
        persistStore({
          ...current,
          timer: finishBreakTimer(current.timer, current.settings.defaultMinutes * 60)
        });
        return;
      }

      // Live intra-session stage-up chime (stages 1..4)
      if (current.timer.status === 'running' && current.activeTreeId) {
        const tree = current.trees.find((t) => t.id === current.activeTreeId);
        if (tree) {
          const liveElapsed = getLiveElapsedSeconds(current.timer, now);
          const liveStage = calculateStage(tree.growthSeconds + liveElapsed, tree.maturitySeconds);
          if (
            lastNotifiedStageRef.current !== null &&
            liveStage > lastNotifiedStageRef.current &&
            liveStage < 5
          ) {
            lastNotifiedStageRef.current = liveStage;
            chime('stageUp');
            notify(
              `${getSpecies(tree.speciesId).name} reached ${STAGE_NAMES[liveStage]}`,
              'Keep going — your tree is growing steadily.'
            );
          }
        }
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [store?.timer.status, chime, handleFinishSession, notify, persistStore]);

  // 5-second drift-free checkpoint save to disk for crash/close recovery
  useEffect(() => {
    if (!store || store.timer.status !== 'running') return;
    const id = window.setInterval(() => {
      const current = storeRef.current;
      if (!current || current.timer.status !== 'running') return;
      const nextTimer = checkpointTimer(current.timer, Date.now());
      if (nextTimer !== current.timer) {
        persistStore({ ...current, timer: nextTimer });
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [store?.timer.status, persistStore]);

  // Subscribe to Electron main events (Tray actions, OS power suspend, mini-mode sync)
  useEffect(() => {
    if (!window.groveAPI) return;

    const unsubTray = window.groveAPI.onTrayAction((action) => {
      const current = storeRef.current;
      if (!current) return;
      if (action === 'quick25') {
        if (!current.activeTreeId) return;
        const now = Date.now();
        setNowMs(now);
        persistStore({
          ...current,
          timer: startFocusSession(
            current.timer,
            { mode: 'countdown', plannedSeconds: 25 * 60 },
            now
          )
        });
      } else if (action === 'toggle') {
        if (current.timer.status === 'running') handlePause();
        else if (current.timer.status === 'paused') handleResume();
        else if (current.timer.status === 'break') handleSkipBreak();
        else handleStart();
      }
    });

    const unsubSuspend = window.groveAPI.onPowerSuspend(() => {
      handlePause();
    });

    const unsubMini = window.groveAPI.onMiniModeChanged((enabled) => {
      setIsMiniMode(enabled);
    });

    return () => {
      unsubTray();
      unsubSuspend();
      unsubMini();
    };
  }, [handlePause, handleResume, handleSkipBreak, handleStart, persistStore]);

  // Live system tray tooltip update (throttled to ~1s)
  useEffect(() => {
    if (!store || !window.groveAPI) return;
    const now = Date.now();
    if (store.timer.status === 'running' && now - lastTrayTickRef.current < 900) {
      return;
    }
    lastTrayTickRef.current = now;

    const active = store.trees.find((t) => t.id === store.activeTreeId) ?? null;
    const elapsed = getLiveElapsedSeconds(store.timer, now);
    const display = getDisplaySeconds(store.timer, now);
    const clock = formatClock(display);

    let tooltip = 'Grove — Ready to focus';
    if (store.timer.status === 'break') {
      tooltip = `Grove — ${clock} break left`;
    } else if (active) {
      const species = getSpecies(active.speciesId);
      const preview =
        store.timer.status === 'running' || store.timer.status === 'paused'
          ? active.growthSeconds + elapsed
          : active.growthSeconds;
      const snap = getGrowthSnapshot(preview, active.maturitySeconds);
      if (store.timer.status === 'running') {
        const modeWord = store.timer.mode === 'countdown' ? 'left' : 'elapsed';
        tooltip = `Grove — ${clock} ${modeWord} · ${species.name} (${snap.stageName} ${snap.percentInt}%)`;
      } else if (store.timer.status === 'paused') {
        tooltip = `Grove — Paused (${clock}) · ${species.name} (${snap.stageName} ${snap.percentInt}%)`;
      } else {
        tooltip = `Grove — ${species.name} (${snap.stageName} ${snap.percentInt}%)`;
      }
    }

    window.groveAPI.tray.update({ status: store.timer.status, tooltip });
  }, [store, nowMs]);

  // Global in-app keyboard shortcuts (Space, E, M, 1/2/3)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (maturedModalTree || speciesModalOpen) return;

      const current = storeRef.current;
      if (!current) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (current.timer.status === 'running') handlePause();
        else if (current.timer.status === 'paused') handleResume();
        else if (current.timer.status === 'idle') handleStart();
      } else if (e.key === 'e' || e.key === 'E') {
        if (current.timer.status === 'running' || current.timer.status === 'paused') {
          e.preventDefault();
          handleFinishSession(false);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMini();
      } else if (!isMiniMode) {
        if (e.key === '1') setActiveView('grow');
        else if (e.key === '2') setActiveView('forest');
        else if (e.key === '3') setActiveView('stats');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleFinishSession,
    handlePause,
    handleResume,
    handleStart,
    handleToggleMini,
    isMiniMode,
    maturedModalTree,
    speciesModalOpen
  ]);

  const activeTree = useMemo(
    () => store?.trees.find((t) => t.id === store.activeTreeId) ?? null,
    [store]
  );

  const matureCount = useMemo(
    () => store?.trees.filter((t) => t.status === 'mature').length ?? 0,
    [store]
  );

  const handleRenameTree = useCallback(
    (treeId: string, nickname: string) => {
      const current = storeRef.current;
      if (!current) return;
      persistStore({
        ...current,
        trees: current.trees.map((t) =>
          t.id === treeId ? { ...t, nickname: nickname || undefined } : t
        )
      });
    },
    [persistStore]
  );

  const handlePlantNewTree = useCallback(
    (speciesId: SpeciesId) => {
      const current = storeRef.current;
      if (!current) return;
      const nowIso = new Date().toISOString();
      const count = current.trees.filter((t) => t.status === 'mature').length;
      const { tree, remainingCarryoverSeconds, maturedImmediately } = plantNewTree(
        speciesId,
        current.timer.carryoverSeconds,
        nowIso,
        count
      );

      const nextStore: GroveStore = {
        ...current,
        activeTreeId: maturedImmediately ? null : tree.id,
        trees: [...current.trees, tree],
        timer: {
          ...current.timer,
          carryoverSeconds: remainingCarryoverSeconds
        }
      };

      persistStore(nextStore);
      setSpeciesModalOpen(false);
      setActiveView('grow');
      if (maturedImmediately) {
        setMaturedModalTree(tree);
      }
    },
    [persistStore]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const current = storeRef.current;
      if (!current) return;
      const nextSettings: AppSettings = { ...current.settings, ...patch };
      let nextTimer = current.timer;

      // Sync idle defaults when default duration or mode changes
      if (current.timer.status === 'idle') {
        if (patch.defaultMinutes !== undefined) {
          nextTimer = { ...nextTimer, plannedSeconds: patch.defaultMinutes * 60 };
        }
        if (patch.defaultMode !== undefined) {
          nextTimer = { ...nextTimer, mode: patch.defaultMode };
        }
        if (patch.tags && !patch.tags.includes(nextTimer.tag)) {
          nextTimer = { ...nextTimer, tag: patch.tags[0] ?? 'General' };
        }
      }

      persistStore({
        ...current,
        settings: nextSettings,
        timer: nextTimer
      });
    },
    [persistStore]
  );

  if (!store) {
    return (
      <div
        className="flex h-full w-full items-center justify-center text-xs"
        style={{ backgroundColor: 'var(--grove-canvas)', color: 'var(--grove-muted)' }}
      >
        Loading Grove...
      </div>
    );
  }

  const liveElapsedSeconds = getLiveElapsedSeconds(store.timer, nowMs);
  const displaySeconds = getDisplaySeconds(store.timer, nowMs);

  // Compact Always-on-Top Mini Mode
  if (isMiniMode) {
    return (
      <MiniTimerView
        activeTree={activeTree}
        timer={store.timer}
        liveElapsedSeconds={liveElapsedSeconds}
        displaySeconds={displaySeconds}
        onStart={handleStart}
        onPause={handlePause}
        onResume={handleResume}
        onEndEarly={() => handleFinishSession(false)}
        onSkipBreak={handleSkipBreak}
        onExpand={handleToggleMini}
      />
    );
  }

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden border"
      style={{
        backgroundColor: 'var(--grove-canvas)',
        borderColor: 'var(--grove-border)'
      }}
    >
      {/* Integrated Top Bar (frameless window bar + view navigation) */}
      <header
        className="drag-region flex h-11 shrink-0 items-center justify-between border-b px-4"
        style={{
          backgroundColor: 'var(--grove-card)',
          borderColor: 'var(--grove-border)'
        }}
      >
        {/* Left: App Brand Mark */}
        <div className="flex items-center gap-2">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-[5px]"
            style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
          >
            <Sprout size={14} strokeWidth={1.75} />
          </div>
          <span className="text-sm font-semibold tracking-tight" style={{ color: 'var(--grove-ink)' }}>
            Grove
          </span>
        </div>

        {/* Center: Primary Segmented Navigation */}
        <nav
          className="no-drag inline-flex items-center gap-0.5 rounded-[7px] border p-0.5"
          style={{
            borderColor: 'var(--grove-border)',
            backgroundColor: 'var(--grove-surface)'
          }}
          aria-label="Primary navigation"
        >
          {(
            [
              { id: 'grow', label: 'Grow', icon: Sprout },
              { id: 'forest', label: 'Forest', icon: Trees },
              { id: 'stats', label: 'Stats', icon: BarChart3 }
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const selected = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                className="grove-control h-7 gap-1.5 rounded-[5px] px-3 text-xs font-medium"
                style={{
                  backgroundColor: selected ? 'var(--grove-card)' : 'transparent',
                  color: selected ? 'var(--grove-ink)' : 'var(--grove-muted)'
                }}
              >
                <Icon size={14} strokeWidth={1.5} />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Right: Mini Mode, Settings & Window Controls */}
        <div className="no-drag flex items-center gap-1">
          <button
            type="button"
            onClick={handleToggleMini}
            className="grove-control h-7 gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium"
            style={{
              borderColor: 'var(--grove-border)',
              backgroundColor: 'var(--grove-surface)',
              color: 'var(--grove-ink)'
            }}
            title="Mini always-on-top timer (M)"
          >
            <Minimize2 size={13} strokeWidth={1.5} />
            <span className="hidden sm:inline">Mini</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView(activeView === 'settings' ? 'grow' : 'settings')}
            className="grove-control h-7 w-7 rounded-[6px] border"
            style={{
              borderColor: activeView === 'settings' ? 'var(--grove-accent)' : 'var(--grove-border)',
              backgroundColor:
                activeView === 'settings' ? 'var(--grove-accent-soft)' : 'var(--grove-surface)',
              color: activeView === 'settings' ? 'var(--grove-accent)' : 'var(--grove-ink)'
            }}
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={14} strokeWidth={1.5} />
          </button>

          <div className="mx-1 h-4 w-px" style={{ backgroundColor: 'var(--grove-border)' }} />

          <button
            type="button"
            onClick={() => void window.groveAPI?.window.minimize()}
            className="grove-control h-7 w-7 rounded-[5px]"
            style={{ color: 'var(--grove-muted)' }}
            title="Minimize"
            aria-label="Minimize window"
          >
            <Minus size={14} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => void window.groveAPI?.window.toggleMaximize()}
            className="grove-control h-7 w-7 rounded-[5px]"
            style={{ color: 'var(--grove-muted)' }}
            title="Maximize"
            aria-label="Maximize window"
          >
            <Square size={12} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => void window.groveAPI?.window.close()}
            className="grove-control h-7 w-7 rounded-[5px] hover:bg-red-500/15"
            style={{ color: 'var(--grove-muted)' }}
            title="Close"
            aria-label="Close window"
          >
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-0 flex-1 overflow-hidden">
          {activeView === 'grow' && (
            <GrowView
              activeTree={activeTree}
              timer={store.timer}
              liveElapsedSeconds={liveElapsedSeconds}
              displaySeconds={displaySeconds}
              tags={store.settings.tags}
              recentCompletion={recentCompletion}
              onStart={handleStart}
              onPause={handlePause}
              onResume={handleResume}
              onEndEarly={() => handleFinishSession(false)}
              onStartBreak={handleStartBreak}
              onSkipBreak={handleSkipBreak}
              onDismissCompletion={() => setRecentCompletion(null)}
              onSelectMode={(mode: TimerMode) =>
                persistStore({
                  ...store,
                  timer: { ...store.timer, mode }
                })
              }
              onSelectMinutes={(minutes: number) =>
                persistStore({
                  ...store,
                  timer: { ...store.timer, plannedSeconds: minutes * 60 }
                })
              }
              onSelectTag={(tag: string) =>
                persistStore({
                  ...store,
                  timer: { ...store.timer, tag }
                })
              }
              onRenameTree={handleRenameTree}
              onOpenSpeciesModal={() => setSpeciesModalOpen(true)}
            />
          )}

          {activeView === 'forest' && (
            <ForestView
              trees={store.trees}
              activeTree={activeTree}
              tags={store.settings.tags}
              onRenameTree={handleRenameTree}
              onGoToGrow={() => setActiveView('grow')}
              onOpenSpeciesModal={() => setSpeciesModalOpen(true)}
            />
          )}

          {activeView === 'stats' && <StatsView sessions={store.sessions} trees={store.trees} />}

          {activeView === 'settings' && (
            <SettingsView
              settings={store.settings}
              onUpdateSettings={handleUpdateSettings}
              onExportBackup={async () => {
                if (!window.groveAPI) return null;
                const res = await window.groveAPI.store.exportBackup();
                return res.savedPath;
              }}
              onImportBackup={async () => {
                if (!window.groveAPI) return { ok: false, error: 'Desktop dialog unavailable.' };
                const res = await window.groveAPI.store.importBackup();
                if (res.store) {
                  setStore(res.store);
                  storeRef.current = res.store;
                  return { ok: true };
                }
                return { ok: false, error: res.error };
              }}
            />
          )}
      </main>

      {/* Modals */}
      <MaturityModal
        tree={maturedModalTree}
        carryoverSeconds={store.timer.carryoverSeconds}
        newlyUnlockedSpeciesName={newlyUnlockedName}
        onConfirmAndPlantNext={(treeId, nickname) => {
          if (nickname) handleRenameTree(treeId, nickname);
          setMaturedModalTree(null);
          setNewlyUnlockedName(null);
          setSpeciesModalOpen(true);
        }}
        onViewForest={(treeId, nickname) => {
          if (nickname) handleRenameTree(treeId, nickname);
          setMaturedModalTree(null);
          setNewlyUnlockedName(null);
          setActiveView('forest');
        }}
      />

      <SpeciesModal
        open={speciesModalOpen}
        matureTreeCount={matureCount}
        carryoverSeconds={store.timer.carryoverSeconds}
        canPlant={!activeTree}
        canClose={Boolean(activeTree)}
        onPlant={handlePlantNewTree}
        onClose={() => setSpeciesModalOpen(false)}
      />
    </div>
  );
};
