import { RoleId, TellStyle } from './types';

export type BotModuleId = 'random' | 'cautious' | 'bluffer' | 'analyst';

export interface BotModuleMeta {
  id: BotModuleId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
}

export const BOT_MODULES: Record<BotModuleId, BotModuleMeta> = {
  random: {
    id: 'random',
    label: 'Wildcard (Random)',
    shortLabel: 'Wildcard',
    description: 'Unpredictable picks & varied tells — keeps every table guessing.',
    accentHex: '#e09145',
  },
  cautious: {
    id: 'cautious',
    label: 'Observer (Cautious)',
    shortLabel: 'Observer',
    description: 'Reads nervous and glancing micro-reactions with high accuracy.',
    accentHex: '#3fa796',
  },
  bluffer: {
    id: 'bluffer',
    label: 'Trickster (Bluffer)',
    shortLabel: 'Trickster',
    description: 'Intentionally bluffs nervous when innocent and calm when Thief.',
    accentHex: '#c85a7c',
  },
  analyst: {
    id: 'analyst',
    label: 'Analyst (Adaptive)',
    shortLabel: 'Analyst',
    description: 'Balances tells with past-round suspicion patterns to pick suspects.',
    accentHex: '#6393d4',
  },
};

export const BOT_MODULE_LIST: BotModuleId[] = ['random', 'cautious', 'bluffer', 'analyst'];

export function resolveBotModule(fillMode: BotModuleId): BotModuleId {
  if (fillMode === 'random') {
    return BOT_MODULE_LIST[Math.floor(Math.random() * BOT_MODULE_LIST.length)];
  }
  return fillMode;
}

export const BOT_ROSTER_NAMES = [
  'Nawab Bot',
  'Rani AI',
  'Kazi Mind',
  'Mirza Bot',
  'Zoya AI',
  'Dev Bot',
  'Tara AI',
  'Surya Bot',
];

export function pickTellForRoleAndModule(roleId: RoleId, botModule?: BotModuleId): TellStyle {
  const r = Math.random();
  // Trickster deliberately inverts tells to bait detectors!
  if (botModule === 'bluffer') {
    if (roleId === 'thief') {
      if (r < 0.62) return 'confident';
      if (r < 0.88) return 'calm';
      return 'shifty';
    }
    if (roleId === 'police' || roleId === 'soldier' || roleId === 'doctor') {
      if (r < 0.56) return 'nervous';
      if (r < 0.82) return 'shifty';
      return 'calm';
    }
  }

  if (botModule === 'cautious') {
    if (roleId === 'thief') {
      if (r < 0.52) return 'nervous';
      if (r < 0.82) return 'shifty';
      return 'calm';
    }
    return r < 0.78 ? 'calm' : 'confident';
  }

  // Default / Wildcard / Analyst balanced tells
  if (roleId === 'thief') {
    if (r < 0.4) return 'nervous';
    if (r < 0.7) return 'shifty';
    if (r < 0.88) return 'calm';
    return 'confident';
  }
  if (roleId === 'police' || roleId === 'soldier') {
    if (r < 0.25) return 'nervous';
    if (r < 0.45) return 'shifty';
    if (r < 0.72) return 'calm';
    return 'confident';
  }
  return r < 0.22 ? 'shifty' : 'calm';
}

export interface SuspectCandidate {
  seatIndex: number;
  tellStyle: TellStyle;
  recentAccuseCount?: number;
}

export function chooseBotAccusation(
  botModule: BotModuleId,
  candidates: SuspectCandidate[]
): number {
  if (candidates.length === 0) return -1;
  if (candidates.length === 1) return candidates[0].seatIndex;

  if (botModule === 'random') {
    return candidates[Math.floor(Math.random() * candidates.length)].seatIndex;
  }

  const weighted = candidates.map((c) => {
    let w = 1.0;
    if (botModule === 'cautious') {
      if (c.tellStyle === 'nervous') w = 2.6;
      else if (c.tellStyle === 'shifty') w = 1.85;
      else if (c.tellStyle === 'confident') w = 0.65;
      else w = 0.85;
    } else if (botModule === 'bluffer') {
      // Distrusts overly calm faces too!
      if (c.tellStyle === 'confident') w = 1.9;
      else if (c.tellStyle === 'calm') w = 1.45;
      else if (c.tellStyle === 'nervous') w = 0.9;
      else w = 1.2;
    } else if (botModule === 'analyst') {
      if (c.tellStyle === 'nervous') w = 1.9;
      else if (c.tellStyle === 'shifty') w = 1.5;
      else if (c.tellStyle === 'confident') w = 0.85;
      const repeatPenalty = 1 / (1 + (c.recentAccuseCount ?? 0) * 0.45);
      w *= repeatPenalty;
    }
    return { seatIndex: c.seatIndex, weight: Math.max(0.15, w) };
  });

  const total = weighted.reduce((acc, item) => acc + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll <= 0) return item.seatIndex;
  }
  return weighted[0].seatIndex;
}
