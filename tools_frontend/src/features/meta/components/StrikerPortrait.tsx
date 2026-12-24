import { strikerIcon } from "../formatters";

export function StrikerPortrait({ character, className = "" }: { character: string; className?: string }) {
  const icon = strikerIcon(character);

  return icon ? (
    <img className={`object-cover rounded-md bg-tools-graphite ${className}`} src={icon} alt="" draggable={false} />
  ) : (
    <span className={`grid place-items-center rounded-md bg-tools-graphite text-white/50 ${className}`}>?</span>
  );
}
