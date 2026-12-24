import { CircleHelp } from "lucide-react";

import { STRIKER_TIER_EXPLANATION } from "../metaTiers";
import { MetaTooltip } from "./MetaTooltip";

export function StrikerTierHelp() {
  return (
    <MetaTooltip label="How tiers are calculated" icon={<CircleHelp size={14} aria-hidden="true" />} preferBelow>
      {STRIKER_TIER_EXPLANATION}
    </MetaTooltip>
  );
}
