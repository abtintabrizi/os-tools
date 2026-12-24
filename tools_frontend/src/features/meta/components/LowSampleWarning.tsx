import { TriangleAlert } from "lucide-react";

import { MetaTooltip } from "./MetaTooltip";

export function LowSampleWarning({
  threshold,
  size = 14,
  unit = "picks",
}: {
  threshold: number;
  size?: number;
  unit?: "games" | "picks";
}) {
  return (
    <MetaTooltip accent label="Small Sample Size" icon={<TriangleAlert size={size} aria-hidden="true" />}>
      Based on fewer than {threshold} {unit}.
    </MetaTooltip>
  );
}
