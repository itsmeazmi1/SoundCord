"use client";

import React, { useMemo } from "react";
import { Calendar } from "lucide-react";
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

  const options = useMemo(() => {
    const list: WeekOption[] = [];
    const seen = new Set<string>();

    const pushOption = (opt: WeekOption) => {
      if (seen.has(opt.value)) return;
      seen.add(opt.value);
      list.push(opt);
    };

    // 1. Current active week right at the top
    pushOption({
      value: `weekly:${currentWeek.monthYear}:${currentWeek.weekNumber}`,
      label: `Current Week (${currentWeek.dropLabel})`,
      timeframe: "weekly",
      monthYear: currentWeek.monthYear,
      weekNumber: String(currentWeek.weekNumber),
    });

    // 2. All non-locked weeks from current month & available months (plus current month's weeks)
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
          label: `${w.dropLabel}${
            ym !== currentWeek.monthYear ? ` (${getMonthYearDisplay(ym)})` : ""
          }`,
          timeframe: "weekly",
          monthYear: w.monthYear,
          weekNumber: String(w.weekNumber),
        });
      }

      pushOption({
        value: `monthly:${ym}:all`,
        label: `Full Month • ${getMonthYearDisplay(ym)}`,
        timeframe: "monthly",
        monthYear: ym,
        weekNumber: "all",
      });
    }

    pushOption({
      value: "weekly:all:all",
      label: "All Weekly Recaps",
      timeframe: "weekly",
      monthYear: "all",
      weekNumber: "all",
    });

    pushOption({
      value: "all:all:all",
      label: "All Time Archive",
      timeframe: "all",
      monthYear: "all",
      weekNumber: "all",
    });

    return list;
  }, [currentWeek, availableMonths]);

  const currentValue = useMemo(() => {
    if (timeframe === "all") return "all:all:all";
    if (timeframe === "monthly") {
      return `monthly:${monthYear === "all" ? currentWeek.monthYear : monthYear}:all`;
    }
    if (monthYear === "all" || weekNumber === "all") return "weekly:all:all";
    return `weekly:${monthYear}:${weekNumber}`;
  }, [timeframe, monthYear, weekNumber, currentWeek.monthYear]);

  return (
    <div className="relative flex w-full items-center sm:w-auto">
      <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#38BDF8]" />
      <select
        value={options.some((o) => o.value === currentValue) ? currentValue : options[0].value}
        onChange={(e) => {
          const picked = options.find((o) => o.value === e.target.value);
          if (picked) {
            onChange({
              timeframe: picked.timeframe,
              monthYear: picked.monthYear,
              weekNumber: picked.weekNumber,
            });
          }
        }}
        aria-label="Select week or timeframe"
        className="w-full min-w-0 rounded-xl border border-violet-500/25 bg-[#090914]/85 py-2 pl-9 pr-3 text-base font-semibold text-[#F8FAFC] outline-none transition focus:border-[#38BDF8]/50 sm:w-auto sm:text-xs"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#111226]">
            Week: {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
