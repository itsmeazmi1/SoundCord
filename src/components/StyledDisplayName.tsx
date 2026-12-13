"use client";

import React from "react";
import { clsx } from "clsx";
import {
  cleanNameHex,
  getNameFontMeta,
  type NameFontId,
} from "@/lib/nameStyle";

export function StyledDisplayName({
  displayName,
  nameFont,
  nameGradientStart,
  nameGradientEnd,
  className,
  as = "span",
}: {
  displayName: string;
  nameFont?: NameFontId | string | null;
  nameGradientStart?: string | null;
  nameGradientEnd?: string | null;
  className?: string;
  as?: "span" | "h1" | "h2" | "p" | "div";
}) {
  const fontMeta = getNameFontMeta(nameFont);
  const start = cleanNameHex(nameGradientStart);
  const end = cleanNameHex(nameGradientEnd);
  const hasGradient = Boolean(start && end);
  const Component = as;

  return (
    <Component
      className={clsx(
        fontMeta.fontClass,
        "inline-block w-fit max-w-full px-[0.06em] py-[0.08em] align-bottom",
        hasGradient
          ? "bg-clip-text text-transparent"
          : "text-[#F8FAFC]",
        className
      )}
      style={{
        fontFamily: fontMeta.fontFamily,
        ...(hasGradient && start && end
          ? {
              backgroundImage: `linear-gradient(90deg, ${start} 0%, ${start} 18%, ${end} 82%, ${end} 100%)`,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              filter: `drop-shadow(0 0 8px ${start}CC) drop-shadow(0 0 18px ${end}99)`,
            }
          : {}),
      }}
    >
      {displayName}
    </Component>
  );
}
