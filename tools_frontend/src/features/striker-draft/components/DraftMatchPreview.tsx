import type { Awakening, GameMap } from "@os-tools/shared";

import { AWAKENING_ICONS, MAP_METADATA } from "../../common/constants/constants";

export function DraftMatchPreview({ map, awakenings }: { map: GameMap; awakenings: Awakening[] }) {
  const mapEntry = MAP_METADATA[map];

  return (
    <div className="flex items-end gap-6">
      {mapEntry && (
        <div className="flex flex-col items-center gap-1.5">
          {mapEntry.icon && <img src={mapEntry.icon} alt={map} className="w-16 h-16 rounded-lg object-cover" />}
          <span className="font-mono text-xs font-semibold text-white/60">{map}</span>
        </div>
      )}
      {mapEntry && awakenings.length > 0 && <div className="w-px self-stretch bg-white/10" />}
      {awakenings.map((aw) => {
        const awakeningIcon = AWAKENING_ICONS[aw];

        return awakeningIcon ? (
          <div key={aw} className="flex flex-col items-center gap-1.5">
            <img src={awakeningIcon} alt={aw} className="w-16 h-16 object-contain" />
            <span className="font-mono text-xs text-white/60">{aw}</span>
          </div>
        ) : null;
      })}
    </div>
  );
}
