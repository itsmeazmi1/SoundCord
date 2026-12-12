"use client";

import React, { useMemo } from "react";
import { Calendar, Lock } from "lucide-react";
import {
  getCalendarWeeksForMonth,
  getCurrentCalendarWeek,
  getMonthYearDisplay,
  parseMonthYear,
} from "@/lib/weeks";

export function WeekTabs({
  monthYear,
  weekNumber,
  onSelectWeek,
}: {
  monthYear: string;
  weekNumber: string;
  onSelectWeek: (weekNum: string) => void;
}) {
  const activeYm = useMemo(() => {
    if (monthYear && monthYear !== "all") return monthYear;
    return getCurrentCalendarWeek().monthYear;
  }, [monthYear]);

  const weeks = useMemo(() => {
    const parsed = parseMonthYear(activeYm);
    if (!parsed) return [];
    return getCalendarWeeksForMonth(parsed.year, parsed.monthIndex);
  }, [activeYm]);

  if (weeks.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
        <Calendar className="h-3.5 w-3.5 text-spotify" />
        <span className="font-headline uppercase text-zinc-200">
          {getMonthYearDisplay(activeYm)}
        </span>
      </span>

      <button
        type="button"
        onClick={() => onSelectWeek("all")}
        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
          weekNumber === "all"
            ? "border-blurple bg-blurple text-white shadow-glowBlurple"
            : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08] hover:text-white"
        }`}
      >
        All Weeks
      </button>

      {weeks.map((w) => {
        const active = weekNumber === String(w.weekNumber);

        if (w.isLocked) {
          return (
            <button
              key={w.startDate}
              type="button"
              disabled
              title={`Locked — unlocks on ${w.unlocksOnLabel}`}
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1 text-xs font-medium text-zinc-500 opacity-75"
            >
              <Lock className="h-3 w-3 shrink-0 text-zinc-500" />
              <span className="font-telemetry">{w.tabLabel}</span>
              <span className="hidden text-[10px] text-zinc-500 sm:inline">
                • Unlocks {w.unlocksOnLabel.replace(/,\s*\d{4}$/, "")}
              </span>
            </button>
          );
        }

        if (w.isCurrent) {
          return (
            <div key={w.startDate} className="relative inline-flex">
              <span
                aria-hidden="true"
                className="glow-border-pulse pointer-events-none absolute -inset-[1.5px] rounded-full bg-gradient-to-r from-spotify via-blurple to-spotify opacity-80 blur-[2px]"
              />
              <button
                type="button"
                onClick={() => onSelectWeek(String(w.weekNumber))}
                className={`relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                  active
                    ? "border-spotify bg-[#132219] text-white shadow-glowGreen"
                    : "border-spotify/50 bg-[#141a18] text-spotify-bright hover:bg-[#16261d]"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-spotify opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-spotify" />
                </span>
                <span className="font-telemetry">{w.tabLabel}</span>
                <span className="rounded-full bg-spotify px-1.5 py-[1px] font-mono text-[9px] font-extrabold uppercase tracking-wider text-black">
                  NOW
                </span>
              </button>
            </div>
          );
        }

        return (
          <button
            key={w.startDate}
            type="button"
            onClick={() => onSelectWeek(String(w.weekNumber))}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              active
                ? "border-blurple bg-blurple text-white shadow-glowBlurple"
                : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <span className="font-telemetry">{w.tabLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
