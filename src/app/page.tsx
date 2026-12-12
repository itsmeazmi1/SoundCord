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
import {
  CountUpNumber,
  EqualizerIcon,
  MusicWatermark,
  SoundwaveDivider,
  SpinningVinylRing,
} from "@/components/MicroEffects";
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
      <div className="space-y-8">
        {/* High-Energy Current Week Hero Banner */}
        <div className="relative rounded-3xl p-[1.5px]">
          <div
            aria-hidden="true"
            className="glow-border-pulse pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-r from-[#8B5CF6]/70 via-[#38BDF8]/50 to-[#3B82F6]/70 opacity-85 blur-[1.5px]"
          />
          <section className="relative overflow-hidden rounded-[22px] border border-violet-500/20 bg-[#111226]/95 p-4 backdrop-blur-md sm:p-6 md:p-8">
            <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
            <div className="pointer-events-none absolute -right-20 -top-16 h-72 w-72 rounded-full bg-[#3B82F6]/20 blur-3xl" />
            <MusicWatermark
              variant="wave"
              className="absolute right-4 top-3 hidden h-20 w-40 sm:block"
            />

            <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center lg:gap-6">
              <div className="min-w-0 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-sky-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#38BDF8] opacity-80" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
                  </span>
                  <span>LIVE RECAP WINDOW</span>
                  <EqualizerIcon className="h-3" />
                </div>

                <div className="space-y-1.5">
                  <h1 className="font-headline text-2xl uppercase leading-tight text-[#F8FAFC] sm:text-4xl md:text-5xl">
                    WEEK {currentWeek.weekNumber} IS LIVE
                  </h1>
                  <p className="font-telemetry text-xs font-bold uppercase tracking-wide text-[#38BDF8] sm:text-base">
                    {currentWeek.fullRange.toUpperCase()}{" "}
                    <span className="text-[#A5B4FC]">
                      — {getMonthYearDisplay(currentWeek.monthYear).toUpperCase()}
                    </span>
                  </p>
                </div>

                {/* Participation Counter + Overlapping Avatars + Progress Bar */}
                <div className="max-w-xl space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    {currentWeekParticipants.length > 0 && (
                      <div className="flex -space-x-2">
                        {currentWeekParticipants.slice(0, 6).map((p) => (
                          <Link key={p.id} href={`/profile/${p.discordId || p.id}`}>
                            <img
                              src={p.avatarUrl}
                              alt={p.displayName}
                              title={p.displayName}
                              className="h-7 w-7 rounded-full object-cover ring-2 ring-[#111226] transition hover:scale-110"
                            />
                          </Link>
                        ))}
                      </div>
                    )}
                    <p className="font-telemetry text-xs font-bold uppercase tracking-wide text-[#CBD5E1]">
                      🔥 {currentWeekParticipants.length}{" "}
                      {currentWeekParticipants.length === 1 ? "MEMBER" : "MEMBERS"}{" "}
                      DROPPED THEIR RECAP THIS WEEK
                      {membersList.length > 0
                        ? ` (${currentWeekParticipants.length}/${membersList.length})`
                        : ""}
                    </p>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#090914]/80">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(6, participationPct)}%`,
                        background:
                          "linear-gradient(90deg, #8B5CF6 0%, #3B82F6 60%, #38BDF8 100%)",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Primary + Catch-Up CTAs */}
              <div className="flex w-full shrink-0 flex-col items-stretch gap-2.5 md:w-auto md:items-end">
                <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
                  <button
                    onClick={() => handleUploadAction(currentWeek)}
                    className="btn-primary-gradient inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-extrabold uppercase tracking-tight sm:w-auto sm:text-sm"
                  >
                    <Plus className="h-4 w-4 stroke-[2.75]" />
                    DROP THIS WEEK&apos;S RECAP
                  </button>
                  <Link
                    href="/leaderboards"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-violet-500/25 bg-[#090914]/60 px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#F8FAFC] transition hover:border-violet-400/50 hover:bg-[#171936] sm:w-auto"
                  >
                    <Trophy className="h-4 w-4 text-[#A5B4FC]" />
                    Server Wrapped
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => handleUploadAction(previousWeek)}
                  className="inline-flex items-center justify-center gap-1.5 py-1 text-xs font-medium text-[#CBD5E1]/80 transition hover:text-[#38BDF8] md:justify-end"
                >
                  <span>
                    Missed{" "}
                    <span className="font-telemetry text-[#A5B4FC]">
                      {previousWeek.tabLabel}
                    </span>
                    ? Catch up here
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {insights && <SoundwaveDivider className="my-4" />}

            {/* Mini Bento Telemetry Strip */}
            {insights && (
              <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
                <div className="rounded-2xl border border-violet-500/[0.16] bg-[#090914]/65 p-4">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                    <Crown className="h-3.5 w-3.5 text-violet-400" />
                    Server #1 Artist
                  </span>
                  <p className="mt-1.5 truncate text-base font-extrabold text-[#F8FAFC]">
                    {insights.topArtist?.name || "—"}
                  </p>
                  <p className="font-telemetry text-[11px] text-[#38BDF8]">
                    {insights.topArtist
                      ? `${insights.topArtist.mentions} RECAP${
                          insights.topArtist.mentions === 1 ? "" : "S"
                        }`
                      : "NO DATA YET"}
                  </p>
                </div>

                <div className="group rounded-2xl border border-violet-500/[0.16] bg-[#090914]/65 p-4">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                    {insights.topTrack ? (
                      <EqualizerIcon />
                    ) : (
                      <Disc3 className="h-3.5 w-3.5 text-violet-400" />
                    )}
                    Server #1 Track
                  </span>
                  <div className="mt-2 flex items-center gap-3">
                    {insights.topTrack?.artworkUrl && (
                      <div className="relative shrink-0">
                        <SpinningVinylRing
                          sizeClass="h-11 w-11"
                          className="absolute -right-2.5 top-0 opacity-80"
                        />
                        <div className="cd-sleeve relative z-10 h-10 w-10">
                          <img
                            src={insights.topTrack.artworkUrl}
                            alt={insights.topTrack.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-base font-extrabold text-[#F8FAFC]">
                        {insights.topTrack?.title || "—"}
                      </p>
                      <p className="truncate text-[11px] text-[#CBD5E1]">
                        {insights.topTrack?.artist || "—"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-violet-500/[0.16] bg-[#090914]/65 p-4">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                    <Flame className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Total Minutes
                  </span>
                  <p className="mt-1.5 text-base font-extrabold text-[#38BDF8]">
                    <CountUpNumber value={insights.totalMinutes} suffix=" MIN" />
                  </p>
                  <p className="font-telemetry text-[11px] text-[#A5B4FC]">
                    {insights.totalStreams.toLocaleString()} STREAMS
                  </p>
                </div>

                <div className="rounded-2xl border border-violet-500/[0.16] bg-[#090914]/65 p-4">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                    <Users className="h-3.5 w-3.5 text-blue-400" />
                    Top Genre
                  </span>
                  <p className="mt-1.5 truncate text-base font-extrabold text-[#F8FAFC]">
                    {insights.dominantGenres[0]?.name || "—"}
                  </p>
                  <p className="font-telemetry text-[11px] text-[#38BDF8]">
                    {insights.activeMembers} ACTIVE LISTENER
                    {insights.activeMembers === 1 ? "" : "S"}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Filter Bar */}
        <section className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
            {/* Tabs: Timeframe & Platform */}
            <div className="no-scrollbar flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible">
              <div className="inline-flex shrink-0 rounded-xl border border-violet-500/20 bg-[#090914]/75 p-1">
                {(["all", "weekly", "monthly"] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => {
                      setTimeframe(tf);
                      if (tf !== "weekly") setWeekNumber("all");
                    }}
                    className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition sm:px-3.5 ${
                      timeframe === tf
                        ? "btn-primary-gradient"
                        : "text-[#CBD5E1]/75 hover:text-white"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              <div className="inline-flex shrink-0 rounded-xl border border-violet-500/20 bg-[#090914]/75 p-1">
                {(["all", "tunesimo", "stats.fm"] as const).map((plat) => (
                  <button
                    key={plat}
                    onClick={() => setPlatform(plat)}
                    className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition sm:px-3.5 ${
                      platform === plat
                        ? plat === "tunesimo"
                          ? "bg-violet-500 text-white shadow-glowGreen"
                          : plat === "stats.fm"
                            ? "bg-blue-500 text-white shadow-glowBlurple"
                            : "bg-violet-500/25 text-[#F8FAFC]"
                        : "text-[#CBD5E1]/75 hover:text-white"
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
            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
              <div className="relative w-full min-w-0 sm:w-52 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#A5B4FC]/60 sm:top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Artist, track, genre..."
                  className="w-full rounded-xl border border-violet-500/20 bg-[#090914]/80 py-2 pl-8 pr-3 text-base text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#8B5CF6] sm:text-xs"
                />
              </div>

              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                aria-label="Filter by member"
                className="w-full min-w-0 rounded-xl border border-violet-500/20 bg-[#090914]/80 px-3 py-2 text-base font-medium text-[#CBD5E1] outline-none focus:border-[#3B82F6] sm:w-auto sm:text-xs"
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
                className="w-full min-w-0 rounded-xl border border-violet-500/20 bg-[#090914]/80 px-3 py-2 text-base font-medium text-[#CBD5E1] outline-none focus:border-[#3B82F6] sm:w-auto sm:text-xs"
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
            <div className="mt-3.5">
              <WeekTabs
                monthYear={monthYear}
                weekNumber={weekNumber}
                onSelectWeek={setWeekNumber}
              />
            </div>
          )}
        </section>

        <SoundwaveDivider />

        {/* Feed Bento Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-[460px] animate-pulse rounded-2xl border border-violet-500/15 bg-[#111226]/60"
              />
            ))}
          </div>
        ) : recaps.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center rounded-2xl py-16 text-center">
            <Filter className="mb-3 h-10 w-10 text-[#A5B4FC]/60" />
            <h3 className="font-headline text-lg text-[#F8FAFC]">
              No recaps match those filters
            </h3>
            <p className="mt-1 text-sm text-[#CBD5E1]">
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
              className="btn-primary-gradient mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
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
