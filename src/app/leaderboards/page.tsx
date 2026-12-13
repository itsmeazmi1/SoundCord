"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Crown,
  Disc3,
  Flame,
  Headphones,
  LayoutGrid,
  Medal,
  Music2,
  Trophy,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  CountUpNumber,
  EqualizerIcon,
  MusicWatermark,
  SoundwaveDivider,
  SpinningVinylRing,
} from "@/components/MicroEffects";
import { MusicTwinWidget } from "@/components/MusicTwinWidget";
import { StyledDisplayName } from "@/components/StyledDisplayName";
import { WeekDropdownSelector } from "@/components/WeekDropdownSelector";
import {
  getCalendarWeeksForMonth,
  getCurrentCalendarWeek,
  parseMonthYear,
} from "@/lib/weeks";
import type {
  ListenerAvatar,
  MemberSummary,
  MusicTwinResult,
  ServerInsightsDTO,
} from "@/lib/types";

type LeaderboardTab = "overall" | "tracks" | "minutes" | "artist";

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  if (!y || !m) return ym;
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function AvatarCluster({ listeners }: { listeners: ListenerAvatar[] }) {
  if (!listeners || listeners.length === 0) return null;
  const visible = listeners.slice(0, 5);
  const extra = listeners.length - visible.length;

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((l) => (
        <Link
          key={l.id}
          href={`/profile/${l.discordId || l.id}`}
          title={`${l.displayName} (@${l.username})`}
          className="relative inline-block rounded-full ring-2 ring-[#111226] transition hover:z-10 hover:scale-110"
        >
          <img
            src={l.avatarUrl}
            alt={l.displayName}
            className="h-6 w-6 rounded-full object-cover"
          />
        </Link>
      ))}
      {extra > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#171936] text-[10px] font-bold text-[#A5B4FC] ring-2 ring-[#111226]">
          +{extra}
        </span>
      )}
    </div>
  );
}

