"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Crown,
  Disc3,
  Flame,
  Headphones,
  Medal,
  Music2,
  Trophy,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CountUpNumber, EqualizerIcon } from "@/components/MicroEffects";
import { MusicTwinWidget } from "@/components/MusicTwinWidget";
import { WeekTabs } from "@/components/WeekTabs";
import { getCurrentCalendarWeek } from "@/lib/weeks";
import type {
  MemberSummary,
  MusicTwinResult,
  ServerInsightsDTO,
} from "@/lib/types";

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  if (!y || !m) return ym;
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export default function LeaderboardsPage() {
  const currentWeek = useMemo(() => getCurrentCalendarWeek(), []);
  const [timeframe, setTimeframe] = useState<"all" | "weekly" | "monthly">("weekly");
  const [monthYear, setMonthYear] = useState<string>(currentWeek.monthYear);
  const [weekNumber, setWeekNumber] = useState<string>(
    String(currentWeek.weekNumber)
  );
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
  const totalPlatformCount =
    (insights?.platformSplit.tunesimo ?? 0) + (insights?.platformSplit.statsfm ?? 0) || 1;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header + Controls */}
        <section className="space-y-3 rounded-3xl border border-white/[0.08] bg-gradient-to-r from-[#191a24] via-[#18181b] to-[#131d17] p-6">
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
                Live collective taste stats aggregated from every uploaded Tunesimo & stats.fm recap.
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
                    {tf}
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
        </section>

        {/* Server Wrapped Top Spotlights */}
        {loading && !insights ? (
          <div className="h-64 animate-pulse rounded-2xl bg-white/[0.04]" />
        ) : insights ? (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="glass-card relative overflow-hidden rounded-2xl p-5">
                <div className="absolute right-4 top-4 rounded-full bg-spotify/15 p-2.5 text-spotify">
                  <Crown className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Server #1 Artist
                </span>
                <p className="mt-2 text-2xl font-black text-white">
                  {insights.topArtist?.name || "—"}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Featured in {insights.topArtist?.mentions ?? 0} submitted recaps
                </p>
              </div>

              <div className="glass-card relative overflow-hidden rounded-2xl p-5">
                <div className="absolute right-4 top-4 rounded-full bg-pink-500/15 p-2.5 text-pink-400">
                  {insights.topTrack ? (
                    <EqualizerIcon />
                  ) : (
                    <Music2 className="h-5 w-5" />
                  )}
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Server #1 Song
                </span>
                <p className="mt-2 truncate text-2xl font-black text-white">
                  {insights.topTrack?.title || "—"}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  by {insights.topTrack?.artist || "—"}
                </p>
              </div>

              <div className="glass-card relative overflow-hidden rounded-2xl p-5">
                <div className="absolute right-4 top-4 rounded-full bg-blurple/15 p-2.5 text-blurple-bright">
                  <Headphones className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Collective Volume
                </span>
                <p className="mt-2 text-2xl font-black text-spotify-bright">
                  <CountUpNumber value={insights.totalMinutes} suffix=" MIN" />
                </p>
                <p className="font-telemetry mt-1 text-xs text-zinc-400">
                  {Math.round(insights.totalMinutes / 60).toLocaleString()} HRS •{" "}
                  {insights.recapCount} RECAP{insights.recapCount === 1 ? "" : "S"}
                </p>
              </div>
            </div>

            {/* Listening Leaderboard */}
            <section className="glass-card rounded-2xl p-6">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Medal className="h-5 w-5 text-amber-400" />
                  <h2 className="font-headline text-lg uppercase text-white">
                    Listening Minutes Leaderboard
                  </h2>
                </div>
                <span className="font-telemetry text-xs text-zinc-400">
                  RANKED BY MINUTES
                </span>
              </div>

              <div className="space-y-2.5">
                {insights.leaderboard.map((entry) => {
                  const isTop3 = entry.rank <= 3;
                  return (
                    <Link
                      key={entry.member.id}
                      href={`/members/${entry.member.id}`}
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
                            {isTop3 && (
                              <span className="rounded-full bg-spotify/15 px-2 py-0.5 text-[10px] font-bold text-spotify-bright">
                                Top {entry.rank}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-400">
                            Top Artist: <span className="text-zinc-200">{entry.topArtist}</span> •{" "}
                            {entry.topGenre}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-6 text-right">
                        <div>
                          <span className="font-telemetry block text-sm font-black text-white">
                            {entry.totalMinutes.toLocaleString()} MIN
                          </span>
                          <span className="font-telemetry block text-[11px] text-zinc-400">
                            {entry.totalStreams.toLocaleString()}x STREAMS • {entry.recapCount} RECAP{entry.recapCount === 1 ? "" : "S"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Server Top Artists, Tracks & Dominant Genres */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="glass-card rounded-2xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-spotify" />
                  <h2 className="font-headline text-lg uppercase text-white">
                    Server Top Artists Chart
                  </h2>
                </div>
                <div className="space-y-3">
                  {insights.topArtistsChart.map((artist, idx) => {
                    const widthPct = Math.max(
                      12,
                      Math.round((artist.score / maxArtistScore) * 100)
                    );
                    return (
                      <div key={artist.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white">
                            <span className="mr-2 font-mono text-zinc-500">
                              0{idx + 1}
                            </span>
                            {artist.name}
                          </span>
                          <span className="text-zinc-400">
                            {artist.score} pts • {artist.mentions} recap{artist.mentions === 1 ? "" : "s"}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-spotify to-blurple"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="glass-card rounded-2xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Flame className="h-5 w-5 text-pink-400" />
                  <h2 className="font-headline text-lg uppercase text-white">
                    Dominant Genres &amp; Platform Split
                  </h2>
                </div>
                <div className="space-y-2.5">
                  {insights.dominantGenres.map((g) => (
                    <div key={g.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-100">{g.name}</span>
                        <span className="font-mono text-zinc-400">{g.percentage}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-pink-500 to-blurple"
                          style={{ width: `${Math.max(10, g.percentage * 2.2)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-xl border border-white/[0.07] bg-[#121212]/80 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-spotify-bright">
                      <Disc3 className="h-3.5 w-3.5" />
                      stats.fm ({insights.platformSplit.statsfm})
                    </span>
                    <span className="text-pink-300">
                      Tunesimo ({insights.platformSplit.tunesimo})
                    </span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="bg-spotify"
                      style={{
                        width: `${Math.round(
                          (insights.platformSplit.statsfm / totalPlatformCount) * 100
                        )}%`,
                      }}
                    />
                    <div
                      className="bg-pink-500"
                      style={{
                        width: `${Math.round(
                          (insights.platformSplit.tunesimo / totalPlatformCount) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Music Twin / Compatibility Matcher */}
            <MusicTwinWidget
              members={members}
              twin={twin}
              selectedA={twinA}
              selectedB={twinB}
              onChangeA={(id) => updateTwinPair(id, twinB)}
              onChangeB={(id) => updateTwinPair(twinA, id)}
              loading={twinLoading}
            />
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
