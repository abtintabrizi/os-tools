export function TeamNameFields({
  blueName,
  redName,
  setBlueName,
  setRedName,
  compact = false,
}: {
  blueName: string;
  redName: string;
  setBlueName: (name: string) => void;
  setRedName: (name: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col gap-4 bg-tools-carbon border border-white/7 rounded-2xl ${compact ? "p-4" : "p-6"}`}>
      <div className="text-sm font-mono tracking-widest uppercase">Teams</div>
      <div className="grid grid-cols-2 gap-3">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold tracking-widest py-0.5 px-1.75 rounded pointer-events-none bg-tools-blue-dim text-tools-blue">
            Blue
          </span>
          <input
            className="w-full bg-tools-graphite border border-white/7 rounded-lg py-2.5 pr-3 pl-16 font-head font-semibold outline-none transition-colors duration-200 focus:border-white/15"
            type="text"
            placeholder="Team A"
            maxLength={24}
            value={blueName}
            onChange={(e) => setBlueName(e.target.value)}
          />
        </div>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold tracking-widest py-0.5 px-1.75 rounded pointer-events-none bg-tools-red-dim text-tools-red">
            Red
          </span>
          <input
            className={`w-full bg-tools-graphite border border-white/7 rounded-lg ${compact ? "py-2" : "py-2.5"} pr-3 pl-16 font-head font-semibold outline-none transition-colors duration-200 focus:border-white/15`}
            type="text"
            placeholder="Team B"
            maxLength={24}
            value={redName}
            onChange={(e) => setRedName(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
