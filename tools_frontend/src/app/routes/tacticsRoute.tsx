import { Outlet, type RouteObject } from "react-router-dom";

import TacticsPage from "../../features/tactics/pages/TacticsPage";

export const tacticsRoute: RouteObject = {
  path: "/tactics",
  element: <Outlet />,
  children: [{ index: true, element: <TacticsPage /> }],
};
