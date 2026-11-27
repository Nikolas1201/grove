import React from 'react';
import { Maximize2, Pause, Play, Square } from 'lucide-react';
import type { ActiveTimerState, TreeInstance } from '../core/types';
import { formatClock, getGrowthSnapshot } from '../core/growth';
import { getSpecies } from '../core/species';
import { TreeCanvas } from './TreeCanvas';

export interface MiniTimerViewProps {
  activeTree: TreeInstance | null;
  timer: ActiveTimerState;
  liveElapsedSeconds: number;
  displaySeconds: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onEndEarly: () => void;
  onSkipBreak: () => void;
  onExpand: () => void;
}

export const MiniTimerView: React.FC<MiniTimerViewProps> = ({
  activeTree,
  timer,
  liveElapsedSeconds,
  displaySeconds,
  onStart,
  onPause,
  onResume,
  onEndEarly,
  onSkipBreak,
  onExpand
}) => {
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isBreak = timer.status === 'break';
  const isActive = isRunning || isPaused;

  const species = activeTree ? getSpecies(activeTree.speciesId) : null;
  const previewGrowth = activeTree
    ? activeTree.growthSeconds + (isActive ? liveElapsedSeconds : 0)
    : 0;
  const growth = getGrowthSnapshot(previewGrowth, activeTree?.maturitySeconds ?? 1);

  const handlePrimaryToggle = () => {
    if (isRunning) onPause();
    else if (isPaused) onResume();
    else if (isBreak) onSkipBreak();
    else if (activeTree) onStart();
  };

  return (
    <div
      className="drag-region flex h-full w-full flex-col justify-between border p-2.5"
      style={{
        backgroundColor: 'var(--grove-card)',
        borderColor: 'var(--grove-border-strong)'
      }}
    >
      <div className="flex items-center gap-2.5">
        {/* Live Mini Tree Preview */}
        <div
          className="flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] border"
          style={{
            backgroundColor: 'var(--grove-surface)',
            borderColor: 'var(--grove-border)'
          }}
        >
          {activeTree ? (
            <TreeCanvas
              speciesId={activeTree.speciesId}
              visualSeed={activeTree.visualSeed}
              stage={growth.stage}
              stageProgress={growth.stageProgress}
              isRunning={isRunning}
              isPaused={isPaused}
              variant="mini"
              className="h-[64px] w-[64px]"
            />
          ) : (
            <span className="text-[11px]" style={{ color: 'var(--grove-muted)' }}>
              Plant
            </span>
          )}
        </div>

        {/* Right Column: Header + Readout + Actions */}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: isRunning
                    ? 'var(--grove-accent)'
                    : isPaused
                      ? 'var(--grove-harvest)'
                      : 'var(--grove-muted)'
                }}
              />
              <span
                className="truncate text-[11px] font-medium"
                style={{ color: 'var(--grove-muted)' }}
              >
                {isBreak ? 'Break' : activeTree?.nickname || species?.name || 'No tree'}
              </span>
            </div>

            <button
              type="button"
              onClick={onExpand}
              className="no-drag grove-control h-6 w-6 rounded-[5px] hover:opacity-100"
              style={{ color: 'var(--grove-muted)' }}
              title="Expand to full window (M)"
              aria-label="Expand to full window"
            >
              <Maximize2 size={13} strokeWidth={1.5} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-1">
            <span
              className="font-mono-timer text-[22px] font-medium leading-none"
              style={{ color: 'var(--grove-ink)' }}
            >
              {formatClock(displaySeconds)}
            </span>

            <div className="no-drag flex items-center gap-1">
              <button
                type="button"
                disabled={!activeTree && timer.status === 'idle'}
                onClick={handlePrimaryToggle}
                className="grove-control h-7 w-7 rounded-[6px] disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--grove-accent-btn)',
                  color: '#FAFBF8'
                }}
                title={isRunning ? 'Pause' : isPaused ? 'Resume' : isBreak ? 'End break' : 'Start'}
                aria-label={isRunning ? 'Pause' : 'Start or resume'}
              >
                {isRunning ? (
                  <Pause size={13} strokeWidth={1.6} />
                ) : (
                  <Play size={13} strokeWidth={1.6} />
                )}
              </button>

              {isActive && (
                <button
                  type="button"
                  onClick={onEndEarly}
                  className="grove-control h-7 w-7 rounded-[6px] border"
                  style={{
                    backgroundColor: 'var(--grove-surface)',
                    borderColor: 'var(--grove-border)',
                    color: 'var(--grove-ink)'
                  }}
                  title="End session & bank time"
                  aria-label="End session and bank time"
                >
                  <Square size={11} strokeWidth={1.6} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Thin Growth Bar */}
      <div className="flex items-center gap-2 pt-1">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-[3px]"
          style={{ backgroundColor: 'var(--grove-surface)' }}
        >
          <div
            className="h-full transition-[width] duration-300"
            style={{
              width: `${growth.percentInt}%`,
              backgroundColor: 'var(--grove-accent)'
            }}
          />
        </div>
        <span className="tabular-nums text-[10px] font-medium" style={{ color: 'var(--grove-muted)' }}>
          {growth.percentInt}%
        </span>
      </div>
    </div>
  );
};
