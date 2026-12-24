import { ChartNoAxesCombined } from "lucide-react";
import { NavLink, Outlet, useMatch } from "react-router-dom";

import { HomeButton } from "../../common/components/NavButtons";
import { CUSTOM_TIERLIST_PATH, META_BASE_PATH, META_TABS, MetaTab } from "../constants";

export default function MetaLayout() {
  const isCustomTierlist = useMatch(CUSTOM_TIERLIST_PATH) !== null;

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-tools-carbon">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-3 sm:px-8 xl:h-18 xl:py-0">
          <div className="flex min-w-0 items-center gap-4">
            <HomeButton />
            <div className="h-9 w-px shrink-0 bg-white/10" />
            <div className="flex items-center gap-3">
              <ChartNoAxesCombined className="shrink-0 text-tools-gold" size={28} />
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">Meta</h1>
                <p className="text-xs text-white/50">Global competitive data</p>
              </div>
            </div>
          </div>
          <nav aria-label="Meta navigation" className="flex min-w-0 flex-1 items-center gap-1 sm:flex-none">
            {META_TABS.map(({ tab, label }) => (
              <NavLink
                key={tab}
                to={tab === MetaTab.Stats ? META_BASE_PATH : `${META_BASE_PATH}/${tab}`}
                end={tab !== MetaTab.Tierlist}
                className={({ isActive }) =>
                  `flex-1 rounded-lg px-4 py-2.5 text-center text-sm font-bold transition-colors sm:flex-none ${isActive ? `bg-tools-gold/15 text-tools-gold ${isCustomTierlist && tab === MetaTab.Tierlist ? "cursor-pointer hover:bg-tools-gold/25" : "cursor-default"}` : "text-white/60 hover:bg-white/5 hover:text-white"}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-8 sm:py-8">
        <Outlet />
      </div>
    </main>
  );
}
