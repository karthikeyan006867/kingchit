import { Award, BookOpen, Bot, Palette, Play, Shuffle, User } from 'lucide-react';
import { BOT_MODULES, BOT_MODULE_LIST, BotModuleId } from '../game/botBrain';
import { CHARACTER_LOOKS, ROLE_DEFS, getRolePoints, getRolesForPlayerCount } from '../game/roles';
import { GameSettings } from '../game/types';
import { RoleGlyph } from './RoleGlyph';

interface LobbyModalProps {
  settings: GameSettings;
  onChangeCount: (count: number) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdatePlayer: (
    index: number,
    patch: { name?: string; isHuman?: boolean; lookIndex?: number; botModule?: BotModuleId }
  ) => void;
  onRandomizeBotModules: () => void;
  onStartMatch: () => void;
  onOpenGroupCreator: () => void;
  onSwitchToOnline: () => void;
  onOpenRules: () => void;
  onOpenLeaderboard: () => void;
}

export function LobbyModal({
  settings,
  onChangeCount,
  onUpdateSettings,
  onUpdatePlayer,
  onRandomizeBotModules,
  onStartMatch,
  onOpenGroupCreator,
  onSwitchToOnline,
  onOpenRules,
  onOpenLeaderboard,
}: LobbyModalProps) {
  const activeRoles = getRolesForPlayerCount(settings.playerCount);
  const humanCount = settings.players.filter((p) => p.isHuman).length;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-[700px] max-h-[89vh] flex flex-col rounded-xl border border-[#d4a24c]/35 bg-[#140f19]/92 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#d4a24c]/20 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#f5efe2]">
              Royal Chits
            </h1>
            <p className="text-xs sm:text-sm text-[#c4b7a0] mt-1">
              Raja, Rani, Mantri, Sipahi &amp; Chor — 3D parlor deduction game
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onOpenLeaderboard}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d4a24c]/30 text-xs font-medium text-[#e7c985] hover:bg-[#d4a24c]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              Ranks
            </button>
            <button
              onClick={onOpenRules}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d4a24c]/30 text-xs font-medium text-[#e7c985] hover:bg-[#d4a24c]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Rules
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-3 flex items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-lg bg-[#1d1524] border border-[#d4a24c]/20">
            <button className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#d4a24c] text-[#1a1109] cursor-default">
              Local Table
            </button>
            <button
              onClick={onSwitchToOnline}
              className="px-3.5 py-1.5 rounded-md text-xs font-medium text-[#c4b7a0] hover:text-[#f5efe2] transition-colors cursor-pointer"
            >
              Online Rooms
            </button>
          </div>
          <button
            onClick={onOpenGroupCreator}
            className="px-3 py-1.5 rounded-lg border border-[#d4a24c]/35 bg-[#1e1526] hover:bg-[#2a1d36] text-xs font-medium text-[#e7c985] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Group Setup ({settings.groupName})
          </button>
        </div>

        {/* Body */}
        <div className="parlor-scroll overflow-y-auto px-6 py-4 space-y-5">
          {/* Step 1: Player Count Selector */}
          <div>
            <div className="flex items-baseline justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
                1. Number of Players
              </label>
              <span className="text-xs text-[#b8ac98] tabular-nums">
                {settings.playerCount} seats live on the table
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[4, 5, 6, 7, 8].map((n) => {
                const active = settings.playerCount === n;
                return (
                  <button
                    key={n}
                    onClick={() => onChangeCount(n)}
                    className={`py-2.5 rounded-lg border text-sm font-semibold tabular-nums transition-all cursor-pointer ${
                      active
                        ? 'bg-[#d4a24c] border-[#ecc372] text-[#1a1109] shadow-md'
                        : 'bg-[#1f1726] border-[#d4a24c]/22 text-[#e8decb] hover:border-[#d4a24c]/55'
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#c8bca6]">
              {activeRoles.map((rId) => {
                const def = ROLE_DEFS[rId];
                const pts = getRolePoints(rId, settings.pointPreset);
                return (
                  <span key={rId} className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span style={{ color: def.accentHex }}>
                      <RoleGlyph roleId={rId} size={13} />
                    </span>
                    <span className="text-[#efe5d0] font-medium">{def.englishName}</span>
                    <span className="text-[#a59985] font-mono tabular-nums">{pts}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Step 2: Match Options */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[#d4a24c]/14">
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#b8ac98] mb-1.5">
                Rounds
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#1d1524] border border-[#d4a24c]/18">
                {[3, 5, 10, 15].map((r) => (
                  <button
                    key={r}
                    onClick={() => onUpdateSettings({ totalRounds: r })}
                    className={`py-1.5 rounded text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      settings.totalRounds === r
                        ? 'bg-[#d4a24c] text-[#1a1109]'
                        : 'text-[#c9bda8] hover:text-[#f5efe2]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#b8ac98] mb-1.5">
                Points Table
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#1d1524] border border-[#d4a24c]/18">
                <button
                  onClick={() => onUpdateSettings({ pointPreset: 'standard' })}
                  className={`py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.pointPreset === 'standard'
                      ? 'bg-[#d4a24c] text-[#1a1109]'
                      : 'text-[#c9bda8] hover:text-[#f5efe2]'
                  }`}
                >
                  Standard
                </button>
                <button
                  onClick={() => onUpdateSettings({ pointPreset: 'high_stakes' })}
                  className={`py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.pointPreset === 'high_stakes'
                      ? 'bg-[#d4a24c] text-[#1a1109]'
                      : 'text-[#c9bda8] hover:text-[#f5efe2]'
                  }`}
                >
                  High Stakes
                </button>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#b8ac98] mb-1.5">
                Accusation Rule
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#1d1524] border border-[#d4a24c]/18">
                <button
                  onClick={() => onUpdateSettings({ ruleVariant: 'chain' })}
                  className={`py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.ruleVariant === 'chain'
                      ? 'bg-[#d4a24c] text-[#1a1109]'
                      : 'text-[#c9bda8] hover:text-[#f5efe2]'
                  }`}
                >
                  Chain
                </button>
                <button
                  onClick={() => onUpdateSettings({ ruleVariant: 'direct' })}
                  className={`py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.ruleVariant === 'direct'
                      ? 'bg-[#d4a24c] text-[#1a1109]'
                      : 'text-[#c9bda8] hover:text-[#f5efe2]'
                  }`}
                >
                  Direct
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#1c1423] border border-[#d4a24c]/18 rounded-lg px-3.5 py-2.5">
            <span className="text-[#c8bca6]">
              Chain calls (King → Queen → Minister → Police)
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded bg-[#140e18]">
              <button
                onClick={() => onUpdateSettings({ swapOnWrongGuess: true })}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  settings.swapOnWrongGuess
                    ? 'bg-[#d4a24c] text-[#1a1109]'
                    : 'text-[#c4b7a0] hover:text-[#f5efe2]'
                }`}
              >
                Guess &amp; Swap
              </button>
              <button
                onClick={() => onUpdateSettings({ swapOnWrongGuess: false })}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  !settings.swapOnWrongGuess
                    ? 'bg-[#d4a24c] text-[#1a1109]'
                    : 'text-[#c4b7a0] hover:text-[#f5efe2]'
                }`}
              >
                Auto Reveal
              </button>
            </div>
          </div>

          {settings.playerCount >= 6 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#1c1423] border border-[#d4a24c]/18 rounded-lg px-3.5 py-2.5">
              <span className="text-[#c8bca6]">
                Extra roles ({activeRoles.filter((r) => ['judge', 'doctor', 'soldier'].includes(r)).map((r) => ROLE_DEFS[r].englishName).join(', ')})
              </span>
              <div className="flex items-center gap-1 p-0.5 rounded bg-[#140e18]">
                <button
                  onClick={() => onUpdateSettings({ extraRoleBehavior: 'stay_hidden' })}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    settings.extraRoleBehavior === 'stay_hidden'
                      ? 'bg-[#d4a24c] text-[#1a1109]'
                      : 'text-[#c4b7a0] hover:text-[#f5efe2]'
                  }`}
                >
                  Stay Hidden (Hard)
                </button>
                <button
                  onClick={() => onUpdateSettings({ extraRoleBehavior: 'reveal_chain' })}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    settings.extraRoleBehavior === 'reveal_chain'
                      ? 'bg-[#d4a24c] text-[#1a1109]'
                      : 'text-[#c4b7a0] hover:text-[#f5efe2]'
                  }`}
                >
                  Reveal in Chain
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Seat Players & Bot AI Modules */}
          <div className="pt-1 border-t border-[#d4a24c]/14">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
                2. Players &amp; Bot Modules
              </label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  onClick={onRandomizeBotModules}
                  className="inline-flex items-center gap-1 text-[#e7c985] hover:underline cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  Random Bots
                </button>
                <span className="text-[#6d6152]">·</span>
                <button
                  onClick={() => settings.players.forEach((_, i) => onUpdatePlayer(i, { isHuman: true }))}
                  className="text-[#d9c18a] hover:underline cursor-pointer"
                >
                  All Human
                </button>
                <span className="text-[#6d6152]">·</span>
                <button
                  onClick={() => settings.players.forEach((_, i) => onUpdatePlayer(i, { isHuman: i === 0 }))}
                  className="text-[#b8ac98] hover:underline cursor-pointer"
                >
                  1 Human
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {settings.players.map((p, idx) => {
                const look = CHARACTER_LOOKS[p.lookIndex % CHARACTER_LOOKS.length];
                const botMod = BOT_MODULES[p.botModule ?? 'random'];
                const nextModIdx = (BOT_MODULE_LIST.indexOf(p.botModule ?? 'random') + 1) % BOT_MODULE_LIST.length;
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#1d1524] border border-[#d4a24c]/18"
                  >
                    <button
                      onClick={() =>
                        onUpdatePlayer(idx, { lookIndex: (p.lookIndex + 1) % CHARACTER_LOOKS.length })
                      }
                      title="Change character outfit"
                      className="w-7 h-7 rounded-md shrink-0 flex items-center justify-center border border-white/15 cursor-pointer hover:scale-105 transition-transform"
                      style={{ backgroundColor: look.robeColor, color: look.trimColor }}
                    >
                      <Palette className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="text"
                      value={p.name}
                      maxLength={14}
                      onChange={(e) => onUpdatePlayer(idx, { name: e.target.value })}
                      aria-label={`Seat ${idx + 1} name`}
                      className="min-w-0 flex-1 bg-transparent text-sm text-[#f5efe2] font-medium focus:outline-none focus:ring-1 focus:ring-[#d4a24c]/50 rounded px-1"
                    />
                    {!p.isHuman && (
                      <button
                        onClick={() => onUpdatePlayer(idx, { botModule: BOT_MODULE_LIST[nextModIdx] })}
                        title={botMod.description}
                        className="px-1.5 py-1 rounded bg-[#2a2033] text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        style={{ color: botMod.accentHex }}
                      >
                        {botMod.shortLabel}
                      </button>
                    )}
                    <button
                      onClick={() => onUpdatePlayer(idx, { isHuman: !p.isHuman })}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        p.isHuman
                          ? 'bg-[#2f6f5b] text-[#eefcf6]'
                          : 'bg-[#2d2436] text-[#c4b7a0] hover:text-[#f5efe2]'
                      }`}
                    >
                      {p.isHuman ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                      {p.isHuman ? 'Human' : 'Bot'}
                    </button>
                  </div>
                );
              })}
            </div>
            {humanCount > 1 && (
              <p className="text-[11px] text-[#c8b58a] mt-2">
                Pass-and-play enabled: each human gets a private handoff screen before peeking at their chit.
              </p>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 border-t border-[#d4a24c]/20 flex flex-wrap items-center justify-between gap-4 bg-[#100b14]/85">
          <div className="text-xs text-[#b8ac98] tabular-nums">
            {settings.groupName} · {settings.totalRounds} rounds · {settings.swapOnWrongGuess ? 'Guess & Swap' : 'Auto Reveal'}
          </div>
          <button
            onClick={onStartMatch}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Local Match
          </button>
        </div>
        <div className="px-6 py-2 bg-[#0d0911] border-t border-white/5 text-center text-[11px] text-[#9d917e]">
          Created by{' '}
          <a
            href="https://karthikeyang.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#e7c985] hover:underline font-medium"
          >
            Karthikeyan G
          </a>
        </div>
      </div>
    </div>
  );
}
