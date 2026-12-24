# Meta feature

Read the [repository guide](../../../../AGENTS.md) before changing this feature. Backend and
database aggregation details live in the [ranked collector guide](../../../../tools_backend/app/ranked/AGENTS.md).

- `pages/MetaLayout.tsx` owns the shared Meta header and navigation. Stats (`/meta`) and Tierlist
  (`/meta/tierlist`) are nested under `MetaPage.tsx`, which owns their shared rank, period, role,
  search, sample filter, and selected striker state. Both views receive `MetaStrikerView` through
  the outlet and use the same tier calculation, sample threshold, and details dialog.
- `pages/MetaPlayersPage.tsx` is an independent `/meta/players` route. It uses the typed
  `meta/getPlayerDistribution` endpoint and the shared `PlayerRank` enum. Preserve the separate
  Challenger, Omega and Pro League ranks for player statistics; striker statistics group them.
- Roles, rank and period controls apply to striker views. Table search and low-sample controls
  apply to their own table or tierlist. Gear and awakening filters remain independent.
- `metaTiers.ts` defines the tier thresholds and presentation colors. Use the same tier labels
  for both the table and tierlist. Tierlist cards open the same detail dialog as table rows.
- The striker radar compares role-specific stats. Goals, assists, saves, and KOs are per
  appearance, and MVP rate is MVPs divided by appearances. Use the performance sample count
  for these averages because older daily rows may lack raw match stats.
- `pages/CustomTierlistPage.tsx` is a client-only editor at `/meta/tierlist/custom`.
  `customTierlist.ts` keeps one placement per striker and role, plus one per gear and awakening
  across the complete catalogue. The hook persists the board and ordered editable tiers in local
  storage, including custom names and colors. Legacy saved boards retain their placements and labels;
  removing a tier returns all its entries to their corresponding unranked pools.
  Role filters preserve other striker placements and items are shared across roles. Reset restores
  the default tiers and clears placements across all roles. PNG export renders the visible ranked tiers with their custom labels,
  colors, portraits, item icons, and striker role badges.
- Players uses a rolling seven-day sample of uniquely identified players in recorded ranked
  matches. The latest recorded LP determines the rank; players without a known rating are
  excluded from the distribution denominator. Percentiles are cumulative shares at or below a
  rank and top percentages are cumulative shares at or above a rank. Pro League is an LP-based
  estimate at 3,000 LP and above since snapshots do not retain the source tier text.
  Rookie through Challenger expand into Low, Mid and High divisions; their distribution and
  cumulative percentages use the same rated-player denominator as the parent ranks.
- Keep database credentials in the backend. The browser caches distribution results for five
  minutes. The backend refreshes player distribution and striker statistics on the same aggregate
  revision. No extra persisted aggregate table is required. Follow the repository's
  frontend validation steps and verify navigation, shared filters and striker detail dialogs.
