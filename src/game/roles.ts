import { CharacterLook, PointPresetId, RoleDefinition, RoleId } from './types';

export const ROLE_DEFS: Record<RoleId, RoleDefinition> = {
  king: {
    id: 'king',
    englishName: 'King',
    traditionalName: 'Raja',
    basePoints: 1000,
    highStakesPoints: 1000,
    accentHex: '#e0a938',
    badgeText: 'RAJA',
    description: 'Safe role. Reveals first and commands the chain of court.',
    callPrompt: 'Who is my Queen?',
  },
  queen: {
    id: 'queen',
    englishName: 'Queen',
    traditionalName: 'Rani',
    basePoints: 800,
    highStakesPoints: 900,
    accentHex: '#c84b6e',
    badgeText: 'RANI',
    description: 'Safe role. Answers the King and summons the Minister.',
    callPrompt: 'Who is my Minister?',
  },
  minister: {
    id: 'minister',
    englishName: 'Minister',
    traditionalName: 'Mantri',
    basePoints: 500,
    highStakesPoints: 800,
    accentHex: '#3f7fb8',
    badgeText: 'MANTRI',
    description: 'Commands the Police or makes the direct accusation.',
    callPrompt: 'Who is my Police?',
  },
  police: {
    id: 'police',
    englishName: 'Police',
    traditionalName: 'Sipahi',
    basePoints: 300,
    highStakesPoints: 500,
    accentHex: '#2f9b78',
    badgeText: 'SIPAHI',
    description: 'Active detective. Must catch the Thief to protect their points.',
  },
  thief: {
    id: 'thief',
    englishName: 'Thief',
    traditionalName: 'Chor',
    basePoints: 0,
    highStakesPoints: 0,
    accentHex: '#c7433c',
    badgeText: 'CHOR',
    description: 'Keep a poker face. Steals the accuser’s points if they guess wrong.',
  },
  judge: {
    id: 'judge',
    englishName: 'Judge',
    traditionalName: 'Nyayadhish',
    basePoints: 700,
    highStakesPoints: 750,
    accentHex: '#8d64b8',
    badgeText: 'JUDGE',
    description: 'High court elder added in 8-player rounds.',
  },
  doctor: {
    id: 'doctor',
    englishName: 'Doctor',
    traditionalName: 'Vaidya',
    basePoints: 600,
    highStakesPoints: 650,
    accentHex: '#439bb0',
    badgeText: 'VAIDYA',
    description: 'Royal physician added in 7+ player rounds.',
  },
  soldier: {
    id: 'soldier',
    englishName: 'Soldier',
    traditionalName: 'Sainik',
    basePoints: 400,
    highStakesPoints: 450,
    accentHex: '#b8723a',
    badgeText: 'SAINIK',
    description: 'Palace guard added in 6+ player rounds.',
  },
};

export function getRolePoints(roleId: RoleId, preset: PointPresetId): number {
  const def = ROLE_DEFS[roleId];
  return preset === 'high_stakes' ? def.highStakesPoints : def.basePoints;
}

export function getRolesForPlayerCount(count: number): RoleId[] {
  const clamped = Math.max(4, Math.min(8, count));
  if (clamped === 4) return ['king', 'minister', 'police', 'thief'];
  if (clamped === 5) return ['king', 'queen', 'minister', 'police', 'thief'];
  if (clamped === 6) return ['king', 'queen', 'minister', 'soldier', 'police', 'thief'];
  if (clamped === 7) return ['king', 'queen', 'doctor', 'minister', 'soldier', 'police', 'thief'];
  return ['king', 'queen', 'judge', 'doctor', 'minister', 'soldier', 'police', 'thief'];
}

export function getExtraRoleIds(count: number): RoleId[] {
  const extras: RoleId[] = [];
  if (count >= 8) extras.push('judge');
  if (count >= 7) extras.push('doctor');
  if (count >= 6) extras.push('soldier');
  return extras;
}

export const DEFAULT_NAMES = [
  'Aarav',
  'Meera',
  'Rohan',
  'Kavya',
  'Vikram',
  'Ananya',
  'Kabir',
  'Diya',
];

export const CHARACTER_LOOKS: CharacterLook[] = [
  {
    skinTone: '#d3a078',
    robeColor: '#7a2033',
    trimColor: '#e0b052',
    turbanColor: '#9e2b42',
    hatStyle: 'turban',
    hasBeard: false,
    hasMustache: true,
    hasGlasses: false,
    hairColor: '#1c1512',
  },
  {
    skinTone: '#e0b48d',
    robeColor: '#1f5368',
    trimColor: '#e4be70',
    turbanColor: '#b93f5d',
    hatStyle: 'dupatta',
    hasBeard: false,
    hasMustache: false,
    hasGlasses: false,
    hairColor: '#211714',
  },
  {
    skinTone: '#b87f58',
    robeColor: '#284f3d',
    trimColor: '#d9a44b',
    turbanColor: '#d6a046',
    hatStyle: 'turban',
    hasBeard: true,
    hasMustache: true,
    hasGlasses: false,
    hairColor: '#171210',
  },
  {
    skinTone: '#d9ab84',
    robeColor: '#59336e',
    trimColor: '#dfb868',
    turbanColor: '#7b438e',
    hatStyle: 'bun',
    hasBeard: false,
    hasMustache: false,
    hasGlasses: true,
    hairColor: '#1e1613',
  },
  {
    skinTone: '#9e6b48',
    robeColor: '#263a64',
    trimColor: '#e3b659',
    turbanColor: '#375085',
    hatStyle: 'feathered',
    hasBeard: false,
    hasMustache: true,
    hasGlasses: false,
    hairColor: '#14100f',
  },
  {
    skinTone: '#e2b793',
    robeColor: '#a25329',
    trimColor: '#efd08a',
    turbanColor: '#c9763c',
    hatStyle: 'dupatta',
    hasBeard: false,
    hasMustache: false,
    hasGlasses: false,
    hairColor: '#2b1b15',
  },
  {
    skinTone: '#c38c63',
    robeColor: '#3d3948',
    trimColor: '#d4a24c',
    turbanColor: '#565066',
    hatStyle: 'crown_cap',
    hasBeard: true,
    hasMustache: true,
    hasGlasses: true,
    hairColor: '#2e2926',
  },
  {
    skinTone: '#d8a67f',
    robeColor: '#215f63',
    trimColor: '#e8c26d',
    turbanColor: '#2e7e82',
    hatStyle: 'helmet',
    hasBeard: false,
    hasMustache: false,
    hasGlasses: false,
    hairColor: '#1b1411',
  },
];

export function shuffleArray<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
