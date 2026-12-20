import { useEffect, useState } from 'react';
import { Award, X } from 'lucide-react';
import { CHARACTER_LOOKS } from '../game/roles';
import { UserProfile } from '../game/types';
import { fetchGlobalLeaderboard } from '../lib/roomService';

interface LeaderboardModalProps {
  currentUid?: string;
  onClose: () => void;
}

export function LeaderboardModal({ currentUid, onClose }: LeaderboardModalProps) {
  const [rows, setRows] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchGlobalLeaderboard(20)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-[600px] max-h-[82vh] flex flex-col rounded-xl border border-[#d4a24c]/35 bg-[#16101c] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#d4a24c]/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#d4a24c]" />
            <h2 className="font-display text-xl font-bold text-[#f5efe2]">Global Leaderboard</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close leaderboard"
            className="p-1.5 rounded-lg text-[#c4b7a0] hover:text-[#f5efe2] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="parlor-scroll overflow-y-auto p-5">
          {loading && (
            <div className="text-center py-10 text-sm text-[#b8ac98]">Loading standings...</div>
          )}
          {!loading && error && (
            <div className="text-center py-8 text-xs text-[#ea776f]">
              Sign in with Google to view global player rankings.
            </div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div className="text-center py-10 text-sm text-[#b8ac98]">
              No ranked online matches yet. Finish a multiplayer game to claim #1.
            </div>
          )}
          {!loading && !error && rows.length > 0 && (
            <div className="overflow-x-auto border border-[#d4a24c]/18 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#211829] text-[#c8bca6] border-b border-[#d4a24c]/18">
                    <th className="py-2.5 px-3 text-left font-medium">#</th>
                    <th className="py-2.5 px-3 text-left font-medium">Player</th>
                    <th className="py-2.5 px-3 text-right font-medium">Wins</th>
                    <th className="py-2.5 px-3 text-right font-medium">Matches</th>
                    <th className="py-2.5 px-3 text-right font-medium">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4a24c]/10">
                  {rows.map((entry, idx) => {
                    const look = CHARACTER_LOOKS[entry.lookIndex % CHARACTER_LOOKS.length];
                    const isMe = entry.uid === currentUid;
                    return (
                      <tr
                        key={entry.uid}
                        className={isMe ? 'bg-[#d4a24c]/14' : 'bg-[#191220]'}
                      >
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[#b8ac98]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                              style={{ backgroundColor: look.robeColor }}
                            />
                            <span className="font-semibold text-[#f5efe2] truncate max-w-[160px]">
                              {entry.displayName}
                              {isMe ? ' (You)' : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#e6dac6]">
                          {entry.wins}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#b8ac98]">
                          {entry.matchesPlayed}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#ecc372]">
                          {entry.totalPoints.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
