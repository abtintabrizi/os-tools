import { useOutletContext } from "react-router-dom";

import { StrikerTable } from "../components/StrikerTable";
import type { MetaStrikerView } from "../types";

export default function MetaStatsPage() {
  const view = useOutletContext<MetaStrikerView>();

  return <StrikerTable {...view} />;
}
