import React, { useMemo } from 'react';
import type { GrowthStage, SpeciesId } from '../core/types';
import { getSpecies } from '../core/species';

export interface TreeCanvasProps {
  speciesId: SpeciesId;
  visualSeed: number;
  stage: GrowthStage;
  stageProgress: number; // 0..1 within stage
  overallProgress?: number; // 0..1
  isRunning?: boolean;
  isPaused?: boolean;
  variant?: 'hero' | 'mini' | 'forest' | 'specimen';
  className?: string;
}

// Mulberry32 deterministic PRNG for reproducible botanical geometry per tree
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return a + (b - a) * c;
}

interface CanopyBlob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  tone: 'deep' | 'mid' | 'light';
}

interface PetalMote {
  x: number;
  y: number;
  r: number;
  delay: number;
  dur: number;
}

export const TreeCanvas: React.FC<TreeCanvasProps> = ({
  speciesId,
  visualSeed,
  stage,
  stageProgress,
  isRunning = false,
  isPaused = false,
  variant = 'hero',
  className = ''
}) => {
  const species = getSpecies(speciesId);
  const p = species.palette;
  const sp = Math.max(0, Math.min(1, stageProgress));

  const geom = useMemo(() => {
    const rand = mulberry32(visualSeed || 1337);
    const lean = (rand() - 0.5) * 14;
    const crownAsym = (rand() - 0.5) * 12;
    const branchBias = (rand() - 0.5) * 10;
    const lenticelOffsets = Array.from({ length: 9 }, (_, i) => ({
      t: 0.14 + i * 0.095 + (rand() - 0.5) * 0.03,
      w: 5 + rand() * 7,
      dx: (rand() - 0.5) * 4
    }));

    const motes: PetalMote[] = Array.from({ length: 7 }, (_, i) => ({
      x: 110 + rand() * 140,
      y: 78 + rand() * 120,
      r: 1.5 + rand() * 1.6,
      delay: i * 0.85,
      dur: 5.5 + rand() * 3.5
    }));

    // Seeded canopy cluster perturbations
    const clusterJitter = Array.from({ length: 16 }, () => ({
      dx: (rand() - 0.5) * 14,
      dy: (rand() - 0.5) * 10,
      scale: 0.88 + rand() * 0.26,
      rot: (rand() - 0.5) * 22
    }));

    return { lean, crownAsym, branchBias, lenticelOffsets, motes, clusterJitter };
  }, [visualSeed]);

  const groundY = 248;
  const baseX = 180;

  // Continuous scale growth inside stages 3-5
  const maturityFactor =
    stage === 3
      ? lerp(0.54, 0.72, sp)
      : stage === 4
        ? lerp(0.73, 0.92, sp)
        : stage === 5
          ? 1
          : 0.4;

  const swayClass =
    variant === 'mini'
      ? ''
      : isRunning
        ? 'grove-sway-active'
        : isPaused
          ? 'grove-sway-rest'
          : 'grove-sway-idle';

  const renderGround = () => {
    if (variant === 'forest') return null;
    if (variant === 'mini') {
      return (
        <ellipse
          cx={baseX}
          cy={groundY + 2}
          rx={62}
          ry={9}
          fill="var(--grove-soil)"
          opacity={0.42}
        />
      );
    }

    return (
      <g>
        {/* Primary earth plot mound */}
        <path
          d={`M ${baseX - 96} ${groundY + 12} Q ${baseX - 42} ${groundY - 10} ${baseX} ${groundY - 9} Q ${baseX + 42} ${groundY - 10} ${baseX + 96} ${groundY + 12} Q ${baseX} ${groundY + 22} ${baseX - 96} ${groundY + 12} Z`}
          fill="var(--grove-soil)"
          opacity={0.26}
        />
        <ellipse
          cx={baseX}
          cy={groundY + 2}
          rx={64}
          ry={10.5}
          fill="var(--grove-soil)"
          opacity={0.5}
        />
        {/* Subtle ground pebbles / botanical texture */}
        <ellipse cx={baseX - 28} cy={groundY + 4} rx={5} ry={1.8} fill="var(--grove-soil)" opacity={0.42} />
        <ellipse cx={baseX + 32} cy={groundY + 3} rx={4} ry={1.6} fill="var(--grove-soil)" opacity={0.38} />
        <ellipse cx={baseX + 12} cy={groundY + 7} rx={3.5} ry={1.4} fill="var(--grove-soil)" opacity={0.32} />
      </g>
    );
  };

  // Stage 0: Resting & cracking seed
  const renderSeed = () => {
    const swell = lerp(0.92, 1.12, sp);
    const crackOpen = sp > 0.45 ? (sp - 0.45) / 0.55 : 0;
    return (
      <g transform={`translate(${baseX}, ${groundY - 3})`}>
        <ellipse cx={0} cy={4} rx={16 * swell} ry={4.5} fill="#2A1F18" opacity={0.18} />
        <g transform={`scale(${swell})`}>
          {/* Seed body */}
          <path
            d="M -11 2 C -12 -9 -4 -16 0 -17 C 4 -16 12 -9 11 2 C 8 6 -8 6 -11 2 Z"
            fill={p.bark}
            stroke={p.barkDetail}
            strokeWidth={1.3}
          />
          <path
            d="M -3 -13 C -6 -7 -6 -1 -4 3"
            fill="none"
            stroke={p.barkHighlight}
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.65}
          />
          {/* Emerging pale-green shoot tip as stageProgress nears 1 */}
          {crackOpen > 0 && (
            <g opacity={Math.min(1, crackOpen * 1.3)}>
              <path
                d={`M 0 -15 Q ${2 * crackOpen} ${-15 - 11 * crackOpen} ${4 * crackOpen} ${-16 - 14 * crackOpen}`}
                fill="none"
                stroke={p.foliageLight}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
              <ellipse
                cx={4 * crackOpen}
                cy={-16 - 14 * crackOpen}
                rx={3.8 * crackOpen}
                ry={2.2 * crackOpen}
                transform={`rotate(-28 ${4 * crackOpen} ${-16 - 14 * crackOpen})`}
                fill={p.foliageMid}
              />
            </g>
          )}
        </g>
      </g>
    );
  };

  // Stage 1: Sprout
  const renderSprout = () => {
    const stemH = lerp(24, 48, sp);
    const leafScale = lerp(0.55, 1.05, sp);
    const topX = baseX + geom.lean * 0.25;
    const topY = groundY - stemH;

    return (
      <g className={swayClass} style={{ transformOrigin: `${baseX}px ${groundY}px` }}>
        <path
          d={`M ${baseX} ${groundY} Q ${baseX + geom.lean * 0.12} ${groundY - stemH * 0.5} ${topX} ${topY}`}
          fill="none"
          stroke={p.foliageMid}
          strokeWidth={lerp(2.6, 3.6, sp)}
          strokeLinecap="round"
        />
        {/* Left cotyledon leaf */}
        <path
          d={`M ${topX} ${topY + 2} C ${topX - 18 * leafScale} ${topY - 6 * leafScale} ${topX - 24 * leafScale} ${topY - 16 * leafScale} ${topX - 11 * leafScale} ${topY - 17 * leafScale} C ${topX - 4 * leafScale} ${topY - 17 * leafScale} ${topX - 1} ${topY - 6 * leafScale} ${topX} ${topY + 2} Z`}
          fill={p.foliageMid}
        />
        {/* Right cotyledon leaf */}
        <path
          d={`M ${topX} ${topY + 2} C ${topX + 18 * leafScale} ${topY - 7 * leafScale} ${topX + 24 * leafScale} ${topY - 18 * leafScale} ${topX + 11 * leafScale} ${topY - 19 * leafScale} C ${topX + 4 * leafScale} ${topY - 18 * leafScale} ${topX + 1} ${topY - 6 * leafScale} ${topX} ${topY + 2} Z`}
          fill={p.foliageLight}
        />
        {/* Apical bud */}
        {sp > 0.35 && (
          <ellipse
            cx={topX}
            cy={topY - 4 * sp}
            rx={3.2 * sp}
            ry={5.5 * sp}
            fill={p.foliageLight}
          />
        )}
      </g>
    );
  };

  // Stage 2: Seedling
  const renderSeedling = () => {
    const stemH = lerp(58, 92, sp);
    const topX = baseX + geom.lean * 0.45;
    const topY = groundY - stemH;
    const shootScale = lerp(0.55, 1.05, sp);

    const drawLeafCluster = (x: number, y: number, angle: number, scale: number, fill: string) => (
      <g transform={`translate(${x}, ${y}) rotate(${angle}) scale(${scale})`}>
        <path
          d="M 0 0 C -9 -6 -12 -18 0 -24 C 12 -18 9 -6 0 0 Z"
          fill={fill}
        />
      </g>
    );

    return (
      <g className={swayClass} style={{ transformOrigin: `${baseX}px ${groundY}px` }}>
        {/* Main stem transitioning toward woody bark at bottom */}
        <path
          d={`M ${baseX} ${groundY} Q ${baseX + geom.lean * 0.22} ${groundY - stemH * 0.52} ${topX} ${topY}`}
          fill="none"
          stroke={p.bark}
          strokeWidth={lerp(4.2, 6.2, sp)}
          strokeLinecap="round"
        />
        {/* Left side shoot */}
        <path
          d={`M ${lerp(baseX, topX, 0.45)} ${groundY - stemH * 0.45} Q ${topX - 18 * shootScale} ${groundY - stemH * 0.62} ${topX - 28 * shootScale} ${groundY - stemH * 0.72}`}
          fill="none"
          stroke={p.bark}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        {/* Right side shoot */}
        <path
          d={`M ${lerp(baseX, topX, 0.62)} ${groundY - stemH * 0.62} Q ${topX + 16 * shootScale} ${groundY - stemH * 0.78} ${topX + 27 * shootScale} ${groundY - stemH * 0.86}`}
          fill="none"
          stroke={p.bark}
          strokeWidth={2.4}
          strokeLinecap="round"
        />

        {drawLeafCluster(topX - 28 * shootScale, groundY - stemH * 0.72, -48, 0.85 * shootScale, p.foliageDeep)}
        {drawLeafCluster(topX - 18 * shootScale, groundY - stemH * 0.64, -22, 0.72 * shootScale, p.foliageMid)}
        {drawLeafCluster(topX + 27 * shootScale, groundY - stemH * 0.86, 44, 0.88 * shootScale, p.foliageMid)}
        {drawLeafCluster(topX + 16 * shootScale, groundY - stemH * 0.78, 18, 0.74 * shootScale, p.foliageLight)}
        {drawLeafCluster(topX, topY, -14, 0.95 * shootScale, p.foliageMid)}
        {drawLeafCluster(topX + 2, topY - 2, 18, 0.9 * shootScale, p.foliageLight)}
      </g>
    );
  };

  // Species-specific trunk, branches, and canopy for Stages 3, 4, 5
  const renderWoodyTree = () => {
    const scale = maturityFactor;
    const isMature = stage === 5;
    const isRedwood = speciesId === 'giant_redwood';
    const isPine = speciesId === 'scots_pine';
    const isBirch = speciesId === 'silver_birch';
    const isMaple = speciesId === 'japanese_maple';
    const isCherry = speciesId === 'cherry_blossom';

    const trunkH = (isRedwood ? 172 : isBirch ? 152 : isPine ? 148 : isMaple ? 124 : 138) * scale;
    const baseHalfW = (isRedwood ? 18 : isBirch ? 9.5 : isPine ? 12.5 : isMaple ? 11.5 : 15) * scale;
    const topHalfW = baseHalfW * (isRedwood ? 0.24 : 0.34);

    const leanAmt = geom.lean * (isRedwood ? 0.35 : isMaple ? 1.15 : 0.75) * scale;
    const topX = baseX + leanAmt;
    const topY = groundY - trunkH;
    const midX = baseX + leanAmt * 0.42;
    const midY = groundY - trunkH * 0.5;

    // Tapered organic trunk path with subtle root flare
    const flare = stage >= 4 ? baseHalfW * 0.45 : baseHalfW * 0.2;
    const trunkPath = `
      M ${baseX - baseHalfW - flare} ${groundY + 2}
      Q ${baseX - baseHalfW * 0.95} ${groundY - trunkH * 0.16} ${midX - baseHalfW * 0.68} ${midY}
      Q ${lerp(midX, topX, 0.5) - topHalfW * 1.1} ${lerp(midY, topY, 0.5)} ${topX - topHalfW} ${topY}
      L ${topX + topHalfW} ${topY}
      Q ${lerp(midX, topX, 0.5) + topHalfW * 1.1} ${lerp(midY, topY, 0.5)} ${midX + baseHalfW * 0.68} ${midY}
      Q ${baseX + baseHalfW * 0.95} ${groundY - trunkH * 0.16} ${baseX + baseHalfW + flare} ${groundY + 2}
      Z
    `;

    // Bark highlight ribbon along sunlit left edge
    const barkLightPath = `
      M ${baseX - baseHalfW * 0.65} ${groundY}
      Q ${midX - baseHalfW * 0.42} ${midY} ${topX - topHalfW * 0.55} ${topY + 4}
    `;

    // Build species-tailored canopy blobs
    const buildBlobs = (): CanopyBlob[] => {
      const cX = topX + geom.crownAsym * 0.35 * scale;

      if (isRedwood) {
        // Towering conical evergreen tiers
        const tiers = stage === 3 ? 4 : stage === 4 ? 5 : 6;
        const list: CanopyBlob[] = [];
        for (let i = 0; i < tiers; i++) {
          const frac = i / Math.max(1, tiers - 1);
          const y = topY - 18 * scale + frac * (trunkH * 0.72);
          const halfSpan = (18 + frac * 44) * scale;
          const j = geom.clusterJitter[i];
          list.push({
            cx: lerp(topX, midX, frac * 0.5) + j.dx * 0.25,
            cy: y + 4,
            rx: halfSpan * 1.05,
            ry: (12 + frac * 6) * scale,
            rot: j.rot * 0.15,
            tone: 'deep'
          });
          list.push({
            cx: lerp(topX, midX, frac * 0.5) - halfSpan * 0.22,
            cy: y - 1,
            rx: halfSpan * 0.72,
            ry: (10 + frac * 4.5) * scale,
            rot: -4,
            tone: 'mid'
          });
          if (i < tiers - 1) {
            list.push({
              cx: lerp(topX, midX, frac * 0.5) - halfSpan * 0.32,
              cy: y - 4,
              rx: halfSpan * 0.44,
              ry: (7.5 + frac * 3) * scale,
              rot: -6,
              tone: 'light'
            });
          }
        }
        return list;
      }

      if (isPine) {
        // Asymmetrical sculptural evergreen pads
        const pads = [
          { dx: -44, dy: 26, rx: 32, ry: 14, tone: 'deep' as const },
          { dx: 42, dy: 18, rx: 34, ry: 14, tone: 'deep' as const },
          { dx: -16, dy: -6, rx: 40, ry: 16, tone: 'deep' as const },
          { dx: 22, dy: -16, rx: 34, ry: 15, tone: 'mid' as const },
          { dx: -38, dy: 20, rx: 24, ry: 11, tone: 'mid' as const },
          { dx: 38, dy: 12, rx: 26, ry: 11, tone: 'mid' as const },
          { dx: 0, dy: -34, rx: 32, ry: 14, tone: 'mid' as const },
          { dx: -12, dy: -38, rx: 22, ry: 10, tone: 'light' as const },
          { dx: 24, dy: -20, rx: 20, ry: 9, tone: 'light' as const },
          { dx: -34, dy: 16, rx: 16, ry: 7.5, tone: 'light' as const }
        ];
        const count = stage === 3 ? 5 : stage === 4 ? 8 : pads.length;
        return pads.slice(0, count).map((b, i) => {
          const j = geom.clusterJitter[i];
          return {
            cx: cX + (b.dx + j.dx * 0.35) * scale,
            cy: topY + (b.dy + j.dy * 0.25) * scale,
            rx: b.rx * scale * j.scale,
            ry: b.ry * scale,
            rot: j.rot * 0.2,
            tone: b.tone
          };
        });
      }

      if (isBirch) {
        // Airy upright oval crown with graceful outer clusters
        const clusters = [
          { dx: 0, dy: -22, rx: 38, ry: 44, tone: 'deep' as const },
          { dx: -30, dy: 6, rx: 26, ry: 28, tone: 'deep' as const },
          { dx: 30, dy: 2, rx: 27, ry: 30, tone: 'deep' as const },
          { dx: -20, dy: -26, rx: 26, ry: 28, tone: 'mid' as const },
          { dx: 22, dy: -24, rx: 26, ry: 26, tone: 'mid' as const },
          { dx: 0, dy: -46, rx: 28, ry: 26, tone: 'mid' as const },
          { dx: -28, dy: -4, rx: 19, ry: 20, tone: 'mid' as const },
          { dx: 28, dy: -6, rx: 19, ry: 20, tone: 'light' as const },
          { dx: -12, dy: -48, rx: 20, ry: 18, tone: 'light' as const },
          { dx: 10, dy: -30, rx: 18, ry: 17, tone: 'light' as const }
        ];
        const count = stage === 3 ? 5 : stage === 4 ? 8 : clusters.length;
        return clusters.slice(0, count).map((b, i) => {
          const j = geom.clusterJitter[i];
          return {
            cx: cX + (b.dx + j.dx * 0.4) * scale,
            cy: topY + (b.dy + j.dy * 0.35) * scale,
            rx: b.rx * scale * j.scale,
            ry: b.ry * scale * j.scale,
            rot: j.rot * 0.3,
            tone: b.tone
          };
        });
      }

      if (isMaple) {
        // Wide graceful layered crimson-amber horizontal fans
        const fans = [
          { dx: -48, dy: 14, rx: 34, ry: 16, tone: 'deep' as const },
          { dx: 48, dy: 10, rx: 36, ry: 17, tone: 'deep' as const },
          { dx: 0, dy: -10, rx: 50, ry: 22, tone: 'deep' as const },
          { dx: -34, dy: -16, rx: 32, ry: 16, tone: 'mid' as const },
          { dx: 34, dy: -18, rx: 32, ry: 16, tone: 'mid' as const },
          { dx: -52, dy: 8, rx: 24, ry: 12, tone: 'mid' as const },
          { dx: 50, dy: 4, rx: 26, ry: 12, tone: 'mid' as const },
          { dx: 0, dy: -32, rx: 36, ry: 16, tone: 'mid' as const },
          { dx: -20, dy: -34, rx: 24, ry: 11, tone: 'light' as const },
          { dx: 24, dy: -26, rx: 22, ry: 11, tone: 'light' as const },
          { dx: -42, dy: 2, rx: 16, ry: 8, tone: 'light' as const }
        ];
        const count = stage === 3 ? 5 : stage === 4 ? 8 : fans.length;
        return fans.slice(0, count).map((b, i) => {
          const j = geom.clusterJitter[i];
          return {
            cx: cX + (b.dx + j.dx * 0.35) * scale,
            cy: topY + (b.dy + j.dy * 0.25) * scale,
            rx: b.rx * scale * j.scale,
            ry: b.ry * scale,
            rot: j.rot * 0.25,
            tone: b.tone
          };
        });
      }

      // Coast Oak & Cherry Blossom: broad organic billowing domes
      const domes = [
        { dx: -46, dy: 10, rx: 36, ry: 28, tone: 'deep' as const },
        { dx: 46, dy: 8, rx: 38, ry: 29, tone: 'deep' as const },
        { dx: 0, dy: -14, rx: 52, ry: 38, tone: 'deep' as const },
        { dx: -32, dy: -22, rx: 34, ry: 27, tone: 'mid' as const },
        { dx: 34, dy: -20, rx: 35, ry: 26, tone: 'mid' as const },
        { dx: 0, dy: -38, rx: 38, ry: 26, tone: 'mid' as const },
        { dx: -48, dy: 2, rx: 26, ry: 20, tone: 'mid' as const },
        { dx: 48, dy: 0, rx: 27, ry: 21, tone: 'mid' as const },
        { dx: -18, dy: -44, rx: 26, ry: 18, tone: 'light' as const },
        { dx: 22, dy: -34, rx: 24, ry: 17, tone: 'light' as const },
        { dx: -38, dy: -10, rx: 20, ry: 15, tone: 'light' as const }
      ];
      const count = stage === 3 ? 5 : stage === 4 ? 8 : domes.length;
      return domes.slice(0, count).map((b, i) => {
        const j = geom.clusterJitter[i];
        return {
          cx: cX + (b.dx + j.dx * 0.38) * scale,
          cy: topY + (b.dy + j.dy * 0.32) * scale,
          rx: b.rx * scale * j.scale,
          ry: b.ry * scale * j.scale,
          rot: j.rot * 0.25,
          tone: b.tone
        };
      });
    };

    const blobs = buildBlobs();

    const toneFill = (tone: CanopyBlob['tone']) =>
      tone === 'deep' ? p.foliageDeep : tone === 'mid' ? p.foliageMid : p.foliageLight;

    return (
      <g className={swayClass} style={{ transformOrigin: `${baseX}px ${groundY}px` }}>
        {/* Back canopy shadow layer */}
        {blobs
          .filter((b) => b.tone === 'deep')
          .map((b, idx) => (
            <ellipse
              key={`deep-${idx}`}
              cx={b.cx}
              cy={b.cy}
              rx={b.rx}
              ry={b.ry}
              transform={`rotate(${b.rot} ${b.cx} ${b.cy})`}
              fill={toneFill(b.tone)}
            />
          ))}

        {/* Trunk */}
        <path d={trunkPath} fill={p.bark} />
        <path
          d={barkLightPath}
          fill="none"
          stroke={p.barkHighlight}
          strokeWidth={Math.max(1.5, baseHalfW * 0.26)}
          strokeLinecap="round"
          opacity={0.55}
        />

        {/* Species bark markings */}
        {isBirch &&
          geom.lenticelOffsets.map((l, idx) => {
            const y = lerp(groundY - 12, topY + 14, l.t);
            const x = lerp(baseX, topX, l.t) + l.dx * scale;
            return (
              <line
                key={`lent-${idx}`}
                x1={x - l.w * 0.5 * scale}
                y1={y}
                x2={x + l.w * 0.5 * scale}
                y2={y + 0.6}
                stroke={p.barkDetail}
                strokeWidth={1.3}
                strokeLinecap="round"
                opacity={0.72}
              />
            );
          })}

        {isRedwood && (
          <g stroke={p.barkDetail} strokeWidth={1.4} opacity={0.5} strokeLinecap="round">
            <path d={`M ${baseX - 6 * scale} ${groundY - 4} L ${topX - 1.5 * scale} ${topY + 18}`} />
            <path d={`M ${baseX + 2 * scale} ${groundY - 3} L ${topX + 0.5 * scale} ${topY + 16}`} />
            <path d={`M ${baseX + 8 * scale} ${groundY - 4} L ${topX + 2 * scale} ${topY + 26}`} />
          </g>
        )}

        {!isBirch && !isRedwood && (
          <g stroke={p.barkDetail} strokeWidth={1.2} opacity={0.42} strokeLinecap="round" fill="none">
            <path
              d={`M ${baseX - baseHalfW * 0.25} ${groundY - 14} Q ${midX - 2} ${midY + 6} ${topX - 1} ${topY + 24}`}
            />
            <path
              d={`M ${baseX + baseHalfW * 0.28} ${groundY - 18} Q ${midX + 3} ${midY + 10} ${midX + 2} ${midY - 12}`}
            />
          </g>
        )}

        {/* Primary structural limbs */}
        {!isRedwood && (
          <g stroke={p.bark} strokeLinecap="round" fill="none">
            <path
              d={`M ${lerp(midX, topX, 0.42)} ${lerp(midY, topY, 0.42)} Q ${topX - 26 * scale} ${topY + 16 * scale} ${topX - 46 * scale} ${topY + (isMaple ? 12 : 4) * scale}`}
              strokeWidth={Math.max(2.6, baseHalfW * 0.44)}
            />
            <path
              d={`M ${lerp(midX, topX, 0.54)} ${lerp(midY, topY, 0.54)} Q ${topX + 24 * scale} ${topY + 12 * scale} ${topX + 46 * scale} ${topY + (isMaple ? 8 : 2) * scale}`}
              strokeWidth={Math.max(2.5, baseHalfW * 0.42)}
            />
            {stage >= 4 && (
              <>
                <path
                  d={`M ${topX} ${topY + 10 * scale} Q ${topX - 16 * scale} ${topY - 10 * scale} ${topX - 28 * scale} ${topY - 22 * scale}`}
                  strokeWidth={Math.max(2, baseHalfW * 0.3)}
                />
                <path
                  d={`M ${topX} ${topY + 8 * scale} Q ${topX + 18 * scale} ${topY - 12 * scale} ${topX + 30 * scale} ${topY - 20 * scale}`}
                  strokeWidth={Math.max(2, baseHalfW * 0.3)}
                />
              </>
            )}
          </g>
        )}

        {/* Mid & sunlit highlight canopy clusters */}
        {blobs
          .filter((b) => b.tone !== 'deep')
          .map((b, idx) => (
            <ellipse
              key={`top-${idx}`}
              cx={b.cx}
              cy={b.cy}
              rx={b.rx}
              ry={b.ry}
              transform={`rotate(${b.rot} ${b.cx} ${b.cy})`}
              fill={toneFill(b.tone)}
            />
          ))}

        {/* Mature species details: blossoms, maple amber tips, oak acorns, pine cones */}
        {isMature && (
          <g>
            {isCherry &&
              [
                [-34, -18],
                [-12, -44],
                [18, -32],
                [38, -8],
                [-46, 6],
                [4, -16],
                [28, 10]
              ].map(([dx, dy], i) => (
                <circle
                  key={`bloom-${i}`}
                  cx={topX + dx}
                  cy={topY + dy}
                  r={3.2 + (i % 2) * 1.1}
                  fill={p.accent}
                  opacity={0.92}
                />
              ))}

            {isMaple &&
              [
                [-44, 6],
                [-16, -34],
                [22, -24],
                [46, 2],
                [0, -14]
              ].map(([dx, dy], i) => (
                <ellipse
                  key={`amber-${i}`}
                  cx={topX + dx}
                  cy={topY + dy}
                  rx={6}
                  ry={2.8}
                  transform={`rotate(${(i - 2) * 14} ${topX + dx} ${topY + dy})`}
                  fill={p.accent}
                  opacity={0.78}
                />
              ))}

            {(speciesId === 'coast_oak' || isPine || isRedwood) &&
              [
                [-26, 6],
                [24, 2],
                [-8, -18],
                [14, -12]
              ].map(([dx, dy], i) => (
                <ellipse
                  key={`cone-${i}`}
                  cx={topX + dx}
                  cy={topY + dy}
                  rx={2.3}
                  ry={3.5}
                  fill={p.accent}
                  opacity={0.85}
                />
              ))}
          </g>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 360 280"
      className={className}
      role="img"
      aria-label={`${species.name} tree at growth stage ${stage} of 5`}
    >
      {renderGround()}

      {stage === 0 && renderSeed()}
      {stage === 1 && renderSprout()}
      {stage === 2 && renderSeedling()}
      {stage >= 3 && renderWoodyTree()}

      {/* Gentle drifting pollen / blossom motes when running or mature cherry blossom */}
      {variant === 'hero' && (isRunning || (stage === 5 && speciesId === 'cherry_blossom')) && (
        <g pointerEvents="none">
          {geom.motes.map((m, idx) => (
            <circle
              key={`mote-${idx}`}
              cx={m.x}
              cy={m.y}
              r={speciesId === 'cherry_blossom' && stage === 5 ? m.r * 1.35 : m.r}
              fill={speciesId === 'cherry_blossom' && stage === 5 ? p.foliageLight : p.accent}
              className="grove-mote"
              style={{
                animationDelay: `${m.delay}s`,
                animationDuration: `${m.dur}s`
              }}
            />
          ))}
        </g>
      )}
    </svg>
  );
};
