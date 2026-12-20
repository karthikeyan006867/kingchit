import { BotModuleId } from './botBrain';

export type RoleId =
  | 'king'
  | 'queen'
  | 'minister'
  | 'police'
  | 'thief'
  | 'judge'
  | 'doctor'
  | 'soldier';

export type PointPresetId = 'standard' | 'high_stakes';

export type RuleVariant = 'chain' | 'direct';

export type ExtraRoleBehavior = 'reveal_chain' | 'stay_hidden';

export type CameraPreset = 'tabletop' | 'cinematic' | 'overhead';

export type AppMode = 'local' | 'online';

export type GamePhase =
  | 'lobby'
  | 'shuffle_toss'
  | 'draw'
  | 'peek_handoff'
  | 'peek_view'
  | 'king_reveal'
  | 'queen_reveal'
  | 'extra_reveal'
  | 'minister_reveal'
  | 'police_reveal'
  | 'accusation'
  | 'judgment_reveal'
  | 'round_summary'
  | 'match_over';

export type TellStyle = 'calm' | 'nervous' | 'confident' | 'shifty';

export interface RoleDefinition {
  id: RoleId;
  englishName: string;
  traditionalName: string;
  basePoints: number;
  highStakesPoints: number;
  accentHex: string;
  badgeText: string;
  description: string;
  callPrompt?: string;
}

export interface CharacterLook {
  skinTone: string;
  robeColor: string;
  trimColor: string;
  turbanColor: string;
  hatStyle: 'turban' | 'crown_cap' | 'dupatta' | 'helmet' | 'feathered' | 'bun';
  hasBeard: boolean;
  hasMustache: boolean;
  hasGlasses: boolean;
  hairColor: string;
}

export interface PlayerConfig {
  id: string;
  seatIndex: number;
  name: string;
  isHuman: boolean;
  lookIndex: number;
  botModule?: BotModuleId;
  uid?: string | null;
  isBot?: boolean;
}

export interface PlayerRoundState {
  playerId: string;
  seatIndex: number;
  roleId: RoleId;
  pointsOnChit: number;
  revealed: boolean;
  peeked: boolean;
  tellStyle: TellStyle;
  roundPoints: number;
  stolenFrom?: boolean;
  stolePoints?: boolean;
}

export interface RoundRecord {
  roundNumber: number;
  rolesByPlayer: Record<string, RoleId>;
  pointsEarnedByPlayer: Record<string, number>;
  accuserId: string;
  accusedId: string;
  thiefId: string;
  policeId: string;
  wasCorrect: boolean;
  stolenAmount: number;
}

export interface SwapEvent {
  id: number;
  fromSeat: number;
  toSeat: number;
  roleId: RoleId;
}

export interface GameSettings {
  groupName: string;
  playerCount: number; // 4 to 8
  totalRounds: number; // 3, 5, 10, 15
  pointPreset: PointPresetId;
  ruleVariant: RuleVariant;
  swapOnWrongGuess: boolean;
  extraRoleBehavior: ExtraRoleBehavior;
  botFillMode: BotModuleId;
  players: PlayerConfig[];
  soundEnabled: boolean;
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  seatIndex: number;
  isBot: boolean;
  text: string;
  createdAtMs: number;
}

export interface SpeechCallout {
  seatIndex: number;
  speakerName: string;
  roleId?: RoleId;
  text: string;
  subtext?: string;
  tone: 'royal' | 'alert' | 'success' | 'theft' | 'neutral';
}

export interface SavedMatchSummary {
  id: string;
  dateIso: string;
  playerCount: number;
  totalRounds: number;
  winnerName: string;
  winnerScore: number;
  standings: Array<{ name: string; score: number }>;
}

export interface ScreenAnchor {
  seatIndex: number;
  x: number;
  y: number;
  visible: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  lookIndex: number;
  wins: number;
  matchesPlayed: number;
  totalPoints: number;
}

export interface OnlineSeat {
  seatIndex: number;
  isEmpty: boolean;
  isBot: boolean;
  botModule: BotModuleId | null;
  uid: string | null;
  name: string;
  lookIndex: number;
  totalScore: number;
}

export interface RevealedRoleInfo {
  roleId: RoleId;
  pointsOnChit: number;
  roundPoints: number;
  stolenFrom?: boolean;
  stolePoints?: boolean;
}

export interface OnlineRoom {
  code: string;
  groupName?: string;
  hostUid: string;
  status: 'lobby' | 'playing' | 'finished';
  phase: Exclude<GamePhase, 'peek_handoff'>;
  playerCount: number;
  totalRounds: number;
  pointPreset: PointPresetId;
  ruleVariant: RuleVariant;
  swapOnWrongGuess?: boolean;
  extraRoleBehavior: ExtraRoleBehavior;
  botFillMode: BotModuleId;
  roundNumber: number;
  activeSeatIndex: number;
  accuserSeatIndex: number;
  accusedSeatIndex: number;
  chainTargetRole?: RoleId | null;
  eliminatedSeatIndices?: number[];
  swapEvent?: SwapEvent | null;
  lastJudgmentCorrect?: boolean | null;
  lastStolenAmount: number;
  memberUids: string[];
  seats: OnlineSeat[];
  revealedRoles: Record<string, RevealedRoleInfo>;
  extraRevealQueue: number[];
  tellsBySeat: Record<string, TellStyle>;
  speech?: SpeechCallout | null;
  pendingAccusedSeatIndex?: number;
  pendingActionType?: 'none' | 'guess' | 'accuse' | 'advance' | null;
  pendingActionByUid?: string | null;
}

export interface SeatSecretDoc {
  ownerUid: string;
  seatIndex: number;
  roleId: RoleId;
  pointsOnChit: number;
  roundNumber: number;
  revealed: boolean;
}

export interface RoundLedgerEntry {
  roundNumber: number;
  accuserSeatIndex: number;
  accusedSeatIndex: number;
  thiefSeatIndex: number;
  wasCorrect: boolean;
  stolenAmount: number;
  results: Array<{
    seatIndex: number;
    name: string;
    roleId: RoleId;
    roundPoints: number;
    stolenFrom?: boolean;
    stolePoints?: boolean;
  }>;
}
