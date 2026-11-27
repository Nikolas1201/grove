import React, { useState } from 'react';
import { Sprout, Trees } from 'lucide-react';
import type { TreeInstance } from '../core/types';
import { formatMinutesSummary } from '../core/growth';
import { getSpecies } from '../core/species';
import { TreeCanvas } from './TreeCanvas';

export interface MaturityModalProps {
  tree: TreeInstance | null;
  carryoverSeconds: number;
  newlyUnlockedSpeciesName: string | null;
  onConfirmAndPlantNext: (treeId: string, nickname: string) => void;
  onViewForest: (treeId: string, nickname: string) => void;
}

export const MaturityModal: React.FC<MaturityModalProps> = ({
  tree,
  carryoverSeconds,
  newlyUnlockedSpeciesName,
  onConfirmAndPlantNext,
  onViewForest
}) => {
  const [nickname, setNickname] = useState(tree?.nickname ?? '');

  if (!tree) return null;

  const species = getSpecies(tree.speciesId);
  const topTagEntry = Object.entries(tree.tagSeconds).sort(([, a], [, b]) => b - a)[0];

  const formatDate = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : 'Today';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 25, 22, 0.58)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Tree matured summary"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[460px] flex-col overflow-hidden rounded-[10px] border"
        style={{
          backgroundColor: 'var(--grove-card)',
          borderColor: 'var(--grove-border-strong)'
        }}
      >
        <div
          className="shrink-0 border-b px-5 py-3.5"
          style={{
            borderColor: 'var(--grove-border)',
            backgroundColor: 'var(--grove-surface)'
          }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--grove-accent)' }}>
            Mature specimen recorded
          </p>
          <h2 className="mt-0.5 text-lg font-semibold" style={{ color: 'var(--grove-ink)' }}>
            Your {species.name} reached full maturity
          </h2>
          <p className="text-xs italic" style={{ color: 'var(--grove-muted)' }}>
            {species.latinName}
          </p>
        </div>

        <div className="space-y-3.5 overflow-y-auto p-5">
          {/* Botanical Illustration */}
          <div
            className="flex items-center justify-center rounded-[8px] border p-2"
            style={{
              borderColor: 'var(--grove-border)',
              backgroundColor: 'var(--grove-canvas)'
            }}
          >
            <TreeCanvas
              speciesId={tree.speciesId}
              visualSeed={tree.visualSeed}
              stage={5}
              stageProgress={1}
              variant="specimen"
              className="h-[145px] w-full"
            />
          </div>

          {/* Summary facts */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div
              className="rounded-[6px] border px-3 py-2"
              style={{ borderColor: 'var(--grove-border)', backgroundColor: 'var(--grove-surface)' }}
            >
              <dt style={{ color: 'var(--grove-muted)' }}>Total focus</dt>
              <dd className="tabular-nums mt-0.5 font-semibold" style={{ color: 'var(--grove-ink)' }}>
                {formatMinutesSummary(tree.growthSeconds)}
              </dd>
            </div>
            <div
              className="rounded-[6px] border px-3 py-2"
              style={{ borderColor: 'var(--grove-border)', backgroundColor: 'var(--grove-surface)' }}
            >
              <dt style={{ color: 'var(--grove-muted)' }}>Sessions</dt>
              <dd className="tabular-nums mt-0.5 font-semibold" style={{ color: 'var(--grove-ink)' }}>
                {tree.sessionCount}
              </dd>
            </div>
            <div
              className="rounded-[6px] border px-3 py-2"
              style={{ borderColor: 'var(--grove-border)', backgroundColor: 'var(--grove-surface)' }}
            >
              <dt style={{ color: 'var(--grove-muted)' }}>Grown span</dt>
              <dd className="mt-0.5 font-medium" style={{ color: 'var(--grove-ink)' }}>
                {formatDate(tree.plantedAt)} – {formatDate(tree.maturedAt)}
              </dd>
            </div>
            <div
              className="rounded-[6px] border px-3 py-2"
              style={{ borderColor: 'var(--grove-border)', backgroundColor: 'var(--grove-surface)' }}
            >
              <dt style={{ color: 'var(--grove-muted)' }}>Top tag</dt>
              <dd className="mt-0.5 font-medium" style={{ color: 'var(--grove-ink)' }}>
                {topTagEntry ? topTagEntry[0] : 'General'}
              </dd>
            </div>
          </dl>

          {newlyUnlockedSpeciesName && (
            <div
              className="rounded-[6px] border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-accent)',
                backgroundColor: 'var(--grove-accent-soft)',
                color: 'var(--grove-accent)'
              }}
            >
              New species available to plant: {newlyUnlockedSpeciesName}
            </div>
          )}

          {carryoverSeconds > 0 && (
            <p className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              +{formatMinutesSummary(carryoverSeconds)} extra focus time will carry over to your next
              seed.
            </p>
          )}

          {/* Optional Nickname */}
          <div className="space-y-1.5">
            <label
              htmlFor="maturity-nickname"
              className="block text-xs font-medium"
              style={{ color: 'var(--grove-ink)' }}
            >
              Optional nickname
            </label>
            <input
              id="maturity-nickname"
              type="text"
              maxLength={32}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={`e.g. Autumn ${species.name}`}
              className="h-9 w-full rounded-[6px] border px-3 text-xs outline-none"
              style={{
                backgroundColor: 'var(--grove-canvas)',
                borderColor: 'var(--grove-border-strong)',
                color: 'var(--grove-ink)'
              }}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onViewForest(tree.id, nickname.trim())}
              className="grove-control h-9 gap-1.5 rounded-[6px] border px-3.5 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              <Trees size={14} strokeWidth={1.5} />
              View in Forest
            </button>
            <button
              type="button"
              onClick={() => onConfirmAndPlantNext(tree.id, nickname.trim())}
              className="grove-control h-9 gap-1.5 rounded-[6px] px-4 text-xs font-medium"
              style={{ backgroundColor: 'var(--grove-accent-btn)', color: '#FAFBF8' }}
            >
              <Sprout size={14} strokeWidth={1.5} />
              Plant Next Seed
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
