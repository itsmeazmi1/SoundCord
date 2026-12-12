"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import { ReviewComposerModal } from "@/components/ReviewComposerModal";
import type { MemberSummary, ReviewDTO } from "@/lib/types";

interface MemberReviewsPayload {
  member: MemberSummary;
  stats: {
    totalReviews: number;
    averageRating: number;
  };
  items: ReviewDTO[];
}

export default function MemberReviewsPage({
  params,
}: {
  params: Promise<{ discordId: string }>;
}) {
  const { discordId } = use(params);
  const { member: currentMember, openAuthModal } = useAuth();

  const [data, setData] = useState<MemberReviewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedArtist, setSelectedArtist] = useState<string>("all");
  const [expandedItemIds, setExpandedItemIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedCommentIds, setExpandedCommentIds] = useState<
    Record<string, boolean>
  >({});

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<ReviewDTO | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const loadMemberReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/reviews/member/${encodeURIComponent(discordId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = (await res.json()) as MemberReviewsPayload;
        setData(json);
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [discordId]);

  useEffect(() => {
    loadMemberReviews();
  }, [loadMemberReviews]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePreview = (id: string, previewUrl: string) => {
    if (playingId === id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(previewUrl);
    audio.volume = 0.7;
    audio.addEventListener("ended", () => setPlayingId(null));
    audioRef.current = audio;
    audio
      .play()
      .then(() => setPlayingId(id))
      .catch(() => setPlayingId(null));
  };

  const toggleTracks = (id: string) => {
    setExpandedItemIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenNewReview = () => {
    if (!currentMember) {
      openAuthModal("Sign in with Discord to write reviews.");
      return;
    }
    setEditingReview(null);
    setComposerOpen(true);
  };

  const handleEditReview = (review: ReviewDTO) => {
    setEditingReview(review);
    setComposerOpen(true);
  };

  const artistOptions = useMemo(() => {
    if (!data) return [];
    const counts = new Map<string, { label: string; count: number }>();
    for (const item of data.items) {
      const clean = item.artist.trim() || "Unknown Artist";
      const key = clean.toLowerCase();
      const existing = counts.get(key) ?? { label: clean, count: 0 };
      existing.count += 1;
      counts.set(key, existing);
    }
    return Array.from(counts.entries())
      .map(([key, val]) => ({ key, label: val.label, count: val.count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [data]);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    if (selectedArtist === "all") return data.items;
    return data.items.filter(
      (item) => item.artist.trim().toLowerCase() === selectedArtist
    );
  }, [data, selectedArtist]);

  const isOwner = Boolean(
    currentMember && data && currentMember.id === data.member.id
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-5">
        <Link
          href="/reviews"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5B4FC] transition hover:text-[#38BDF8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Reviewers
        </Link>

        {loading ? (
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-3xl bg-[#111226]/70" />
            <div className="h-44 animate-pulse rounded-2xl bg-[#111226]/60" />
          </div>
        ) : !data ? (
          <div className="glass-card rounded-3xl p-12 text-center">
            <p className="font-headline text-lg text-[#F8FAFC]">
              Reviewer not found
            </p>
            <Link
              href="/reviews"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] hover:underline"
            >
              Return to Reviews
            </Link>
          </div>
        ) : (
          <>
            {/* Clean Reviewer Summary Header */}
            <section className="glass-card rounded-3xl p-4 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                  <img
                    src={data.member.avatarUrl}
                    alt={data.member.displayName}
                    className="h-12 w-12 shrink-0 rounded-full object-cover sm:h-14 sm:w-14"
                    style={{
                      boxShadow: `0 0 0 2px #111226, 0 0 0 4px ${
                        data.member.accentColor || "#8B5CF6"
                      }`,
                    }}
                  />
                  <div className="min-w-0">
                    <Link
                      href={`/profile/${
                        data.member.discordId || data.member.id
                      }`}
                      className="font-headline block truncate text-lg text-[#F8FAFC] transition hover:text-[#38BDF8] sm:text-2xl"
                    >
                      {data.member.displayName}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-[#CBD5E1]/80">
                      @{data.member.username} • {data.stats.totalReviews}{" "}
                      {data.stats.totalReviews === 1 ? "Review" : "Reviews"}
                    </p>
                  </div>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
                  {artistOptions.length > 0 && (
                    <select
                      value={selectedArtist}
                      onChange={(e) => setSelectedArtist(e.target.value)}
                      aria-label="Filter reviews by artist"
                      className="w-full min-w-0 rounded-xl border border-violet-500/20 bg-[#090914]/80 px-3.5 py-2 text-base font-semibold text-[#F8FAFC] outline-none transition focus:border-[#38BDF8]/50 sm:w-auto sm:text-xs"
                    >
                      <option value="all" className="bg-[#111226]">
                        All Artists ({artistOptions.length})
                      </option>
                      {artistOptions.map((opt) => (
                        <option
                          key={opt.key}
                          value={opt.key}
                          className="bg-[#111226]"
                        >
                          {opt.label} ({opt.count})
                        </option>
                      ))}
                    </select>
                  )}

                  {isOwner && (
                    <button
                      type="button"
                      onClick={handleOpenNewReview}
                      className="btn-primary-gradient inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold uppercase sm:w-auto"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Write a Review
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Unified Songs Section (releases, singles, and expandable track scores) */}
            {filteredItems.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#CBD5E1]/80">
                {data.stats.totalReviews === 0
                  ? `${data.member.displayName} hasn't posted any reviews yet.`
                  : "No reviews found for this artist."}
              </div>
            ) : (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 px-1 text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                  <Music2 className="h-3.5 w-3.5" />
                  Reviews ({filteredItems.length})
                </h2>

                <div className="grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredItems.map((item) => {
                    const isExpanded = Boolean(expandedItemIds[item.id]);
                    const isPlaying = playingId === item.itunesId;
                    return (
                      <article
                        key={item.id}
                        className="glass-card rounded-2xl p-4"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-3">
                            {item.previewUrl ? (
                              <button
                                type="button"
                                onClick={() =>
                                  togglePreview(item.itunesId, item.previewUrl!)
                                }
                                title={
                                  isPlaying
                                    ? "Pause 30s preview"
                                    : "Play 30s preview"
                                }
                                className="group/art relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-white/10"
                              >
                                {item.artworkUrl ? (
                                  <img
                                    src={item.artworkUrl}
                                    alt={item.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-violet-500/20">
                                    <Music2 className="h-5 w-5 text-[#A5B4FC]" />
                                  </div>
                                )}
                                <span
                                  className={`absolute inset-0 flex items-center justify-center bg-black/50 text-white transition ${
                                    isPlaying
                                      ? "opacity-100"
                                      : "opacity-0 group-hover/art:opacity-100"
                                  }`}
                                >
                                  {isPlaying ? (
                                    <Pause className="h-4 w-4 fill-current" />
                                  ) : (
                                    <Play className="h-4 w-4 fill-current" />
                                  )}
                                </span>
                              </button>
                            ) : (
                              <Link
                                href={`/reviews/${item.itemType}/${encodeURIComponent(
                                  item.itunesId
                                )}`}
                                className="shrink-0"
                              >
                                {item.artworkUrl ? (
                                  <img
                                    src={item.artworkUrl}
                                    alt={item.title}
                                    className="h-12 w-12 rounded-lg border border-white/10 object-cover transition hover:scale-[1.03]"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-violet-500/20">
                                    <Music2 className="h-5 w-5 text-[#A5B4FC]" />
                                  </div>
                                )}
                              </Link>
                            )}

                            <div className="min-w-0">
                              <Link
                                href={`/reviews/${item.itemType}/${encodeURIComponent(
                                  item.itunesId
                                )}`}
                                className="font-headline block truncate text-sm text-[#F8FAFC] transition hover:text-[#38BDF8]"
                                title={item.title}
                              >
                                {item.title}
                              </Link>
                              <p className="truncate text-xs font-medium text-[#CBD5E1]/75">
                                {item.artist}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleEditReview(item)}
                                title="Edit review"
                                aria-label={`Edit ${item.title}`}
                                className="rounded-lg p-1 text-[#A5B4FC]/70 transition hover:bg-violet-500/15 hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <span className="font-telemetry rounded-lg border border-violet-500/25 bg-[#090914]/70 px-2 py-1 text-xs font-black text-[#F8FAFC]">
                              {item.overallRating.toFixed(1)}
                              <span className="text-[10px] font-semibold text-[#A5B4FC]">
                                /10
                              </span>
                            </span>
                          </div>
                        </div>

                        {item.comment && (
                          <div className="mt-2.5">
                            <p
                              className={`text-xs leading-relaxed text-[#CBD5E1]/90 ${
                                expandedCommentIds[item.id] ? "" : "line-clamp-2"
                              }`}
                            >
                              {item.comment}
                            </p>
                            {item.comment.length > 90 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCommentIds((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className="mt-1 text-[11px] font-semibold text-[#A5B4FC]/80 hover:text-[#38BDF8]"
                              >
                                {expandedCommentIds[item.id]
                                  ? "Show less"
                                  : "Read full remark"}
                              </button>
                            )}
                          </div>
                        )}

                        {item.trackRatings.length > 0 && (() => {
                          const remarkCount = item.trackRatings.filter(
                            (tr) => Boolean(tr.note?.trim())
                          ).length;
                          return (
                          <div className="mt-2.5 border-t border-violet-500/[0.1] pt-2">
                            <button
                              type="button"
                              onClick={() => toggleTracks(item.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A5B4FC] transition hover:text-[#38BDF8]"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                              <span>
                                {item.trackRatings.length}{" "}
                                {item.trackRatings.length === 1
                                  ? "song scored"
                                  : "songs scored"}
                                {remarkCount > 0
                                  ? ` • ${remarkCount} ${
                                      remarkCount === 1 ? "remark" : "remarks"
                                    }`
                                  : ""}
                              </span>
                            </button>

                            {isExpanded && (
                              <div className="mt-2 divide-y divide-violet-500/[0.1] rounded-xl border border-violet-500/15 bg-[#090914]/55">
                                {item.trackRatings.map((tr) => (
                                  <div
                                    key={tr.id}
                                    className="px-3 py-1.5 text-[11px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="min-w-0 truncate">
                                        <span className="font-telemetry mr-1.5 text-[#A5B4FC]/60">
                                          {String(tr.trackNumber).padStart(
                                            2,
                                            "0"
                                          )}
                                        </span>
                                        <Link
                                          href={`/reviews/song/${encodeURIComponent(
                                            tr.trackId
                                          )}`}
                                          className="font-semibold text-[#F8FAFC] hover:text-[#38BDF8]"
                                        >
                                          {tr.trackTitle}
                                        </Link>
                                      </div>

                                      <div className="flex shrink-0 items-center gap-1.5">
                                        {isOwner && (
                                          <button
                                            type="button"
                                            onClick={() => handleEditReview(item)}
                                            title={`Edit ${tr.trackTitle} score`}
                                            aria-label={`Edit ${tr.trackTitle}`}
                                            className="rounded p-0.5 text-[#A5B4FC]/60 transition hover:bg-violet-500/15 hover:text-white"
                                          >
                                            <Pencil className="h-3 w-3" />
                                          </button>
                                        )}
                                        <span className="font-telemetry font-bold text-[#38BDF8]">
                                          {tr.rating.toFixed(1)}
                                        </span>
                                      </div>
                                    </div>
                                    {tr.note && (
                                      <p className="mt-0.5 pl-5 text-[11px] leading-snug text-[#CBD5E1]/75">
                                        {tr.note}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          );
                        })()}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <ReviewComposerModal
        open={composerOpen}
        initialReview={editingReview}
        onClose={() => {
          setComposerOpen(false);
          setEditingReview(null);
        }}
        onSaved={() => {
          loadMemberReviews();
        }}
      />
    </AppShell>
  );
}