export default function LeaderboardsPage() {
  const currentWeek = useMemo(() => getCurrentCalendarWeek(), []);
  const [timeframe, setTimeframe] = useState<"all" | "weekly" | "monthly">("weekly");
  const [monthYear, setMonthYear] = useState<string>(currentWeek.monthYear);
  const [weekNumber, setWeekNumber] = useState<string>(
    String(currentWeek.weekNumber)
  );
  const [activeTab, setActiveTab] = useState<LeaderboardTab>("overall");
  const [insights, setInsights] = useState<ServerInsightsDTO | null>(null);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [twin, setTwin] = useState<MusicTwinResult | null>(null);
  const [twinA, setTwinA] = useState<string>("");
  const [twinB, setTwinB] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [twinLoading, setTwinLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ timeframe, monthYear });
      if (timeframe === "weekly" && weekNumber !== "all") {
        params.set("weekNumber", weekNumber);
      }
      if (twinA) params.set("twinA", twinA);
      if (twinB) params.set("twinB", twinB);

      const res = await fetch(`/api/insights?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setInsights(data.insights);
      setMembers(data.members ?? []);
      setTwin(data.twin ?? null);
      if (!twinA && data.members?.[0]) setTwinA(data.members[0].id);
      if (!twinB && (data.members?.[1] || data.members?.[0])) {
        setTwinB((data.members[1] || data.members[0]).id);
      }
    } finally {
      setLoading(false);
    }
  }, [timeframe, monthYear, weekNumber, twinA, twinB]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateTwinPair = async (nextA: string, nextB: string) => {
    setTwinA(nextA);
    setTwinB(nextB);
    setTwinLoading(true);
    try {
      const res = await fetch(
        `/api/insights?timeframe=${timeframe}&monthYear=${monthYear}&twinA=${nextA}&twinB=${nextB}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setTwin(data.twin);
      }
    } finally {
      setTwinLoading(false);
    }
  };

  const maxArtistScore = insights?.topArtistsChart[0]?.score || 1;
  const maxTrackScore = insights?.topTracksChart[0]?.score || 1;
  const maxMemberMinutes = insights?.leaderboard[0]?.totalMinutes || 1;
  const totalPlatformCount =
    (insights?.platformSplit.tunesimo ?? 0) +
      (insights?.platformSplit.statsfm ?? 0) +
      (insights?.platformSplit.spotifyListeningStats ?? 0) || 1;

  const topListener = insights?.leaderboard[0] ?? null;
  const podiumEntries = useMemo(() => {
    const top3 = (insights?.leaderboard ?? []).slice(0, 3);
    if (top3.length === 3) return [top3[1], top3[0], top3[2]];
    return top3;
  }, [insights?.leaderboard]);

  const scopeLabel = useMemo(() => {
    if (timeframe === "all" && monthYear === "all") return "All Time Archive";
    if (timeframe === "weekly" && weekNumber !== "all") {
      const targetYm = monthYear === "all" ? currentWeek.monthYear : monthYear;
      const parsed = parseMonthYear(targetYm);
      if (parsed) {
        const weeks = getCalendarWeeksForMonth(parsed.year, parsed.monthIndex);
        const match = weeks.find((w) => String(w.weekNumber) === weekNumber);
        if (match) return `${match.dropLabel} • ${formatMonthLabel(targetYm)}`;
      }
      return `Week ${weekNumber} • ${formatMonthLabel(targetYm)}`;
    }
    if (monthYear !== "all") return `Full Month • ${formatMonthLabel(monthYear)}`;
    return timeframe === "monthly" ? "Monthly Recaps" : "Weekly Recaps";
  }, [timeframe, monthYear, weekNumber, currentWeek.monthYear]);

  const categoryTabs: {
    id: LeaderboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "overall", label: "Overall", icon: LayoutGrid },
    { id: "tracks", label: "Top Tracks", icon: Music2 },
    { id: "minutes", label: "Top Minutes", icon: Clock },
    { id: "artist", label: "Top Artist", icon: Crown },
  ];

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Header + Scope Filters + Category Sub-Tabs */}
        <section className="glass-card relative z-20 space-y-4 rounded-3xl p-4 sm:p-6 md:p-7">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <MusicWatermark variant="wave" className="absolute right-4 top-2 hidden h-20 w-40 sm:block" />
          </div>
          <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                <Trophy className="h-3.5 w-3.5 text-[#38BDF8]" />
                Server Wrapped &amp; Standings
              </div>
              <h1 className="font-headline text-2xl uppercase text-[#F8FAFC] sm:text-3xl md:text-4xl">
                Leaderboards &amp; Server Charts
              </h1>
              <p className="mt-1 text-xs text-[#CBD5E1] sm:text-sm">
                Showing <span className="font-semibold text-[#38BDF8]">{scopeLabel}</span> — live stats across Tunesimo, Spotify Listening Stats &amp; stats.fm.
              </p>
            </div>

            <div className="w-full sm:w-auto">
              <WeekDropdownSelector
                timeframe={timeframe}
                monthYear={monthYear}
                weekNumber={weekNumber}
                availableMonths={insights?.availableMonths ?? []}
                onChange={(next) => {
                  setTimeframe(next.timeframe);
                  setMonthYear(next.monthYear);
                  setWeekNumber(next.weekNumber);
                }}
              />
            </div>
          </div>

          {/* 4 Category Sub-Tabs */}
          <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto border-t border-violet-500/[0.14] pt-4 sm:flex-wrap sm:overflow-visible">
            {categoryTabs.map((tab, idx) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:px-4 ${
                    isActive
                      ? "btn-primary-gradient border-transparent"
                      : "border-violet-500/20 bg-[#090914]/70 text-[#CBD5E1] hover:border-violet-400/40 hover:text-white"
                  }`}
                >
                  <span
                    className={`font-telemetry text-[10px] ${
                      isActive ? "text-[#F8FAFC]/80" : "text-[#A5B4FC]/60"
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {loading && !insights ? (
          <div className="h-64 animate-pulse rounded-2xl bg-[#111226]/70" />
        ) : insights ? (
          <>
            {/* 1. OVERALL TAB */}
            {activeTab === "overall" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                  {/* KPI 1: Total Minutes Listened */}
                  <div className="group relative overflow-hidden rounded-2xl border border-violet-400/40 bg-gradient-to-br from-[#8B5CF6]/20 via-[#131433]/95 to-[#090b1d] p-6 shadow-[0_0_28px_rgba(139,92,246,0.2)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-violet-400/65 hover:shadow-[0_0_38px_rgba(139,92,246,0.36)]">
                    <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#8B5CF6]/25 blur-2xl" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#38BDF8]" />
                    <MusicWatermark variant="note" className="absolute -bottom-3 -right-2 h-20 w-20 text-violet-300/20" />
                    <div className="absolute right-5 top-5 rounded-xl border border-violet-400/40 bg-[#8B5CF6]/25 p-2.5 text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.5)]">
                      <Clock className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-violet-200/90">
                      Total Minutes Listened
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-[#38BDF8] drop-shadow-[0_0_12px_rgba(56,189,248,0.45)] sm:text-3xl">
                      <CountUpNumber value={insights.totalMinutes} suffix=" MIN" />
                    </p>
                    <p className="font-telemetry mt-1 text-xs text-[#CBD5E1]/80">
                      {Math.round(insights.totalMinutes / 60).toLocaleString()} HRS •{" "}
                      {insights.recapCount} RECAP{insights.recapCount === 1 ? "" : "S"}
                    </p>
                  </div>

                  {/* KPI 2: Total Tracks Played */}
                  <div className="group relative overflow-hidden rounded-2xl border border-sky-400/40 bg-gradient-to-br from-[#38BDF8]/20 via-[#0e1e3b]/95 to-[#081024] p-6 shadow-[0_0_28px_rgba(56,189,248,0.18)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-sky-400/65 hover:shadow-[0_0_38px_rgba(56,189,248,0.34)]">
                    <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#38BDF8]/25 blur-2xl" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#38BDF8] via-[#3B82F6] to-[#8B5CF6]" />
                    <MusicWatermark variant="wave" className="absolute -bottom-2 -right-2 h-16 w-28 text-sky-300/20" />
                    <div className="absolute right-5 top-5 rounded-xl border border-sky-400/40 bg-[#38BDF8]/20 p-2.5 text-[#7DD3FC] shadow-[0_0_16px_rgba(56,189,248,0.5)]">
                      <Headphones className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-200/90">
                      Total Tracks Played
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-[#7DD3FC] drop-shadow-[0_0_12px_rgba(56,189,248,0.45)] sm:text-3xl">
                      <CountUpNumber value={insights.totalStreams} suffix="x" />
                    </p>
                    <p className="mt-1 text-xs text-[#CBD5E1]/80">
                      Logged across Tunesimo &amp; stats.fm
                    </p>
                  </div>

                  {/* KPI 3: Active Members */}
                  <div className="group relative overflow-hidden rounded-2xl border border-pink-400/40 bg-gradient-to-br from-[#EC4899]/22 via-[#281230]/95 to-[#120a1f] p-6 shadow-[0_0_28px_rgba(236,72,153,0.18)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-pink-400/65 hover:shadow-[0_0_38px_rgba(236,72,153,0.34)]">
                    <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#EC4899]/25 blur-2xl" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#EC4899] via-[#F472B6] to-[#8B5CF6]" />
                    <MusicWatermark variant="note" className="absolute -bottom-3 -right-2 h-20 w-20 text-pink-300/20" />
                    <div className="absolute right-5 top-5 rounded-xl border border-pink-400/40 bg-pink-500/25 p-2.5 text-pink-200 shadow-[0_0_16px_rgba(236,72,153,0.5)]">
                      <Users className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-pink-200/90">
                      Active Members
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-pink-100 drop-shadow-[0_0_12px_rgba(236,72,153,0.45)] sm:text-3xl">
                      {insights.activeMembers}
                    </p>
                    <p className="mt-1 text-xs text-[#CBD5E1]/80">
                      Members with recaps in this period
                    </p>
                  </div>
                </div>

                {/* Compact 3-Column #1 Spotlight Summary with Neon Auras & Covers */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                  {/* #1 Listener */}
                  <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/18 via-[#191632]/95 to-[#0b0d20] p-6 shadow-[0_0_28px_rgba(251,191,36,0.16)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-amber-400/70 hover:shadow-[0_0_36px_rgba(251,191,36,0.3)]">
                    <div className="pointer-events-none absolute -left-8 -bottom-8 h-28 w-28 rounded-full bg-amber-400/15 blur-2xl" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-400 via-yellow-300 to-[#38BDF8]" />
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
                          #1 Listener
                        </span>
                        <Medal className="h-4 w-4 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
                      </div>
                      {topListener ? (
                        <div className="mt-4 flex items-center gap-3.5">
                          <div className="relative shrink-0">
                            <SpinningVinylRing
                              sizeClass="h-12 w-12"
                              className="absolute -right-2.5 top-0 opacity-85"
                            />
                            <img
                              src={topListener.member.avatarUrl}
                              alt={topListener.member.displayName}
                              className="relative z-10 h-12 w-12 rounded-full object-cover ring-2 ring-amber-400/85 shadow-[0_0_18px_rgba(251,191,36,0.45)]"
                            />
                          </div>
                          <div className="min-w-0">
                            <StyledDisplayName
                              as="p"
                              displayName={topListener.member.displayName}
                              nameFont={topListener.member.nameFont}
                              nameGradientStart={topListener.member.nameGradientStart}
                              nameGradientEnd={topListener.member.nameGradientEnd}
                              className="block truncate text-lg"
                            />
                            <p className="font-telemetry text-xs font-bold text-amber-200">
                              {topListener.totalMinutes.toLocaleString()} MIN
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-slate-500">No listeners yet</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("minutes")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200/90 transition hover:text-amber-300"
                    >
                      Open Top Minutes
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* #1 Server Track */}
                  <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-fuchsia-400/40 bg-gradient-to-br from-[#A855F7]/22 via-[#1d1236]/95 to-[#0c0d24] p-6 shadow-[0_0_28px_rgba(168,85,247,0.2)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-fuchsia-400/70 hover:shadow-[0_0_36px_rgba(168,85,247,0.36)]">
                    <div className="pointer-events-none absolute -left-8 -bottom-8 h-28 w-28 rounded-full bg-fuchsia-500/20 blur-2xl" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#38BDF8]" />
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-fuchsia-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-fuchsia-400 shadow-[0_0_8px_#e879f9]" />
                          #1 Server Track
                        </span>
                        {insights.topTrack ? (
                          <EqualizerIcon />
                        ) : (
                          <Music2 className="h-4 w-4 text-fuchsia-400" />
                        )}
                      </div>
                      {insights.topTrack ? (
                        <div className="mt-4 flex items-center gap-4">
                          {insights.topTrack.artworkUrl ? (
                            <div className="relative shrink-0">
                              <SpinningVinylRing
                                sizeClass="h-12 w-12"
                                className="absolute -right-3 top-0 opacity-85"
                              />
                              <div className="cd-sleeve relative z-10 h-12 w-12 shadow-[0_0_18px_rgba(168,85,247,0.45)] ring-1 ring-fuchsia-400/45">
                                <img
                                  src={insights.topTrack.artworkUrl}
                                  alt={insights.topTrack.title}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/20 shadow-[0_0_16px_rgba(168,85,247,0.35)]">
                              <Music2 className="h-5 w-5 text-fuchsia-200" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-lg font-black text-[#F8FAFC]">
                              {insights.topTrack.title}
                            </p>
                            <p className="truncate text-xs text-[#CBD5E1]">
                              {insights.topTrack.artist} •{" "}
                              <span className="font-telemetry font-bold text-fuchsia-300">
                                {insights.topTrack.score.toLocaleString()} plays
                              </span>
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-slate-500">
                          No track play-count data yet
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("tracks")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-fuchsia-200/90 transition hover:text-fuchsia-300"
                    >
                      Open Top Tracks
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* #1 Server Artist (with Artist Cover!) */}
                  <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#38BDF8]/45 bg-gradient-to-br from-[#3B82F6]/22 via-[#0e1f3d]/95 to-[#090e24] p-6 shadow-[0_0_28px_rgba(56,189,248,0.2)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-[#38BDF8]/75 hover:shadow-[0_0_36px_rgba(56,189,248,0.38)]">
                    <div className="pointer-events-none absolute -left-8 -bottom-8 h-28 w-28 rounded-full bg-[#38BDF8]/20 blur-2xl" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#38BDF8] via-[#3B82F6] to-[#8B5CF6]" />
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#7DD3FC]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
                          #1 Server Artist
                        </span>
                        <Crown className="h-4 w-4 text-[#38BDF8] drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]" />
                      </div>
                      {insights.topArtist ? (
                        <div className="mt-4 flex items-center gap-4">
                          <div className="relative shrink-0">
                            <SpinningVinylRing
                              sizeClass="h-12 w-12"
                              className="absolute -right-2.5 top-0 opacity-85"
                            />
                            {insights.topArtist.imageUrl ? (
                              <img
                                src={insights.topArtist.imageUrl}
                                alt={insights.topArtist.name}
                                className="relative z-10 h-12 w-12 rounded-full object-cover ring-2 ring-[#38BDF8]/80 shadow-[0_0_18px_rgba(56,189,248,0.5)]"
                              />
                            ) : (
                              <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/45 bg-sky-500/20 shadow-[0_0_16px_rgba(56,189,248,0.4)]">
                                <Disc3 className="h-5 w-5 text-[#7DD3FC]" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-lg font-black text-[#F8FAFC]">
                              {insights.topArtist.name}
                            </p>
                            <p className="font-telemetry text-xs font-bold text-[#7DD3FC]">
                              {insights.topArtist.score} PTS • {insights.topArtist.mentions}{" "}
                              member{insights.topArtist.mentions === 1 ? "" : "s"}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-slate-500">No artist data yet</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("artist")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-sky-200/90 transition hover:text-[#38BDF8]"
                    >
                      Open Top Artist
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dominant Genres & Platform Split */}
                <section className="relative overflow-hidden rounded-2xl border border-violet-400/30 bg-gradient-to-br from-[#161736]/95 via-[#101126]/95 to-[#0b1329]/95 p-6 shadow-[0_0_32px_rgba(139,92,246,0.16)] backdrop-blur-md">
                  <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#8B5CF6]/15 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-12 left-1/3 h-36 w-36 rounded-full bg-[#38BDF8]/12 blur-3xl" />
                  <MusicWatermark variant="wave" className="absolute right-6 top-3 h-16 w-36 text-violet-300/15" />

                  <div className="relative mb-5 flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/20 shadow-[0_0_14px_rgba(139,92,246,0.4)]">
                      <Flame className="h-4 w-4 text-pink-300" />
                    </span>
                    <h2 className="font-headline text-lg uppercase text-[#F8FAFC]">
                      Dominant Genres &amp; Platform Split
                    </h2>
                  </div>

                  <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="space-y-3">
                      {insights.dominantGenres.length === 0 ? (
                        <p className="text-sm text-slate-500">No genre breakdown yet.</p>
                      ) : (
                        insights.dominantGenres.map((g, gIdx) => {
                          const genrePalettes = [
                            {
                              bar: "linear-gradient(90deg, #8B5CF6 0%, #38BDF8 100%)",
                              glow: "0 0 12px rgba(139, 92, 246, 0.55)",
                              text: "text-[#7DD3FC]",
                            },
                            {
                              bar: "linear-gradient(90deg, #EC4899 0%, #A855F7 100%)",
                              glow: "0 0 12px rgba(236, 72, 153, 0.55)",
                              text: "text-pink-300",
                            },
                            {
                              bar: "linear-gradient(90deg, #38BDF8 0%, #3B82F6 100%)",
                              glow: "0 0 12px rgba(56, 189, 248, 0.5)",
                              text: "text-sky-300",
                            },
                            {
                              bar: "linear-gradient(90deg, #1DB954 0%, #38BDF8 100%)",
                              glow: "0 0 12px rgba(29, 185, 84, 0.5)",
                              text: "text-[#4ADE80]",
                            },
                            {
                              bar: "linear-gradient(90deg, #F59E0B 0%, #EC4899 100%)",
                              glow: "0 0 12px rgba(245, 158, 11, 0.5)",
                              text: "text-amber-300",
                            },
                            {
                              bar: "linear-gradient(90deg, #A855F7 0%, #6366F1 100%)",
                              glow: "0 0 12px rgba(168, 85, 247, 0.5)",
                              text: "text-violet-300",
                            },
                          ];
                          const palette = genrePalettes[gIdx % genrePalettes.length];
                          return (
                            <div key={g.name} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-[#F8FAFC]">{g.name}</span>
                                <span className={`font-telemetry font-bold ${palette.text}`}>
                                  {g.percentage}%
                                </span>
                              </div>
                              <div className="h-2.5 overflow-hidden rounded-full border border-white/[0.06] bg-[#080917]/90">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${Math.max(10, g.percentage * 2.2)}%`,
                                    background: palette.bar,
                                    boxShadow: palette.glow,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="flex flex-col justify-center rounded-2xl border border-violet-400/25 bg-gradient-to-br from-[#0b0d22]/90 to-[#080a19]/95 p-5 shadow-inner">
                      <p className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-[#A5B4FC]">
                        Platform Share ({totalPlatformCount === 0 ? 0 : (insights.platformSplit.statsfm + insights.platformSplit.tunesimo + (insights.platformSplit.spotifyListeningStats ?? 0))} Recaps)
                      </p>
                      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[#7DD3FC] shadow-[0_0_12px_rgba(56,189,248,0.22)]">
                          <span className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
                          stats.fm ({insights.platformSplit.statsfm})
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/40 bg-pink-500/20 px-2.5 py-1 text-pink-200 shadow-[0_0_12px_rgba(236,72,153,0.28)]">
                          <span className="h-2 w-2 rounded-full bg-[#EC4899] shadow-[0_0_8px_#EC4899]" />
                          Tunesimo ({insights.platformSplit.tunesimo})
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1DB954]/45 bg-[#1DB954]/20 px-2.5 py-1 text-[#4ADE80] shadow-[0_0_12px_rgba(29,185,84,0.28)]">
                          <span className="h-2 w-2 rounded-full bg-[#1ED760] shadow-[0_0_8px_#1ED760]" />
                          Spotify Stats ({insights.platformSplit.spotifyListeningStats})
                        </span>
                      </div>
                      <div className="flex h-4 overflow-hidden rounded-full border border-white/10 bg-[#060714] p-0.5">
                        {insights.platformSplit.statsfm > 0 && (
                          <div
                            className="rounded-l-full bg-gradient-to-r from-[#38BDF8] to-[#3B82F6] transition-all shadow-[0_0_14px_rgba(56,189,248,0.65)]"
                            style={{
                              width: `${Math.round(
                                (insights.platformSplit.statsfm / totalPlatformCount) * 100
                              )}%`,
                            }}
                          />
                        )}
                        {insights.platformSplit.tunesimo > 0 && (
                          <div
                            className="bg-gradient-to-r from-[#EC4899] to-[#F43F5E] transition-all shadow-[0_0_14px_rgba(236,72,153,0.65)]"
                            style={{
                              width: `${Math.round(
                                (insights.platformSplit.tunesimo / totalPlatformCount) * 100
                              )}%`,
                            }}
                          />
                        )}
                        {(insights.platformSplit.spotifyListeningStats ?? 0) > 0 && (
                          <div
                            className="rounded-r-full bg-gradient-to-r from-[#1DB954] to-[#1ED760] transition-all shadow-[0_0_14px_rgba(29,185,84,0.65)]"
                            style={{
                              width: `${Math.round(
                                ((insights.platformSplit.spotifyListeningStats ?? 0) /
                                  totalPlatformCount) *
                                  100
                              )}%`,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* 2. TOP TRACKS TAB (Fuchsia/Magenta Neon Chart + Top-3 Vinyl Spotlight) */}
            {activeTab === "tracks" && (
              <section className="relative overflow-hidden rounded-3xl border border-fuchsia-400/35 bg-gradient-to-br from-[#A855F7]/15 via-[#13122b]/95 to-[#0b0a1c] p-4 shadow-[0_0_34px_rgba(168,85,247,0.18)] backdrop-blur-md sm:p-6">
                <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#EC4899]/18 blur-3xl" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#38BDF8]" />
                <MusicWatermark variant="wave" className="absolute right-6 top-3 hidden h-16 w-36 text-fuchsia-300/15 sm:block" />

                <div className="relative mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/20 shadow-[0_0_16px_rgba(236,72,153,0.45)]">
                      <EqualizerIcon />
                    </span>
                    <div>
                      <h2 className="font-headline text-base uppercase text-[#F8FAFC] sm:text-lg">
                        Server Top Tracks (Combined Plays)
                      </h2>
                      <p className="text-[11px] text-fuchsia-200/75">
                        Most played songs across the community
                      </p>
                    </div>
                  </div>
                  <span className="font-telemetry rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-3 py-1 text-xs font-bold text-fuchsia-200 shadow-[0_0_12px_rgba(236,72,153,0.22)]">
                    SUMMED ACROSS {insights.recapCount} RECAP
                    {insights.recapCount === 1 ? "" : "S"}
                  </span>
                </div>

                {insights.topTracksChart.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No track play-count data recorded in this period yet. Spotify Listening Stats cards omit per-track play counts.
                  </p>
                ) : (
                  <div className="relative space-y-6">
                    {/* Top 3 Hot Tracks Spotlight */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                      {(() => {
                        const top3 = insights.topTracksChart.slice(0, 3);
                        const ordered =
                          top3.length === 3
                            ? [
                                { track: top3[1], rank: 2 },
                                { track: top3[0], rank: 1 },
                                { track: top3[2], rank: 3 },
                              ]
                            : top3.map((track, idx) => ({ track, rank: idx + 1 }));
                        return ordered.map(({ track, rank }) => {
                          const isFirst = rank === 1;
                          const isSecond = rank === 2;
                          return (
                            <div
                              key={`spot-${track.title}-${rank}`}
                              className={`relative flex flex-col items-center overflow-hidden rounded-2xl border p-4 text-center backdrop-blur-md transition duration-300 hover:-translate-y-1 sm:p-5 ${
                                isFirst
                                  ? "order-first border-fuchsia-400/60 bg-gradient-to-b from-[#EC4899]/24 via-[#1c1136]/95 to-[#100d24] shadow-[0_0_32px_rgba(236,72,153,0.28)] md:order-2 md:py-6"
                                  : isSecond
                                    ? "border-violet-400/35 bg-gradient-to-b from-[#8B5CF6]/18 via-[#141330]/95 to-[#0b0d20] shadow-[0_0_20px_rgba(139,92,246,0.18)] md:order-1"
                                    : "border-sky-400/35 bg-gradient-to-b from-[#38BDF8]/16 via-[#0e1b36]/95 to-[#090d20] shadow-[0_0_20px_rgba(56,189,248,0.16)] md:order-3"
                              }`}
                            >
                              <div
                                className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                                style={{
                                  background: isFirst
                                    ? "linear-gradient(90deg, #EC4899, #F472B6, #A855F7)"
                                    : isSecond
                                      ? "linear-gradient(90deg, #A78BFA, #8B5CF6)"
                                      : "linear-gradient(90deg, #38BDF8, #3B82F6)",
                                }}
                              />
                              <span
                                className={`font-headline mb-3 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] uppercase ${
                                  isFirst
                                    ? "bg-gradient-to-r from-[#EC4899] to-[#A855F7] text-white shadow-[0_0_14px_rgba(236,72,153,0.6)]"
                                    : isSecond
                                      ? "bg-violet-400/25 text-violet-200 ring-1 ring-violet-400/50"
                                      : "bg-sky-400/20 text-[#7DD3FC] ring-1 ring-sky-400/50"
                                }`}
                              >
                                <Music2 className="h-3 w-3" />#{rank}
                              </span>

                              <div className="relative mb-3 flex items-center justify-center">
                                {isFirst && (
                                  <SpinningVinylRing
                                    sizeClass="h-24 w-24"
                                    className="absolute -right-4 opacity-90"
                                  />
                                )}
                                {track.artworkUrl ? (
                                  <div
                                    className={`cd-sleeve relative z-10 overflow-hidden ${
                                      isFirst
                                        ? "h-20 w-20 ring-2 ring-fuchsia-400/70 shadow-[0_0_24px_rgba(236,72,153,0.48)]"
                                        : "h-16 w-16 ring-1 ring-white/20"
                                    }`}
                                  >
                                    <img
                                      src={track.artworkUrl}
                                      alt={track.title}
                                      className="h-full w-full object-cover"
                                    />
                                  </div>
                                ) : (
                                  <div className="cd-sleeve relative z-10 flex h-16 w-16 items-center justify-center bg-gradient-to-br from-fuchsia-500/25 to-[#090914]">
                                    <Disc3 className="h-6 w-6 text-fuchsia-300" />
                                  </div>
                                )}
                              </div>

                              <p className="line-clamp-2 break-words text-sm font-black leading-snug text-[#F8FAFC]">
                                {track.title}
                              </p>
                              <p className="mt-0.5 w-full truncate text-xs text-[#CBD5E1]">
                                {track.artist}
                              </p>
                              <span
                                className={`font-telemetry mt-2.5 rounded-full border px-3 py-0.5 text-xs font-black ${
                                  isFirst
                                    ? "border-fuchsia-400/50 bg-fuchsia-500/20 text-pink-200 shadow-[0_0_12px_rgba(236,72,153,0.35)]"
                                    : isSecond
                                      ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                                      : "border-sky-400/40 bg-sky-500/15 text-[#7DD3FC]"
                                }`}
                              >
                                {track.score.toLocaleString()} PLAYS
                              </span>
                              <div className="mt-2.5">
                                <AvatarCluster listeners={track.listeners} />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>

                    {/* Full Ranked Tracks List */}
                    <div className="space-y-3">
                      {insights.topTracksChart.map((track, idx) => {
                        const pct = Math.max(
                          10,
                          Math.round((track.score / maxTrackScore) * 100)
                        );
                        const barStyle =
                          idx === 0
                            ? {
                                bg: "linear-gradient(90deg, #EC4899 0%, #A855F7 65%, #38BDF8 100%)",
                                glow: "0 0 12px rgba(236, 72, 153, 0.55)",
                              }
                            : idx === 1
                              ? {
                                  bg: "linear-gradient(90deg, #8B5CF6 0%, #38BDF8 100%)",
                                  glow: "0 0 10px rgba(139, 92, 246, 0.45)",
                                }
                              : idx === 2
                                ? {
                                    bg: "linear-gradient(90deg, #38BDF8 0%, #1DB954 100%)",
                                    glow: "0 0 10px rgba(56, 189, 248, 0.45)",
                                  }
                                : {
                                    bg: "linear-gradient(90deg, #6366F1 0%, #3B82F6 100%)",
                                    glow: "none",
                                  };
                        return (
                          <div
                            key={`${track.title}-${track.artist}-${idx}`}
                            className={`group rounded-2xl border p-3.5 transition sm:p-4 ${
                              idx === 0
                                ? "border-fuchsia-400/50 bg-gradient-to-r from-[#EC4899]/18 via-[#191130] to-[#3B82F6]/10 shadow-[0_0_20px_rgba(236,72,153,0.16)]"
                                : "border-violet-500/[0.16] bg-[#090b1a]/75 hover:border-fuchsia-400/35"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2.5 sm:gap-4">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-4">
                                <span
                                  className={`font-telemetry flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                    idx === 0
                                      ? "bg-gradient-to-br from-[#EC4899] to-[#A855F7] text-white shadow-[0_0_12px_rgba(236,72,153,0.5)]"
                                      : idx === 1
                                        ? "bg-violet-400/25 text-violet-200 ring-1 ring-violet-400/45"
                                        : idx === 2
                                          ? "bg-sky-400/20 text-[#7DD3FC] ring-1 ring-sky-400/45"
                                          : "bg-[#171936] text-[#A5B4FC]"
                                  }`}
                                >
                                  #{idx + 1}
                                </span>

                                <div className="relative shrink-0">
                                  {idx === 0 && (
                                    <SpinningVinylRing
                                      sizeClass="h-12 w-12"
                                      className="absolute -right-3 top-0 opacity-85"
                                    />
                                  )}
                                  {track.artworkUrl ? (
                                    <div className="cd-sleeve relative z-10 h-12 w-12">
                                      <img
                                        src={track.artworkUrl}
                                        alt={track.title}
                                        className="h-full w-full object-cover"
                                      />
                                    </div>
                                  ) : (
                                    <div className="cd-sleeve relative z-10 flex h-12 w-12 items-center justify-center bg-gradient-to-br from-fuchsia-500/25 via-[#3B82F6]/25 to-[#090914]">
                                      <Disc3 className="h-5 w-5 text-fuchsia-300" />
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <p className="line-clamp-2 break-words text-sm font-extrabold leading-snug text-[#F8FAFC]">
                                    {track.title}
                                  </p>
                                  <p className="truncate text-xs text-[#CBD5E1]">
                                    {track.artist}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
                                <div className="hidden sm:block">
                                  <AvatarCluster listeners={track.listeners} />
                                </div>
                                <div className="text-right">
                                  <span
                                    className={`font-telemetry block text-xs font-black sm:text-sm ${
                                      idx === 0 ? "text-pink-300" : "text-[#38BDF8]"
                                    }`}
                                  >
                                    {track.score.toLocaleString()} PLAYS
                                  </span>
                                  <span className="font-telemetry block text-[10px] text-[#A5B4FC]/80 sm:text-[11px]">
                                    {track.mentions} recap{track.mentions === 1 ? "" : "s"}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="mt-3 h-2 overflow-hidden rounded-full border border-white/[0.05] bg-[#070815]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  background: barStyle.bg,
                                  boxShadow: barStyle.glow,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 3. TOP MINUTES TAB (Championship Gold/Amber + Violet/Cyan Podium & Progress Bars) */}
            {activeTab === "minutes" && (
              <section className="space-y-6">
                {podiumEntries.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:items-end md:gap-6">
                    {podiumEntries.map((entry) => {
                      const isFirst = entry.rank === 1;
                      const isSecond = entry.rank === 2;
                      return (
                        <Link
                          key={entry.member.id}
                          href={`/profile/${entry.member.discordId || entry.member.id}`}
                          className={`group relative flex min-w-0 flex-col items-center overflow-hidden rounded-3xl border p-4 text-center backdrop-blur-md transition duration-300 hover:-translate-y-1 sm:p-6 ${
                            isFirst
                              ? "order-first col-span-2 border-amber-400/65 bg-gradient-to-b from-amber-500/22 via-[#191536]/95 to-[#0f1028] shadow-[0_0_36px_rgba(251,191,36,0.25)] md:order-2 md:col-span-1 md:py-8"
                              : isSecond
                                ? "border-violet-400/40 bg-gradient-to-b from-[#8B5CF6]/20 via-[#13142e]/95 to-[#0b0c1f] shadow-[0_0_24px_rgba(139,92,246,0.18)] md:order-1"
                                : "border-[#38BDF8]/40 bg-gradient-to-b from-[#38BDF8]/18 via-[#0e1c36]/95 to-[#080f22] shadow-[0_0_24px_rgba(56,189,248,0.18)] md:order-3"
                          }`}
                        >
                          <div
                            className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
                            style={{
                              background: isFirst
                                ? "linear-gradient(90deg, #F59E0B, #FDE68A, #EC4899)"
                                : isSecond
                                  ? "linear-gradient(90deg, #A78BFA, #8B5CF6)"
                                  : "linear-gradient(90deg, #38BDF8, #3B82F6)",
                            }}
                          />
                          {isFirst && (
                            <MusicWatermark
                              variant="note"
                              className="absolute right-2 top-2 h-20 w-20 text-amber-300/20"
                            />
                          )}
                          <span
                            className={`font-headline mb-3 inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-xs uppercase sm:mb-4 ${
                              isFirst
                                ? "bg-gradient-to-r from-amber-400 to-yellow-300 text-[#090914] shadow-[0_0_16px_rgba(251,191,36,0.6)]"
                                : isSecond
                                  ? "bg-violet-400/30 text-violet-100 ring-1 ring-violet-400/60"
                                  : "bg-sky-400/25 text-[#7DD3FC] ring-1 ring-sky-400/60"
                            }`}
                          >
                            <Crown className="h-3 w-3" />#{entry.rank}
                          </span>

                          <div className="relative flex items-center justify-center">
                            {isFirst && (
                              <SpinningVinylRing
                                sizeClass="h-24 w-24 sm:h-28 sm:w-28"
                                className="absolute opacity-90"
                              />
                            )}
                            <img
                              src={entry.member.avatarUrl}
                              alt={entry.member.displayName}
                              className={`relative z-10 rounded-full object-cover ring-4 ${
                                isFirst
                                  ? "h-16 w-16 ring-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.5)] sm:h-20 sm:w-20"
                                  : isSecond
                                    ? "h-12 w-12 ring-violet-400/60 shadow-[0_0_14px_rgba(139,92,246,0.4)] sm:h-16 sm:w-16"
                                    : "h-12 w-12 ring-[#38BDF8]/60 shadow-[0_0_14px_rgba(56,189,248,0.4)] sm:h-16 sm:w-16"
                              }`}
                            />
                          </div>

                          <div className="mt-3 flex w-full justify-center sm:mt-4">
                            <StyledDisplayName
                              as="p"
                              displayName={entry.member.displayName}
                              nameFont={entry.member.nameFont}
                              nameGradientStart={entry.member.nameGradientStart}
                              nameGradientEnd={entry.member.nameGradientEnd}
                              className="truncate text-sm sm:text-base"
                            />
                          </div>
                          <p className="w-full truncate text-[11px] text-[#A5B4FC] sm:text-xs">
                            @{entry.member.username}
                          </p>

                          <p
                            className={`font-telemetry mt-2 text-base font-black sm:mt-3 sm:text-xl ${
                              isFirst
                                ? "text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]"
                                : isSecond
                                  ? "text-violet-200"
                                  : "text-[#7DD3FC]"
                            }`}
                          >
                            {entry.totalMinutes.toLocaleString()} MIN
                          </p>

                          <div className="mt-2.5 flex flex-wrap justify-center gap-1 sm:mt-3 sm:gap-1.5">
                            <span className="font-telemetry rounded-full border border-white/15 bg-[#090914]/75 px-2 py-0.5 text-[10px] text-[#CBD5E1] sm:px-2.5 sm:text-[11px]">
                              {entry.uniqueArtistsCount} artists
                            </span>
                            {entry.totalStreams > 0 && (
                              <span className="font-telemetry rounded-full border border-white/15 bg-[#090914]/75 px-2 py-0.5 text-[10px] text-[#CBD5E1] sm:px-2.5 sm:text-[11px]">
                                {entry.totalStreams.toLocaleString()} tracks
                              </span>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                <div className="relative overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-500/10 via-[#12132b]/95 to-[#0b0d20] p-4 shadow-[0_0_30px_rgba(251,191,36,0.12)] backdrop-blur-md sm:p-6">
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-400 via-[#8B5CF6] to-[#38BDF8]" />
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/20 shadow-[0_0_14px_rgba(251,191,36,0.4)]">
                        <Medal className="h-4 w-4 text-amber-300" />
                      </span>
                      <h2 className="font-headline text-base uppercase text-[#F8FAFC] sm:text-lg">
                        Full Minutes Standings
                      </h2>
                    </div>
                    <span className="font-telemetry rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold text-amber-200 sm:text-xs">
                      RANKED BY MINUTES
                    </span>
                  </div>

                  {insights.leaderboard.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      No listening minutes logged in this period yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {insights.leaderboard.map((entry) => {
                        const pct = Math.max(
                          8,
                          Math.round((entry.totalMinutes / maxMemberMinutes) * 100)
                        );
                        const barStyle =
                          entry.rank === 1
                            ? {
                                bg: "linear-gradient(90deg, #F59E0B 0%, #FDE68A 55%, #EC4899 100%)",
                                glow: "0 0 12px rgba(251, 191, 36, 0.55)",
                              }
                            : entry.rank === 2
                              ? {
                                  bg: "linear-gradient(90deg, #8B5CF6 0%, #A78BFA 100%)",
                                  glow: "0 0 10px rgba(139, 92, 246, 0.45)",
                                }
                              : entry.rank === 3
                                ? {
                                    bg: "linear-gradient(90deg, #38BDF8 0%, #3B82F6 100%)",
                                    glow: "0 0 10px rgba(56, 189, 248, 0.45)",
                                  }
                                : {
                                    bg: "linear-gradient(90deg, #6366F1 0%, #38BDF8 100%)",
                                    glow: "none",
                                  };
                        return (
                          <Link
                            key={entry.member.id}
                            href={`/profile/${entry.member.discordId || entry.member.id}`}
                            className={`block rounded-2xl border p-3.5 transition hover:border-amber-400/45 hover:bg-[#171936]/80 sm:p-4 ${
                              entry.rank === 1
                                ? "border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-[#181533] to-violet-500/10 shadow-[0_0_20px_rgba(251,191,36,0.14)]"
                                : "border-violet-500/[0.16] bg-[#090b1a]/75"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2.5 sm:gap-4">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                                <span
                                  className={`font-headline flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs sm:h-9 sm:w-9 sm:text-sm ${
                                    entry.rank === 1
                                      ? "bg-gradient-to-br from-amber-400 to-yellow-300 text-[#090914] shadow-[0_0_14px_rgba(251,191,36,0.5)]"
                                      : entry.rank === 2
                                        ? "bg-violet-400/25 text-violet-200 ring-1 ring-violet-400/50"
                                        : entry.rank === 3
                                          ? "bg-sky-400/20 text-[#7DD3FC] ring-1 ring-sky-400/50"
                                          : "bg-[#171936] text-[#A5B4FC]"
                                  }`}
                                >
                                  #{entry.rank}
                                </span>
                                <img
                                  src={entry.member.avatarUrl}
                                  alt={entry.member.displayName}
                                  className={`h-9 w-9 shrink-0 rounded-full object-cover sm:h-10 sm:w-10 ${
                                    entry.rank === 1
                                      ? "ring-2 ring-amber-400/80"
                                      : "ring-1 ring-violet-400/35"
                                  }`}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <StyledDisplayName
                                      displayName={entry.member.displayName}
                                      nameFont={entry.member.nameFont}
                                      nameGradientStart={entry.member.nameGradientStart}
                                      nameGradientEnd={entry.member.nameGradientEnd}
                                      className="truncate text-sm"
                                    />
                                    <span className="hidden truncate text-xs text-[#A5B4FC] sm:inline">
                                      @{entry.member.username}
                                    </span>
                                  </div>
                                  <p className="truncate text-[11px] text-[#CBD5E1]/80 sm:text-xs">
                                    Top:{" "}
                                    <span className="text-[#F8FAFC]">{entry.topArtist}</span>{" "}
                                    • {entry.topGenre}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-3 text-right">
                                <div className="hidden gap-1.5 sm:flex">
                                  <span className="font-telemetry rounded-lg border border-violet-500/20 bg-[#090914] px-2.5 py-1 text-[11px] text-[#CBD5E1]">
                                    {entry.uniqueArtistsCount} artists
                                  </span>
                                  {entry.totalStreams > 0 && (
                                    <span className="font-telemetry rounded-lg border border-violet-500/20 bg-[#090914] px-2.5 py-1 text-[11px] text-[#CBD5E1]">
                                      {entry.totalStreams.toLocaleString()} tracks
                                    </span>
                                  )}
                                </div>
                                <div>
                                  <span
                                    className={`font-telemetry block text-xs font-black sm:text-sm ${
                                      entry.rank === 1 ? "text-amber-300" : "text-[#38BDF8]"
                                    }`}
                                  >
                                    {entry.totalMinutes.toLocaleString()} MIN
                                  </span>
                                  <span className="font-telemetry block text-[10px] text-[#A5B4FC] sm:text-[11px]">
                                    {entry.recapCount} RECAP{entry.recapCount === 1 ? "" : "S"}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#070815]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  background: barStyle.bg,
                                  boxShadow: barStyle.glow,
                                }}
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 4. TOP ARTIST TAB (Electric Cyan/Emerald Spotlight + Full Cover Portrait Chart) */}
            {activeTab === "artist" && (
              <section className="relative overflow-hidden rounded-3xl border border-sky-400/35 bg-gradient-to-br from-[#38BDF8]/15 via-[#101935]/95 to-[#090e22] p-4 shadow-[0_0_34px_rgba(56,189,248,0.18)] backdrop-blur-md sm:p-6">
                <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#38BDF8]/18 blur-3xl" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#38BDF8] via-[#1DB954] to-[#8B5CF6]" />
                <MusicWatermark variant="wave" className="absolute right-6 top-3 hidden h-16 w-36 text-sky-300/15 sm:block" />

                <div className="relative mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/20 shadow-[0_0_16px_rgba(56,189,248,0.45)]">
                      <Crown className="h-4 w-4 text-[#7DD3FC]" />
                    </span>
                    <div>
                      <h2 className="font-headline text-base uppercase text-[#F8FAFC] sm:text-lg">
                        Server Top Artists Chart
                      </h2>
                      <p className="text-[11px] text-sky-200/75">
                        Weighted points across every member&apos;s Top 3 artists
                      </p>
                    </div>
                  </div>
                  <span className="font-telemetry rounded-full border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-[11px] font-bold text-[#7DD3FC] shadow-[0_0_12px_rgba(56,189,248,0.22)] sm:text-xs">
                    #1 = 3 PTS • #2 = 2 PTS • #3 = 1 PT
                  </span>
                </div>

                {insights.topArtistsChart.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No artists ranked in this period yet.
                  </p>
                ) : (
                  <div className="relative space-y-6">
                    {/* Top 3 Artists Spotlight Stage */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                      {(() => {
                        const top3 = insights.topArtistsChart.slice(0, 3);
                        const ordered =
                          top3.length === 3
                            ? [
                                { artist: top3[1], rank: 2 },
                                { artist: top3[0], rank: 1 },
                                { artist: top3[2], rank: 3 },
                              ]
                            : top3.map((artist, idx) => ({ artist, rank: idx + 1 }));
                        return ordered.map(({ artist, rank }) => {
                          const isFirst = rank === 1;
                          const isSecond = rank === 2;
                          return (
                            <div
                              key={`artist-spot-${artist.name}-${rank}`}
                              className={`relative flex flex-col items-center overflow-hidden rounded-2xl border p-4 text-center backdrop-blur-md transition duration-300 hover:-translate-y-1 sm:p-5 ${
                                isFirst
                                  ? "order-first border-[#38BDF8]/65 bg-gradient-to-b from-[#38BDF8]/24 via-[#0f2242]/95 to-[#090e24] shadow-[0_0_32px_rgba(56,189,248,0.28)] md:order-2 md:py-6"
                                  : isSecond
                                    ? "border-violet-400/35 bg-gradient-to-b from-[#8B5CF6]/18 via-[#141330]/95 to-[#0b0d20] shadow-[0_0_20px_rgba(139,92,246,0.18)] md:order-1"
                                    : "border-[#1DB954]/40 bg-gradient-to-b from-[#1DB954]/18 via-[#0d221c]/95 to-[#081214] shadow-[0_0_20px_rgba(29,185,84,0.18)] md:order-3"
                              }`}
                            >
                              <div
                                className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                                style={{
                                  background: isFirst
                                    ? "linear-gradient(90deg, #38BDF8, #3B82F6, #1DB954)"
                                    : isSecond
                                      ? "linear-gradient(90deg, #A78BFA, #8B5CF6)"
                                      : "linear-gradient(90deg, #1DB954, #38BDF8)",
                                }}
                              />
                              <span
                                className={`font-headline mb-3 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] uppercase ${
                                  isFirst
                                    ? "bg-gradient-to-r from-[#38BDF8] to-[#3B82F6] text-[#090914] shadow-[0_0_14px_rgba(56,189,248,0.6)]"
                                    : isSecond
                                      ? "bg-violet-400/25 text-violet-200 ring-1 ring-violet-400/50"
                                      : "bg-[#1DB954]/25 text-[#4ADE80] ring-1 ring-[#1ED760]/50"
                                }`}
                              >
                                <Crown className="h-3 w-3" />#{rank}
                              </span>

                              <div className="relative mb-3 flex items-center justify-center">
                                {isFirst && (
                                  <SpinningVinylRing
                                    sizeClass="h-24 w-24"
                                    className="absolute opacity-90"
                                  />
                                )}
                                {artist.imageUrl ? (
                                  <img
                                    src={artist.imageUrl}
                                    alt={artist.name}
                                    className={`relative z-10 rounded-full object-cover ${
                                      isFirst
                                        ? "h-20 w-20 ring-4 ring-[#38BDF8]/80 shadow-[0_0_24px_rgba(56,189,248,0.55)]"
                                        : isSecond
                                          ? "h-16 w-16 ring-2 ring-violet-400/60"
                                          : "h-16 w-16 ring-2 ring-[#1ED760]/60"
                                    }`}
                                  />
                                ) : (
                                  <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/15">
                                    <Disc3 className="h-6 w-6 text-[#7DD3FC]" />
                                  </div>
                                )}
                              </div>

                              <p className="w-full truncate text-base font-black text-[#F8FAFC]">
                                {artist.name}
                              </p>
                              <p className="mt-0.5 text-xs text-[#CBD5E1]">
                                Top 3 for {artist.mentions} member
                                {artist.mentions === 1 ? "" : "s"}
                              </p>
                              <span
                                className={`font-telemetry mt-2.5 rounded-full border px-3 py-0.5 text-xs font-black ${
                                  isFirst
                                    ? "border-sky-400/50 bg-sky-500/20 text-[#7DD3FC] shadow-[0_0_12px_rgba(56,189,248,0.35)]"
                                    : isSecond
                                      ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                                      : "border-[#1DB954]/40 bg-[#1DB954]/15 text-[#4ADE80]"
                                }`}
                              >
                                {artist.score} PTS
                              </span>
                              <div className="mt-2.5">
                                <AvatarCluster listeners={artist.listeners} />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>

                    {/* Full Top Artists Chart Rows */}
                    <div className="space-y-3">
                      {insights.topArtistsChart.map((artist, idx) => {
                        const widthPct = Math.max(
                          12,
                          Math.round((artist.score / maxArtistScore) * 100)
                        );
                        const barStyle =
                          idx === 0
                            ? {
                                bg: "linear-gradient(90deg, #38BDF8 0%, #3B82F6 55%, #1DB954 100%)",
                                glow: "0 0 12px rgba(56, 189, 248, 0.55)",
                              }
                            : idx === 1
                              ? {
                                  bg: "linear-gradient(90deg, #8B5CF6 0%, #EC4899 100%)",
                                  glow: "0 0 10px rgba(139, 92, 246, 0.45)",
                                }
                              : idx === 2
                                ? {
                                    bg: "linear-gradient(90deg, #1DB954 0%, #38BDF8 100%)",
                                    glow: "0 0 10px rgba(29, 185, 84, 0.45)",
                                  }
                                : {
                                    bg: "linear-gradient(90deg, #6366F1 0%, #38BDF8 100%)",
                                    glow: "none",
                                  };
                        return (
                          <div
                            key={artist.name}
                            className={`rounded-2xl border p-3.5 transition sm:p-4 ${
                              idx === 0
                                ? "border-[#38BDF8]/50 bg-gradient-to-r from-[#38BDF8]/18 via-[#0f1d38] to-[#1DB954]/10 shadow-[0_0_20px_rgba(56,189,248,0.16)]"
                                : "border-sky-500/[0.14] bg-[#090b1a]/75 hover:border-sky-400/35"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                                <span
                                  className={`font-telemetry flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                    idx === 0
                                      ? "bg-gradient-to-br from-[#38BDF8] to-[#3B82F6] text-[#090914] shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                                      : idx === 1
                                        ? "bg-violet-400/25 text-violet-200 ring-1 ring-violet-400/45"
                                        : idx === 2
                                          ? "bg-[#1DB954]/25 text-[#4ADE80] ring-1 ring-[#1ED760]/45"
                                          : "bg-[#171936] text-[#A5B4FC]"
                                  }`}
                                >
                                  #{idx + 1}
                                </span>
                                <div className="relative shrink-0">
                                  {idx === 0 && (
                                    <SpinningVinylRing
                                      sizeClass="h-11 w-11"
                                      className="absolute -right-2.5 top-0 opacity-85"
                                    />
                                  )}
                                  {artist.imageUrl ? (
                                    <img
                                      src={artist.imageUrl}
                                      alt={artist.name}
                                      className={`relative z-10 h-11 w-11 rounded-full object-cover ${
                                        idx === 0
                                          ? "ring-2 ring-[#38BDF8]/80 shadow-[0_0_16px_rgba(56,189,248,0.45)]"
                                          : "ring-1 ring-violet-400/35"
                                      }`}
                                    />
                                  ) : (
                                    <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-violet-400/30 bg-[#171936]">
                                      <Disc3 className="h-5 w-5 text-[#A5B4FC]" />
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-extrabold text-[#F8FAFC]">
                                    {artist.name}
                                  </p>
                                  <p className="truncate text-[11px] text-[#CBD5E1] sm:text-xs">
                                    In Top 3 for{" "}
                                    <span className="font-semibold text-[#F8FAFC]">
                                      {artist.mentions} member
                                      {artist.mentions === 1 ? "" : "s"}
                                    </span>
                                    {artist.trackPlays > 0 && (
                                      <span className="font-telemetry text-[#A5B4FC]">
                                        {" "}
                                        • {artist.trackPlays} plays
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
                                <div className="hidden sm:block">
                                  <AvatarCluster listeners={artist.listeners} />
                                </div>
                                <span
                                  className={`font-telemetry rounded-lg border px-2.5 py-1 text-xs font-black sm:px-3 ${
                                    idx === 0
                                      ? "border-sky-400/45 bg-sky-500/20 text-[#7DD3FC]"
                                      : "border-violet-400/35 bg-violet-500/15 text-[#38BDF8]"
                                  }`}
                                >
                                  {artist.score} PTS
                                </span>
                              </div>
                            </div>

                            <div className="mt-3 h-2 overflow-hidden rounded-full border border-white/[0.05] bg-[#070815]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${widthPct}%`,
                                  background: barStyle.bg,
                                  boxShadow: barStyle.glow,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            <SoundwaveDivider />

            {/* Music Twin / Taste Compatibility Matcher */}
            <MusicTwinWidget
              members={members}
              selectedA={twinA}
              selectedB={twinB}
              twin={twin}
              onChangeA={(nextA) => updateTwinPair(nextA, twinB)}
              onChangeB={(nextB) => updateTwinPair(twinA, nextB)}
              loading={twinLoading}
            />
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
