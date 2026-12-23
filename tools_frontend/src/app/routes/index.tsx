import { createBrowserRouter } from "react-router-dom";

import Home from "../Home";
import { mapDraftRoute } from "./mapDraftRoute";
import { metaRoute } from "./metaRoute";
import { strikerDraftRoute } from "./strikerDraftRoute";
import { tacticsRoute } from "./tacticsRoute";

export const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  mapDraftRoute,
  strikerDraftRoute,
  metaRoute,
  tacticsRoute,
]);
