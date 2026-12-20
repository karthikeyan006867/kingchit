import { useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  Check,
  Copy,
  Link2,
  LogIn,
  LogOut,
  Play,
  Plus,
  Shuffle,
  User,
  Users,
} from 'lucide-react';
import { BOT_MODULES } from '../game/botBrain';
import { CHARACTER_LOOKS } from '../game/roles';
import { GameSettings, OnlineRoom, UserProfile } from '../game/types';

interface OnlineRoomModalProps {
  authReady: boolean;
  userProfile: UserProfile | null;
  settings: GameSettings;
  room: OnlineRoom | null;
  activeRooms: OnlineRoom[];
  joinCodeInput: string;
  busy: boolean;
  error: string;
  onChangeJoinCode: (code: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSwitchToLocal: () => void;
  onOpenGroupCreator: () => void;
  onChangeCount: (count: number) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code?: string) => void;
  onFillBotsNow: () => void;
  onCycleSeatBotModule: (seatIndex: number) => void;
  onStartOnlineMatch: () => void;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
  onOpenLeaderboard: () => void;
}

export function OnlineRoomModal({
  authReady,
  userProfile,
  settings,
  room,
  activeRooms,
  joinCodeInput,
  busy,
  error,
  onChangeJoinCode,
  onSignIn,
  onSignOut,
  onSwitchToLocal,
  onOpenGroupCreator,
  onJoinRoom,
  onFillBotsNow,
  onCycleSeatBotModule,
  onStartOnlineMatch,
  onLeaveRoom,
  onOpenRules,
  onOpenLeaderboard,
}: OnlineRoomModalProps) {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const handleCopy = (type: 'code' | 'link') => {
    if (!room) return;
    const text =
      type === 'code'
        ? room.code
        : `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(type);
    window.setTimeout(() => setCopiedType(null), 1800);
  };

  const isHost = Boolean(room && userProfile && room.hostUid === userProfile.uid);
  const openSeatsCount = room ? room.seats.filter((s) => s.isEmpty).length : 0;
  const humanSeatsCount = room ? room.seats.filter((s) => !s.isEmpty && !s.isBot).length : 0;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-[700px] max-h-[89vh] flex flex-col rounded-xl border border-[#d4a24c]/38 bg-[#140f19]/93 shadow-2xl overflow-hidden">
        {/* Header + Mode Switch */}
        <div className="px-6 pt-5 pb-4 border-b border-[#d4a24c]/20 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#f5efe2]">
              Royal Chits
            </h1>
            <p className="text-xs text-[#c4b7a0] mt-0.5">
              Real-time multiplayer parlor with smart bot backfill
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onOpenLeaderboard}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d4a24c]/28 text-xs font-medium text-[#e7c985] hover:bg-[#d4a24c]/15 transition-colors cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              Ranks
            </button>
            <button
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d4a24c]/28 text-xs font-medium text-[#e7c985] hover:bg-[#d4a24c]/15 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Rules
            </button>
            {userProfile && (
              <button
                onClick={onSignOut}
                title="Sign out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/12 text-xs text-[#c4b7a0] hover:text-[#f5efe2] hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Mode Bar */}
        {!room && (
          <div className="px-6 pt-3 flex items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#1d1524] border border-[#d4a24c]/20">
              <button
                onClick={onSwitchToLocal}
                className="px-3.5 py-1.5 rounded-md text-xs font-medium text-[#c4b7a0] hover:text-[#f5efe2] transition-colors cursor-pointer"
              >
                Local Table
              </button>
              <button className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#d4a24c] text-[#1a1109] cursor-default">
                Online Rooms
              </button>
            </div>
            {userProfile && (
              <div className="text-xs text-[#c8bca6] truncate">
                Signed in as <strong className="text-[#f5efe2]">{userProfile.displayName}</strong> ·{' '}
                <span className="font-mono tabular-nums text-[#ecc372]">
                  {userProfile.wins}W / {userProfile.matchesPlayed}G
                </span>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="parlor-scroll overflow-y-auto px-6 py-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-[#d9534f]/50 bg-[#2d1317] px-3.5 py-2.5 text-xs text-[#f8c7c4]">
              {error}
            </div>
          )}

          {/* Auth Required Gate */}
          {!authReady && (
            <div className="py-10 text-center text-sm text-[#b8ac98]">Connecting to Royal Chits...</div>
          )}

          {authReady && !userProfile && (
            <div className="rounded-xl border border-[#d4a24c]/28 bg-[#1b1322] p-6 text-center space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#f5efe2]">
                  Sign in to Play Real-Time
                </h2>
                <p className="text-xs text-[#c4b7a0] mt-1.5 max-w-md mx-auto leading-relaxed">
                  Create private 6-character rooms, invite friends live around the 3D table, save your stats to the global leaderboard, and backfill empty seats with AI bots.
                </p>
              </div>
              <button
                onClick={onSignIn}
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {busy ? 'Signing in...' : 'Continue with Google'}
              </button>
              <div className="pt-2">
                <button
                  onClick={onSwitchToLocal}
                  className="text-xs text-[#c4b7a0] hover:text-[#f5efe2] underline cursor-pointer"
                >
                  Or play Local Pass-and-Play / Bots without signing in
                </button>
              </div>
            </div>
          )}

          {/* Signed In — Create / Join Room Hub */}
          {authReady && userProfile && !room && (
            <div className="space-y-4">
              {/* Join Existing Room */}
              <div className="rounded-lg border border-[#d4a24c]/22 bg-[#1a1321] p-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#d4a24c] mb-2">
                  Join Friend&apos;s Room
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    maxLength={6}
                    onChange={(e) =>
                      onChangeJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                    }
                    placeholder="ENTER 6-CHAR CODE"
                    className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#120d17] border border-[#d4a24c]/30 font-mono text-sm tracking-widest text-[#f5efe2] placeholder-[#6f6356] focus:outline-none focus:border-[#d4a24c]"
                  />
                  <button
                    onClick={() => onJoinRoom()}
                    disabled={busy || joinCodeInput.length !== 6}
                    className="px-5 py-2.5 rounded-lg bg-[#2f6f5b] hover:bg-[#38846c] disabled:opacity-45 text-[#f0fcf7] font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Join Room
                  </button>
                </div>
              </div>

              {/* Resume Active Rooms */}
              {activeRooms.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b8ac98] mb-1.5">
                    Your Active Rooms
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeRooms.map((r) => (
                      <button
                        key={r.code}
                        onClick={() => onJoinRoom(r.code)}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#1c1424] border border-[#d4a24c]/22 hover:border-[#d4a24c]/55 text-left transition-colors cursor-pointer"
                      >
                        <div>
                          <div className="font-mono font-bold text-sm text-[#ecc372] tracking-wider">
                            {r.code}
                          </div>
                          <div className="text-[11px] text-[#b8ac98]">
                            {r.status === 'lobby' ? 'Waiting in lobby' : `Round ${r.roundNumber}/${r.totalRounds}`} · {r.playerCount} seats
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#e7c985]">Resume</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Dedicated Group Creator Launch Card */}
              <div className="rounded-xl border border-[#d4a24c]/30 bg-[#1c1425] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f5efe2]">
                    Host a New Group
                  </h2>
                  <p className="text-xs text-[#c4b7a0] mt-1 leading-relaxed">
                    Open the Group Creator page to set group name, seat count (4–8), Guess &amp; Swap rules, and AI bot brains — then return right here to play.
                  </p>
                  <div className="mt-2 text-[11px] font-mono text-[#ecc372] tabular-nums">
                    Current preset: {settings.groupName} · {settings.playerCount} seats · {settings.totalRounds} rounds
                  </div>
                </div>
                <button
                  onClick={onOpenGroupCreator}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Create Group
                </button>
              </div>
            </div>
          )}

          {/* Inside Live Waiting Room */}
          {authReady && userProfile && room && room.status === 'lobby' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#1c1424] border border-[#d4a24c]/30 px-4 py-3">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#b8ac98]">
                    {room.groupName || 'Royal Group'} · Share code with friends
                  </div>
                  <div className="font-mono text-2xl font-bold tracking-[0.25em] text-[#ecc372] mt-0.5">
                    {room.code}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy('code')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#281e31] hover:bg-[#352840] border border-[#d4a24c]/25 text-xs font-medium text-[#f5efe2] cursor-pointer"
                  >
                    {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-[#5cd1a5]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedType === 'code' ? 'Copied' : 'Copy Code'}
                  </button>
                  <button
                    onClick={() => handleCopy('link')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#281e31] hover:bg-[#352840] border border-[#d4a24c]/25 text-xs font-medium text-[#f5efe2] cursor-pointer"
                  >
                    {copiedType === 'link' ? <Check className="w-3.5 h-3.5 text-[#5cd1a5]" /> : <Link2 className="w-3.5 h-3.5" />}
                    {copiedType === 'link' ? 'Copied' : 'Invite Link'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#c8bca6]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#d4a24c]" />
                  {humanSeatsCount} human · {room.seats.filter((s) => s.isBot).length} bot · {openSeatsCount} open
                </span>
                {isHost && openSeatsCount > 0 && (
                  <button
                    onClick={onFillBotsNow}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#2a1f33] border border-[#d4a24c]/35 text-xs font-medium text-[#ecc372] hover:bg-[#362742] cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    Fill Open Seats with Bots
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {room.seats.map((seat) => {
                  const look = CHARACTER_LOOKS[seat.lookIndex % CHARACTER_LOOKS.length];
                  const mod = seat.botModule ? BOT_MODULES[seat.botModule] : null;
                  const isMe = seat.uid === userProfile.uid;
                  return (
                    <div
                      key={seat.seatIndex}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border ${
                        isMe
                          ? 'bg-[#261b2f] border-[#ecc372]/55'
                          : seat.isEmpty
                            ? 'bg-[#17111c] border-dashed border-[#d4a24c]/22'
                            : 'bg-[#1c1424] border-[#d4a24c]/22'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-6 h-6 rounded-md shrink-0 border border-white/15 flex items-center justify-center"
                          style={{ backgroundColor: seat.isEmpty ? '#261e2c' : look.robeColor }}
                        >
                          {seat.isBot ? (
                            <Bot className="w-3.5 h-3.5 text-[#f5efe2]" />
                          ) : seat.isEmpty ? (
                            <span className="text-[10px] text-[#8d8170]">{seat.seatIndex + 1}</span>
                          ) : (
                            <User className="w-3.5 h-3.5 text-[#f5efe2]" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#f5efe2] truncate">
                            {seat.isEmpty ? `Open Seat ${seat.seatIndex + 1}` : seat.name}
                            {isMe ? ' (You)' : ''}
                          </div>
                          {seat.isBot && mod && (
                            <div className="text-[10px] font-medium" style={{ color: mod.accentHex }}>
                              {mod.label}
                            </div>
                          )}
                          {!seat.isBot && !seat.isEmpty && (
                            <div className="text-[10px] text-[#a99b84]">
                              {seat.uid === room.hostUid ? 'Host' : 'Player'}
                            </div>
                          )}
                        </div>
                      </div>
                      {isHost && seat.isBot && (
                        <button
                          onClick={() => onCycleSeatBotModule(seat.seatIndex)}
                          title="Switch bot module"
                          className="px-2 py-1 rounded bg-[#2a2033] hover:bg-[#3a2c46] text-[10px] font-medium text-[#e7c985] cursor-pointer whitespace-nowrap"
                        >
                          Switch AI
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#d4a24c]/16">
                <button
                  onClick={onLeaveRoom}
                  className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-[#c4b7a0] hover:text-[#f5efe2] cursor-pointer"
                >
                  Leave Room
                </button>
                {isHost ? (
                  <button
                    onClick={onStartOnlineMatch}
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {openSeatsCount > 0 ? 'Auto-Fill Bots & Start' : 'Start Match'}
                  </button>
                ) : (
                  <div className="text-xs text-[#c8b58a]">
                    Waiting for host to start the match...
                  </div>
                )}
              </div>
            </div>
          )}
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
