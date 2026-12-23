import { HomeButton } from "./NavButtons";

export function DraftSetupNavigation({ onCopyConfig }: { onCopyConfig: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <HomeButton />
      <button
        type="button"
        onClick={onCopyConfig}
        className="text-sm font-mono text-white border border-white px-3 py-1.5 rounded-lg hover:bg-white/10 transition-colors duration-150"
      >
        Copy Config Link
      </button>
    </div>
  );
}
