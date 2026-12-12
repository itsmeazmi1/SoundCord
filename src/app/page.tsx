"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Crown,
  Disc3,
  Filter,
  Flame,
  Plus,
  Search,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import { CountUpNumber, EqualizerIcon } from "@/components/MicroEffects";
import { RecapCard } from "@/components/RecapCard";
import { RecapDetailModal } from "@/components/RecapDetailModal";
import { EditRecapModal, UploadModal } from "@/components/UploadModal";
import { WeekTabs } from "@/components/WeekTabs";
import {
  getCurrentCalendarWeek,
  getMonthYearDisplay,
  getPreviousCalendarWeek,
  type CalendarWeek,
} from "@/lib/weeks";
import type { MemberSummary, RecapDTO, ServerInsightsDTO } from "@/lib/types";

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  if (!y || !m) return ym;
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default function ServerFeedPage() {
  const { member, openAuthModal } = useAuth();
  const currentWeek = useMemo(() => getCurrentCalendarWeek(), []);
  const previousWeek = useMemo(() => getPreviousCalendarWeek(), []);

  const [recaps, setRecaps] = useState<RecapDTO[]>([]);
  const [currentWeekRecaps, setCurrentWeekRecaps] = useState<RecapDTO[]>([]);
  const [membersList, setMembersList] = useState<MemberSummary[]>([]);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [insights, setInsights] = useState<ServerInsightsDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const [timeframe, setTimeframe] = useState<"all" | "weekly" | "monthly">("weekly");
  const [platform, setPlatform] = useState<"all" | "tunesimo" | "stats.fm">("all");
  const [memberId, setMemberId] = useState<string>("all");
  const [monthYear, setMonthYear] = useState<string>(currentWeek.monthYear);
  const [weekNumber, setWeekNumber] = useState<string>(
    String(currentWeek.weekNumber)
  );
  const [search, setSearch] = useState("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadInitialWeek, setUploadInitialWeek] = useState<CalendarWeek | null>(
    currentWeek
  );
  const [selectedRecap, setSelectedRecap] = useState<RecapDTO | null>(null);
  const [editingRecap, setEditingRecap] = useState<RecapDTO | null>(null);

  useEffect(() => {
    fetch("/api/members", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { members: [] }))
      .then((d) => setMembersList(d.members ?? []))
      .catch(() => {});
  }, []);

  const fetchFeed = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (timeframe !== "all") params.set("timeframe", timeframe);
      if (platform !== "all") params.set("platform", platform);
      if (memberId !== "all") params.set("memberId", memberId);
      if (monthYear !== "all") params.set("monthYear", monthYear);
      if (timeframe === "weekly" && weekNumber !== "all") {
        params.set("weekNumber", weekNumber);
      }
      if (search.trim()) params.set("q", search.trim());

      const insightParams = new URLSearchParams({ timeframe, monthYear });
      if (timeframe === "weekly" && weekNumber !== "all") {
        insightParams.set("weekNumber", weekNumber);
      }

      const [recapRes, insightRes, weekPulseRes] = await Promise.all([
        fetch(`/api/recaps?${params.toString()}`, { cache: "no-store" }),
        fetch(`/api/insights?${insightParams.toString()}`, {
          cache: "no-store",
        }),
        fetch(
          `/api/recaps?timeframe=weekly&monthYear=${encodeURIComponent(
            currentWeek.monthYear
          )}&weekNumber=${currentWeek.weekNumber}`,
          { cache: "no-store" }
        ),
      ]);

      if (recapRes.ok) {
        const data = await recapRes.json();
        setRecaps(data.recaps ?? []);
        setAvailableMonths(data.availableMonths ?? []);
      }
      if (insightRes.ok) {
        const insightData = await insightRes.json();
        setInsights(insightData.insights ?? null);
      }
      if (weekPulseRes.ok) {
        const weekData = await weekPulseRes.json();
        setCurrentWeekRecaps(weekData.recaps ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [
    timeframe,
    platform,
    memberId,
    monthYear,
    weekNumber,
    search,
    currentWeek.monthYear,
    currentWeek.weekNumber,
  ]);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const targetRecapId = params.get("recap");
    if (!targetRecapId) return;

    const existing = recaps.find((r) => r.id === targetRecapId);
    if (existing) {
      setSelectedRecap(existing);
      return;
    }

    fetch(`/api/recaps/${encodeURIComponent(targetRecapId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.recap) setSelectedRecap(d.recap);
      })
      .catch(() => {});
  }, [recaps]);

  const handleUploadAction = (targetWeek: CalendarWeek = currentWeek) => {
    if (!member) {
      openAuthModal("Log in with Discord to upload your Tunesimo or stats.fm recap.");
      return;
    }
    setUploadInitialWeek(targetWeek);
    setUploadOpen(true);
  };

  const handleToggleReaction = async (recapId: string, emoji: string) => {
    const res = await fetch(`/api/recaps/${recapId}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    });
    if (res.status === 401) {
      openAuthModal("Log in with Discord to react to recaps.");
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setRecaps((prev) =>
      prev.map((r) => (r.id === recapId ? { ...r, reactions: data.reactions } : r))
    );
    setSelectedRecap((prev) =>
      prev && prev.id === recapId ? { ...prev, reactions: data.reactions } : prev
    );
  };

  const handleAddComment = async (recapId: string, content: string) => {
    const res = await fetch(`/api/recaps/${recapId}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (res.status === 401) {
      openAuthModal("Log in with Discord to post comments.");
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setRecaps((prev) =>
      prev.map((r) =>
        r.id === recapId ? { ...r, comments: [...r.comments, data.comment] } : r
      )
    );
    setSelectedRecap((prev) =>
      prev && prev.id === recapId
        ? { ...prev, comments: [...prev.comments, data.comment] }
        : prev
    );
  };

  const handleEditComment = async (
    recapId: string,
    commentId: string,
    content: string
  ) => {
    const res = await fetch(`/api/recaps/${recapId}/comment/${commentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setRecaps((prev) =>
      prev.map((r) =>
        r.id === recapId
          ? {
              ...r,
              comments: r.comments.map((c) =>
                c.id === commentId ? data.comment : c
              ),
            }
          : r
      )
    );
    setSelectedRecap((prev) =>
      prev && prev.id === recapId
        ? {
            ...prev,
            comments: prev.comments.map((c) =>
              c.id === commentId ? data.comment : c
            ),
          }
        : prev
    );
  };

  const handleDeleteComment = async (recapId: string, commentId: string) => {
    const res = await fetch(`/api/recaps/${recapId}/comment/${commentId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setRecaps((prev) =>
      prev.map((r) =>
        r.id === recapId
          ? { ...r, comments: r.comments.filter((c) => c.id !== commentId) }
          : r
      )
    );
    setSelectedRecap((prev) =>
      prev && prev.id === recapId
        ? {
            ...prev,
            comments: prev.comments.filter((c) => c.id !== commentId),
          }
        : prev
    );
  };

  const handleDeleteRecap = async (recapId: string) => {
    const res = await fetch(`/api/recaps/${recapId}`, { method: "DELETE" });
    if (res.ok) {
      setRecaps((prev) => prev.filter((r) => r.id !== recapId));
    }
  };

  const handleRecapUpdated = (updated: RecapDTO) => {
    setRecaps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSelectedRecap((prev) =>
      prev && prev.id === updated.id ? updated : prev
    );
  };

  const currentWeekParticipants = useMemo(() => {
    const map = new Map<string, MemberSummary>();
    for (const r of currentWeekRecaps) {
      if (!map.has(r.member.id)) map.set(r.member.id, r.member);
    }
    return Array.from(map.values());
  }, [currentWeekRecaps]);

  const participationPct =
    membersList.length > 0
      ? Math.min(
          100,
          Math.round((currentWeekParticipants.length / membersList.length) * 100)
        )
      : currentWeekParticipants.length > 0
        ? 100
        : 0;

  return (
    <AppShell onOpenUpload={() => handleUploadAction(currentWeek)}>
      <div className="space-y-6">
        {/* High-Energy Current Week Hero Banner */}
        <div className="relative rounded-3xl p-[1.5px]">
          <div
            aria-hidden="true"
            className="glow-border-pulse pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-r from-spotify/65 via-blurple/65 to-spotify/55 opacity-80 blur-[1px]"
          />
          <section className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#161c19] via-[#17171d] to-[#151624] p-6 sm:p-7">
            <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-spotify/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-blurple/15 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-spotify/35 bg-spotify/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-spotify-bright">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-spotify opacity-80" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-spotify" />
                  </span>
                  LIVE RECAP WINDOW
                </div>

                <div className="space-y-1.5">
                  <h1 className="font-headline text-3xl uppercase leading-none text-white sm:text-4xl">
                    WEEK {currentWeek.weekNumber} IS LIVE
                  </h1>
                  <p className="font-telemetry text-sm font-bold uppercase tracking-wide text-spotify-bright sm:text-base">
                    {currentWeek.fullRange.toUpperCase()}{" "}
                    <span className="text-zinc-400">
                      — {getMonthYearDisplay(currentWeek.monthYear).toUpperCase()}
                    </span>
                  </p>
                </div>

                {/* Participation Counter + Overlapping Avatars + Progress Bar */}
                <div className="max-w-xl space-y-2 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    {currentWeekParticipants.length > 0 && (
                      <div className="flex -space-x-2">
                        {currentWeekParticipants.slice(0, 6).map((p) => (
                          <Link key={p.id} href={`/members/${p.id}`}>
                            <img
                              src={p.avatarUrl}
                              alt={p.displayName}
                              title={p.displayName}
                              className="h-7 w-7 rounded-full object-cover ring-2 ring-[#17171d] transition hover:scale-110"
                            />
                          </Link>
                        ))}
                      </div>
                    )}
                    <p className="font-telemetry text-xs font-bold uppercase tracking-wide text-zinc-200">
                      🔥 {currentWeekParticipants.length}{" "}
                      {currentWeekParticipants.length === 1 ? "MEMBER" : "MEMBERS"}{" "}
                      DROPPED THEIR RECAP THIS WEEK
                      {membersList.length > 0
                        ? ` (${currentWeekParticipants.length}/${membersList.length})`
                        : ""}
                    </p>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-spotify via-emerald-400 to-blurple transition-all duration-700"
                      style={{ width: `${Math.max(6, participationPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Primary + Catch-Up CTAs */}
              <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => handleUploadAction(currentWeek)}
                    className="inline-flex items-center gap-2 rounded-xl bg-spotify px-5 py-3 text-sm font-extrabold uppercase tracking-tight text-black shadow-glowGreen transition hover:scale-[1.02] hover:bg-spotify-bright"
                  >
                    <Plus className="h-4 w-4 stroke-[2.75]" />
                    DROP THIS WEEK&apos;S RECAP
                  </button>
                  <Link
                    href="/leaderboards"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-white/10"
                  >
                    <Trophy className="h-4 w-4 text-amber-400" />
                    Server Wrapped
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => handleUploadAction(previousWeek)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-spotify-bright"
                >
                  <span>
                    Missed{" "}
                    <span className="font-telemetry text-zinc-300">
                      {previousWeek.tabLabel}
                    </span>
                    ? Catch up here
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Mini Bento Telemetry Strip */}
            {insights && (
              <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <Crown className="h-3.5 w-3.5 text-amber-400" />
                    Server #1 Artist
                  </span>
                  <p className="mt-1 truncate text-base font-extrabold text-white">
                    {insights.topArtist?.name || "—"}
                  </p>
                  <p className="font-telemetry text-[11px] text-zinc-400">
                    {insights.topArtist
                      ? `${insights.topArtist.mentions} RECAP${
                          insights.topArtist.mentions === 1 ? "" : "S"
                        }`
                      : "NO DATA YET"}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    {insights.topTrack ? (
                      <EqualizerIcon />
                    ) : (
                      <Disc3 className="h-3.5 w-3.5 text-pink-400" />
                    )}
                    Server #1 Track
                  </span>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    {insights.topTrack?.artworkUrl && (
                      <img
                        src={insights.topTrack.artworkUrl}
                        alt={insights.topTrack.title}
                        className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-base font-extrabold text-white">
                        {insights.topTrack?.title || "—"}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {insights.topTrack?.artist || "—"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <Flame className="h-3.5 w-3.5 text-spotify" />
                    Total Minutes
                  </span>
                  <p className="mt-1 text-base font-extrabold text-spotify-bright">
                    <CountUpNumber value={insights.totalMinutes} suffix=" MIN" />
                  </p>
                  <p className="font-telemetry text-[11px] text-zinc-400">
                    {insights.totalStreams.toLocaleString()} STREAMS
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <Users className="h-3.5 w-3.5 text-blurple-bright" />
                    Top Genre
                  </span>
                  <p className="mt-1 truncate text-base font-extrabold text-white">
                    {insights.dominantGenres[0]?.name || "—"}
                  </p>
                  <p className="font-telemetry text-[11px] text-zinc-400">
                    {insights.activeMembers} ACTIVE LISTENER
                    {insights.activeMembers === 1 ? "" : "S"}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Filter Bar */}
        <section className="glass-card rounded-2xl p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Tabs: Timeframe & Platform */}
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

              <div className="inline-flex rounded-xl border border-white/10 bg-[#121212] p-1">
                {(["all", "tunesimo", "stats.fm"] as const).map((plat) => (
                  <button
                    key={plat}
                    onClick={() => setPlatform(plat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      platform === plat
                        ? plat === "tunesimo"
                          ? "bg-pink-500 text-white"
                          : plat === "stats.fm"
                            ? "bg-spotify text-black"
                            : "bg-white/15 text-white"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {plat === "all"
                      ? "All Apps"
                      : plat === "tunesimo"
                        ? "Tunesimo"
                        : "stats.fm"}
                  </button>
                ))}
              </div>
            </div>

            {/* Member, Month/Year & Search */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-48 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Artist, track, genre..."
                  className="w-full rounded-xl border border-white/10 bg-[#121212] py-2 pl-8 pr-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-spotify"
                />
              </div>

              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                aria-label="Filter by member"
                className="rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs font-medium text-zinc-200 outline-none focus:border-blurple"
              >
                <option value="all">All Members</option>
                {membersList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} (@{m.username})
                  </option>
                ))}
              </select>

              <select
                value={monthYear}
                onChange={(e) => {
                  setMonthYear(e.target.value);
                  setWeekNumber("all");
                }}
                aria-label="Filter by month"
                className="rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs font-medium text-zinc-200 outline-none focus:border-blurple"
              >
                <option value="all">All Months</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {timeframe === "weekly" && (
            <div className="mt-3">
              <WeekTabs
                monthYear={monthYear}
                weekNumber={weekNumber}
                onSelectWeek={setWeekNumber}
              />
            </div>
          )}
        </section>

        {/* Feed Bento Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-[460px] animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
              />
            ))}
          </div>
        ) : recaps.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center rounded-2xl py-16 text-center">
            <Filter className="mb-3 h-10 w-10 text-zinc-500" />
            <h3 className="text-lg font-bold text-white">
              No recaps match those filters
            </h3>
            <p className="mt-1 text-sm text-zinc-400">
              Try clearing a filter or upload the first wrap for this period.
            </p>
            <button
              onClick={() => {
                setTimeframe("all");
                setPlatform("all");
                setMemberId("all");
                setMonthYear("all");
                setWeekNumber("all");
                setSearch("");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blurple px-4 py-2 text-xs font-bold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {recaps.map((recap) => (
              <RecapCard
                key={recap.id}
                recap={recap}
                onToggleReaction={handleToggleReaction}
                onAddComment={handleAddComment}
                onEditComment={handleEditComment}
                onDeleteComment={handleDeleteComment}
                onEditRecap={(r) => setEditingRecap(r)}
                onDeleteRecap={handleDeleteRecap}
                onOpenDetail={(r) => setSelectedRecap(r)}
              />
            ))}
          </div>
        )}
      </div>

      <UploadModal
        open={uploadOpen}
        initialWeek={uploadInitialWeek}
        onClose={() => setUploadOpen(false)}
        onSuccess={() => {
          fetchFeed();
        }}
      />

      <EditRecapModal
        recap={editingRecap}
        onClose={() => setEditingRecap(null)}
        onSaved={handleRecapUpdated}
      />

      <RecapDetailModal
        recap={selectedRecap}
        onClose={() => setSelectedRecap(null)}
        onToggleReaction={handleToggleReaction}
        onAddComment={handleAddComment}
        onEditComment={handleEditComment}
        onDeleteComment={handleDeleteComment}
        onEditRecap={(r) => setEditingRecap(r)}
        onDelete={handleDeleteRecap}
      />
    </AppShell>
  );
}
