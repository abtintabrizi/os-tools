import {
  FORWARD_GEAR,
  Gear,
  GOALIE_GEAR,
  type MetaRank,
  type MetaRole,
  type MetaWindow,
  PlayerRank,
} from "@os-tools/shared";
import { Shield, Swords } from "lucide-react";

export const META_BASE_PATH = "/meta";

export enum MetaTab {
  Stats = "",
  Tierlist = "tierlist",
  Players = "players",
}

export const CUSTOM_TIERLIST_ROUTE = `${MetaTab.Tierlist}/custom`;
export const CUSTOM_TIERLIST_PATH = `${META_BASE_PATH}/${CUSTOM_TIERLIST_ROUTE}`;

export const META_TABS = [
  { tab: MetaTab.Stats, label: "Stats" },
  { tab: MetaTab.Tierlist, label: "Tierlist" },
  { tab: MetaTab.Players, label: "Players" },
];

export const PLAYING_ROLES = ["Forward", "Goalie"] as const satisfies readonly MetaRole[];
export type PlayingRole = (typeof PLAYING_ROLES)[number];

export const ROLE_ICONS = { Forward: Swords, Goalie: Shield };

export const PLAYER_RANK_ICONS: Record<PlayerRank, string> = {
  [PlayerRank.Rookie]: "/ranks/Rank_Rookie_Low.png",
  [PlayerRank.Bronze]: "/ranks/Rank_Bronze_Low.png",
  [PlayerRank.Silver]: "/ranks/Rank_Silver_Low.png",
  [PlayerRank.Gold]: "/ranks/Rank_Gold_Low.png",
  [PlayerRank.Platinum]: "/ranks/Rank_Platinum_Low.png",
  [PlayerRank.Diamond]: "/ranks/Rank_Diamond_Low.png",
  [PlayerRank.Challenger]: "/ranks/Rank_Challenger_Low.png",
  [PlayerRank.Omega]: "/ranks/Rank_Omega.png",
  [PlayerRank.ProLeague]: "/ranks/Rank_Pro_League.png",
};

export const RANK_OPTIONS: { rank: MetaRank; icons: string[] }[] = [
  { rank: "All", icons: [] },
  { rank: PlayerRank.Rookie, icons: [PLAYER_RANK_ICONS[PlayerRank.Rookie]] },
  { rank: PlayerRank.Bronze, icons: [PLAYER_RANK_ICONS[PlayerRank.Bronze]] },
  { rank: PlayerRank.Silver, icons: [PLAYER_RANK_ICONS[PlayerRank.Silver]] },
  { rank: PlayerRank.Gold, icons: [PLAYER_RANK_ICONS[PlayerRank.Gold]] },
  { rank: PlayerRank.Platinum, icons: [PLAYER_RANK_ICONS[PlayerRank.Platinum]] },
  { rank: PlayerRank.Diamond, icons: [PLAYER_RANK_ICONS[PlayerRank.Diamond]] },
  {
    rank: "Challenger+",
    icons: [
      PLAYER_RANK_ICONS[PlayerRank.Challenger],
      PLAYER_RANK_ICONS[PlayerRank.Omega],
      PLAYER_RANK_ICONS[PlayerRank.ProLeague],
    ],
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
export const LOW_SAMPLE_STRIKER_PICKS = 100;
export const LOW_SAMPLE_ITEM_PICKS = 25;
