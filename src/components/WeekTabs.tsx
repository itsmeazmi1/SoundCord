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
    <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto border-t border-violet-500/[0.14] pt-3 sm:flex-wrap sm:overflow-visible">
      <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-[#A5B4FC]">
        <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
        <span className="font-headline uppercase text-[#F8FAFC]">
          {getMonthYearDisplay(activeYm)}
        </span>
      </span>

      <button
        type="button"
        onClick={() => onSelectWeek("all")}
        className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
          weekNumber === "all"
            ? "btn-primary-gradient border-transparent"
            : "border-violet-500/20 bg-[#090914]/60 text-[#CBD5E1] hover:border-violet-400/40 hover:text-white"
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
              className="inline-flex shrink-0 cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-full border border-violet-500/10 bg-[#090914]/40 px-3 py-1.5 text-xs font-medium text-slate-500 opacity-75 sm:py-1"
            >
              <Lock className="h-3 w-3 shrink-0 text-slate-500" />
              <span className="font-telemetry">{w.tabLabel}</span>
              <span className="hidden text-[10px] text-slate-500 sm:inline">
                • Unlocks {w.unlocksOnLabel.replace(/,\s*\d{4}$/, "")}
              </span>
            </button>
          );
        }

        if (w.isCurrent) {
          return (
            <div key={w.startDate} className="relative inline-flex shrink-0">
              <span
                aria-hidden="true"
                className="glow-border-pulse pointer-events-none absolute -inset-[1.5px] rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#3B82F6] opacity-85 blur-[2px]"
              />
              <button
                type="button"
                onClick={() => onSelectWeek(String(w.weekNumber))}
                className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition sm:py-1 ${
                  active
                    ? "btn-primary-gradient border-transparent"
                    : "border-violet-400/45 bg-[#151732] text-[#A5B4FC] hover:bg-[#1b1e42] hover:text-white"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#38BDF8] opacity-80" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
                </span>
                <span className="font-telemetry">{w.tabLabel}</span>
                <span className="rounded-full bg-[#38BDF8] px-1.5 py-[1px] font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#090914]">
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
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:py-1 ${
              active
                ? "btn-primary-gradient border-transparent"
                : "border-violet-500/20 bg-[#090914]/60 text-[#CBD5E1] hover:border-violet-400/40 hover:text-white"
            }`}
          >
            <span className="font-telemetry">{w.tabLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
