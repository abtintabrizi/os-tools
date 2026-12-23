import { type Awakening, CURRENT_AWAKENING_POOL } from "@os-tools/shared";
import classNames from "classnames";

import { AWAKENING_ICONS, DEFAULT_BANNED_AWAKENINGS } from "../../common/constants/constants";

export function StartingAwakeningPool({
  bannedAwakenings,
  onToggle,
  onReset,
}: {
  bannedAwakenings: Awakening[];
  onToggle: (awakening: Awakening) => void;
  onReset: () => void;
}) {
  return (
    <div className="w-full max-w-160 flex flex-col gap-4 bg-tools-carbon border border-white/7 rounded-2xl p-6 justify-center items-center">
      <div className="flex justify-between items-center w-full h-6">
        <div className="text-sm font-mono tracking-widest uppercase">Starting Awakenings - Click to Toggle</div>
        {(bannedAwakenings.length !== DEFAULT_BANNED_AWAKENINGS.length ||
          !DEFAULT_BANNED_AWAKENINGS.every((a) => bannedAwakenings.includes(a))) && (
          <button
            onClick={onReset}
            type="button"
            className="text-sm text-tools-red border border-tools-red px-2 py-1 rounded-md hover:bg-white/10 transition-colors duration-150"
          >
            Reset
          </button>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1">
        {CURRENT_AWAKENING_POOL.map((a) => {
          const icon = AWAKENING_ICONS[a];
          const isBanned = bannedAwakenings.includes(a);

          return (
            <button
              key={a}
              type="button"
              className={classNames(
                "flex flex-col bg-tools-graphite items-center gap-1 p-2 rounded-lg transition-all duration-150 border ",
                {
                  "hover:bg-white/10 border-white/7": !isBanned,
                  "opacity-30 grayscale border-white": isBanned,
                },
              )}
              onClick={() => onToggle(a)}
            >
              <img src={icon} alt={a} className="w-12 h-12 object-contain shrink-0" />
              <span className="text-xs text-center leading-tight line-clamp-2">{a}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
