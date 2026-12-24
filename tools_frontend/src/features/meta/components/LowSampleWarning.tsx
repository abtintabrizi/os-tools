import { TriangleAlert } from "lucide-react";

import { number } from "../formatters";
import { MetaTooltip } from "./MetaTooltip";

export function LowSampleWarning({ count, threshold, size = 14 }: { count: number; threshold: number; size?: number }) {
  return (
    <MetaTooltip accent label="Low sample size" icon={<TriangleAlert size={size} aria-hidden="true" />}>
      {number(count)} picks, fewer than {threshold}. Results may be unreliable.
    </MetaTooltip>
  );
}
