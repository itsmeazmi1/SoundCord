"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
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
                  <div className="glass-card relative overflow-hidden rounded-2xl p-6">
                    <MusicWatermark variant="note" className="absolute -bottom-3 -right-2 h-20 w-20" />
                    <div className="absolute right-5 top-5 rounded-full bg-violet-500/15 p-2.5 text-[#A78BFA]">
                      <Clock className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                      Total Minutes Listened
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-[#38BDF8]">
                      <CountUpNumber value={insights.totalMinutes} suffix=" MIN" />
                    </p>
                    <p className="font-telemetry mt-1 text-xs text-[#CBD5E1]/75">
                      {Math.round(insights.totalMinutes / 60).toLocaleString()} HRS •{" "}
                      {insights.recapCount} RECAP{insights.recapCount === 1 ? "" : "S"}
                    </p>
                  </div>

                  <div className="glass-card relative overflow-hidden rounded-2xl p-6">
                    <div className="absolute right-5 top-5 rounded-full bg-sky-500/15 p-2.5 text-[#38BDF8]">
                      <Headphones className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                      Total Tracks Played
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-[#F8FAFC]">
                      <CountUpNumber value={insights.totalStreams} suffix="x" />
                    </p>
                    <p className="mt-1 text-xs text-[#CBD5E1]/75">
                      Logged across Tunesimo &amp; stats.fm
                    </p>
                  </div>

                  <div className="glass-card relative overflow-hidden rounded-2xl p-6">
                    <div className="absolute right-5 top-5 rounded-full bg-blue-500/15 p-2.5 text-[#60A5FA]">
                      <Users className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                      Active Members
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-[#F8FAFC]">
                      {insights.activeMembers}
                    </p>
                    <p className="mt-1 text-xs text-[#CBD5E1]/75">
                      Members with recaps in this period
                    </p>
                  </div>
                </div>

                {/* Compact 3-Column #1 Summary with quick links */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                  <div className="glass-card flex flex-col justify-between rounded-2xl p-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                          #1 Listener
                        </span>
                        <Medal className="h-4 w-4 text-[#A78BFA]" />
                      </div>
                      {topListener ? (
                        <div className="mt-3 flex items-center gap-3">
                          <img
                            src={topListener.member.avatarUrl}
                            alt={topListener.member.displayName}
                            className="h-11 w-11 rounded-full object-cover ring-2 ring-[#8B5CF6]/70"
                          />
                          <div className="min-w-0">
                            <StyledDisplayName
                              as="p"
                              displayName={topListener.member.displayName}
                              nameFont={topListener.member.nameFont}
                              nameGradientStart={topListener.member.nameGradientStart}
                              nameGradientEnd={topListener.member.nameGradientEnd}
                              className="block truncate text-lg"
                            />
                            <p className="font-telemetry text-xs text-[#38BDF8]">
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
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#A5B4FC] transition hover:text-[#38BDF8]"
                    >
                      Open Top Minutes
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="glass-card group flex flex-col justify-between rounded-2xl p-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">
                          #1 Server Track
                        </span>
                        {insights.topTrack ? (
                          <EqualizerIcon />
                        ) : (
                          <Music2 className="h-4 w-4 text-[#8B5CF6]" />
                        )}
                      </div>
                      {insights.topTrack ? (
                        <div className="mt-3 flex items-center gap-3.5">
                          {insights.topTrack.artworkUrl && (
                            <div className="relative shrink-0">
                              <SpinningVinylRing
                                sizeClass="h-12 w-12"
                                className="absolute -right-3 top-0 opacity-80"
                              />
                              <div className="cd-sleeve relative z-10 h-11 w-11">
                                <img
                                  src={insights.topTrack.artworkUrl}
                                  alt={insights.topTrack.title}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-lg font-black text-[#F8FAFC]">
                              {insights.topTrack.title}
                            </p>
                            <p className="truncate text-xs text-[#CBD5E1]">
                              {insights.topTrack.artist} •{" "}
                              <span className="font-telemetry text-[#38BDF8]">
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
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#A5B4FC] transition hover:text-[#38BDF8]"
                    >
                      Open Top Tracks
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="glass-card flex flex-col justify-between rounded-2xl p-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#60A5FA]">
                          #1 Server Artist
                        </span>
                        <Crown className="h-4 w-4 text-[#38BDF8]" />
                      </div>
                      {insights.topArtist ? (
                        <div className="mt-3">
                          <p className="truncate text-lg font-black text-[#F8FAFC]">
                            {insights.topArtist.name}
                          </p>
                          <p className="font-telemetry text-xs text-[#A5B4FC]">
                            {insights.topArtist.score} PTS • {insights.topArtist.mentions}{" "}
                            member{insights.topArtist.mentions === 1 ? "" : "s"}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-slate-500">No artist data yet</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("artist")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#A5B4FC] transition hover:text-[#38BDF8]"
                    >
                      Open Top Artist
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dominant Genres & Platform Split */}
                <section className="glass-card rounded-2xl p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Flame className="h-5 w-5 text-[#8B5CF6]" />
                    <h2 className="font-headline text-lg uppercase text-[#F8FAFC]">
                      Dominant Genres &amp; Platform Split
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="space-y-2.5">
                      {insights.dominantGenres.length === 0 ? (
                        <p className="text-sm text-slate-500">No genre breakdown yet.</p>
                      ) : (
                        insights.dominantGenres.map((g) => (
                          <div key={g.name} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#F8FAFC]">{g.name}</span>
                              <span className="font-telemetry text-[#38BDF8]">
                                {g.percentage}%
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-[#090914]/80">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6]"
                                style={{ width: `${Math.max(10, g.percentage * 2.2)}%` }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex flex-col justify-center rounded-xl border border-violet-500/[0.16] bg-[#090914]/70 p-5">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-[#38BDF8]">
                          stats.fm ({insights.platformSplit.statsfm})
                        </span>
                        <span className="text-pink-300">
                          Tunesimo ({insights.platformSplit.tunesimo})
                        </span>
                        <span className="text-[#4ADE80]">
                          Spotify Stats ({insights.platformSplit.spotifyListeningStats})
                        </span>
                      </div>
                      <div className="flex h-3.5 overflow-hidden rounded-full bg-[#111226]">
                        <div
                          className="bg-[#38BDF8] transition-all"
                          style={{
                            width: `${Math.round(
                              (insights.platformSplit.statsfm / totalPlatformCount) * 100
                            )}%`,
                          }}
                        />
                        <div
                          className="bg-[#EC4899] transition-all"
                          style={{
                            width: `${Math.round(
                              (insights.platformSplit.tunesimo / totalPlatformCount) * 100
                            )}%`,
                          }}
                        />
                        <div
                          className="bg-[#1DB954] transition-all"
                          style={{
                            width: `${Math.round(
                              ((insights.platformSplit.spotifyListeningStats ?? 0) /
                                totalPlatformCount) *
                                100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* 2. TOP TRACKS TAB */}
            {activeTab === "tracks" && (
              <section className="glass-card rounded-2xl p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
                  <div className="flex items-center gap-2.5">
                    <Music2 className="h-5 w-5 shrink-0 text-[#A78BFA]" />
                    <h2 className="font-headline text-base uppercase text-[#F8FAFC] sm:text-lg">
                      Server Top Tracks (Combined Plays)
                    </h2>
                  </div>
                  <span className="font-telemetry text-xs text-[#A5B4FC]">
                    SUMMED ACROSS {insights.recapCount} RECAP
                    {insights.recapCount === 1 ? "" : "S"}
                  </span>
                </div>

                {insights.topTracksChart.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No track play-count data recorded in this period yet. Spotify Listening Stats cards omit per-track play counts.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {insights.topTracksChart.map((track, idx) => {
                      const pct = Math.max(
                        10,
                        Math.round((track.score / maxTrackScore) * 100)
                      );
                      return (
                        <div
                          key={`${track.title}-${track.artist}-${idx}`}
                          className={`group rounded-2xl border p-3.5 transition sm:p-4 ${
                            idx === 0
                              ? "border-violet-400/45 bg-gradient-to-r from-[#8B5CF6]/15 to-[#3B82F6]/10"
                              : "border-violet-500/[0.14] bg-[#090914]/55 hover:border-violet-400/35"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5 sm:gap-4">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-4">
                              <span
                                className={`font-telemetry flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                  idx === 0
                                    ? "btn-primary-gradient"
                                    : idx === 1
                                      ? "bg-[#A5B4FC] text-[#090914]"
                                      : idx === 2
                                        ? "bg-[#38BDF8]/80 text-[#090914]"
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
                                  <div className="cd-sleeve relative z-10 flex h-12 w-12 items-center justify-center bg-gradient-to-br from-[#8B5CF6]/25 via-[#3B82F6]/25 to-[#090914]">
                                    <Disc3 className="h-5 w-5 text-[#A5B4FC]" />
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
                                <span className="font-telemetry block text-xs font-black text-[#38BDF8] sm:text-sm">
                                  {track.score.toLocaleString()} PLAYS
                                </span>
                                <span className="font-telemetry block text-[10px] text-[#A5B4FC]/80 sm:text-[11px]">
                                  {track.mentions} recap{track.mentions === 1 ? "" : "s"}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#090914]/80">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                background:
                                  "linear-gradient(90deg, #8B5CF6 0%, #3B82F6 60%, #38BDF8 100%)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 3. TOP MINUTES TAB */}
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
                          className={`glass-card group relative flex min-w-0 flex-col items-center overflow-hidden rounded-3xl border p-4 text-center transition hover:-translate-y-1 sm:p-6 ${
                            isFirst
                              ? "order-first col-span-2 border-violet-400/60 bg-gradient-to-b from-[#8B5CF6]/20 via-[#111226] to-[#3B82F6]/15 shadow-glowVioletBlue md:order-2 md:col-span-1 md:py-8"
                              : isSecond
                                ? "border-[#A5B4FC]/30 bg-[#111226]/90 md:order-1"
                                : "border-[#38BDF8]/30 bg-[#111226]/90 md:order-3"
                          }`}
                        >
                          {isFirst && (
                            <MusicWatermark
                              variant="note"
                              className="absolute right-2 top-2 h-20 w-20"
                            />
                          )}
                          <span
                            className={`font-headline mb-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs uppercase sm:mb-4 sm:px-3.5 ${
                              isFirst
                                ? "btn-primary-gradient"
                                : isSecond
                                  ? "bg-[#A5B4FC] text-[#090914]"
                                  : "bg-[#38BDF8] text-[#090914]"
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
                                  ? "h-16 w-16 ring-[#8B5CF6] sm:h-20 sm:w-20"
                                  : "h-12 w-12 ring-violet-500/30 sm:h-16 sm:w-16"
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

                          <p className="font-telemetry mt-2 text-base font-black text-[#38BDF8] sm:mt-3 sm:text-xl">
                            {entry.totalMinutes.toLocaleString()} MIN
                          </p>

                          <div className="mt-2.5 flex flex-wrap justify-center gap-1 sm:mt-3 sm:gap-1.5">
                            <span className="font-telemetry rounded-full border border-violet-500/20 bg-[#090914]/70 px-2 py-0.5 text-[10px] text-[#CBD5E1] sm:px-2.5 sm:text-[11px]">
                              {entry.uniqueArtistsCount} artists
                            </span>
                            {entry.totalStreams > 0 && (
                              <span className="font-telemetry rounded-full border border-violet-500/20 bg-[#090914]/70 px-2 py-0.5 text-[10px] text-[#CBD5E1] sm:px-2.5 sm:text-[11px]">
                                {entry.totalStreams.toLocaleString()} tracks
                              </span>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                <div className="glass-card rounded-2xl p-4 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
                    <div className="flex items-center gap-2.5">
                      <Medal className="h-5 w-5 shrink-0 text-[#A78BFA]" />
                      <h2 className="font-headline text-base uppercase text-[#F8FAFC] sm:text-lg">
                        Full Minutes Standings
                      </h2>
                    </div>
                    <span className="font-telemetry text-[11px] text-[#A5B4FC] sm:text-xs">
                      RANKED BY MINUTES
                    </span>
                  </div>

                  {insights.leaderboard.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      No listening minutes logged in this period yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5 sm:space-y-3">
                      {insights.leaderboard.map((entry) => (
                        <Link
                          key={entry.member.id}
                          href={`/profile/${entry.member.discordId || entry.member.id}`}
                          className={`flex items-center justify-between gap-2.5 rounded-2xl border p-3.5 transition hover:border-violet-400/40 hover:bg-[#171936]/75 sm:gap-4 sm:p-4 ${
                            entry.rank === 1
                              ? "border-violet-400/45 bg-gradient-to-r from-[#8B5CF6]/15 to-[#3B82F6]/10"
                              : "border-violet-500/[0.14] bg-[#090914]/55"
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                            <span
                              className={`font-headline flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs sm:h-9 sm:w-9 sm:text-sm ${
                                entry.rank === 1
                                  ? "btn-primary-gradient"
                                  : entry.rank === 2
                                    ? "bg-[#A5B4FC] text-[#090914]"
                                    : entry.rank === 3
                                      ? "bg-[#38BDF8] text-[#090914]"
                                      : "bg-[#171936] text-[#A5B4FC]"
                              }`}
                            >
                              #{entry.rank}
                            </span>
                            <img
                              src={entry.member.avatarUrl}
                              alt={entry.member.displayName}
                              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-violet-400/35 sm:h-10 sm:w-10"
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
                              <span className="font-telemetry block text-xs font-black text-[#38BDF8] sm:text-sm">
                                {entry.totalMinutes.toLocaleString()} MIN
                              </span>
                              <span className="font-telemetry block text-[10px] text-[#A5B4FC] sm:text-[11px]">
                                {entry.recapCount} RECAP{entry.recapCount === 1 ? "" : "S"}
                              </span>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 4. TOP ARTIST TAB */}
            {activeTab === "artist" && (
              <section className="glass-card rounded-2xl p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="h-5 w-5 shrink-0 text-[#38BDF8]" />
                    <h2 className="font-headline text-base uppercase text-[#F8FAFC] sm:text-lg">
                      Server Top Artists Chart
                    </h2>
                  </div>
                  <span className="font-telemetry text-[11px] text-[#A5B4FC] sm:text-xs">
                    #1 = 3 PTS • #2 = 2 PTS • #3 = 1 PT
                  </span>
                </div>

                {insights.topArtistsChart.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No artists ranked in this period yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {insights.topArtistsChart.map((artist, idx) => {
                      const widthPct = Math.max(
                        12,
                        Math.round((artist.score / maxArtistScore) * 100)
                      );
                      return (
                        <div
                          key={artist.name}
                          className={`rounded-2xl border p-3.5 transition sm:p-4 ${
                            idx === 0
                              ? "border-violet-400/45 bg-gradient-to-r from-[#8B5CF6]/15 to-[#3B82F6]/10"
                              : "border-violet-500/[0.14] bg-[#090914]/55"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                              <span
                                className={`font-telemetry flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                  idx === 0
                                    ? "btn-primary-gradient"
                                    : idx === 1
                                      ? "bg-[#A5B4FC] text-[#090914]"
                                      : idx === 2
                                        ? "bg-[#38BDF8] text-[#090914]"
                                        : "bg-[#171936] text-[#A5B4FC]"
                                }`}
                              >
                                #{idx + 1}
                              </span>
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
                              <span className="font-telemetry rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-xs font-black text-[#38BDF8] sm:px-3">
                                {artist.score} PTS
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#090914]/80">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${widthPct}%`,
                                background:
                                  "linear-gradient(90deg, #8B5CF6 0%, #3B82F6 60%, #38BDF8 100%)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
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
