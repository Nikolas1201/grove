import React, { useMemo, useState } from 'react';
import {
  Check,
  Filter,
  Sprout,
  Trees,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import type { SpeciesId, TreeInstance } from '../core/types';
import { formatMinutesSummary } from '../core/growth';
import { getSpecies, SPECIES_LIST } from '../core/species';
import { TreeCanvas } from './TreeCanvas';

export interface ForestViewProps {
  trees: TreeInstance[];
  activeTree: TreeInstance | null;
  tags: string[];
  onRenameTree: (treeId: string, nickname: string) => void;
  onGoToGrow: () => void;
  onOpenSpeciesModal: () => void;
}

export const ForestView: React.FC<ForestViewProps> = ({
  trees,
  activeTree,
  tags,
  onRenameTree,
  onGoToGrow,
  onOpenSpeciesModal
}) => {
  const [speciesFilter, setSpeciesFilter] = useState<'all' | SpeciesId>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'chronological' | 'species'>('chronological');
  const [zoom, setZoom] = useState<number>(1);
  const [selectedTreeId, setSelectedTreeId] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState<string>('');
  const [editingNickname, setEditingNickname] = useState<boolean>(false);

  const matureTrees = useMemo(
    () => trees.filter((t) => t.status === 'mature'),
    [trees]
  );

  const discoveredSpeciesCount = useMemo(() => {
    const set = new Set(matureTrees.map((t) => t.speciesId));
    return set.size;
  }, [matureTrees]);

  const totalForestSeconds = useMemo(
    () => matureTrees.reduce((sum, t) => sum + t.growthSeconds, 0),
    [matureTrees]
  );

  const filteredTrees = useMemo(() => {
    let list = matureTrees.filter((tree) => {
      if (speciesFilter !== 'all' && tree.speciesId !== speciesFilter) return false;
      if (tagFilter !== 'all' && !(tree.tagSeconds[tagFilter] > 0)) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'species') {
        const cmp = a.speciesId.localeCompare(b.speciesId);
        if (cmp !== 0) return cmp;
      }
      return (a.maturedAt ?? a.plantedAt).localeCompare(b.maturedAt ?? b.plantedAt);
    });

    return list;
  }, [matureTrees, speciesFilter, tagFilter, sortBy]);

  const selectedTree = useMemo(
    () => matureTrees.find((t) => t.id === selectedTreeId) ?? null,
    [matureTrees, selectedTreeId]
  );

  const selectTree = (tree: TreeInstance) => {
    setSelectedTreeId(tree.id);
    setNicknameDraft(tree.nickname ?? '');
    setEditingNickname(false);
  };

  const commitNickname = () => {
    if (selectedTree) {
      onRenameTree(selectedTree.id, nicknameDraft.trim());
    }
    setEditingNickname(false);
  };

  const sceneWidth = Math.max(760, filteredTrees.length * 142 + 180);

  const formatDateShort = (iso?: string) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <div className="flex h-full flex-col gap-3.5 px-6 py-4">
      {/* Summary & Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--grove-muted)' }}>
              Mature trees
            </div>
            <div className="tabular-nums text-lg font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {matureTrees.length}
            </div>
          </div>
          <div className="h-7 w-px" style={{ backgroundColor: 'var(--grove-border)' }} />
          <div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--grove-muted)' }}>
              Species discovered
            </div>
            <div className="tabular-nums text-lg font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {discoveredSpeciesCount} / {SPECIES_LIST.length}
            </div>
          </div>
          <div className="h-7 w-px" style={{ backgroundColor: 'var(--grove-border)' }} />
          <div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--grove-muted)' }}>
              Forest focus
            </div>
            <div className="tabular-nums text-lg font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {formatMinutesSummary(totalForestSeconds)}
            </div>
          </div>
        </div>

        {/* Filter, Sort & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Filter size={13} strokeWidth={1.5} style={{ color: 'var(--grove-muted)' }} />
            <label htmlFor="forest-species-filter" className="sr-only">
              Filter by species
            </label>
            <select
              id="forest-species-filter"
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value as 'all' | SpeciesId)}
              className="h-8 rounded-[6px] border px-2 text-xs font-medium outline-none"
              style={{
                backgroundColor: 'var(--grove-card)',
                borderColor: 'var(--grove-border)',
                color: 'var(--grove-ink)'
              }}
            >
              <option value="all">All species</option>
              {SPECIES_LIST.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>

            <label htmlFor="forest-tag-filter" className="sr-only">
              Filter by tag
            </label>
            <select
              id="forest-tag-filter"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-8 rounded-[6px] border px-2 text-xs font-medium outline-none"
              style={{
                backgroundColor: 'var(--grove-card)',
                borderColor: 'var(--grove-border)',
                color: 'var(--grove-ink)'
              }}
            >
              <option value="all">All tags</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div
            className="inline-flex rounded-[6px] border p-0.5"
            style={{
              borderColor: 'var(--grove-border)',
              backgroundColor: 'var(--grove-surface)'
            }}
          >
            <button
              type="button"
              onClick={() => setSortBy('chronological')}
              className="grove-control h-7 rounded-[5px] px-2 text-xs font-medium"
              style={{
                backgroundColor: sortBy === 'chronological' ? 'var(--grove-card)' : 'transparent',
                color: sortBy === 'chronological' ? 'var(--grove-ink)' : 'var(--grove-muted)'
              }}
            >
              Timeline
            </button>
            <button
              type="button"
              onClick={() => setSortBy('species')}
              className="grove-control h-7 rounded-[5px] px-2 text-xs font-medium"
              style={{
                backgroundColor: sortBy === 'species' ? 'var(--grove-card)' : 'transparent',
                color: sortBy === 'species' ? 'var(--grove-ink)' : 'var(--grove-muted)'
              }}
            >
              Species
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
              className="grove-control h-8 w-8 rounded-[6px] border"
              style={{
                backgroundColor: 'var(--grove-card)',
                borderColor: 'var(--grove-border)',
                color: 'var(--grove-ink)'
              }}
              title="Zoom out"
              aria-label="Zoom out forest"
            >
              <ZoomOut size={14} strokeWidth={1.5} />
            </button>
            <span className="tabular-nums w-10 text-center text-xs" style={{ color: 'var(--grove-muted)' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.25).toFixed(2))))}
              className="grove-control h-8 w-8 rounded-[6px] border"
              style={{
                backgroundColor: 'var(--grove-card)',
                borderColor: 'var(--grove-border)',
                color: 'var(--grove-ink)'
              }}
              title="Zoom in"
              aria-label="Zoom in forest"
            >
              <ZoomIn size={14} strokeWidth={1.5} />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSpeciesModal}
            className="grove-control h-8 gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--grove-card)',
              borderColor: 'var(--grove-border)',
              color: 'var(--grove-ink)'
            }}
          >
            <Sprout size={14} strokeWidth={1.5} />
            Species Guide
          </button>
        </div>
      </div>

      {/* Main Panoramic Woodland + Optional Specimen Drawer */}
      <div className="flex min-h-0 flex-1 gap-3.5">
        <div
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border"
          style={{
            borderColor: 'var(--grove-border)',
            background:
              'linear-gradient(180deg, var(--grove-sky-top) 0%, var(--grove-sky-bottom) 62%, var(--grove-hill-front) 100%)'
          }}
        >
          {matureTrees.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[8px] border"
                style={{
                  borderColor: 'var(--grove-border)',
                  backgroundColor: 'var(--grove-card)',
                  color: 'var(--grove-accent)'
                }}
              >
                <Trees size={22} strokeWidth={1.5} />
              </div>
              <div className="max-w-sm space-y-1">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--grove-ink)' }}>
                  Your woodland is waiting for its first mature tree
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--grove-muted)' }}>
                  {activeTree
                    ? `Your ${getSpecies(activeTree.speciesId).name} needs ${formatMinutesSummary(
                        Math.max(0, activeTree.maturitySeconds - activeTree.growthSeconds)
                      )} more focus time before joining the forest.`
                    : 'Plant a seed in the Grow view and complete focus sessions to grow your first tree.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToGrow}
                className="grove-control h-9 rounded-[6px] px-4 text-xs font-medium"
                style={{ backgroundColor: 'var(--grove-accent)', color: '#FAFBF8' }}
              >
                Back to Grow
              </button>
            </div>
          ) : filteredTrees.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                No mature trees match the active filters
              </p>
              <button
                type="button"
                onClick={() => {
                  setSpeciesFilter('all');
                  setTagFilter('all');
                }}
                className="grove-control h-8 rounded-[6px] border px-3 text-xs font-medium"
                style={{
                  borderColor: 'var(--grove-border)',
                  backgroundColor: 'var(--grove-card)',
                  color: 'var(--grove-ink)'
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="h-full w-full overflow-x-auto overflow-y-hidden">
              <div
                className="relative h-full"
                style={{
                  width: `${Math.round(sceneWidth * zoom)}px`,
                  minWidth: '100%'
                }}
              >
                {/* Rolling layered landscape ground planes */}
                <svg
                  viewBox="0 0 1200 320"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <path
                    d="M 0 198 Q 220 168 460 192 T 920 182 T 1200 196 L 1200 320 L 0 320 Z"
                    fill="var(--grove-hill-back)"
                  />
                  <path
                    d="M 0 228 Q 290 202 580 226 T 1060 218 L 1200 225 L 1200 320 L 0 320 Z"
                    fill="var(--grove-hill-mid)"
                  />
                  <path
                    d="M 0 264 Q 310 246 650 264 T 1200 258 L 1200 320 L 0 320 Z"
                    fill="var(--grove-hill-front)"
                  />
                </svg>

                {/* Render mature trees layered from back (0) to front (2) */}
                {[0, 1, 2].map((layer) =>
                  filteredTrees
                    .map((tree, index) => ({ tree, index }))
                    .filter(({ tree, index }) => (tree.forestSlot?.layer ?? (index % 3)) === layer)
                    .map(({ tree, index }) => {
                      const isSelected = selectedTreeId === tree.id;
                      const xPos = (76 + index * 136) * zoom;
                      const bottomOffset = layer === 0 ? 92 : layer === 1 ? 56 : 22;
                      const spriteSize = (layer === 0 ? 132 : layer === 1 ? 156 : 182) * zoom;
                      const spec = getSpecies(tree.speciesId);

                      return (
                        <button
                          key={tree.id}
                          type="button"
                          onClick={() => selectTree(tree)}
                          className="group absolute flex flex-col items-center border-0 bg-transparent p-0 focus:outline-none"
                          style={{
                            left: `${xPos}px`,
                            bottom: `${bottomOffset}px`,
                            width: `${spriteSize}px`,
                            zIndex: isSelected ? 40 : 10 + layer * 5,
                            opacity: layer === 0 && !isSelected ? 0.86 : 1
                          }}
                          title={`${tree.nickname || spec.name} · ${formatMinutesSummary(tree.growthSeconds)}`}
                        >
                          <div className="relative w-full">
                            <TreeCanvas
                              speciesId={tree.speciesId}
                              visualSeed={tree.visualSeed}
                              stage={5}
                              stageProgress={1}
                              variant="forest"
                              className="h-auto w-full"
                            />
                            {isSelected && (
                              <span
                                className="pointer-events-none absolute bottom-1 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full border-2"
                                style={{
                                  borderColor: 'var(--grove-accent)',
                                  backgroundColor: 'var(--grove-accent-soft)',
                                  opacity: 0.78
                                }}
                              />
                            )}
                          </div>
                          <span
                            className="mt-0.5 max-w-full truncate rounded-[5px] border px-2 py-0.5 text-[10px] font-medium opacity-0 transition-opacity group-hover:opacity-100"
                            style={{
                              opacity: isSelected ? 1 : undefined,
                              backgroundColor: isSelected
                                ? 'var(--grove-accent-btn)'
                                : 'var(--grove-card)',
                              borderColor: isSelected
                                ? 'var(--grove-accent-btn)'
                                : 'var(--grove-border)',
                              color: isSelected ? '#FAFBF8' : 'var(--grove-ink)'
                            }}
                          >
                            {tree.nickname || spec.name}
                          </span>
                        </button>
                      );
                    })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Specimen Details Drawer */}
        {selectedTree && (
          <aside
            className="flex w-[300px] shrink-0 flex-col overflow-y-auto rounded-[10px] border p-4"
            style={{
              backgroundColor: 'var(--grove-card)',
              borderColor: 'var(--grove-border)'
            }}
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                {editingNickname ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={nicknameDraft}
                      maxLength={32}
                      placeholder={getSpecies(selectedTree.speciesId).name}
                      onChange={(e) => setNicknameDraft(e.target.value)}
                      onBlur={commitNickname}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitNickname();
                        if (e.key === 'Escape') setEditingNickname(false);
                      }}
                      autoFocus
                      className="h-7 w-full rounded-[6px] border px-2 text-xs font-medium outline-none"
                      style={{
                        backgroundColor: 'var(--grove-canvas)',
                        borderColor: 'var(--grove-accent)',
                        color: 'var(--grove-ink)'
                      }}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={commitNickname}
                      className="grove-control h-7 w-7 shrink-0 rounded-[6px]"
                      style={{ backgroundColor: 'var(--grove-accent)', color: '#FAFBF8' }}
                    >
                      <Check size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setNicknameDraft(selectedTree.nickname ?? '');
                      setEditingNickname(true);
                    }}
                    className="text-left"
                    title="Click to edit nickname"
                  >
                    <h2 className="truncate text-sm font-semibold" style={{ color: 'var(--grove-ink)' }}>
                      {selectedTree.nickname || getSpecies(selectedTree.speciesId).name}
                    </h2>
                    <p className="text-xs italic" style={{ color: 'var(--grove-muted)' }}>
                      {getSpecies(selectedTree.speciesId).latinName}
                    </p>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedTreeId(null)}
                className="grove-control h-7 w-7 rounded-[6px]"
                style={{ color: 'var(--grove-muted)' }}
                aria-label="Close specimen card"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>

            {/* Framed botanical plate */}
            <div
              className="mb-3 flex items-center justify-center rounded-[8px] border p-2"
              style={{
                borderColor: 'var(--grove-border)',
                backgroundColor: 'var(--grove-surface)'
              }}
            >
              <TreeCanvas
                speciesId={selectedTree.speciesId}
                visualSeed={selectedTree.visualSeed}
                stage={5}
                stageProgress={1}
                variant="specimen"
                className="h-[155px] w-full"
              />
            </div>

            {/* Key specimen metadata */}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-b pb-3 text-xs" style={{ borderColor: 'var(--grove-border)' }}>
              <div>
                <dt style={{ color: 'var(--grove-muted)' }}>Species</dt>
                <dd className="font-medium" style={{ color: 'var(--grove-ink)' }}>
                  {getSpecies(selectedTree.speciesId).name}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--grove-muted)' }}>Focus time</dt>
                <dd className="tabular-nums font-medium" style={{ color: 'var(--grove-ink)' }}>
                  {formatMinutesSummary(selectedTree.growthSeconds)}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--grove-muted)' }}>Planted</dt>
                <dd style={{ color: 'var(--grove-ink)' }}>{formatDateShort(selectedTree.plantedAt)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--grove-muted)' }}>Matured</dt>
                <dd style={{ color: 'var(--grove-ink)' }}>{formatDateShort(selectedTree.maturedAt)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--grove-muted)' }}>Sessions</dt>
                <dd className="tabular-nums font-medium" style={{ color: 'var(--grove-ink)' }}>
                  {selectedTree.sessionCount}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--grove-muted)' }}>Specimen #</dt>
                <dd className="tabular-nums font-mono-timer" style={{ color: 'var(--grove-muted)' }}>
                  {String(selectedTree.visualSeed).slice(0, 6)}
                </dd>
              </div>
            </dl>

            {/* Tag Breakdown */}
            <div className="mt-3">
              <h3 className="mb-2 text-xs font-medium" style={{ color: 'var(--grove-muted)' }}>
                Focus tags
              </h3>
              {Object.keys(selectedTree.tagSeconds).length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                  No tag data recorded.
                </p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(selectedTree.tagSeconds)
                    .sort(([, a], [, b]) => b - a)
                    .map(([tag, sec]) => {
                      const share = Math.round((sec / Math.max(1, selectedTree.growthSeconds)) * 100);
                      return (
                        <div key={tag} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span style={{ color: 'var(--grove-ink)' }}>{tag}</span>
                            <span className="tabular-nums" style={{ color: 'var(--grove-muted)' }}>
                              {formatMinutesSummary(sec)} ({share}%)
                            </span>
                          </div>
                          <div
                            className="h-1.5 w-full overflow-hidden rounded-[3px]"
                            style={{ backgroundColor: 'var(--grove-surface)' }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: `${share}%`,
                                backgroundColor: 'var(--grove-accent)'
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
