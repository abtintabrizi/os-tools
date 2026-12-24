import type { MetaRole } from "@os-tools/shared";
import { createElement } from "react";

import { downloadCanvasPng, loadImage } from "../../common/util/images";
import { PLAYING_ROLES, type PlayingRole, ROLE_ICONS } from "../constants";
import {
  type CustomTierlist,
  getTierlistEntries,
  RANKED_TIERS,
  TierlistEntryKind,
  type TierlistLabels,
} from "../customTierlist";
import { Tier } from "../metaTiers";

const WIDTH = 1280;
const HEADER_HEIGHT = 66;
const LABEL_WIDTH = 110;
const PADDING = 14;
const PORTRAIT_SIZE = 76;
const GAP = 10;
const COLUMNS = Math.floor((WIDTH - LABEL_WIDTH - 2 * PADDING + GAP) / (PORTRAIT_SIZE + GAP));

const TIER_COLOR_VARIABLES: Record<Tier, string> = {
  [Tier.SPlus]: "--color-tools-gold",
  [Tier.S]: "--color-tools-gold",
  [Tier.A]: "--color-tools-green-light",
  [Tier.B]: "--color-tools-blue",
  [Tier.C]: "--color-white",
  [Tier.D]: "--color-tools-red-light",
  [Tier.F]: "--color-tools-red-light",
  [Tier.Unranked]: "--color-white",
};

const ROLE_COLOR_VARIABLES: Record<PlayingRole, string> = {
  Forward: "--color-tools-red-light",
  Goalie: "--color-tools-blue",
};

function color(variable: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || "#ffffff";
}

export async function exportCustomTierlist(board: CustomTierlist, role: MetaRole, labels: TierlistLabels) {
  const rows = RANKED_TIERS.map((tier) => {
    const entries = getTierlistEntries(board, tier, role);
    const lines = Math.max(1, Math.ceil(entries.length / COLUMNS));
    const height = 2 * PADDING + lines * PORTRAIT_SIZE + (lines - 1) * GAP;
    return { tier, entries, height };
  });
  const sources = [...new Set(rows.flatMap((row) => row.entries.map((entry) => entry.icon)))];
  const images = new Map(await Promise.all(sources.map(async (src) => [src, await loadImage(src)] as const)));
  const { renderToStaticMarkup } = await import("react-dom/server");
  const roleIcons = new Map(
    await Promise.all(
      PLAYING_ROLES.map(async (playingRole) => {
        const svg = renderToStaticMarkup(
          createElement(ROLE_ICONS[playingRole], { size: 24, color: color(ROLE_COLOR_VARIABLES[playingRole]) }),
        );
        const image = await loadImage(`data:image/svg+xml,${encodeURIComponent(svg)}`);
        return [playingRole, image] as const;
      }),
    ),
  );
  await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEADER_HEIGHT + rows.reduce((sum, row) => sum + row.height, 0);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Image export is unavailable in this browser.");
  }

  const background = color("--color-tools-carbon");
  const badgeBackground = color("--color-tools-void");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color("--color-tools-gold");
  context.font = "800 32px Syne, sans-serif";
  context.fillText("OS Tools", 24, 42);
  const titleX = 24 + context.measureText("OS Tools").width + 24;
  context.fillStyle = "#ffffff";
  context.fillText("Custom tierlist", titleX, 42);

  let y = HEADER_HEIGHT;
  for (const { tier, entries, height } of rows) {
    const tierColor = color(TIER_COLOR_VARIABLES[tier]);
    context.fillStyle = tierColor;
    context.globalAlpha = 0.12;
    context.fillRect(0, y, LABEL_WIDTH, height);
    context.globalAlpha = 1;
    context.fillStyle = tierColor;
    const label = labels[tier] ?? tier;
    context.font = `800 ${label.length > 3 ? 23 : 42}px Syne, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, LABEL_WIDTH / 2, y + height / 2, LABEL_WIDTH - 12);

    entries.forEach((entry, index) => {
      const x = LABEL_WIDTH + PADDING + (index % COLUMNS) * (PORTRAIT_SIZE + GAP);
      const top = y + PADDING + Math.floor(index / COLUMNS) * (PORTRAIT_SIZE + GAP);
      const image = images.get(entry.icon)!;
      const crop = Math.min(image.naturalWidth, image.naturalHeight);

      context.save();
      context.beginPath();
      context.roundRect(x, top, PORTRAIT_SIZE, PORTRAIT_SIZE, 8);
      context.clip();
      if (entry.kind === TierlistEntryKind.Striker) {
        context.drawImage(
          image,
          (image.naturalWidth - crop) / 2,
          (image.naturalHeight - crop) / 2,
          crop,
          crop,
          x,
          top,
          PORTRAIT_SIZE,
          PORTRAIT_SIZE,
        );
      } else {
        context.fillStyle = color("--color-tools-graphite");
        context.fillRect(x, top, PORTRAIT_SIZE, PORTRAIT_SIZE);
        const scale = (PORTRAIT_SIZE - 8) / Math.max(image.naturalWidth, image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        context.drawImage(image, x + (PORTRAIT_SIZE - width) / 2, top + (PORTRAIT_SIZE - height) / 2, width, height);
      }
      context.restore();

      if (entry.kind !== TierlistEntryKind.Striker) {
        return;
      }

      const badgeSize = 24;
      const badgeX = x + PORTRAIT_SIZE - badgeSize;
      const badgeY = top + PORTRAIT_SIZE - badgeSize;
      context.fillStyle = badgeBackground;
      context.beginPath();
      context.roundRect(badgeX, badgeY, badgeSize, badgeSize, 4);
      context.fill();
      const iconInset = 3;
      const iconSize = badgeSize - 2 * iconInset;
      context.drawImage(roleIcons.get(entry.role)!, badgeX + iconInset, badgeY + iconInset, iconSize, iconSize);
    });

    context.strokeStyle = "rgba(255,255,255,0.10)";
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(WIDTH, y);
    context.stroke();
    y += height;
  }

  await downloadCanvasPng(canvas, `omega-strikers-tierlist-${role.toLowerCase()}.png`);
}
