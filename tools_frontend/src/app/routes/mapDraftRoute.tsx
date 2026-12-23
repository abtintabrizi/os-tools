import { Outlet, type RouteObject } from "react-router-dom";

import { MapDraftProvider } from "../../features/map-drafter/context/MapDraftContext";
import Pages from "../../features/map-drafter/pages";

export const mapDraftRoute: RouteObject = {
  path: "/map-draft",
  element: (
    <MapDraftProvider>
      <Outlet />
    </MapDraftProvider>
  ),
  children: [
    { index: true, element: <Pages.SetupPage /> },
    { path: "lobby", element: <Pages.LobbyPage /> },
    { path: "draft", element: <Pages.DraftPage /> },
  ],
};
