import type { GrowthStage, SpeciesId } from './types';

export interface SpeciesPalette {
  bark: string;
  barkHighlight: string;
  barkDetail: string;
  foliageDeep: string;
  foliageMid: string;
  foliageLight: string;
  accent: string;
}

export interface SpeciesDefinition {
  id: SpeciesId;
  name: string;
  latinName: string;
  maturityMinutes: number;
  maturitySeconds: number;
  unlockMatureCount: number;
  description: string;
  palette: SpeciesPalette;
}

export const STAGE_NAMES: Record<GrowthStage, string> = {
  0: 'Seed',
  1: 'Sprout',
  2: 'Seedling',
  3: 'Sapling',
  4: 'Young Tree',
  5: 'Mature Tree'
};

export const STAGE_THRESHOLDS: readonly number[] = [0, 0.08, 0.22, 0.45, 0.72, 1.0];

export const SPECIES_LIST: readonly SpeciesDefinition[] = [
  {
    id: 'silver_birch',
    name: 'Silver Birch',
    latinName: 'Betula pendula',
    maturityMinutes: 120,
    maturitySeconds: 120 * 60,
    unlockMatureCount: 0,
    description: 'Pale papery bark with dark lenticels and an airy bright-green crown.',
    palette: {
      bark: '#D8D4CA',
      barkHighlight: '#EDEAE2',
      barkDetail: '#53514B',
      foliageDeep: '#4C7A4D',
      foliageMid: '#6CA065',
      foliageLight: '#9AC384',
      accent: '#C6D99B'
    }
  },
  {
    id: 'coast_oak',
    name: 'Coast Oak',
    latinName: 'Quercus agrifolia',
    maturityMinutes: 180,
    maturitySeconds: 180 * 60,
    unlockMatureCount: 0,
    description: 'Sturdy gnarled trunk supporting a broad, rounded layered canopy.',
    palette: {
      bark: '#685240',
      barkHighlight: '#836A55',
      barkDetail: '#49382B',
      foliageDeep: '#285238',
      foliageMid: '#3B724E',
      foliageLight: '#5C9669',
      accent: '#B5894B'
    }
  },
  {
    id: 'scots_pine',
    name: 'Scots Pine',
    latinName: 'Pinus sylvestris',
    maturityMinutes: 240,
    maturitySeconds: 240 * 60,
    unlockMatureCount: 1,
    description: 'Warm copper-red upper bark crowned by tiered evergreen needle pads.',
    palette: {
      bark: '#8C5239',
      barkHighlight: '#B16D4C',
      barkDetail: '#573628',
      foliageDeep: '#204538',
      foliageMid: '#2F6250',
      foliageLight: '#49806B',
      accent: '#9E734E'
    }
  },
  {
    id: 'japanese_maple',
    name: 'Japanese Maple',
    latinName: 'Acer palmatum',
    maturityMinutes: 240,
    maturitySeconds: 240 * 60,
    unlockMatureCount: 2,
    description: 'Graceful curving limbs draped in layered crimson and amber foliage.',
    palette: {
      bark: '#5B4942',
      barkHighlight: '#766159',
      barkDetail: '#3E312C',
      foliageDeep: '#7C2926',
      foliageMid: '#A83F32',
      foliageLight: '#CF6B43',
      accent: '#DF944F'
    }
  },
  {
    id: 'cherry_blossom',
    name: 'Cherry Blossom',
    latinName: 'Prunus serrulata',
    maturityMinutes: 300,
    maturitySeconds: 300 * 60,
    unlockMatureCount: 4,
    description: 'Dark ringed bark beneath soft blush-pink blooms and drifting petals.',
    palette: {
      bark: '#4D3B38',
      barkHighlight: '#69514C',
      barkDetail: '#332624',
      foliageDeep: '#C47E8C',
      foliageMid: '#DFA0AC',
      foliageLight: '#F2C7CF',
      accent: '#FBE6EA'
    }
  },
  {
    id: 'giant_redwood',
    name: 'Giant Redwood',
    latinName: 'Sequoia sempervirens',
    maturityMinutes: 360,
    maturitySeconds: 360 * 60,
    unlockMatureCount: 6,
    description: 'Tall fluted cinnamon trunk rising into a towering conical evergreen crown.',
    palette: {
      bark: '#7E412D',
      barkHighlight: '#9E563D',
      barkDetail: '#52281B',
      foliageDeep: '#1B3F31',
      foliageMid: '#285A46',
      foliageLight: '#3D765D',
      accent: '#A96B4B'
    }
  }
];

export const SPECIES_MAP: Record<SpeciesId, SpeciesDefinition> = SPECIES_LIST.reduce(
  (acc, spec) => {
    acc[spec.id] = spec;
    return acc;
  },
  {} as Record<SpeciesId, SpeciesDefinition>
);

export function getSpecies(id: SpeciesId): SpeciesDefinition {
  return SPECIES_MAP[id];
}

export function isSpeciesUnlocked(id: SpeciesId, matureTreeCount: number): boolean {
  return matureTreeCount >= SPECIES_MAP[id].unlockMatureCount;
}

export function getUnlockedSpecies(matureTreeCount: number): SpeciesDefinition[] {
  return SPECIES_LIST.filter((s) => matureTreeCount >= s.unlockMatureCount);
}

export function getNextLockedSpecies(matureTreeCount: number): SpeciesDefinition | null {
  return SPECIES_LIST.find((s) => matureTreeCount < s.unlockMatureCount) ?? null;
}
