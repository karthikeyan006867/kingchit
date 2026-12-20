import { Trophy, X } from 'lucide-react';
import { ROLE_DEFS } from '../game/roles';
import { PlayerConfig, RoundRecord, SavedMatchSummary } from '../game/types';

interface ScoreboardModalProps {
  players: PlayerConfig[];
  totals: Record<string, number>;
  history: RoundRecord[];
  savedMatches: SavedMatchSummary[];
  onClose: () => void;
}

export function ScoreboardModal({
  players,
  totals,
  history,
  savedMatches,
  onClose,
}: ScoreboardModalProps) {
  const ranked = [...players].sort((a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-[740px] max-h-[86vh] flex flex-col rounded-xl border border-[#d4a24c]/35 bg-[#16101c] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#d4a24c]/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#d4a24c]" />
            <h2 className="font-display text-xl font-bold text-[#f5efe2]">Scoreboard</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close scoreboard"
            className="p-1.5 rounded-lg text-[#c4b7a0] hover:text-[#f5efe2] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="parlor-scroll overflow-y-auto p-5 space-y-6">
          {/* Current Standings */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c] mb-2.5">
              Standings
            </h3>
            <div className="divide-y divide-[#d4a24c]/12 border border-[#d4a24c]/18 rounded-lg overflow-hidden">
              {ranked.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                    idx === 0 ? 'bg-[#d4a24c]/12' : 'bg-[#1c1424]/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono tabular-nums text-xs text-[#b8ac98] w-5">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-[#f5efe2] truncate">{p.name}</span>
                    <span className="text-xs text-[#9f9380]">
                      {p.isHuman ? 'Human' : 'Bot'}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#ecc372]">
                    {(totals[p.id] ?? 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Round-by-Round Table */}
          {history.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c] mb-2.5">
                Round Ledger ({history.length})
              </h3>
              <div className="overflow-x-auto border border-[#d4a24c]/18 rounded-lg">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#211829] text-[#c8bca6] border-b border-[#d4a24c]/18">
                      <th className="py-2 px-3 text-left font-medium">Rnd</th>
                      {players.map((p) => (
                        <th key={p.id} className="py-2 px-2.5 text-right font-medium whitespace-nowrap">
                          {p.name}
                        </th>
                      ))}
                      <th className="py-2 px-3 text-left font-medium">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4a24c]/10">
                    {history.map((rec) => (
                      <tr key={rec.roundNumber} className="bg-[#191220]">
                        <td className="py-2 px-3 font-mono tabular-nums text-[#b8ac98]">
                          {rec.roundNumber}
                        </td>
                        {players.map((p) => {
                          const rId = rec.rolesByPlayer[p.id];
                          const pts = rec.pointsEarnedByPlayer[p.id] ?? 0;
                          const def = rId ? ROLE_DEFS[rId] : null;
                          return (
                            <td key={p.id} className="py-2 px-2.5 text-right whitespace-nowrap">
                              <div className="font-mono tabular-nums text-[#f5efe2] font-semibold">
                                {pts.toLocaleString()}
                              </div>
                              {def && (
                                <div className="text-[10px]" style={{ color: def.accentHex }}>
                                  {def.englishName}
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-[11px] whitespace-nowrap">
                          {rec.wasCorrect ? (
                            <span className="text-[#5cd1a5]">Caught</span>
                          ) : (
                            <span className="text-[#ea776f]">
                              Stolen (+{rec.stolenAmount})
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Saved Match History */}
          {savedMatches.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c] mb-2.5">
                Recent Completed Matches
              </h3>
              <div className="space-y-1.5">
                {savedMatches.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between text-xs px-3.5 py-2 rounded-lg bg-[#1c1424] border border-[#d4a24c]/14"
                  >
                    <span className="text-[#e8decb]">
                      <strong className="text-[#ecc372]">{m.winnerName}</strong> won ·{' '}
                      {m.playerCount} players · {m.totalRounds} rounds
                    </span>
                    <span className="font-mono tabular-nums text-[#c4b7a0]">
                      {m.winnerScore.toLocaleString()} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
