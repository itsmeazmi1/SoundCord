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
import { CountUpNumber, EqualizerIcon } from "@/components/MicroEffects";
import { MusicTwinWidget } from "@/components/MusicTwinWidget";
import { WeekTabs } from "@/components/WeekTabs";
import { getCurrentCalendarWeek } from "@/lib/weeks";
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
          className="relative inline-block rounded-full ring-2 ring-[#18181b] transition hover:z-10 hover:scale-110"
        >
          <img
            src={l.avatarUrl}
            alt={l.displayName}
            className="h-6 w-6 rounded-full object-cover"
          />
        </Link>
      ))}
      {extra > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-300 ring-2 ring-[#18181b]">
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
    (insights?.platformSplit.tunesimo ?? 0) + (insights?.platformSplit.statsfm ?? 0) || 1;

  const topListener = insights?.leaderboard[0] ?? null;
  const podiumEntries = useMemo(() => {
    const top3 = (insights?.leaderboard ?? []).slice(0, 3);
    if (top3.length === 3) return [top3[1], top3[0], top3[2]];
    return top3;
  }, [insights?.leaderboard]);

  const scopeLabel = useMemo(() => {
    if (timeframe === "all" && monthYear === "all") return "All Time Archive";
    if (timeframe === "weekly" && weekNumber !== "all") {
      return `Week ${weekNumber} • ${monthYear === "all" ? "Current Month" : formatMonthLabel(monthYear)}`;
    }
    if (monthYear !== "all") return `Full Month • ${formatMonthLabel(monthYear)}`;
    return timeframe === "monthly" ? "Monthly Recaps" : "Weekly Recaps";
  }, [timeframe, monthYear, weekNumber]);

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
      <div className="space-y-6">
        {/* Header + Scope Filters + Category Sub-Tabs */}
        <section className="space-y-4 rounded-3xl border border-white/[0.08] bg-gradient-to-r from-[#191a24] via-[#18181b] to-[#131d17] p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                Server Wrapped &amp; Standings
              </div>
              <h1 className="font-headline text-2xl uppercase text-white sm:text-3xl">
                Leaderboards &amp; Server Charts
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Showing <span className="font-semibold text-zinc-200">{scopeLabel}</span> — live stats across Tunesimo &amp; stats.fm.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/10 bg-[#121212] p-1">
                {(["all", "weekly", "monthly"] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => {
                      setTimeframe(tf);
                      if (tf !== "weekly") setWeekNumber("all");
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                      timeframe === tf
                        ? "bg-blurple text-white"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {tf === "all" ? "All Time" : tf}
                  </button>
                ))}
              </div>

              <select
                value={monthYear}
                onChange={(e) => {
                  setMonthYear(e.target.value);
                  setWeekNumber("all");
                }}
                aria-label="Filter insights by month"
                className="rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-spotify"
              >
                <option value="all">All Months</option>
                {(insights?.availableMonths ?? []).map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {timeframe === "weekly" && (
            <WeekTabs
              monthYear={monthYear}
              weekNumber={weekNumber}
              onSelectWeek={setWeekNumber}
            />
          )}

          {/* 4 Category Sub-Tabs */}
          <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
            {categoryTabs.map((tab, idx) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                    isActive
                      ? "border-spotify bg-spotify text-black shadow-glowGreen"
                      : "border-white/10 bg-[#121212]/80 text-zinc-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      isActive ? "text-black/70" : "text-zinc-500"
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
          <div className="h-64 animate-pulse rounded-2xl bg-white/[0.04]" />
        ) : insights ? (
          <>
            {/* 1. OVERALL TAB */}
            {activeTab === "overall" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="glass-card relative overflow-hidden rounded-2xl p-5">
                    <div className="absolute right-4 top-4 rounded-full bg-spotify/15 p-2.5 text-spotify">
                      <Clock className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Total Minutes Listened
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-spotify-bright">
                      <CountUpNumber value={insights.totalMinutes} suffix=" MIN" />
                    </p>
                    <p className="font-telemetry mt-1 text-xs text-zinc-400">
                      {Math.round(insights.totalMinutes / 60).toLocaleString()} HRS •{" "}
                      {insights.recapCount} RECAP{insights.recapCount === 1 ? "" : "S"}
                    </p>
                  </div>

                  <div className="glass-card relative overflow-hidden rounded-2xl p-5">
                    <div className="absolute right-4 top-4 rounded-full bg-pink-500/15 p-2.5 text-pink-400">
                      <Headphones className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Total Tracks Played
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-white">
                      <CountUpNumber value={insights.totalStreams} suffix="x" />
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      Logged across Tunesimo &amp; stats.fm
                    </p>
                  </div>

                  <div className="glass-card relative overflow-hidden rounded-2xl p-5">
                    <div className="absolute right-4 top-4 rounded-full bg-blurple/15 p-2.5 text-blurple-bright">
                      <Users className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Active Members
                    </span>
                    <p className="font-telemetry mt-2 text-2xl font-black text-white">
                      {insights.activeMembers}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      Members with recaps in this period
                    </p>
                  </div>
                </div>

                {/* Compact 3-Column #1 Summary with quick links */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                          #1 Listener
                        </span>
                        <Medal className="h-4 w-4 text-amber-400" />
                      </div>
                      {topListener ? (
                        <div className="mt-3 flex items-center gap-3">
                          <img
                            src={topListener.member.avatarUrl}
                            alt={topListener.member.displayName}
                            className="h-11 w-11 rounded-full object-cover ring-2 ring-amber-400/50"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-lg font-black text-white">
                              {topListener.member.displayName}
                            </p>
                            <p className="font-telemetry text-xs text-spotify-bright">
                              {topListener.totalMinutes.toLocaleString()} MIN
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-zinc-500">No listeners yet</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("minutes")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 transition hover:text-spotify-bright"
                    >
                      Open Top Minutes
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-pink-300">
                          #1 Server Track
                        </span>
                        {insights.topTrack ? (
                          <EqualizerIcon />
                        ) : (
                          <Music2 className="h-4 w-4 text-pink-400" />
                        )}
                      </div>
                      {insights.topTrack ? (
                        <div className="mt-3 flex items-center gap-3">
                          {insights.topTrack.artworkUrl && (
                            <img
                              src={insights.topTrack.artworkUrl}
                              alt={insights.topTrack.title}
                              className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-lg font-black text-white">
                              {insights.topTrack.title}
                            </p>
                            <p className="truncate text-xs text-zinc-400">
                              {insights.topTrack.artist} •{" "}
                              <span className="font-telemetry text-pink-300">
                                {insights.topTrack.score.toLocaleString()} plays
                              </span>
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-zinc-500">No track data yet</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("tracks")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 transition hover:text-pink-300"
                    >
                      Open Top Tracks
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-spotify-bright">
                          #1 Server Artist
                        </span>
                        <Crown className="h-4 w-4 text-spotify" />
                      </div>
                      {insights.topArtist ? (
                        <div className="mt-3">
                          <p className="truncate text-lg font-black text-white">
                            {insights.topArtist.name}
                          </p>
                          <p className="font-telemetry text-xs text-zinc-400">
                            {insights.topArtist.score} PTS • {insights.topArtist.mentions}{" "}
                            member{insights.topArtist.mentions === 1 ? "" : "s"}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-zinc-500">No artist data yet</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("artist")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 transition hover:text-spotify-bright"
                    >
                      Open Top Artist
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dominant Genres & Platform Split */}
                <section className="glass-card rounded-2xl p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Flame className="h-5 w-5 text-pink-400" />
                    <h2 className="font-headline text-lg uppercase text-white">
                      Dominant Genres &amp; Platform Split
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="space-y-2.5">
                      {insights.dominantGenres.length === 0 ? (
                        <p className="text-sm text-zinc-500">No genre breakdown yet.</p>
                      ) : (
                        insights.dominantGenres.map((g) => (
                          <div key={g.name} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-zinc-100">{g.name}</span>
                              <span className="font-telemetry text-zinc-400">
                                {g.percentage}%
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-pink-500 to-blurple"
                                style={{ width: `${Math.max(10, g.percentage * 2.2)}%` }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex flex-col justify-center rounded-xl border border-white/[0.07] bg-[#121212]/80 p-5">
                      <div className="mb-3 flex items-center justify-between text-xs font-semibold">
                        <span className="text-spotify-bright">
                          stats.fm ({insights.platformSplit.statsfm})
                        </span>
                        <span className="text-pink-300">
                          Tunesimo ({insights.platformSplit.tunesimo})
                        </span>
                      </div>
                      <div className="flex h-3.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="bg-spotify transition-all"
                          style={{
                            width: `${Math.round(
                              (insights.platformSplit.statsfm / totalPlatformCount) * 100
                            )}%`,
                          }}
                        />
                        <div
                          className="bg-pink-500 transition-all"
                          style={{
                            width: `${Math.round(
                              (insights.platformSplit.tunesimo / totalPlatformCount) * 100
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
              <section className="glass-card rounded-2xl p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Music2 className="h-5 w-5 text-pink-400" />
                    <h2 className="font-headline text-lg uppercase text-white">
                      Server Top Tracks (Combined Plays)
                    </h2>
                  </div>
                  <span className="font-telemetry text-xs text-zinc-400">
                    SUMMED ACROSS {insights.recapCount} RECAP
                    {insights.recapCount === 1 ? "" : "S"}
                  </span>
                </div>

                {insights.topTracksChart.length === 0 ? (
                  <p className="py-10 text-center text-sm text-zinc-500">
                    No tracks recorded in this period yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {insights.topTracksChart.map((track, idx) => {
                      const pct = Math.max(
                        10,
                        Math.round((track.score / maxTrackScore) * 100)
                      );
                      return (
                        <div
                          key={`${track.title}-${track.artist}-${idx}`}
                          className={`rounded-2xl border p-4 transition ${
                            idx === 0
                              ? "border-pink-500/35 bg-pink-500/[0.06]"
                              : "border-white/[0.06] bg-white/[0.02]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex min-w-0 flex-1 items-center gap-3.5">
                              <span
                                className={`font-telemetry flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                  idx === 0
                                    ? "bg-pink-500 text-white"
                                    : idx === 1
                                      ? "bg-zinc-200 text-black"
                                      : idx === 2
                                        ? "bg-amber-600 text-white"
                                        : "bg-white/[0.06] text-zinc-400"
                                }`}
                              >
                                #{idx + 1}
                              </span>

                              {track.artworkUrl ? (
                                <img
                                  src={track.artworkUrl}
                                  alt={track.title}
                                  className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
                                />
                              ) : (
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500/25 via-blurple/25 to-zinc-900 ring-1 ring-white/10">
                                  <Disc3 className="h-5 w-5 text-pink-300" />
                                </div>
                              )}

                              <div className="min-w-0">
                                <p className="truncate text-sm font-extrabold text-white">
                                  {track.title}
                                </p>
                                <p className="truncate text-xs text-zinc-400">
                                  {track.artist}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4">
                              <AvatarCluster listeners={track.listeners} />
                              <div className="text-right">
                                <span className="font-telemetry block text-sm font-black text-pink-300">
                                  {track.score.toLocaleString()} PLAYS
                                </span>
                                <span className="font-telemetry block text-[11px] text-zinc-500">
                                  {track.mentions} recap{track.mentions === 1 ? "" : "s"}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-pink-500 to-blurple"
                              style={{ width: `${pct}%` }}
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
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                    {podiumEntries.map((entry) => {
                      const isFirst = entry.rank === 1;
                      const isSecond = entry.rank === 2;
                      return (
                        <Link
                          key={entry.member.id}
                          href={`/profile/${entry.member.discordId || entry.member.id}`}
                          className={`glass-card flex flex-col items-center rounded-3xl border p-6 text-center transition hover:-translate-y-1 ${
                            isFirst
                              ? "border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-[#18181b] md:order-2 md:py-8"
                              : isSecond
                                ? "border-zinc-300/35 bg-gradient-to-b from-zinc-400/10 to-[#18181b] md:order-1"
                                : "border-amber-700/40 bg-gradient-to-b from-amber-800/15 to-[#18181b] md:order-3"
                          }`}
                        >
                          <span
                            className={`font-headline mb-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs uppercase ${
                              isFirst
                                ? "bg-amber-400 text-black"
                                : isSecond
                                  ? "bg-zinc-200 text-black"
                                  : "bg-amber-700 text-white"
                            }`}
                          >
                            <Crown className="h-3 w-3" />#{entry.rank}
                          </span>

                          <img
                            src={entry.member.avatarUrl}
                            alt={entry.member.displayName}
                            className={`rounded-full object-cover ring-4 ${
                              isFirst
                                ? "h-20 w-20 ring-amber-400/60"
                                : "h-16 w-16 ring-white/15"
                            }`}
                          />

                          <p className="mt-3 text-base font-extrabold text-white">
                            {entry.member.displayName}
                          </p>
                          <p className="text-xs text-zinc-400">
                            @{entry.member.username}
                          </p>

                          <p className="font-telemetry mt-3 text-xl font-black text-spotify-bright">
                            {entry.totalMinutes.toLocaleString()} MIN
                          </p>

                          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                            <span className="font-telemetry rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-300">
                              {entry.uniqueArtistsCount} artists
                            </span>
                            <span className="font-telemetry rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-300">
                              {entry.totalStreams.toLocaleString()} tracks
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                <div className="glass-card rounded-2xl p-6">
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Medal className="h-5 w-5 text-amber-400" />
                      <h2 className="font-headline text-lg uppercase text-white">
                        Full Minutes Standings
                      </h2>
                    </div>
                    <span className="font-telemetry text-xs text-zinc-400">
                      RANKED BY MINUTES
                    </span>
                  </div>

                  {insights.leaderboard.length === 0 ? (
                    <p className="py-10 text-center text-sm text-zinc-500">
                      No listening minutes logged in this period yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {insights.leaderboard.map((entry) => (
                        <Link
                          key={entry.member.id}
                          href={`/profile/${entry.member.discordId || entry.member.id}`}
                          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-3.5 transition hover:border-white/20 hover:bg-white/[0.06] ${
                            entry.rank === 1
                              ? "border-amber-400/35 bg-amber-500/[0.07]"
                              : "border-white/[0.06] bg-white/[0.02]"
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <span
                              className={`font-headline flex h-9 w-9 items-center justify-center rounded-xl text-sm ${
                                entry.rank === 1
                                  ? "bg-amber-400 text-black"
                                  : entry.rank === 2
                                    ? "bg-zinc-300 text-black"
                                    : entry.rank === 3
                                      ? "bg-amber-700 text-white"
                                      : "bg-white/5 text-zinc-400"
                              }`}
                            >
                              #{entry.rank}
                            </span>
                            <img
                              src={entry.member.avatarUrl}
                              alt={entry.member.displayName}
                              className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15"
                            />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white">
                                  {entry.member.displayName}
                                </span>
                                <span className="text-xs text-zinc-400">
                                  @{entry.member.username}
                                </span>
                              </div>
                              <p className="text-xs text-zinc-400">
                                Top Artist:{" "}
                                <span className="text-zinc-200">{entry.topArtist}</span>{" "}
                                • {entry.topGenre}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-right">
                            <div className="hidden gap-1.5 sm:flex">
                              <span className="font-telemetry rounded-lg border border-white/10 bg-[#121212] px-2 py-1 text-[11px] text-zinc-300">
                                {entry.uniqueArtistsCount} artists
                              </span>
                              <span className="font-telemetry rounded-lg border border-white/10 bg-[#121212] px-2 py-1 text-[11px] text-zinc-300">
                                {entry.totalStreams.toLocaleString()} tracks
                              </span>
                            </div>
                            <div>
                              <span className="font-telemetry block text-sm font-black text-spotify-bright">
                                {entry.totalMinutes.toLocaleString()} MIN
                              </span>
                              <span className="font-telemetry block text-[11px] text-zinc-400">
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
              <section className="glass-card rounded-2xl p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="h-5 w-5 text-spotify" />
                    <h2 className="font-headline text-lg uppercase text-white">
                      Server Top Artists Chart
                    </h2>
                  </div>
                  <span className="font-telemetry text-xs text-zinc-400">
                    #1 = 3 PTS • #2 = 2 PTS • #3 = 1 PT (+ TRACK PLAYS TIE-BREAKER)
                  </span>
                </div>

                {insights.topArtistsChart.length === 0 ? (
                  <p className="py-10 text-center text-sm text-zinc-500">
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
                          className={`rounded-2xl border p-4 transition ${
                            idx === 0
                              ? "border-spotify/40 bg-spotify/[0.07]"
                              : "border-white/[0.06] bg-white/[0.02]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span
                                className={`font-telemetry flex h-8 w-8 items-center justify-center rounded-xl text-xs font-extrabold ${
                                  idx === 0
                                    ? "bg-spotify text-black"
                                    : idx === 1
                                      ? "bg-zinc-200 text-black"
                                      : idx === 2
                                        ? "bg-amber-600 text-white"
                                        : "bg-white/[0.06] text-zinc-400"
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <div>
                                <p className="text-sm font-extrabold text-white">
                                  {artist.name}
                                </p>
                                <p className="text-xs text-zinc-400">
                                  In Top 3 for{" "}
                                  <span className="font-semibold text-zinc-200">
                                    {artist.mentions} member
                                    {artist.mentions === 1 ? "" : "s"}
                                  </span>
                                  {artist.trackPlays > 0 && (
                                    <span className="font-telemetry text-zinc-500">
                                      {" "}
                                      • {artist.trackPlays} track plays
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4">
                              <AvatarCluster listeners={artist.listeners} />
                              <span className="font-telemetry rounded-lg border border-spotify/30 bg-spotify/15 px-3 py-1 text-xs font-black text-spotify-bright">
                                {artist.score} PTS
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-spotify to-blurple"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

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
