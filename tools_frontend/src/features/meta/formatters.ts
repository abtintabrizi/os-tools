import { Striker } from "@os-tools/shared";

import { STRIKER_METADATA } from "../common/constants/constants";

export const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/gu, "");
export const strikerName = (character: string) =>
  Object.values(Striker).find((striker) => normalize(striker) === normalize(character)) ?? character;
export const strikerIcon = (character: string) => STRIKER_METADATA[strikerName(character) as Striker]?.icon;
export const rate = (numerator: number, denominator: number) => (denominator ? (numerator / denominator) * 100 : null);
export const percent = (value: number | null) => (value === null ? "—" : `${value.toFixed(1)}%`);
export const number = (value: number) => value.toLocaleString();
export function winColor(winRate: number | null) {
  if (winRate === null) {
    return "rgb(255 255 255 / 40%)";
  }
  if (winRate > 55) {
    return "var(--color-tools-gold)";
  }
  const color = winRate < 50 ? "var(--color-tools-red-light)" : "var(--color-tools-green-light)";
  const weight = Math.min(100, Math.abs(winRate - 50) * 20);
  return `color-mix(in srgb, ${color} ${weight}%, white)`;
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDateRange(start: string, end: string) {
  const first = dateFormatter.format(new Date(start));
  const last = dateFormatter.format(new Date(end));
  return start === end ? `${last} (UTC)` : `${first} – ${last} (UTC)`;
}
