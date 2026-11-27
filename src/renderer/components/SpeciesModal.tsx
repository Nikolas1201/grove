import React, { useState } from 'react';
import { Lock, Sprout, X } from 'lucide-react';
import type { SpeciesId } from '../core/types';
import { formatMinutesSummary } from '../core/growth';
import { isSpeciesUnlocked, SPECIES_LIST } from '../core/species';
import { TreeCanvas } from './TreeCanvas';

export interface SpeciesModalProps {
  open: boolean;
  matureTreeCount: number;
  carryoverSeconds: number;
  canPlant: boolean;
  canClose: boolean;
  onPlant: (speciesId: SpeciesId) => void;
  onClose: () => void;
}

export const SpeciesModal: React.FC<SpeciesModalProps> = ({
  open,
  matureTreeCount,
  carryoverSeconds,
  canPlant,
  canClose,
  onPlant,
  onClose
}) => {
  const [selected, setSelected] = useState<SpeciesId>('coast_oak');

  if (!open) return null;

  const selectedUnlocked = isSpeciesUnlocked(selected, matureTreeCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 25, 22, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Choose a tree species"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[700px] flex-col overflow-hidden rounded-[10px] border"
        style={{
          backgroundColor: 'var(--grove-card)',
          borderColor: 'var(--grove-border-strong)'
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--grove-border)' }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {canPlant ? 'Plant your next seed' : 'Species botanical guide'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              {matureTreeCount} mature {matureTreeCount === 1 ? 'tree' : 'trees'} grown locally ·
              All species unlock through focus time
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="grove-control h-8 w-8 rounded-[6px]"
              style={{ color: 'var(--grove-muted)' }}
              aria-label="Close species picker"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Carryover banner */}
        {canPlant && carryoverSeconds > 0 && (
          <div
            className="flex items-center gap-2 border-b px-5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--grove-accent-soft)',
              borderColor: 'var(--grove-border)',
              color: 'var(--grove-accent)'
            }}
          >
            <Sprout size={14} strokeWidth={1.5} />
            <span>
              +{formatMinutesSummary(carryoverSeconds)} overflow focus will be applied automatically
              to your newly planted seed.
            </span>
          </div>
        )}

        {/* Species 2x3 Grid */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {SPECIES_LIST.map((sp, idx) => {
            const unlocked = isSpeciesUnlocked(sp.id, matureTreeCount);
            const isChosen = selected === sp.id && unlocked;
            const remainingToUnlock = Math.max(0, sp.unlockMatureCount - matureTreeCount);

            return (
              <button
                key={sp.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setSelected(sp.id)}
                className="flex flex-col rounded-[8px] border p-3 text-left transition-colors disabled:cursor-not-allowed"
                style={{
                  backgroundColor: isChosen
                    ? 'var(--grove-accent-soft)'
                    : unlocked
                      ? 'var(--grove-surface)'
                      : 'var(--grove-canvas)',
                  borderColor: isChosen ? 'var(--grove-accent)' : 'var(--grove-border)',
                  opacity: unlocked ? 1 : 0.68
                }}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--grove-ink)' }}>
                    {sp.name}
                  </span>
                  <span
                    className="tabular-nums rounded-[4px] border px-1.5 py-0.5 text-[10px] font-medium"
                    style={{
                      borderColor: 'var(--grove-border)',
                      backgroundColor: 'var(--grove-card)',
                      color: 'var(--grove-muted)'
                    }}
                  >
                    {sp.maturityMinutes / 60}h
                  </span>
                </div>

                <div
                  className="mb-2 flex h-[96px] items-center justify-center rounded-[6px] border"
                  style={{
                    borderColor: 'var(--grove-border)',
                    backgroundColor: 'var(--grove-card)'
                  }}
                >
                  <TreeCanvas
                    speciesId={sp.id}
                    visualSeed={102000 + idx * 7111}
                    stage={5}
                    stageProgress={1}
                    variant="specimen"
                    className="h-[88px] w-full"
                  />
                </div>

                <p className="mb-2 flex-1 text-[11px] leading-snug" style={{ color: 'var(--grove-muted)' }}>
                  {sp.description}
                </p>

                {unlocked ? (
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: isChosen ? 'var(--grove-accent)' : 'var(--grove-muted)' }}
                  >
                    {isChosen ? 'Selected' : 'Available'}
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium"
                    style={{ color: 'var(--grove-muted)' }}
                  >
                    <Lock size={11} strokeWidth={1.5} />
                    Grow {remainingToUnlock} more {remainingToUnlock === 1 ? 'tree' : 'trees'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2 border-t px-5 py-3"
          style={{ borderColor: 'var(--grove-border)' }}
        >
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="grove-control h-9 rounded-[6px] border px-4 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              Close
            </button>
          )}
          {canPlant && (
            <button
              type="button"
              disabled={!selectedUnlocked}
              onClick={() => onPlant(selected)}
              className="grove-control h-9 gap-1.5 rounded-[6px] px-4 text-xs font-medium disabled:opacity-45"
              style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
            >
              <Sprout size={14} strokeWidth={1.5} />
              Plant {SPECIES_LIST.find((s) => s.id === selected)?.name}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
