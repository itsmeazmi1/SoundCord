"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CalendarRange,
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
  group: "weekly" | "monthly" | "archive";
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
        group: "monthly",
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
  const monthlyOptions = options.filter((o) => o.group === "monthly");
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
            ? "border border-violet-400/50 bg-[#1c1f42] text-[#F8FAFC]"
            : "border border-transparent text-[#CBD5E1] hover:bg-[#181a38] hover:text-white"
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
          ) : opt.group === "monthly" ? (
            <CalendarRange className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
          ) : opt.timeframe === "all" ? (
            <History className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
          ) : (
            <Layers className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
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
              <span className="font-telemetry block truncate text-[10px] text-[#A5B4FC]/80">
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
      {/* Decorated Solid Trigger Pill */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`group flex min-h-[42px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition sm:w-auto sm:min-w-[235px] ${
          open
            ? "border-[#38BDF8]/65 bg-[#151734] shadow-glowVioletBlue"
            : "border-violet-400/35 bg-[#0e1024] hover:border-violet-400/60 hover:bg-[#141630]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6]/35 to-[#3B82F6]/35 text-[#38BDF8] ring-1 ring-violet-400/35">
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

      {/* Opaque 3-Category Dark-Indigo Popover Menu */}
      {open && (
        <div
          role="listbox"
          aria-label="Choose weekly, monthly, or archive view"
          className="absolute left-0 z-50 mt-2 max-h-80 w-full min-w-[260px] overflow-y-auto rounded-2xl border border-violet-400/35 bg-[#0e1024] p-2 shadow-[0_24px_60px_-10px_rgba(0,0,0,0.95)] sm:w-72"
        >
          {weeklyOptions.length > 0 && (
            <div className="space-y-1">
              <p className="px-2.5 pb-0.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-[#A78BFA]">
                Weekly
              </p>
              {weeklyOptions.map(renderOptionButton)}
            </div>
          )}

          {monthlyOptions.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-violet-500/20 pt-2">
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#60A5FA]">
                Monthly
              </p>
              {monthlyOptions.map(renderOptionButton)}
            </div>
          )}

          {archiveOptions.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-violet-500/20 pt-2">
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                Archive
              </p>
              {archiveOptions.map(renderOptionButton)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
