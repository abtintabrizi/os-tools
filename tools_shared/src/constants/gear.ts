export enum Gear {
  EjectButton = "Eject Button",
  MagnetizedSoles = "Magnetized Soles",
  MomentumBoots = "Momentum Boots",
  PowerhousePauldrons = "Powerhouse Pauldrons",
  Pummelers = "Pummelers",
  SiphoningWand = "Siphoning Wand",
  SlickKicks = "Slick Kicks",
  StrikeShot = "Strike Shot",
  ViciousVambrace = "Vicious Vambrace",
}

export const GOALIE_GEAR = [Gear.EjectButton, Gear.MomentumBoots, Gear.PowerhousePauldrons, Gear.StrikeShot] as const;

export const FORWARD_GEAR = [
  Gear.MagnetizedSoles,
  Gear.Pummelers,
  Gear.SiphoningWand,
  Gear.SlickKicks,
  Gear.ViciousVambrace,
] as const;
