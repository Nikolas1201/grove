import React, { useState } from 'react';
import {
  Check,
  Coffee,
  Edit3,
  Pause,
  Play,
  Sprout,
  Square,
  Tag,
  Timer,
  Infinity as FlowIcon
} from 'lucide-react';
import type { ActiveTimerState, TimerMode, TreeInstance } from '../core/types';
import { formatClock, formatMinutesSummary, getGrowthSnapshot } from '../core/growth';
import { getSpecies, STAGE_NAMES } from '../core/species';
import { TreeCanvas } from './TreeCanvas';

const PRESET_MINUTES = [15, 25, 45, 60] as const;

export interface GrowViewProps {
  activeTree: TreeInstance | null;
  timer: ActiveTimerState;
  liveElapsedSeconds: number;
  displaySeconds: number;
  tags: string[];
  recentCompletion: { elapsedSeconds: number; completedTarget: boolean } | null;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onEndEarly: () => void;
  onStartBreak: (minutes: number) => void;
  onSkipBreak: () => void;
  onDismissCompletion: () => void;
  onSelectMode: (mode: TimerMode) => void;
  onSelectMinutes: (minutes: number) => void;
  onSelectTag: (tag: string) => void;
  onRenameTree: (treeId: string, nickname: string) => void;
  onOpenSpeciesModal: () => void;
}

