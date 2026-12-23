import { Outlet, type RouteObject } from "react-router-dom";

import MetaPage from "../../features/meta/pages/MetaPage";

export const metaRoute: RouteObject = {
  path: "/meta",
  element: <Outlet />,
  children: [{ index: true, element: <MetaPage /> }],
};
