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
        hasGradient
          ? "bg-clip-text text-transparent"
          : "text-[#F8FAFC]",
        className
      )}
      style={
        hasGradient
          ? {
              backgroundImage: `linear-gradient(135deg, ${start} 0%, ${end} 100%)`,
              WebkitBackgroundClip: "text",
            }
          : undefined
      }
    >
      {displayName}
    </Component>
  );
}
