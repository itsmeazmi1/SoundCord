"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Crown,
  Disc3,
  MessageSquare,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  ThumbsDown,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import {
  MusicWatermark,
  SoundwaveDivider,
  SpinningVinylRing,
} from "@/components/MicroEffects";
import { ReviewComposerModal } from "@/components/ReviewComposerModal";
import { StyledDisplayName } from "@/components/StyledDisplayName";
import type {
  AlbumTrackLeaderboardEntry,
  ReviewDTO,
  ReviewItemType,
} from "@/lib/types";

interface ReviewDetailPayload {
  item: {
    itemType: ReviewItemType;
    itunesId: string;
    title: string;
    artist: string;
    artworkUrl: string;
    previewUrl: string | null;
    serverAverage: number;
    reviewCount: number;
  };
  trackLeaderboard: AlbumTrackLeaderboardEntry[];
  reviews: ReviewDTO[];
  myReview: ReviewDTO | null;
}

export default function ReviewDetailPage({
  params,
}: {
  params: Promise<{ itemType: string; itunesId: string }>;
}) {
  const { itemType, itunesId } = use(params);
  const router = useRouter();
  const { member, openAuthModal } = useAuth();

  const [detail, setDetail] = useState<ReviewDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [expandedReviewIds, setExpandedReviewIds] = useState<Record<string, boolean>>({});
  const [deleting, setDeleting] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/reviews/${encodeURIComponent(itemType)}/${encodeURIComponent(itunesId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as ReviewDetailPayload;
        setDetail(data);
      } else {
        setDetail(null);
      }
    } finally {
      setLoading(false);
    }
  }, [itemType, itunesId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePreview = () => {
    const url = detail?.item.previewUrl;
    if (!url) return;
    if (!audioRef.current) {
      const audio = new Audio(url);
      audio.volume = 0.7;
      audio.addEventListener("ended", () => setIsPlaying(false));
      audioRef.current = audio;
    }
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const { favoriteTrackId, lowestTrackId } = useMemo(() => {
    const list = detail?.trackLeaderboard ?? [];
    if (list.length === 0) return { favoriteTrackId: null, lowestTrackId: null };
    const sorted = [...list].sort(
      (a, b) => b.averageRating - a.averageRating || a.trackNumber - b.trackNumber
    );
    const fav = sorted[0]?.trackId ?? null;
    const low =
      sorted.length > 1 &&
      sorted[sorted.length - 1].averageRating < sorted[0].averageRating
        ? sorted[sorted.length - 1].trackId
        : null;
    return { favoriteTrackId: fav, lowestTrackId: low };
  }, [detail?.trackLeaderboard]);

  const handleOpenReviewComposer = () => {
    if (!member) {
      openAuthModal("Sign in with Discord to review this release.");
      return;
    }
    setComposerOpen(true);
  };

  const handleDeleteMyReview = async () => {
    if (!detail?.myReview) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/reviews/${encodeURIComponent(itemType)}/${encodeURIComponent(itunesId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        if (detail.reviews.length <= 1) {
          router.push("/reviews");
        } else {
          loadDetail();
        }
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <Link
          href="/reviews"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5B4FC] hover:text-[#38BDF8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Server Reviews
        </Link>

        {loading ? (
          <div className="h-72 animate-pulse rounded-3xl bg-[#111226]/70" />
        ) : !detail ? (
          <div className="glass-card rounded-3xl p-12 text-center">
            <h1 className="font-headline text-xl text-[#F8FAFC]">
              No reviews found for this release
            </h1>
            <Link
              href="/reviews"
              className="btn-primary-gradient mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            >
              Browse All Reviews
            </Link>
          </div>
        ) : (
          <>
            {/* Release Hero Spotlight */}
            <section className="glass-card relative overflow-hidden rounded-3xl p-4 sm:p-6 md:p-8">
              <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
              <div className="pointer-events-none absolute -right-24 -top-16 h-64 w-64 rounded-full bg-[#3B82F6]/20 blur-3xl" />
              <MusicWatermark variant="wave" className="absolute right-4 top-3 hidden h-20 w-40 sm:block" />

              <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
                  <div className="relative shrink-0 self-start">
                    <SpinningVinylRing
                      sizeClass="h-24 w-24 sm:h-36 sm:w-36"
                      className="absolute -right-6 top-0 opacity-90 sm:-right-8"
                    />
                    {detail.item.artworkUrl ? (
                      <div className="cd-sleeve relative z-10 h-24 w-24 sm:h-36 sm:w-36">
                        <img
                          src={detail.item.artworkUrl}
                          alt={detail.item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="cd-sleeve relative z-10 flex h-24 w-24 items-center justify-center bg-violet-500/20 sm:h-36 sm:w-36">
                        <Disc3 className="h-10 w-10 text-[#A5B4FC] sm:h-12 sm:w-12" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-2 sm:pl-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-400/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                      {detail.item.itemType === "album" ? (
                        <Disc3 className="h-3 w-3" />
                      ) : (
                        <Music2 className="h-3 w-3" />
                      )}
                      {detail.item.itemType === "album" ? "Album Verdict" : "Song Verdict"}
                    </span>

                    <h1 className="font-headline text-2xl text-[#F8FAFC] sm:text-4xl">
                      {detail.item.title}
                    </h1>
                    <p className="text-base font-semibold text-[#CBD5E1]">
                      {detail.item.artist}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {detail.item.itemType === "song" && detail.item.previewUrl && (
                        <button
                          type="button"
                          onClick={togglePreview}
                          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-400/15 px-3.5 py-2 text-xs font-bold text-[#38BDF8] transition hover:bg-sky-400/25"
                        >
                          {isPlaying ? (
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-current" />
                          )}
                          <span>
                            {isPlaying ? "Pause 30s Preview" : "Play 30s Preview"}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleOpenReviewComposer}
                        className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold uppercase"
                      >
                        {detail.myReview ? (
                          <>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit Your Review
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Rate &amp; Review
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Big Server Average Score Badge */}
                <div className="flex shrink-0 flex-col items-start rounded-2xl border border-violet-400/35 bg-[#090914]/80 px-6 py-5 text-left lg:items-center lg:text-center">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#A5B4FC]">
                    Server Average Score
                  </span>
                  <div className="font-telemetry mt-1 flex items-baseline gap-1.5">
                    <span className="bg-gradient-to-r from-[#A78BFA] via-[#38BDF8] to-[#60A5FA] bg-clip-text text-4xl font-black text-transparent sm:text-5xl">
                      {detail.item.serverAverage.toFixed(1)}
                    </span>
                    <span className="text-lg font-bold text-[#A5B4FC]/80">/ 10</span>
                  </div>
                  <span className="font-telemetry mt-1 text-xs text-[#CBD5E1]">
                    Across {detail.item.reviewCount} member review
                    {detail.item.reviewCount === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            </section>

            {/* Album Server Track-by-Track Leaderboard */}
            {detail.item.itemType === "album" && detail.trackLeaderboard.length > 0 && (
              <section className="glass-card rounded-3xl p-4 sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Music2 className="h-5 w-5 text-[#38BDF8]" />
                    <h2 className="font-headline text-lg uppercase text-[#F8FAFC]">
                      Server Track-by-Track Leaderboard
                    </h2>
                  </div>
                  <span className="font-telemetry text-xs text-[#A5B4FC]">
                    AVERAGED FROM ALL MEMBER SCORES
                  </span>
                </div>

                <div className="space-y-2.5">
                  {detail.trackLeaderboard.map((tr) => {
                    const isFavorite = tr.trackId === favoriteTrackId;
                    const isLowest = tr.trackId === lowestTrackId;
                    const widthPct = Math.max(10, Math.round((tr.averageRating / 10) * 100));

                    return (
                      <div
                        key={tr.trackId}
                        className={`rounded-2xl border p-3.5 transition ${
                          isFavorite
                            ? "border-violet-400/50 bg-gradient-to-r from-[#8B5CF6]/15 to-[#3B82F6]/10"
                            : isLowest
                              ? "border-rose-400/25 bg-rose-500/[0.04]"
                              : "border-violet-500/[0.14] bg-[#090914]/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="font-telemetry w-6 shrink-0 text-xs font-bold text-[#A5B4FC]">
                              {String(tr.trackNumber).padStart(2, "0")}
                            </span>
                            <span className="truncate text-sm font-bold text-[#F8FAFC]">
                              {tr.trackTitle}
                            </span>

                            {isFavorite && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                                <Crown className="h-3 w-3" />
                                #1 Server Favorite
                              </span>
                            )}
                            {isLowest && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                                <ThumbsDown className="h-3 w-3" />
                                Lowest Rated
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-telemetry text-[11px] text-[#A5B4FC]/80">
                              {tr.ratingCount} vote{tr.ratingCount === 1 ? "" : "s"}
                            </span>
                            <span className="font-telemetry rounded-lg border border-violet-400/30 bg-violet-500/15 px-2.5 py-1 text-xs font-black text-[#38BDF8]">
                              {tr.averageRating.toFixed(1)} / 10
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#090914]/90">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${widthPct}%`,
                              background: isLowest
                                ? "linear-gradient(90deg, #F43F5E 0%, #FB7185 100%)"
                                : "linear-gradient(90deg, #8B5CF6 0%, #3B82F6 60%, #38BDF8 100%)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <SoundwaveDivider />

            {/* Individual Member Reviews */}
            <section className="space-y-4">
              <h2 className="font-headline flex items-center gap-2 text-lg uppercase text-[#F8FAFC]">
                <MessageSquare className="h-5 w-5 text-[#A78BFA]" />
                Member Reviews ({detail.reviews.length})
              </h2>

              <div className="space-y-4">
                {detail.reviews.map((rev) => {
                  const isMine = Boolean(member && member.id === rev.memberId);
                  const isExpanded = Boolean(expandedReviewIds[rev.id]);

                  return (
                    <article
                      key={rev.id}
                      className="glass-card rounded-2xl p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <Link
                          href={`/profile/${rev.member.discordId || rev.member.id}`}
                          className="flex items-center gap-3"
                        >
                          <img
                            src={rev.member.avatarUrl}
                            alt={rev.member.displayName}
                            className="h-11 w-11 rounded-full object-cover ring-2 ring-violet-400/40"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <StyledDisplayName
                                displayName={rev.member.displayName}
                                nameFont={rev.member.nameFont}
                                nameGradientStart={rev.member.nameGradientStart}
                                nameGradientEnd={rev.member.nameGradientEnd}
                                className="text-sm hover:underline"
                              />
                              <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-[#A5B4FC]">
                                @{rev.member.username}
                              </span>
                            </div>
                            <p className="font-telemetry text-[11px] text-[#A5B4FC]/75">
                              {new Date(rev.updatedAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </p>
                          </div>
                        </Link>

                        <div className="flex items-center gap-2.5">
                          <span className="btn-primary-gradient font-telemetry rounded-xl px-3.5 py-1.5 text-sm font-black">
                            {rev.overallRating.toFixed(1)} / 10
                          </span>

                          {isMine && (
                            <>
                              <button
                                type="button"
                                onClick={() => setComposerOpen(true)}
                                title="Edit your review"
                                className="rounded-xl border border-violet-500/25 bg-[#090914] p-2 text-[#A5B4FC] hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDeleteMyReview}
                                title="Delete your review"
                                className="rounded-xl border border-rose-500/25 bg-[#090914] p-2 text-rose-300 hover:bg-rose-500/15"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#CBD5E1]">
                          {rev.comment}
                        </p>
                      )}

                      {rev.itemType === "album" && rev.trackRatings.length > 0 && (
                        <div className="mt-4 border-t border-violet-500/[0.14] pt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedReviewIds((prev) => ({
                                ...prev,
                                [rev.id]: !isExpanded,
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] hover:underline"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                            {isExpanded
                              ? "Hide Track-by-Track Scores"
                              : `View Track-by-Track Scores (${rev.trackRatings.length})`}
                          </button>

                          {isExpanded && (
                            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {rev.trackRatings.map((tr) => (
                                <div
                                  key={tr.id}
                                  className="rounded-xl border border-violet-500/15 bg-[#090914]/70 px-3 py-2 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate font-semibold text-[#F8FAFC]">
                                      <span className="font-telemetry mr-1.5 text-[#A5B4FC]">
                                        {String(tr.trackNumber).padStart(2, "0")}.
                                      </span>
                                      {tr.trackTitle}
                                    </span>
                                    <span className="font-telemetry shrink-0 font-bold text-[#38BDF8]">
                                      {tr.rating.toFixed(1)}
                                    </span>
                                  </div>
                                  {tr.note && (
                                    <p className="mt-1 text-[11px] italic text-[#CBD5E1]/80">
                                      “{tr.note}”
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      {detail && (
        <ReviewComposerModal
          open={composerOpen}
          initialReview={detail.myReview}
          initialTarget={
            detail.myReview
              ? null
              : {
                  itemType: detail.item.itemType,
                  itunesId: detail.item.itunesId,
                  title: detail.item.title,
                  artist: detail.item.artist,
                  artworkUrl: detail.item.artworkUrl,
                  previewUrl: detail.item.previewUrl,
                }
          }
          onClose={() => setComposerOpen(false)}
          onSaved={() => {
            loadDetail();
          }}
        />
      )}
    </AppShell>
  );
}
