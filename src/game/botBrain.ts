import { RoleId, TellStyle } from './types';

export type BotModuleId = 'random' | 'cautious' | 'bluffer' | 'analyst';

export interface BotModuleMeta {
  id: BotModuleId;
  label: string;
  shortLabel: string;
  tier: 'Chaotic' | 'Smart' | 'Deceptive' | 'Master';
  description: string;
  accentHex: string;
}

export const BOT_MODULES: Record<BotModuleId, BotModuleMeta> = {
  random: {
    id: 'random',
    label: 'Wildcard (Random)',
    shortLabel: 'Wildcard',
    tier: 'Chaotic',
    description: 'Unpredictable picks, bold bluffs & varied tells — keeps every table guessing.',
    accentHex: '#e09145',
  },
  cautious: {
    id: 'cautious',
    label: 'Observer (Cautious)',
    shortLabel: 'Observer',
    tier: 'Smart',
    description: 'Studies micro-reactions closely and distrusts nervous/glancing players.',
    accentHex: '#3fa796',
  },
  bluffer: {
    id: 'bluffer',
    label: 'Trickster (Bluffer)',
    shortLabel: 'Trickster',
    tier: 'Deceptive',
    description: 'Fakes tells, drops misleading chat bluffs, and calls out overly calm faces.',
    accentHex: '#c85a7c',
  },
  analyst: {
    id: 'analyst',
    label: 'Analyst (Adaptive)',
    shortLabel: 'Analyst',
    tier: 'Master',
    description: 'Remembers Thief history, escapes & swaps across rounds to outsmart everyone.',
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

export interface BotSeatMemory {
  timesThief: number;
  timesCaught: number;
  timesEscaped: number;
  timesAccused: number;
  swapsInvolved: number;
  roundsPlayed: number;
}

export type BotMemoryMap = Record<number, BotSeatMemory>;

export function emptySeatMemory(): BotSeatMemory {
  return {
    timesThief: 0,
    timesCaught: 0,
    timesEscaped: 0,
    timesAccused: 0,
    swapsInvolved: 0,
    roundsPlayed: 0,
  };
}

export function updateBotMemorySwap(prev: BotMemoryMap, seatA: number, seatB: number): BotMemoryMap {
  const next = { ...prev };
  const a = next[seatA] ? { ...next[seatA] } : emptySeatMemory();
  const b = next[seatB] ? { ...next[seatB] } : emptySeatMemory();
  a.swapsInvolved += 1;
  b.swapsInvolved += 1;
  next[seatA] = a;
  next[seatB] = b;
  return next;
}

export function updateBotMemoryRound(
  prev: BotMemoryMap,
  thiefSeatIndex: number,
  accusedSeatIndex: number,
  wasCorrect: boolean,
  seatCount: number
): BotMemoryMap {
  const next = { ...prev };
  for (let i = 0; i < seatCount; i++) {
    const entry = next[i] ? { ...next[i] } : emptySeatMemory();
    entry.roundsPlayed += 1;
    if (i === accusedSeatIndex) entry.timesAccused += 1;
    if (i === thiefSeatIndex) {
      entry.timesThief += 1;
      if (wasCorrect) entry.timesCaught += 1;
      else entry.timesEscaped += 1;
    }
    next[i] = entry;
  }
  return next;
}

export function pickTellForRoleAndModule(roleId: RoleId, botModule?: BotModuleId): TellStyle {
  const r = Math.random();
  // Trickster deliberately inverts tells to bait detectors & bluff the table
  if (botModule === 'bluffer') {
    if (roleId === 'thief') {
      if (r < 0.64) return 'confident';
      if (r < 0.9) return 'calm';
      return 'shifty';
    }
    if (roleId === 'police' || roleId === 'soldier' || roleId === 'doctor') {
      if (r < 0.58) return 'nervous';
      if (r < 0.84) return 'shifty';
      return 'calm';
    }
    if (roleId === 'queen' || roleId === 'minister') {
      return r < 0.45 ? 'shifty' : 'confident';
    }
  }

  // Analyst keeps a disciplined poker face even when holding Chor
  if (botModule === 'analyst') {
    if (roleId === 'thief') {
      if (r < 0.34) return 'calm';
      if (r < 0.6) return 'confident';
      if (r < 0.82) return 'shifty';
      return 'nervous';
    }
    return r < 0.72 ? 'calm' : 'confident';
  }

  if (botModule === 'cautious') {
    if (roleId === 'thief') {
      if (r < 0.54) return 'nervous';
      if (r < 0.84) return 'shifty';
      return 'calm';
    }
    return r < 0.8 ? 'calm' : 'confident';
  }

  // Default / Wildcard balanced tells
  if (roleId === 'thief') {
    if (r < 0.42) return 'nervous';
    if (r < 0.72) return 'shifty';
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

function pickWeighted(items: Array<{ seatIndex: number; weight: number }>): number {
  if (items.length === 0) return -1;
  if (items.length === 1) return items[0].seatIndex;
  const total = items.reduce((acc, item) => acc + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item.seatIndex;
  }
  return items[0].seatIndex;
}

export function chooseBotChainGuess(
  botModule: BotModuleId,
  targetRole: RoleId,
  candidates: SuspectCandidate[],
  memory?: BotMemoryMap
): number {
  if (candidates.length === 0) return -1;
  if (candidates.length === 1) return candidates[0].seatIndex;
  if (botModule === 'random') {
    return candidates[Math.floor(Math.random() * candidates.length)].seatIndex;
  }

  // Queen, Minister & Police tend to look composed or calm compared to a nervous Thief
  const weighted = candidates.map((c) => {
    const mem = memory?.[c.seatIndex];
    let w = 1.0;

    if (botModule === 'cautious') {
      if (c.tellStyle === 'confident' || c.tellStyle === 'calm') w = 1.75;
      else if (c.tellStyle === 'shifty') w = 0.85;
      else w = 0.55;
    } else if (botModule === 'bluffer') {
      // Trickster suspects anyone pretending too hard to be calm
      if (c.tellStyle === 'nervous') w = 1.35;
      else if (c.tellStyle === 'shifty') w = 1.4;
      else w = 0.85;
    } else if (botModule === 'analyst') {
      if (c.tellStyle === 'confident') w = 1.8;
      else if (c.tellStyle === 'calm') w = 1.5;
      else if (c.tellStyle === 'shifty') w = 0.8;
      else w = 0.5;
      // Avoid seats who just got caught or escaped as Thief repeatedly (unless swapping shifted roles)
      if (mem && targetRole !== 'thief') {
        const thiefRate = mem.roundsPlayed > 0 ? mem.timesThief / mem.roundsPlayed : 0;
        w *= Math.max(0.45, 1.15 - thiefRate * 0.7);
        if (mem.swapsInvolved > 0) w *= 1.15;
      }
    }

    return { seatIndex: c.seatIndex, weight: Math.max(0.15, w) };
  });

  return pickWeighted(weighted);
}

export function chooseBotAccusation(
  botModule: BotModuleId,
  candidates: SuspectCandidate[],
  memory?: BotMemoryMap
): number {
  if (candidates.length === 0) return -1;
  if (candidates.length === 1) return candidates[0].seatIndex;

  if (botModule === 'random') {
    return candidates[Math.floor(Math.random() * candidates.length)].seatIndex;
  }

  const weighted = candidates.map((c) => {
    const mem = memory?.[c.seatIndex];
    let w = 1.0;

    if (botModule === 'cautious') {
      if (c.tellStyle === 'nervous') w = 2.8;
      else if (c.tellStyle === 'shifty') w = 1.95;
      else if (c.tellStyle === 'confident') w = 0.6;
      else w = 0.8;
    } else if (botModule === 'bluffer') {
      // Distrusts overly calm poker faces & reverse psychology
      if (c.tellStyle === 'confident') w = 2.15;
      else if (c.tellStyle === 'calm') w = 1.45;
      else if (c.tellStyle === 'shifty') w = 1.15;
      else w = 0.85;
    } else if (botModule === 'analyst') {
      if (c.tellStyle === 'nervous') w = 2.1;
      else if (c.tellStyle === 'shifty') w = 1.65;
      else if (c.tellStyle === 'confident') w = 0.9;
      else w = 0.95;

      if (mem && mem.roundsPlayed > 0) {
        // Players who escaped before get higher suspicion!
        const escapeBoost = 1 + mem.timesEscaped * 0.45;
        // Players who got swapped right before accusation are very suspicious!
        const swapBoost = 1 + Math.min(2, mem.swapsInvolved) * 0.28;
        const repeatPenalty = 1 / (1 + (c.recentAccuseCount ?? mem.timesAccused) * 0.35);
        w *= escapeBoost * swapBoost * repeatPenalty;
      } else {
        const repeatPenalty = 1 / (1 + (c.recentAccuseCount ?? 0) * 0.45);
        w *= repeatPenalty;
      }
    }

    return { seatIndex: c.seatIndex, weight: Math.max(0.15, w) };
  });

  return pickWeighted(weighted);
}

// --- Bot Bluff & Mind-Game Chat Generator ---

export type BotChatContext = 'draw' | 'swap' | 'guess_turn' | 'accusation' | 'caught' | 'escaped';

export function generateBotChatLine(
  botModule: BotModuleId,
  roleId: RoleId | null,
  context: BotChatContext,
  targetName?: string
): string | null {
  const name = targetName || 'someone';
  const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

  if (context === 'draw') {
    if (botModule === 'bluffer') {
      return pick([
        'Relax everyone, I got the King this time 👑😏',
        'No need to stare at me, totally safe card 😇',
        'Hope nobody swaps with me... or maybe do 😉',
      ]);
    }
    if (botModule === 'analyst') {
      return pick([
        'Tracking micro-reactions from seat zero 📊👀',
        'Poker faces on — odds are already shifting 🎯',
      ]);
    }
    if (botModule === 'cautious') {
      return pick([
        'Someone blinked right after opening that chit 👀',
        'I am keeping my eyes open this round 🕵️',
      ]);
    }
    return pick([
      'Let the chaos begin 😂🎲',
      'Who drew the Thief? Confess now 🤥',
      'Big points on the line! 🔥',
    ]);
  }

  if (context === 'swap') {
    if (botModule === 'bluffer') {
      return pick([
        'HAHA that swap just ruined my whole strategy 😅🎭',
        'Ooh thank you for the upgrade? Maybe! 😏👑',
        'Plot twist!! Nobody knows who holds what now 😂',
      ]);
    }
    if (botModule === 'analyst') {
      return pick([
        `Mental note updated after swapping with ${name} 📝`,
        'Swap just scrambled the probability chart! 🎯',
      ]);
    }
    return pick([
      'Wait... did we really just swap?! 😱',
      'Classic parlor plot twist 😂🔥',
      'Good luck with THAT chit! 🫡',
    ]);
  }

  if (context === 'guess_turn') {
    if (roleId === 'thief' && botModule === 'bluffer') {
      return pick([
        `Definitely pick ${name}, trust me 🤝😇`,
        'I feel royal energy across the table today 👑',
      ]);
    }
    return pick([
      `Hmm... ${name} looks suspiciously quiet 👀`,
      'Careful — one wrong guess and you swap! 😬',
      'Don’t listen to the bluffs in chat 🤫',
    ]);
  }

  if (context === 'accusation') {
    if (roleId === 'thief') {
      return pick([
        `Pretty sure ${name} is sweating right now 😅`,
        'Not me! Check the calmest face at the table 😇',
        'I swear I am on the good side! 🫡',
      ]);
    }
    if (botModule === 'analyst') {
      return pick([
        `Based on tells & history, ${name} stands out 👀`,
        'Do not fall for nervous bait — watch the patterns! 🎯',
      ]);
    }
    if (botModule === 'cautious') {
      return pick([
        `Why is ${name} glancing away like that? 🤔`,
        'Stay sharp, Thief is definitely bluffing us 🕵️',
      ]);
    }
    return pick([
      'Point carefully before you lose your points! 💀',
      `My gut screams ${name} 😂🔥`,
      'Someone is lying hard in this chat 🤥',
    ]);
  }

  if (context === 'caught') {
    return pick([
      'BUSTED!! Clean read 🎯👏',
      'Knew that poker face wouldn’t hold up 😂',
      'Justice served at the velvet table! 🛡️',
    ]);
  }

  return pick([
    'NO WAY the Thief got away with all those points! 💀🔥',
    'Masterclass bluff right there 🎭👏',
    'Never trusting this table again 😭',
  ]);
}
