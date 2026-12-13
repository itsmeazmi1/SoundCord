"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Check,
  ChevronDown,
  History,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  getCalendarWeeksForMonth,
  getCurrentCalendarWeek,
  getMonthYearDisplay,
  parseMonthYear,
  type CalendarWeek,
} from "@/lib/weeks";

interface WeekOption {
  value: string;
  label: string;
  sublabel?: string;
  group: "weekly" | "archive";
  isCurrent?: boolean;
  timeframe: "all" | "weekly" | "monthly";
  monthYear: string;
  weekNumber: string;
}

export function WeekDropdownSelector({
  timeframe,
  monthYear,
  weekNumber,
  availableMonths = [],
  onChange,
}: {
  timeframe: "all" | "weekly" | "monthly";
  monthYear: string;
  weekNumber: string;
  availableMonths?: string[];
  onChange: (next: {
    timeframe: "all" | "weekly" | "monthly";
    monthYear: string;
    weekNumber: string;
  }) => void;
}) {
  const currentWeek = useMemo(() => getCurrentCalendarWeek(), []);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const options = useMemo(() => {
    const list: WeekOption[] = [];
    const seen = new Set<string>();

    const pushOption = (opt: WeekOption) => {
      if (seen.has(opt.value)) return;
      seen.add(opt.value);
      list.push(opt);
    };

    // 1. Current active week
    pushOption({
      value: `weekly:${currentWeek.monthYear}:${currentWeek.weekNumber}`,
      label: currentWeek.dropLabel,
      sublabel: currentWeek.isLocked ? "Current • Unlocks Sun" : "Current • Live",
      group: "weekly",
      isCurrent: true,
      timeframe: "weekly",
      monthYear: currentWeek.monthYear,
      weekNumber: String(currentWeek.weekNumber),
    });

    // 2. Unlocked past weeks & monthly rollups
    const monthsToScan = Array.from(
      new Set([currentWeek.monthYear, ...availableMonths])
    );

    for (const ym of monthsToScan) {
      const parsed = parseMonthYear(ym);
      if (!parsed) continue;
      const weeks: CalendarWeek[] = getCalendarWeeksForMonth(
        parsed.year,
        parsed.monthIndex
      );

      for (const w of [...weeks].reverse()) {
        if (w.isLocked && !w.isCurrent) continue;
        pushOption({
          value: `weekly:${w.monthYear}:${w.weekNumber}`,
          label: w.dropLabel,
          sublabel: w.shortRange,
          group: "weekly",
          timeframe: "weekly",
          monthYear: w.monthYear,
          weekNumber: String(w.weekNumber),
        });
      }

      pushOption({
        value: `monthly:${ym}:all`,
        label: getMonthYearDisplay(ym),
        sublabel: "Full Month",
        group: "archive",
        timeframe: "monthly",
        monthYear: ym,
        weekNumber: "all",
      });
    }

    pushOption({
      value: "weekly:all:all",
      label: "All Weekly Recaps",
      sublabel: "Every Sunday drop",
      group: "archive",
      timeframe: "weekly",
      monthYear: "all",
      weekNumber: "all",
    });

    pushOption({
      value: "all:all:all",
      label: "All Time Archive",
      sublabel: "Weekly + Monthly",
      group: "archive",
      timeframe: "all",
      monthYear: "all",
      weekNumber: "all",
    });

    return list;
  }, [currentWeek, availableMonths]);

  const currentValue = useMemo(() => {
    if (timeframe === "all") return "all:all:all";
    if (timeframe === "monthly") {
      return `monthly:${
        monthYear === "all" ? currentWeek.monthYear : monthYear
      }:all`;
    }
    if (monthYear === "all" || weekNumber === "all") return "weekly:all:all";
    return `weekly:${monthYear}:${weekNumber}`;
  }, [timeframe, monthYear, weekNumber, currentWeek.monthYear]);

  const selectedOption =
    options.find((o) => o.value === currentValue) ?? options[0];

  const weeklyOptions = options.filter((o) => o.group === "weekly");
  const archiveOptions = options.filter((o) => o.group === "archive");

  const renderOptionButton = (opt: WeekOption) => {
    const isSelected = opt.value === selectedOption.value;
    return (
      <button
        key={opt.value}
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={() => {
          onChange({
            timeframe: opt.timeframe,
            monthYear: opt.monthYear,
            weekNumber: opt.weekNumber,
          });
          setOpen(false);
        }}
        className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition ${
          isSelected
            ? "border border-violet-400/45 bg-gradient-to-r from-[#8B5CF6]/25 to-[#3B82F6]/20 text-[#F8FAFC]"
            : "border border-transparent text-[#CBD5E1] hover:bg-violet-500/15 hover:text-white"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {opt.isCurrent ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#38BDF8] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
            </span>
          ) : opt.group === "weekly" ? (
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
          ) : opt.timeframe === "all" ? (
            <History className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
          ) : (
            <Layers className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-xs font-bold text-[#F8FAFC]">
                {opt.label}
              </span>
              {opt.isCurrent && (
                <span className="rounded-full bg-[#38BDF8]/20 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                  NOW
                </span>
              )}
            </div>
            {opt.sublabel && (
              <span className="font-telemetry block truncate text-[10px] text-[#A5B4FC]/75">
                {opt.sublabel}
              </span>
            )}
          </div>
        </div>

        {isSelected && (
          <Check className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
        )}
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto">
      {/* Decorated Glassmorphic Trigger Pill */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`group flex min-h-[42px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition sm:w-auto sm:min-w-[235px] ${
          open
            ? "border-[#38BDF8]/60 bg-gradient-to-r from-[#8B5CF6]/20 via-[#151734] to-[#3B82F6]/20 shadow-glowVioletBlue"
            : "border-violet-400/30 bg-gradient-to-r from-[#8B5CF6]/12 via-[#090914]/90 to-[#3B82F6]/12 hover:border-violet-400/55"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6]/30 to-[#3B82F6]/30 text-[#38BDF8] ring-1 ring-violet-400/30">
            {selectedOption.isCurrent ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Calendar className="h-3.5 w-3.5" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold text-[#F8FAFC]">
                {selectedOption.label}
              </span>
              {selectedOption.isCurrent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#38BDF8]/20 px-1.5 py-[1px] font-mono text-[9px] font-extrabold uppercase text-[#38BDF8]">
                  NOW
                </span>
              )}
            </div>
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#A5B4FC] transition-transform duration-200 ${
            open ? "rotate-180 text-[#38BDF8]" : ""
          }`}
        />
      </button>

      {/* Decorated Dark-Indigo Popover Menu */}
      {open && (
        <div
          role="listbox"
          aria-label="Choose week or archive period"
          className="absolute left-0 z-40 mt-2 max-h-80 w-full min-w-[250px] overflow-y-auto rounded-2xl border border-violet-400/30 bg-[#111226]/98 p-2 shadow-2xl backdrop-blur-xl sm:w-72"
        >
          {weeklyOptions.length > 0 && (
            <div className="space-y-1">
              <p className="px-2.5 pb-0.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]/70">
                Weekly Drops
              </p>
              {weeklyOptions.map(renderOptionButton)}
            </div>
          )}

          {archiveOptions.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-violet-500/[0.14] pt-2">
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]/70">
                Archives &amp; Months
              </p>
              {archiveOptions.map(renderOptionButton)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
