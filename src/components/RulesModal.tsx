import { X } from 'lucide-react';
import { ROLE_DEFS } from '../game/roles';
import { PointPresetId, RoleId } from '../game/types';
import { RoleGlyph } from './RoleGlyph';

interface RulesModalProps {
  pointPreset: PointPresetId;
  onClose: () => void;
}

const ORDERED_ROLES: RoleId[] = [
  'king',
  'queen',
  'judge',
  'doctor',
  'minister',
  'soldier',
  'police',
  'thief',
];

export function RulesModal({ pointPreset, onClose }: RulesModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-[680px] max-h-[86vh] flex flex-col rounded-xl border border-[#d4a24c]/35 bg-[#16101c] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#d4a24c]/20 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#f5efe2]">How to Play</h2>
          <button
            onClick={onClose}
            aria-label="Close rules"
            className="p-1.5 rounded-lg text-[#c4b7a0] hover:text-[#f5efe2] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="parlor-scroll overflow-y-auto p-5 space-y-5 text-sm text-[#ddd2bf]">
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c] mb-2">
              Roles & Point Values
            </h3>
            <div className="overflow-x-auto border border-[#d4a24c]/18 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#211829] text-[#c8bca6] border-b border-[#d4a24c]/18">
                    <th className="py-2 px-3 text-left font-medium">Role</th>
                    <th className="py-2 px-3 text-left font-medium">Traditional</th>
                    <th className="py-2 px-3 text-right font-medium">Points</th>
                    <th className="py-2 px-3 text-left font-medium">Function</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4a24c]/10">
                  {ORDERED_ROLES.map((rId) => {
                    const def = ROLE_DEFS[rId];
                    const pts = pointPreset === 'high_stakes' ? def.highStakesPoints : def.basePoints;
                    return (
                      <tr key={rId} className="bg-[#191220]">
                        <td className="py-2 px-3 font-semibold text-[#f5efe2] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <span style={{ color: def.accentHex }}>
                              <RoleGlyph roleId={rId} size={14} />
                            </span>
                            {def.englishName}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[#c8bca6]">{def.traditionalName}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#ecc372]">
                          {pts.toLocaleString()}
                        </td>
                        <td className="py-2 px-3 text-[#c8bca6]">{def.description}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a24c]">
              Chain Variant Sequence
            </h3>
            <ol className="list-decimal list-inside space-y-1 text-xs leading-relaxed text-[#d4c8b2]">
              <li>Chits are shaken and tossed into the center. Each player grabs one and peeks privately.</li>
              <li><strong>King (Raja)</strong> reveals first and chooses which unrevealed player holds the <strong>Queen (Rani)</strong> (or Minister in 4-player games).</li>
              <li><strong>Guess &amp; Swap Rule:</strong> If a caller guesses the next role <strong>wrong</strong>, both players immediately <strong>swap chits &amp; places</strong> — the newly crowned holder now takes the guess, and the former caller is ruled out for that step!</li>
              <li>Once found, the <strong>Queen</strong> guesses the <strong>Minister</strong>, and the <strong>Minister</strong> guesses the <strong>Police</strong> (or accuses the Thief directly in Direct mode).</li>
              <li>Finally, the detective picks one unrevealed player on the 3D table to accuse them as the <strong>Thief (Chor)</strong>.</li>
            </ol>
          </section>

          <section className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-[#1d1524] border border-[#d4a24c]/18">
              <div className="font-semibold text-[#5cd1a5] mb-1">Right Guess</div>
              <p className="text-[#c8bca6] leading-relaxed">
                Everyone keeps the points written on their chit. The Thief scores 0 for that round.
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#1d1524] border border-[#d4a24c]/18">
              <div className="font-semibold text-[#ea776f] mb-1">Wrong Guess</div>
              <p className="text-[#c8bca6] leading-relaxed">
                The accuser loses their round points and scores 0, while the Thief steals all of their points.
              </p>
            </div>
          </section>

          <section className="text-xs text-[#c8bca6] leading-relaxed">
            <strong className="text-[#ecc372]">Poker Face & Tells:</strong> Watch the seated characters right before the accusation. Nervous glances, calm composure, and shifty posture can be genuine tells — or a clever bluff by an innocent guard!
          </section>
        </div>
      </div>
    </div>
  );
}
