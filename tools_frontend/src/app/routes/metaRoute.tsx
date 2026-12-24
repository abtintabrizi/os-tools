import type { RouteObject } from "react-router-dom";

import { CUSTOM_TIERLIST_ROUTE, META_BASE_PATH, MetaTab } from "../../features/meta/constants";
import CustomTierlistPage from "../../features/meta/pages/CustomTierlistPage";
import MetaLayout from "../../features/meta/pages/MetaLayout";
import MetaPage from "../../features/meta/pages/MetaPage";
import MetaPlayersPage from "../../features/meta/pages/MetaPlayersPage";
import MetaStatsPage from "../../features/meta/pages/MetaStatsPage";
import MetaTierlistPage from "../../features/meta/pages/MetaTierlistPage";

export const metaRoute: RouteObject = {
  path: META_BASE_PATH,
  element: <MetaLayout />,
  children: [
    {
      element: <MetaPage />,
      children: [
        { index: true, element: <MetaStatsPage /> },
        { path: MetaTab.Tierlist, element: <MetaTierlistPage /> },
      ],
    },
    { path: MetaTab.Players, element: <MetaPlayersPage /> },
    { path: CUSTOM_TIERLIST_ROUTE, element: <CustomTierlistPage /> },
  ],
};
