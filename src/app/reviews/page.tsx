"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Disc3,
  Music2,
  Pause,
  Play,
  Plus,
  Sparkles,
  Star,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import {
  MusicWatermark,
  SoundwaveDivider,
  SpinningVinylRing,
} from "@/components/MicroEffects";
import { ReviewComposerModal } from "@/components/ReviewComposerModal";
import type { AggregatedReviewItem, ReviewItemType } from "@/lib/types";

type SortMode = "highest" | "most_reviewed" | "recent";

export default function ReviewsPage() {
  const { member, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<ReviewItemType>("album");
  const [sort, setSort] = useState<SortMode>("highest");
  const [items, setItems] = useState<AggregatedReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  // Song card inline 30s audio player
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/reviews?itemType=${activeTab}&sort=${sort}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, sort]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleSongPreview = (
    e: React.MouseEvent,
    itunesId: string,
    previewUrl: string
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (playingSongId === itunesId && audioRef.current) {
      audioRef.current.pause();
      setPlayingSongId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(previewUrl);
    audio.volume = 0.7;
    audio.addEventListener("ended", () => setPlayingSongId(null));
    audioRef.current = audio;
    audio
      .play()
      .then(() => setPlayingSongId(itunesId))
      .catch(() => setPlayingSongId(null));
  };

  const handleOpenComposer = () => {
    if (!member) {
      openAuthModal("Sign in with Discord to write album and song reviews.");
      return;
    }
    setComposerOpen(true);
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Hero Header */}
        <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 -top-16 h-64 w-64 rounded-full bg-[#3B82F6]/20 blur-3xl" />
          <MusicWatermark variant="wave" className="absolute right-4 top-2 h-20 w-40" />

          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                <Star className="h-3.5 w-3.5" />
                Community Critics &amp; Track Ratings
              </div>
              <h1 className="font-headline text-2xl uppercase text-[#F8FAFC] sm:text-3xl">
                Server Music Reviews
              </h1>
              <p className="max-w-2xl text-sm text-[#CBD5E1]">
                Score albums track-by-track, review standout singles, and see live server averages across the community.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenComposer}
              className="btn-primary-gradient inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold uppercase tracking-tight"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              Write a Review
            </button>
          </div>

          <SoundwaveDivider className="my-4" />

          {/* Category Sub-Tabs + Sort Controls */}
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-violet-500/20 bg-[#090914]/80 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("album")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                  activeTab === "album"
                    ? "btn-primary-gradient"
                    : "text-[#CBD5E1]/80 hover:text-white"
                }`}
              >
                <Disc3 className="h-3.5 w-3.5" />
                Albums
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("song")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                  activeTab === "song"
                    ? "btn-primary-gradient"
                    : "text-[#CBD5E1]/80 hover:text-white"
                }`}
              >
                <Music2 className="h-3.5 w-3.5" />
                Songs
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl border border-violet-500/20 bg-[#090914]/80 px-3 py-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#A5B4FC]" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                aria-label="Sort community reviews"
                className="bg-transparent text-xs font-semibold text-[#F8FAFC] outline-none"
              >
                <option value="highest" className="bg-[#111226]">
                  Highest Server Rating
                </option>
                <option value="most_reviewed" className="bg-[#111226]">
                  Most Reviewed
                </option>
                <option value="recent" className="bg-[#111226]">
                  Recently Reviewed
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* Reviews Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-64 animate-pulse rounded-2xl border border-violet-500/15 bg-[#111226]/60"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center rounded-3xl py-16 text-center">
            <Sparkles className="mb-3 h-10 w-10 text-[#A78BFA]" />
            <h2 className="font-headline text-xl text-[#F8FAFC]">
              No {activeTab === "album" ? "albums" : "songs"} reviewed yet
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-[#CBD5E1]">
              Be the first member in the server to drop a{" "}
              {activeTab === "album" ? "track-by-track album verdict" : "song score"}.
            </p>
            <button
              type="button"
              onClick={handleOpenComposer}
              className="btn-primary-gradient mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold uppercase"
            >
              <Plus className="h-4 w-4" />
              Write the First Review
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item, idx) => {
              const isPlaying = playingSongId === item.itunesId;
              return (
                <Link
                  key={`${item.itemType}-${item.itunesId}`}
                  href={`/reviews/${item.itemType}/${encodeURIComponent(item.itunesId)}`}
                  className="glass-card-hover group relative flex flex-col justify-between overflow-hidden rounded-2xl p-6"
                >
                  <MusicWatermark
                    variant={item.itemType === "album" ? "wave" : "note"}
                    className="absolute -bottom-3 -right-2 h-20 w-28"
                  />

                  <div className="relative space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="relative shrink-0">
                        {idx === 0 && (
                          <SpinningVinylRing
                            sizeClass="h-20 w-20"
                            className="absolute -right-5 top-0 opacity-85"
                          />
                        )}
                        {item.artworkUrl ? (
                          <div className="cd-sleeve relative z-10 h-20 w-20">
                            <img
                              src={item.artworkUrl}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="cd-sleeve relative z-10 flex h-20 w-20 items-center justify-center bg-violet-500/20">
                            <Disc3 className="h-8 w-8 text-[#A5B4FC]" />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <span className="btn-primary-gradient font-telemetry rounded-xl px-3 py-1.5 text-base font-black">
                          {item.serverAverage.toFixed(1)} / 10
                        </span>
                        <span className="font-telemetry text-[11px] font-semibold text-[#A5B4FC]">
                          {item.reviewCount} review
                          {item.reviewCount === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h2 className="font-headline truncate text-lg text-[#F8FAFC] group-hover:text-[#38BDF8]">
                        {item.title}
                      </h2>
                      <p className="truncate text-sm font-medium text-[#CBD5E1]">
                        {item.artist}
                      </p>
                    </div>

                    {/* Album Standout Track OR Song 30s Preview */}
                    {item.itemType === "album" && item.standoutTrack ? (
                      <div className="rounded-xl border border-violet-500/20 bg-[#090914]/70 px-3 py-2 text-xs">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                          Standout Track
                        </span>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-[#F8FAFC]">
                            {item.standoutTrack.trackTitle}
                          </span>
                          <span className="font-telemetry shrink-0 font-bold text-[#38BDF8]">
                            {item.standoutTrack.averageRating.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    ) : item.itemType === "song" && item.previewUrl ? (
                      <div>
                        <button
                          type="button"
                          onClick={(e) =>
                            toggleSongPreview(e, item.itunesId, item.previewUrl!)
                          }
                          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-400/10 px-3 py-1.5 text-xs font-bold text-[#38BDF8] transition hover:bg-sky-400/20"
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
                      </div>
                    ) : null}
                  </div>

                  {/* Reviewers Footer */}
                  <div className="relative mt-5 flex items-center justify-between border-t border-violet-500/[0.14] pt-3.5">
                    <div className="flex items-center -space-x-2">
                      {item.reviewers.slice(0, 5).map((rev) => (
                        <img
                          key={rev.id}
                          src={rev.avatarUrl}
                          alt={rev.displayName}
                          title={rev.displayName}
                          className="h-6 w-6 rounded-full object-cover ring-2 ring-[#111226]"
                        />
                      ))}
                      {item.reviewers.length > 5 && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#171936] text-[10px] font-bold text-[#A5B4FC] ring-2 ring-[#111226]">
                          +{item.reviewers.length - 5}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[#A5B4FC] group-hover:text-[#38BDF8]">
                      View Breakdown →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <ReviewComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSaved={(saved) => {
          setActiveTab(saved.itemType);
          loadReviews();
        }}
      />
    </AppShell>
  );
}
