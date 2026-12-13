export interface CalendarWeek {
  weekNumber: number;
  monthYear: string; // e.g. "2026-12"
  startDate: string; // "2026-12-07"
  endDate: string; // "2026-12-13"
  sundayShort: string; // "Dec 13"
  dropLabel: string; // "Week 2 • Dec 13"
  shortRange: string; // "Dec 7 – Dec 13"
  fullRange: string; // "Mon, Dec 7 – Sun, Dec 13"
  periodLabel: string; // "Week 2 • Mon, Dec 7 – Sun, Dec 13, 2026"
  tabLabel: string; // "Week 2 • Dec 13"
  isCurrent: boolean;
  isLocked: boolean; // Locked Mon–Sat; unlocks on Sunday (endDate)
  unlocksOnLabel: string; // e.g. "Sun, Dec 20, 2026"
  unlockNote: string; // e.g. "Wait until Sunday, Dec 20 so your full Week 3 stats are complete"
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIsoLocalDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

/**
 * Returns the Monday (00:00 local) of the Monday–Sunday week containing `date`.
 */
export function getMondayOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

export function formatMonthYear(year: number, monthIndex0to11: number): string {
  return `${year}-${pad2(monthIndex0to11 + 1)}`;
}

export function parseMonthYear(monthYear: string): {
  year: number;
  monthIndex: number;
} | null {
  const m = monthYear.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return null;
  return { year, monthIndex };
}

export function getMonthYearDisplay(monthYear: string): string {
  const parsed = parseMonthYear(monthYear);
  if (!parsed) return monthYear;
  return `${FULL_MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

/**
 * Computes all full 7-day Monday–Sunday calendar weeks assigned to `(year, monthIndex)`
 * using the ISO-8601 majority-of-days (Thursday) rule so weeks are never split across months.
 * Sunday-only drop rule: each week remains locked Monday–Saturday (`todayIso < endIso`)
 * and unlocks automatically on Sunday (`endDate`, the final day of that week).
 */
export function getCalendarWeeksForMonth(
  year: number,
  monthIndex: number,
  today: Date = new Date()
): CalendarWeek[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);
  const todayIso = toIsoLocalDate(today);
  const currentMondayIso = toIsoLocalDate(getMondayOfWeek(today));

  let cursorMonday = getMondayOfWeek(firstOfMonth);
  const endLimit = addDays(lastOfMonth, 7);
  const weeks: CalendarWeek[] = [];

  while (cursorMonday <= endLimit) {
    const thursday = addDays(cursorMonday, 3);
    if (thursday.getFullYear() === year && thursday.getMonth() === monthIndex) {
      const sunday = addDays(cursorMonday, 6);
      const weekNumber = weeks.length + 1;
      const startIso = toIsoLocalDate(cursorMonday);
      const endIso = toIsoLocalDate(sunday);
      const sundayShort = `${SHORT_MONTHS[sunday.getMonth()]} ${sunday.getDate()}`;
      const dropLabel = `Week ${weekNumber} • ${sundayShort}`;
      const shortRange = `${SHORT_MONTHS[cursorMonday.getMonth()]} ${cursorMonday.getDate()} – ${sundayShort}`;
      const fullRange = `Mon, ${SHORT_MONTHS[cursorMonday.getMonth()]} ${cursorMonday.getDate()} – Sun, ${sundayShort}`;
      const unlocksOnLabel = `Sun, ${sundayShort}, ${sunday.getFullYear()}`;

      weeks.push({
        weekNumber,
        monthYear: formatMonthYear(year, monthIndex),
        startDate: startIso,
        endDate: endIso,
        sundayShort,
        dropLabel,
        shortRange,
        fullRange,
        periodLabel: `Week ${weekNumber} • ${fullRange}, ${thursday.getFullYear()}`,
        tabLabel: dropLabel,
        isCurrent: startIso === currentMondayIso,
        isLocked: todayIso < endIso,
        unlocksOnLabel,
        unlockNote: `Wait until Sunday, ${sundayShort} so your full Week ${weekNumber} stats are complete`,
      });
    }
    cursorMonday = addDays(cursorMonday, 7);
  }

  return weeks;
}

export function getCurrentCalendarWeek(today: Date = new Date()): CalendarWeek {
  const monday = getMondayOfWeek(today);
  const thursday = addDays(monday, 3);
  const weeks = getCalendarWeeksForMonth(
    thursday.getFullYear(),
    thursday.getMonth(),
    today
  );
  const mondayIso = toIsoLocalDate(monday);
  return weeks.find((w) => w.startDate === mondayIso) || weeks[0];
}

export function getPreviousCalendarWeek(today: Date = new Date()): CalendarWeek {
  const prevDate = addDays(getMondayOfWeek(today), -4); // Thursday of previous week
  const weeks = getCalendarWeeksForMonth(
    prevDate.getFullYear(),
    prevDate.getMonth(),
    today
  );
  const prevMondayIso = toIsoLocalDate(getMondayOfWeek(prevDate));
  return weeks.find((w) => w.startDate === prevMondayIso) || weeks[weeks.length - 1];
}

export function getDefaultUploadWeek(today: Date = new Date()): CalendarWeek {
  const current = getCurrentCalendarWeek(today);
  return current.isLocked ? getPreviousCalendarWeek(today) : current;
}

export function getDropCountdownLabel(
  week: CalendarWeek,
  now: Date = new Date()
): string {
  const [y, m, d] = week.endDate.split("-").map(Number);
  if (!y || !m || !d) return "Opens Sunday";
  const unlockAt = new Date(y, m - 1, d, 0, 0, 0, 0);
  const diffMs = unlockAt.getTime() - now.getTime();
  if (diffMs <= 0) return "Open today";

  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) {
    return `Opens in ${days}d ${hours}h`;
  }
  const mins = Math.max(1, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));
  return `Opens in ${hours}h ${mins}m`;
}

export function getRecentMonthYears(
  count = 12,
  today: Date = new Date()
): string[] {
  const currentWeek = getCurrentCalendarWeek(today);
  const parsed = parseMonthYear(currentWeek.monthYear) || {
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
  };

  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(parsed.year, parsed.monthIndex - i, 1);
    result.push(formatMonthYear(d.getFullYear(), d.getMonth()));
  }
  return result;
}

function normDash(s: string): string {
  return s.toLowerCase().replace(/[–—-]/g, "-").replace(/\s+/g, " ").trim();
}

export function recapMatchesCalendarWeek(
  recap: { timeframe: string; monthYear: string; periodLabel: string },
  week: CalendarWeek
): boolean {
  if (recap.timeframe !== "weekly") return false;
  const label = normDash(recap.periodLabel);
  const shortNorm = normDash(week.shortRange);
  if (label.includes(shortNorm)) return true;
  if (label.includes(week.sundayShort.toLowerCase())) return true;
  if (
    recap.monthYear === week.monthYear &&
    new RegExp(`\\bweek\\s*${week.weekNumber}\\b`, "i").test(label)
  ) {
    return true;
  }
  return false;
}

export function formatCompactPeriodLabel(recap: {
  timeframe: string;
  monthYear: string;
  periodLabel: string;
}): string {
  if (recap.timeframe === "weekly") {
    const parsed = parseMonthYear(recap.monthYear);
    if (parsed) {
      const weeks = getCalendarWeeksForMonth(parsed.year, parsed.monthIndex);
      const matched = weeks.find((w) => recapMatchesCalendarWeek(recap, w));
      if (matched) return matched.dropLabel;
    }
  }
  return recap.periodLabel;
}

/**
 * Checks whether a weekly recap's target calendar week (or future month) is still locked
 * until its Sunday drop date (final day of the Monday–Sunday week).
 */
export function checkWeekUnlockStatus(
  timeframe: "weekly" | "monthly",
  periodLabel: string,
  monthYear: string,
  today: Date = new Date()
): {
  locked: boolean;
  unlocksOnLabel?: string;
  weekLabel?: string;
  unlockNote?: string;
} {
  if (timeframe !== "weekly") {
    return { locked: false };
  }

  const parsed = parseMonthYear(monthYear);
  if (!parsed) return { locked: false };

  const weeks = getCalendarWeeksForMonth(parsed.year, parsed.monthIndex, today);
  const matched = weeks.find((w) =>
    recapMatchesCalendarWeek({ timeframe, monthYear, periodLabel }, w)
  );

  if (matched) {
    return {
      locked: matched.isLocked,
      unlocksOnLabel: matched.unlocksOnLabel,
      weekLabel: matched.dropLabel,
      unlockNote: matched.unlockNote,
    };
  }

  // If month itself is entirely in the future and no past week matched
  const currentWeek = getCurrentCalendarWeek(today);
  if (monthYear > currentWeek.monthYear && weeks[0]) {
    return {
      locked: true,
      unlocksOnLabel: weeks[0].unlocksOnLabel,
      weekLabel: getMonthYearDisplay(monthYear),
      unlockNote: weeks[0].unlockNote,
    };
  }

  return { locked: false };
}

export function formatWebhookTimeframeValue(
  timeframe: "weekly" | "monthly",
  periodLabel: string,
  monthYear?: string
): string {
  const cleanLabel = periodLabel?.trim();
  const base =
    timeframe === "monthly"
      ? `Monthly • ${cleanLabel || (monthYear ? getMonthYearDisplay(monthYear) : "This Month")}`
      : `Weekly • ${cleanLabel || "This Week"}`;
  return base.slice(0, 250);
}
