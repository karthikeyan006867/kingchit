import { ArrowLeft, Bot, Check, Palette, Play, Shuffle, User, Users } from 'lucide-react';
import { BOT_MODULES, BOT_MODULE_LIST, BotModuleId } from '../game/botBrain';
import { CHARACTER_LOOKS, ROLE_DEFS, getRolePoints, getRolesForPlayerCount } from '../game/roles';
import { AppMode, GameSettings } from '../game/types';
import { RoleGlyph } from './RoleGlyph';

interface GroupCreatorPageProps {
  mode: AppMode;
  settings: GameSettings;
  busy: boolean;
  error: string;
  onChangeCount: (count: number) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdatePlayer: (
    index: number,
    patch: { name?: string; isHuman?: boolean; lookIndex?: number; botModule?: BotModuleId }
  ) => void;
  onRandomizeBotModules: () => void;
  onConfirmAndReturn: () => void;
  onBackToLobby: () => void;
}

export function GroupCreatorPage({
  mode,
  settings,
  busy,
  error,
  onChangeCount,
  onUpdateSettings,
  onUpdatePlayer,
  onRandomizeBotModules,
  onConfirmAndReturn,
  onBackToLobby,
}: GroupCreatorPageProps) {
  const activeRoles = getRolesForPlayerCount(settings.playerCount);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#110c16] text-[#f5efe2] overflow-hidden">
      {/* Top Bar */}
      <header className="px-5 sm:px-8 py-4 border-b border-[#d4a24c]/22 bg-[#16101d] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackToLobby}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a24c]/30 text-xs font-medium text-[#e7c985] hover:bg-[#d4a24c]/15 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Lobby
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-[#f5efe2] truncate">
              {mode === 'online' ? 'Create Online Group' : 'Create Local Group'}
            </h1>
            <p className="text-[11px] sm:text-xs text-[#b8ac98] truncate">
              Configure your table, rules &amp; AI bots, then return straight to the play lobby
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#c8bca6] shrink-0">
          <Users className="w-4 h-4 text-[#d4a24c]" />
          <span className="font-mono tabular-nums">{settings.playerCount} Seats</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto parlor-scroll px-5 sm:px-8 py-6">
        <div className="max-w-[880px] mx-auto space-y-6">
          {error && (
            <div className="rounded-lg border border-[#d9534f]/55 bg-[#2d1317] px-4 py-3 text-xs text-[#f8c7c4]">
              {error}
            </div>
          )}

          {/* Group Identity & Member Count */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#d4a24c]/25 bg-[#191221] p-5 space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
                1. Group Name
              </label>
              <input
                type="text"
                value={settings.groupName}
                maxLength={32}
                onChange={(e) => onUpdateSettings({ groupName: e.target.value })}
                placeholder="e.g. Friday Night Kings"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#110c16] border border-[#d4a24c]/30 text-sm font-medium text-[#f5efe2] placeholder-[#6f6356] focus:outline-none focus:border-[#d4a24c]"
              />
              <p className="text-[11px] text-[#a99b84]">
                Shown inside the waiting lobby and top header during matches.
              </p>
            </div>

            <div className="rounded-xl border border-[#d4a24c]/25 bg-[#191221] p-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
                  2. Group Size (Seats)
                </label>
                <span className="text-[11px] font-mono tabular-nums text-[#c4b7a0]">
                  {settings.playerCount} players
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[4, 5, 6, 7, 8].map((n) => (
                  <button
                    key={n}
                    onClick={() => onChangeCount(n)}
                    className={`py-2.5 rounded-lg border text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                      settings.playerCount === n
                        ? 'bg-[#d4a24c] border-[#ecc372] text-[#1a1109]'
                        : 'bg-[#110c16] border-[#d4a24c]/22 text-[#e8decb] hover:border-[#d4a24c]/55'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#c8bca6]">
                {activeRoles.map((rId) => (
                  <span key={rId} className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span style={{ color: ROLE_DEFS[rId].accentHex }}>
                      <RoleGlyph roleId={rId} size={12} />
                    </span>
                    <span className="text-[#efe5d0]">{ROLE_DEFS[rId].englishName}</span>
                    <span className="font-mono tabular-nums text-[#9c8f7d]">
                      {getRolePoints(rId, settings.pointPreset)}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Match Rules */}
          <section className="rounded-xl border border-[#d4a24c]/25 bg-[#191221] p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
              3. Table Rules
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#b8ac98] mb-1.5">
                  Rounds
                </span>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#110c16] border border-[#d4a24c]/18">
                  {[3, 5, 10, 15].map((r) => (
                    <button
                      key={r}
                      onClick={() => onUpdateSettings({ totalRounds: r })}
                      className={`py-1.5 rounded text-xs font-semibold tabular-nums cursor-pointer ${
                        settings.totalRounds === r ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#b8ac98] mb-1.5">
                  Points Preset
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#110c16] border border-[#d4a24c]/18">
                  <button
                    onClick={() => onUpdateSettings({ pointPreset: 'standard' })}
                    className={`py-1.5 rounded text-xs font-medium cursor-pointer ${
                      settings.pointPreset === 'standard' ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ pointPreset: 'high_stakes' })}
                    className={`py-1.5 rounded text-xs font-medium cursor-pointer ${
                      settings.pointPreset === 'high_stakes' ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    High Stakes
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#b8ac98] mb-1.5">
                  Accusation Mode
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#110c16] border border-[#d4a24c]/18">
                  <button
                    onClick={() => onUpdateSettings({ ruleVariant: 'chain' })}
                    className={`py-1.5 rounded text-xs font-medium cursor-pointer ${
                      settings.ruleVariant === 'chain' ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Chain
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ ruleVariant: 'direct' })}
                    className={`py-1.5 rounded text-xs font-medium cursor-pointer ${
                      settings.ruleVariant === 'direct' ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Direct
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#b8ac98] mb-1.5">
                  Chain Calls
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#110c16] border border-[#d4a24c]/18">
                  <button
                    onClick={() => onUpdateSettings({ swapOnWrongGuess: true })}
                    className={`py-1.5 rounded text-xs font-medium cursor-pointer ${
                      settings.swapOnWrongGuess ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Guess &amp; Swap
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ swapOnWrongGuess: false })}
                    className={`py-1.5 rounded text-xs font-medium cursor-pointer ${
                      !settings.swapOnWrongGuess ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Auto Reveal
                  </button>
                </div>
              </div>
            </div>

            {settings.playerCount >= 6 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#110c16] border border-[#d4a24c]/18 rounded-lg px-3.5 py-2.5">
                <span className="text-[#c8bca6]">
                  Extra roles ({activeRoles.filter((r) => ['judge', 'doctor', 'soldier'].includes(r)).map((r) => ROLE_DEFS[r].englishName).join(', ')})
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded bg-[#1d1524]">
                  <button
                    onClick={() => onUpdateSettings({ extraRoleBehavior: 'stay_hidden' })}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                      settings.extraRoleBehavior === 'stay_hidden' ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Stay Hidden
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ extraRoleBehavior: 'reveal_chain' })}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                      settings.extraRoleBehavior === 'reveal_chain' ? 'bg-[#d4a24c] text-[#1a1109]' : 'text-[#c4b7a0]'
                    }`}
                  >
                    Reveal in Chain
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* AI Bot Intelligence Module */}
          <section className="rounded-xl border border-[#d4a24c]/25 bg-[#191221] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
                4. Default AI Bot Brain (Smart Backfill)
              </h2>
              <span className="text-[11px] text-[#b8ac98]">
                Used automatically for any empty seats
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {BOT_MODULE_LIST.map((modId) => {
                const mod = BOT_MODULES[modId];
                const active = settings.botFillMode === modId;
                return (
                  <button
                    key={modId}
                    onClick={() => onUpdateSettings({ botFillMode: modId })}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#281d32] border-[#d4a24c]'
                        : 'bg-[#110c16] border-[#d4a24c]/18 hover:border-[#d4a24c]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: mod.accentHex }}>
                        {mod.shortLabel}
                      </span>
                      <span className="text-[10px] font-mono text-[#a99b84]">{mod.tier}</span>
                    </div>
                    <p className="text-[11px] text-[#c2b5a0] leading-snug mt-1.5">
                      {mod.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Local Seat Roster (when creating a local group) */}
          {mode === 'local' && (
            <section className="rounded-xl border border-[#d4a24c]/25 bg-[#191221] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
                  5. Customize Seats &amp; Bot Brains
                </h2>
                <button
                  onClick={onRandomizeBotModules}
                  className="inline-flex items-center gap-1 text-xs text-[#e7c985] hover:underline cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Shuffle Bot Minds
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {settings.players.map((p, idx) => {
                  const look = CHARACTER_LOOKS[p.lookIndex % CHARACTER_LOOKS.length];
                  const botMod = BOT_MODULES[p.botModule ?? 'random'];
                  const nextIdx = (BOT_MODULE_LIST.indexOf(p.botModule ?? 'random') + 1) % BOT_MODULE_LIST.length;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#110c16] border border-[#d4a24c]/18"
                    >
                      <button
                        onClick={() =>
                          onUpdatePlayer(idx, { lookIndex: (p.lookIndex + 1) % CHARACTER_LOOKS.length })
                        }
                        title="Change outfit"
                        className="w-7 h-7 rounded-md shrink-0 flex items-center justify-center border border-white/15 cursor-pointer"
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
                        className="min-w-0 flex-1 bg-transparent text-sm text-[#f5efe2] font-medium focus:outline-none px-1"
                      />
                      {!p.isHuman && (
                        <button
                          onClick={() => onUpdatePlayer(idx, { botModule: BOT_MODULE_LIST[nextIdx] })}
                          className="px-2 py-1 rounded bg-[#261c2e] text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                          style={{ color: botMod.accentHex }}
                        >
                          {botMod.shortLabel}
                        </button>
                      )}
                      <button
                        onClick={() => onUpdatePlayer(idx, { isHuman: !p.isHuman })}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          p.isHuman ? 'bg-[#2f6f5b] text-[#eefcf6]' : 'bg-[#2d2436] text-[#c4b7a0]'
                        }`}
                      >
                        {p.isHuman ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                        {p.isHuman ? 'Human' : 'Bot'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Action Footer + Creator Link */}
      <footer className="px-5 sm:px-8 py-4 border-t border-[#d4a24c]/22 bg-[#16101d] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="text-[11px] text-[#a99b84]">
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
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBackToLobby}
            className="px-4 py-2.5 rounded-lg border border-white/15 text-xs font-medium text-[#c4b7a0] hover:text-[#f5efe2] cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={onConfirmAndReturn}
            disabled={busy}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {mode === 'online' ? <Play className="w-4 h-4 fill-current" /> : <Check className="w-4 h-4" />}
            {busy
              ? 'Creating Group...'
              : mode === 'online'
                ? 'Create Group & Open Lobby'
                : 'Save Group & Return to Lobby'}
          </button>
        </div>
      </footer>
    </div>
  );
}
