import { FORWARD_GEAR, Gear, GOALIE_GEAR, type MetaRank, type MetaRole, type MetaWindow } from "@os-tools/shared";

export const PLAYING_ROLES = ["Forward", "Goalie"] as const satisfies readonly MetaRole[];
export type PlayingRole = (typeof PLAYING_ROLES)[number];

export const RANK_OPTIONS: { rank: MetaRank; icons: string[] }[] = [
  { rank: "All", icons: [] },
  { rank: "Rookie", icons: ["/ranks/Rank_Rookie_Low.png"] },
  { rank: "Bronze", icons: ["/ranks/Rank_Bronze_Low.png"] },
  { rank: "Silver", icons: ["/ranks/Rank_Silver_Low.png"] },
  { rank: "Gold", icons: ["/ranks/Rank_Gold_Low.png"] },
  { rank: "Platinum", icons: ["/ranks/Rank_Platinum_Low.png"] },
  { rank: "Diamond", icons: ["/ranks/Rank_Diamond_Low.png"] },
  {
    rank: "Challenger+",
    icons: ["/ranks/Rank_Challenger_Low.png", "/ranks/Rank_Omega.png", "/ranks/Rank_Pro_League.png"],
  },
];

export const GEAR_BY_ROLE: Record<PlayingRole, readonly Gear[]> = {
  Forward: FORWARD_GEAR,
  Goalie: GOALIE_GEAR,
};

export const GEAR_ICONS: Record<Gear, string> = {
  [Gear.EjectButton]: "/gear/Eject_Button.png",
  [Gear.MagnetizedSoles]: "/gear/Magnetized_Soles.png",
  [Gear.MomentumBoots]: "/gear/Momentum_Boots.png",
  [Gear.PowerhousePauldrons]: "/gear/Powerhouse_Pauldrons.png",
  [Gear.Pummelers]: "/gear/Pummelers.png",
  [Gear.SiphoningWand]: "/gear/Siphoning_Wand.png",
  [Gear.SlickKicks]: "/gear/Slick_Kicks.png",
  [Gear.StrikeShot]: "/gear/Strike_Shot.png",
  [Gear.ViciousVambrace]: "/gear/Vicious_Vambrace.png",
};

export const ROLES: MetaRole[] = ["All", ...PLAYING_ROLES];
export const WINDOWS: { value: MetaWindow; label: string }[] = [
  { value: "1d", label: "1D" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "patch", label: "Patch" },
];
export const LOW_SAMPLE_STRIKER_PICKS = 50;
export const LOW_SAMPLE_ITEM_PICKS = 10;