export const GrowView: React.FC<GrowViewProps> = ({
  activeTree,
  timer,
  liveElapsedSeconds,
  displaySeconds,
  tags,
  recentCompletion,
  onStart,
  onPause,
  onResume,
  onEndEarly,
  onStartBreak,
  onSkipBreak,
  onDismissCompletion,
  onSelectMode,
  onSelectMinutes,
  onSelectTag,
  onRenameTree,
  onOpenSpeciesModal
}) => {
  const [confirmEarlyShort, setConfirmEarlyShort] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState(String(Math.round(timer.plannedSeconds / 60)));
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');

  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isBreak = timer.status === 'break';
  const isIdle = timer.status === 'idle';
  const isActiveFocus = isRunning || isPaused;

  const species = activeTree ? getSpecies(activeTree.speciesId) : null;

  // Live growth includes unbanked elapsed seconds during running/paused sessions
  const bankedSeconds = activeTree?.growthSeconds ?? 0;
  const maturitySeconds = activeTree?.maturitySeconds ?? 1;
  const previewGrowthSeconds = isActiveFocus ? bankedSeconds + liveElapsedSeconds : bankedSeconds;

  const growth = getGrowthSnapshot(previewGrowthSeconds, maturitySeconds);
  const bankedPct = Math.min(100, (bankedSeconds / maturitySeconds) * 100);
  const liveTotalPct = Math.min(100, (previewGrowthSeconds / maturitySeconds) * 100);
  const currentMinutes = Math.round(timer.plannedSeconds / 60);

  const handleEndClick = () => {
    if (liveElapsedSeconds < 60 && !confirmEarlyShort) {
      setConfirmEarlyShort(true);
      return;
    }
    setConfirmEarlyShort(false);
    onEndEarly();
  };

  const applyCustomMinutes = () => {
    const parsed = Number.parseInt(customInput, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(1, Math.min(180, parsed));
      setCustomInput(String(clamped));
      onSelectMode('countdown');
      onSelectMinutes(clamped);
    }
    setCustomOpen(false);
  };

  const beginNicknameEdit = () => {
    if (!activeTree) return;
    setNicknameDraft(activeTree.nickname ?? '');
    setEditingNickname(true);
  };

  const commitNickname = () => {
    if (activeTree) {
      onRenameTree(activeTree.id, nicknameDraft.trim());
    }
    setEditingNickname(false);
  };

  return (
    <div className="flex h-full flex-col gap-3.5 px-6 py-4">
      {/* Botanical Focal Canvas (~56% height) */}
      <section
        className="relative flex min-h-0 flex-[1.35] flex-col overflow-hidden rounded-[10px] border"
        style={{
          borderColor: 'var(--grove-border)',
          background:
            'linear-gradient(180deg, var(--grove-sky-top) 0%, var(--grove-sky-bottom) 74%, var(--grove-surface) 100%)'
        }}
      >
        {/* Top Specimen Header Overlay */}
        <div className="flex items-start justify-between px-4 pt-3.5">
          {activeTree && species ? (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                {editingNickname ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={nicknameDraft}
                      maxLength={32}
                      placeholder={species.name}
                      onChange={(e) => setNicknameDraft(e.target.value)}
                      onBlur={commitNickname}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitNickname();
                        if (e.key === 'Escape') setEditingNickname(false);
                      }}
                      autoFocus
                      aria-label="Tree nickname"
                      className="h-7 rounded-[6px] border px-2 text-sm font-medium outline-none"
                      style={{
                        backgroundColor: 'var(--grove-card)',
                        borderColor: 'var(--grove-accent)',
                        color: 'var(--grove-ink)'
                      }}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={commitNickname}
                      className="grove-control h-7 w-7 rounded-[6px] border"
                      style={{
                        backgroundColor: 'var(--grove-accent)',
                        borderColor: 'var(--grove-accent)',
                        color: '#FAFBF8'
                      }}
                      title="Save nickname"
                    >
                      <Check size={14} strokeWidth={1.5} />
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 className="text-[15px] font-semibold tracking-tight" style={{ color: 'var(--grove-ink)' }}>
                      {activeTree.nickname ? `${activeTree.nickname}` : species.name}
                    </h1>
                    {activeTree.nickname && (
                      <span className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                        {species.name}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={beginNicknameEdit}
                      className="grove-control h-6 w-6 rounded-[6px] opacity-65 hover:opacity-100"
                      style={{ color: 'var(--grove-muted)' }}
                      title="Nickname this tree"
                      aria-label="Edit tree nickname"
                    >
                      <Edit3 size={13} strokeWidth={1.5} />
                    </button>
                  </>
                )}
              </div>
              <span className="text-xs italic" style={{ color: 'var(--grove-muted)' }}>
                {species.latinName}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              <h1 className="text-[15px] font-semibold" style={{ color: 'var(--grove-ink)' }}>
                Ready to plant
              </h1>
              <span className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                Select a species to begin growing your next tree
              </span>
            </div>
          )}

          {/* Status pill (restrained hairline badge) */}
          <div className="flex items-center gap-2">
            {activeTree && (
              <span
                className="inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: isRunning
                    ? 'var(--grove-accent-soft)'
                    : isPaused
                      ? 'var(--grove-harvest-soft)'
                      : 'var(--grove-card)',
                  borderColor: 'var(--grove-border)',
                  color: isRunning
                    ? 'var(--grove-accent)'
                    : isPaused
                      ? 'var(--grove-harvest)'
                      : 'var(--grove-muted)'
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: isRunning
                      ? 'var(--grove-accent)'
                      : isPaused
                        ? 'var(--grove-harvest)'
                        : 'var(--grove-muted)'
                  }}
                />
                {isRunning
                  ? `Growing · +${formatMinutesSummary(liveElapsedSeconds)}`
                  : isPaused
                    ? 'Paused · Progress held'
                    : isBreak
                      ? 'Resting break'
                      : `Stage ${growth.stage}/5 · ${STAGE_NAMES[growth.stage]}`}
              </span>
            )}
          </div>
        </div>

        {/* Center Tree Artwork */}
        <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-2">
          {activeTree ? (
            <TreeCanvas
              speciesId={activeTree.speciesId}
              visualSeed={activeTree.visualSeed}
              stage={growth.stage}
              stageProgress={growth.stageProgress}
              overallProgress={growth.overallProgress}
              isRunning={isRunning}
              isPaused={isPaused}
              variant="hero"
              className="h-full max-h-[290px] w-full max-w-[400px]"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[8px] border"
                style={{
                  borderColor: 'var(--grove-border)',
                  backgroundColor: 'var(--grove-card)',
                  color: 'var(--grove-accent)'
                }}
              >
                <Sprout size={22} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                  Your plot is clear for a new seed
                </p>
                {timer.carryoverSeconds > 0 && (
                  <p className="text-xs" style={{ color: 'var(--grove-accent)' }}>
                    +{formatMinutesSummary(timer.carryoverSeconds)} overflow focus ready to apply
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenSpeciesModal}
                className="grove-control h-9 gap-2 rounded-[6px] px-4 text-sm font-medium"
                style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
              >
                <Sprout size={15} strokeWidth={1.5} />
                Plant Next Seed
              </button>
            </div>
          )}
        </div>

        {/* Integrated Tree Progress Strip at Bottom of Canvas */}
        {activeTree && species && (
          <div
            className="border-t px-4 py-2.5"
            style={{
              borderColor: 'var(--grove-border)',
              backgroundColor: 'var(--grove-card)'
            }}
          >
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium" style={{ color: 'var(--grove-ink)' }}>
                  Stage {growth.stage}/5 · {growth.stageName}
                </span>
                {previewGrowthSeconds >= maturitySeconds && isActiveFocus && (
                  <span
                    className="rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--grove-harvest-soft)',
                      color: 'var(--grove-harvest)'
                    }}
                  >
                    Mature on save
                  </span>
                )}
              </div>
              <span className="tabular-nums" style={{ color: 'var(--grove-muted)' }}>
                {Math.floor(previewGrowthSeconds / 60)} / {species.maturityMinutes} min ·{' '}
                <strong className="font-semibold" style={{ color: 'var(--grove-ink)' }}>
                  {growth.percentInt}%
                </strong>
              </span>
            </div>
            <div
              className="relative h-2 w-full overflow-hidden rounded-[4px]"
              style={{ backgroundColor: 'var(--grove-surface)' }}
            >
              {/* Live session addition preview */}
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-300"
                style={{
                  width: `${liveTotalPct}%`,
                  backgroundColor: 'var(--grove-harvest)',
                  opacity: 0.72
                }}
              />
              {/* Solid banked growth */}
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-300"
                style={{
                  width: `${bankedPct}%`,
                  backgroundColor: 'var(--grove-accent)'
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Post-session quick break strip */}
      {recentCompletion && isIdle && activeTree && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border px-4 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          <div className="flex items-center gap-2">
            <Coffee size={15} strokeWidth={1.5} style={{ color: 'var(--grove-accent)' }} />
            <span style={{ color: 'var(--grove-ink)' }}>
              {recentCompletion.completedTarget ? 'Session complete' : 'Focus banked'} (+
              {formatMinutesSummary(recentCompletion.elapsedSeconds)}). Take a short rest?
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onStartBreak(5)}
              className="grove-control h-7 rounded-[6px] border px-2.5 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              5m Break
            </button>
            <button
              type="button"
              onClick={() => onStartBreak(15)}
              className="grove-control h-7 rounded-[6px] border px-2.5 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              15m Break
            </button>
            <button
              type="button"
              onClick={() => {
                onDismissCompletion();
                onStart();
              }}
              className="grove-control h-7 rounded-[6px] px-2.5 text-xs font-medium"
              style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
            >
              Start Next
            </button>
          </div>
        </div>
      )}

      {/* Timer Control Deck */}
      <section
        className="flex flex-col gap-3 rounded-[10px] border px-5 py-4"
        style={{
          backgroundColor: 'var(--grove-card)',
          borderColor: 'var(--grove-border)'
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Crisp Monospace Readout */}
          <div className="flex items-baseline gap-3">
            <span
              className="font-mono-timer text-[42px] font-medium leading-none tracking-tight"
              style={{ color: 'var(--grove-ink)' }}
              data-testid="timer-readout"
            >
              {formatClock(displaySeconds)}
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--grove-muted)' }}>
              {isBreak
                ? 'Break remaining'
                : timer.mode === 'stopwatch'
                  ? 'Flow stopwatch'
                  : 'Countdown'}
            </span>
          </div>

          {/* Primary & Secondary Action Controls */}
          <div className="flex items-center gap-2">
            {isIdle && (
              <button
                type="button"
                disabled={!activeTree}
                onClick={() => {
                  setConfirmEarlyShort(false);
                  onStart();
                }}
                className="grove-control h-10 gap-2 rounded-[6px] px-5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--grove-accent-btn)',
                  color: '#FAFBF8'
                }}
              >
                <Play size={15} strokeWidth={1.6} />
                Start Focus
              </button>
            )}

            {isRunning && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmEarlyShort(false);
                    onPause();
                  }}
                  className="grove-control h-10 gap-2 rounded-[6px] px-5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--grove-accent)',
                    color: '#FAFBF8'
                  }}
                >
                  <Pause size={15} strokeWidth={1.6} />
                  Pause
                </button>
                <button
                  type="button"
                  onClick={handleEndClick}
                  className="grove-control h-10 gap-1.5 rounded-[6px] border px-3.5 text-sm font-medium"
                  style={{
                    borderColor: 'var(--grove-border-strong)',
                    backgroundColor: 'var(--grove-surface)',
                    color: 'var(--grove-ink)'
                  }}
                >
                  <Square size={13} strokeWidth={1.6} />
                  End &amp; Bank
                </button>
              </>
            )}

            {isPaused && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmEarlyShort(false);
                    onResume();
                  }}
                  className="grove-control h-10 gap-2 rounded-[6px] px-5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--grove-accent)',
                    color: '#FAFBF8'
                  }}
                >
                  <Play size={15} strokeWidth={1.6} />
                  Resume
                </button>
                <button
                  type="button"
                  onClick={handleEndClick}
                  className="grove-control h-10 gap-1.5 rounded-[6px] border px-3.5 text-sm font-medium"
                  style={{
                    borderColor: 'var(--grove-border-strong)',
                    backgroundColor: 'var(--grove-surface)',
                    color: 'var(--grove-ink)'
                  }}
                >
                  <Square size={13} strokeWidth={1.6} />
                  End &amp; Bank
                </button>
              </>
            )}

            {isBreak && (
              <button
                type="button"
                onClick={onSkipBreak}
                className="grove-control h-10 gap-2 rounded-[6px] border px-4 text-sm font-medium"
                style={{
                  borderColor: 'var(--grove-border-strong)',
                  backgroundColor: 'var(--grove-surface)',
                  color: 'var(--grove-ink)'
                }}
              >
                End Break
              </button>
            )}
          </div>
        </div>

        {/* Light inline confirmation only when stopping under 1 minute */}
        {confirmEarlyShort && isActiveFocus && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--grove-harvest-soft)',
              borderColor: 'var(--grove-border)',
              color: 'var(--grove-ink)'
            }}
          >
            <span>
              Under 1 minute elapsed ({liveElapsedSeconds}s). Bank this time into your tree?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmEarlyShort(false)}
                className="grove-control h-7 rounded-[6px] border px-2.5 text-xs font-medium"
                style={{
                  borderColor: 'var(--grove-border)',
                  backgroundColor: 'var(--grove-card)',
                  color: 'var(--grove-ink)'
                }}
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEarlyShort(false);
                  onEndEarly();
                }}
                className="grove-control h-7 rounded-[6px] px-2.5 text-xs font-medium"
                style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
              >
                Bank &amp; End
              </button>
            </div>
          </div>
        )}

        {/* Presets, Mode Switcher & Tag Selector Row */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: 'var(--grove-border)' }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_MINUTES.map((mins) => {
              const selected = timer.mode === 'countdown' && currentMinutes === mins && !customOpen;
              return (
                <button
                  key={mins}
                  type="button"
                  disabled={!isIdle}
                  onClick={() => {
                    setCustomOpen(false);
                    onSelectMode('countdown');
                    onSelectMinutes(mins);
                  }}
                  className="grove-control h-8 rounded-[6px] border px-2.5 text-xs font-medium disabled:opacity-45"
                  style={{
                    backgroundColor: selected ? 'var(--grove-accent-soft)' : 'var(--grove-surface)',
                    borderColor: selected ? 'var(--grove-accent)' : 'var(--grove-border)',
                    color: selected ? 'var(--grove-accent)' : 'var(--grove-ink)'
                  }}
                >
                  {mins}m
                </button>
              );
            })}

            {customOpen && isIdle ? (
              <div className="inline-flex items-center gap-1">
                <label htmlFor="custom-minutes-input" className="sr-only">
                  Custom focus minutes
                </label>
                <input
                  id="custom-minutes-input"
                  type="number"
                  min={1}
                  max={180}
                  inputMode="numeric"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomMinutes();
                    if (e.key === 'Escape') setCustomOpen(false);
                  }}
                  className="h-8 w-16 rounded-[6px] border px-2 text-xs tabular-nums outline-none"
                  style={{
                    backgroundColor: 'var(--grove-canvas)',
                    borderColor: 'var(--grove-accent)',
                    color: 'var(--grove-ink)'
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={applyCustomMinutes}
                  className="grove-control h-8 rounded-[6px] px-2.5 text-xs font-medium"
                  style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
                >
                  Set
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!isIdle}
                onClick={() => {
                  setCustomInput(String(currentMinutes));
                  setCustomOpen(true);
                }}
                className="grove-control h-8 gap-1 rounded-[6px] border px-2.5 text-xs font-medium disabled:opacity-45"
                style={{
                  backgroundColor:
                    timer.mode === 'countdown' &&
                    !PRESET_MINUTES.includes(currentMinutes as (typeof PRESET_MINUTES)[number])
                      ? 'var(--grove-accent-soft)'
                      : 'var(--grove-surface)',
                  borderColor:
                    timer.mode === 'countdown' &&
                    !PRESET_MINUTES.includes(currentMinutes as (typeof PRESET_MINUTES)[number])
                      ? 'var(--grove-accent)'
                      : 'var(--grove-border)',
                  color:
                    timer.mode === 'countdown' &&
                    !PRESET_MINUTES.includes(currentMinutes as (typeof PRESET_MINUTES)[number])
                      ? 'var(--grove-accent)'
                      : 'var(--grove-muted)'
                }}
              >
                <Timer size={13} strokeWidth={1.5} />
                {timer.mode === 'countdown' &&
                !PRESET_MINUTES.includes(currentMinutes as (typeof PRESET_MINUTES)[number])
                  ? `${currentMinutes}m`
                  : 'Custom'}
              </button>
            )}

            <button
              type="button"
              disabled={!isIdle}
              onClick={() => {
                setCustomOpen(false);
                onSelectMode('stopwatch');
              }}
              className="grove-control h-8 gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium disabled:opacity-45"
              style={{
                backgroundColor:
                  timer.mode === 'stopwatch' ? 'var(--grove-accent-soft)' : 'var(--grove-surface)',
                borderColor:
                  timer.mode === 'stopwatch' ? 'var(--grove-accent)' : 'var(--grove-border)',
                color: timer.mode === 'stopwatch' ? 'var(--grove-accent)' : 'var(--grove-muted)'
              }}
            >
              <FlowIcon size={13} strokeWidth={1.5} />
              Flow
            </button>
          </div>

          {/* Session Tag Selector */}
          <div className="flex items-center gap-1.5">
            <Tag size={13} strokeWidth={1.5} style={{ color: 'var(--grove-muted)' }} />
            <label htmlFor="session-tag-select" className="sr-only">
              Session tag
            </label>
            <select
              id="session-tag-select"
              value={timer.tag}
              disabled={isBreak}
              onChange={(e) => onSelectTag(e.target.value)}
              className="h-8 rounded-[6px] border px-2.5 text-xs font-medium outline-none disabled:opacity-50"
              style={{
                backgroundColor: 'var(--grove-surface)',
                borderColor: 'var(--grove-border)',
                color: 'var(--grove-ink)'
              }}
            >
              {tags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>
    </div>
  );
};
