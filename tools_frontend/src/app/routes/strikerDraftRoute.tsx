import { Outlet, type RouteObject } from "react-router-dom";

import { StrikerDraftProvider } from "../../features/striker-draft/context/StrikerDraftContext";
import Pages from "../../features/striker-draft/pages";

export const strikerDraftRoute: RouteObject = {
  path: "/striker-draft",
  element: (
    <StrikerDraftProvider>
      <Outlet />
    </StrikerDraftProvider>
  ),
  children: [
    { index: true, element: <Pages.SetupPage /> },
    { path: "lobby", element: <Pages.LobbyPage /> },
    { path: "draft", element: <Pages.DraftPage /> },
  ],
};
