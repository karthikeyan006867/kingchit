import { BOT_MODULE_LIST, BotModuleId } from './botBrain';
import { DEFAULT_NAMES } from './roles';
import { GameSettings, PlayerConfig, SavedMatchSummary } from './types';

const SETTINGS_KEY = 'royal_chits_settings_v2';
const HISTORY_KEY = 'royal_chits_history_v1';

export function buildDefaultPlayers(count: number): PlayerConfig[] {
  const result: PlayerConfig[] = [];
  for (let i = 0; i < count; i++) {
    result.push({
      id: `p${i + 1}`,
      seatIndex: i,
      name: DEFAULT_NAMES[i] ?? `Player ${i + 1}`,
      isHuman: i === 0,
      lookIndex: i,
      botModule: i === 0 ? undefined : BOT_MODULE_LIST[i % BOT_MODULE_LIST.length],
    });
  }
  return result;
}

export function getDefaultSettings(): GameSettings {
  return {
    groupName: 'Royal Parlor',
    playerCount: 5,
    totalRounds: 10,
    pointPreset: 'standard',
    ruleVariant: 'chain',
    swapOnWrongGuess: true,
    extraRoleBehavior: 'stay_hidden',
    botFillMode: 'random',
    players: buildDefaultPlayers(5),
    soundEnabled: true,
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const count = Math.max(4, Math.min(8, Number(parsed.playerCount) || 5));
    const validModules: BotModuleId[] = ['random', 'cautious', 'bluffer', 'analyst'];
    const botFillMode: BotModuleId = validModules.includes(parsed.botFillMode as BotModuleId)
      ? (parsed.botFillMode as BotModuleId)
      : 'random';

    const players =
      Array.isArray(parsed.players) && parsed.players.length >= 4
        ? parsed.players.slice(0, count).map((p, idx) => ({
            id: p.id || `p${idx + 1}`,
            seatIndex: idx,
            name: String(p.name || DEFAULT_NAMES[idx] || `Player ${idx + 1}`).slice(0, 16),
            isHuman: Boolean(p.isHuman),
            lookIndex: Number.isFinite(p.lookIndex) ? p.lookIndex : idx,
            botModule: validModules.includes(p.botModule as BotModuleId)
              ? (p.botModule as BotModuleId)
              : BOT_MODULE_LIST[idx % BOT_MODULE_LIST.length],
          }))
        : buildDefaultPlayers(count);

    while (players.length < count) {
      const idx = players.length;
      players.push({
        id: `p${idx + 1}`,
        seatIndex: idx,
        name: DEFAULT_NAMES[idx] ?? `Player ${idx + 1}`,
        isHuman: false,
        lookIndex: idx,
        botModule: BOT_MODULE_LIST[idx % BOT_MODULE_LIST.length],
      });
    }

    return {
      groupName: String(parsed.groupName || 'Royal Parlor').trim().slice(0, 32) || 'Royal Parlor',
      playerCount: count,
      totalRounds: [3, 5, 10, 15].includes(Number(parsed.totalRounds)) ? Number(parsed.totalRounds) : 10,
      pointPreset: parsed.pointPreset === 'high_stakes' ? 'high_stakes' : 'standard',
      ruleVariant: parsed.ruleVariant === 'direct' ? 'direct' : 'chain',
      swapOnWrongGuess: parsed.swapOnWrongGuess !== false,
      extraRoleBehavior: parsed.extraRoleBehavior === 'reveal_chain' ? 'reveal_chain' : 'stay_hidden',
      botFillMode,
      players,
      soundEnabled: parsed.soundEnabled !== false,
    };
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMatchHistory(): SavedMatchSummary[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function saveMatchSummary(summary: SavedMatchSummary): void {
  try {
    const existing = loadMatchHistory();
    const next = [summary, ...existing].slice(0, 10);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
