"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Disc3,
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
    albumCount: number;
    songCount: number;
    totalReviews: number;
    averageRating: number;
  };
  albums: ReviewDTO[];
  songs: ReviewDTO[];
}

type FilterMode = "all" | "album" | "song";

export default function MemberReviewsPage({
  params,
}: {
  params: Promise<{ discordId: string }>;
}) {
  const { discordId } = use(params);
  const { member: currentMember, openAuthModal } = useAuth();

  const [data, setData] = useState<MemberReviewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [selectedArtist, setSelectedArtist] = useState<string>("all");
  const [expandedAlbumIds, setExpandedAlbumIds] = useState<
    Record<string, boolean>
  >({});
  const [collapsedArtists, setCollapsedArtists] = useState<
    Record<string, boolean>
  >({});

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<ReviewDTO | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);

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

  const toggleSongPreview = (itunesId: string, previewUrl: string) => {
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

  const toggleAlbumTracks = (id: string) => {
    setExpandedAlbumIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleArtistSection = (artistKey: string) => {
    setCollapsedArtists((prev) => ({
      ...prev,
      [artistKey]: !prev[artistKey],
    }));
  };

  const handleOpenNewReview = () => {
    if (!currentMember) {
      openAuthModal("Sign in with Discord to write album and song reviews.");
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
    for (const item of [...data.albums, ...data.songs]) {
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

  const filteredAlbums = useMemo(() => {
    if (!data) return [];
    if (selectedArtist === "all") return data.albums;
    return data.albums.filter(
      (a) => a.artist.trim().toLowerCase() === selectedArtist
    );
  }, [data, selectedArtist]);

  const filteredSongs = useMemo(() => {
    if (!data) return [];
    if (selectedArtist === "all") return data.songs;
    return data.songs.filter(
      (s) => s.artist.trim().toLowerCase() === selectedArtist
    );
  }, [data, selectedArtist]);

  const songsByArtist = useMemo(() => {
    const groups = new Map<string, { artist: string; songs: ReviewDTO[] }>();
    for (const song of filteredSongs) {
      const label = song.artist.trim() || "Unknown Artist";
      const key = label.toLowerCase();
      const bucket = groups.get(key) ?? { artist: label, songs: [] };
      bucket.songs.push(song);
      groups.set(key, bucket);
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      artist: val.artist,
      songs: val.songs,
    }));
  }, [filteredSongs]);

  const isOwner = Boolean(
    currentMember && data && currentMember.id === data.member.id
  );

  const showAlbums =
    (filter === "all" || filter === "album") && filteredAlbums.length > 0;
  const showSongs =
    (filter === "all" || filter === "song") && filteredSongs.length > 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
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
            <section className="glass-card rounded-3xl p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  <img
                    src={data.member.avatarUrl}
                    alt={data.member.displayName}
                    className="h-14 w-14 rounded-full object-cover"
                    style={{
                      boxShadow: `0 0 0 2px #111226, 0 0 0 4px ${
                        data.member.accentColor || "#8B5CF6"
                      }`,
                    }}
                  />
                  <div>
                    <Link
                      href={`/profile/${
                        data.member.discordId || data.member.id
                      }`}
                      className="font-headline text-xl text-[#F8FAFC] transition hover:text-[#38BDF8] sm:text-2xl"
                    >
                      {data.member.displayName}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#CBD5E1]/80">
                      @{data.member.username} • {data.stats.albumCount}{" "}
                      {data.stats.albumCount === 1 ? "Album" : "Albums"} •{" "}
                      {data.stats.songCount}{" "}
                      {data.stats.songCount === 1 ? "Song" : "Songs"}
                      {data.stats.totalReviews > 0 && (
                        <>
                          {" "}
                          • Avg{" "}
                          <span className="font-telemetry font-bold text-[#38BDF8]">
                            {data.stats.averageRating.toFixed(1)}/10
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {isOwner && (
                  <button
                    type="button"
                    onClick={handleOpenNewReview}
                    className="btn-primary-gradient inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold uppercase"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Write a Review
                  </button>
                )}
              </div>

              {/* Filter Pills + Artist Filter */}
              {data.stats.totalReviews > 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-xl border border-violet-500/20 bg-[#090914]/70 p-1">
                    <button
                      type="button"
                      onClick={() => setFilter("all")}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                        filter === "all"
                          ? "btn-primary-gradient"
                          : "text-[#CBD5E1]/75 hover:text-white"
                      }`}
                    >
                      All ({filteredAlbums.length + filteredSongs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilter("album")}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                        filter === "album"
                          ? "btn-primary-gradient"
                          : "text-[#CBD5E1]/75 hover:text-white"
                      }`}
                    >
                      Albums ({filteredAlbums.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilter("song")}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                        filter === "song"
                          ? "btn-primary-gradient"
                          : "text-[#CBD5E1]/75 hover:text-white"
                      }`}
                    >
                      Songs ({filteredSongs.length})
                    </button>
                  </div>

                  {artistOptions.length > 0 && (
                    <select
                      value={selectedArtist}
                      onChange={(e) => setSelectedArtist(e.target.value)}
                      aria-label="Filter reviews by artist"
                      className="rounded-xl border border-violet-500/20 bg-[#090914]/80 px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] outline-none transition focus:border-[#38BDF8]/50"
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
                </div>
              )}
            </section>

            {data.stats.totalReviews === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#CBD5E1]/80">
                {data.member.displayName} hasn&apos;t reviewed any albums or
                songs yet.
              </div>
            ) : !showAlbums && !showSongs ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#CBD5E1]/80">
                No {filter === "album" ? "album" : filter === "song" ? "song" : ""}{" "}
                reviews found for this selection.
              </div>
            ) : null}

            {/* Albums Section */}
            {showAlbums && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 px-1 text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                  <Disc3 className="h-3.5 w-3.5" />
                  Albums
                </h2>

                <div className="space-y-3">
                  {filteredAlbums.map((album) => {
                    const isExpanded = Boolean(expandedAlbumIds[album.id]);
                    return (
                      <article
                        key={album.id}
                        className="glass-card rounded-2xl p-5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex min-w-0 items-center gap-4">
                            <Link
                              href={`/reviews/album/${encodeURIComponent(
                                album.itunesId
                              )}`}
                              className="shrink-0"
                            >
                              {album.artworkUrl ? (
                                <img
                                  src={album.artworkUrl}
                                  alt={album.title}
                                  className="h-16 w-16 rounded-xl border border-white/10 object-cover transition hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-violet-500/20">
                                  <Disc3 className="h-6 w-6 text-[#A5B4FC]" />
                                </div>
                              )}
                            </Link>

                            <div className="min-w-0">
                              <Link
                                href={`/reviews/album/${encodeURIComponent(
                                  album.itunesId
                                )}`}
                                className="font-headline block truncate text-base text-[#F8FAFC] transition hover:text-[#38BDF8] sm:text-lg"
                              >
                                {album.title}
                              </Link>
                              <p className="truncate text-xs font-medium text-[#CBD5E1]/80">
                                {album.artist}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleEditReview(album)}
                                title="Edit review"
                                className="rounded-lg p-1.5 text-[#A5B4FC]/70 transition hover:bg-violet-500/15 hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <span className="font-telemetry rounded-xl border border-violet-500/25 bg-[#090914]/70 px-3 py-1.5 text-sm font-black text-[#F8FAFC]">
                              {album.overallRating.toFixed(1)}
                              <span className="text-[11px] font-semibold text-[#A5B4FC]">
                                /10
                              </span>
                            </span>
                          </div>
                        </div>

                        {album.comment && (
                          <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]/90">
                            {album.comment}
                          </p>
                        )}

                        {album.trackRatings.length > 0 && (
                          <div className="mt-3 pt-2">
                            <button
                              type="button"
                              onClick={() => toggleAlbumTracks(album.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5B4FC] transition hover:text-[#38BDF8]"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {album.trackRatings.length} tracks scored
                              </span>
                            </button>

                            {isExpanded && (
                              <div className="mt-3 divide-y divide-violet-500/[0.1] rounded-xl border border-violet-500/15 bg-[#090914]/55">
                                {album.trackRatings.map((tr) => (
                                  <div
                                    key={tr.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-telemetry mr-2 text-[#A5B4FC]/60">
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
                                      {tr.note && (
                                        <span className="ml-2 text-[#CBD5E1]/65">
                                          — {tr.note}
                                        </span>
                                      )}
                                    </div>
                                    <span className="font-telemetry shrink-0 font-bold text-[#38BDF8]">
                                      {tr.rating.toFixed(1)}
                                    </span>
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
            )}

            {/* Songs Section — grouped cleanly by Artist */}
            {showSongs && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 px-1 text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                  <Music2 className="h-3.5 w-3.5" />
                  Songs
                </h2>

                <div className="space-y-3">
                  {songsByArtist.map((group) => {
                    const isCollapsed = Boolean(collapsedArtists[group.key]);
                    return (
                      <div
                        key={group.key}
                        className="glass-card overflow-hidden rounded-2xl"
                      >
                        <button
                          type="button"
                          onClick={() => toggleArtistSection(group.key)}
                          className="flex w-full items-center justify-between border-b border-violet-500/[0.1] px-5 py-3 text-left transition hover:bg-violet-500/[0.04]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-headline text-sm text-[#F8FAFC]">
                              {group.artist}
                            </span>
                            <span className="font-telemetry text-xs text-[#A5B4FC]/80">
                              ({group.songs.length})
                            </span>
                          </div>
                          {isCollapsed ? (
                            <ChevronDown className="h-4 w-4 text-[#A5B4FC]" />
                          ) : (
                            <ChevronUp className="h-4 w-4 text-[#A5B4FC]" />
                          )}
                        </button>

                        {!isCollapsed && (
                          <div className="divide-y divide-violet-500/[0.1]">
                            {group.songs.map((song) => {
                              const isPlaying = playingSongId === song.itunesId;
                              return (
                                <div
                                  key={song.id}
                                  className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-violet-500/[0.04]"
                                >
                                  <div className="flex min-w-0 items-center gap-3.5">
                                    {song.previewUrl ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleSongPreview(
                                            song.itunesId,
                                            song.previewUrl!
                                          )
                                        }
                                        title={
                                          isPlaying
                                            ? "Pause 30s preview"
                                            : "Play 30s preview"
                                        }
                                        className="group/art relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10"
                                      >
                                        {song.artworkUrl ? (
                                          <img
                                            src={song.artworkUrl}
                                            alt={song.title}
                                            className="h-full w-full object-cover"
                                          />
                                        ) : (
                                          <div className="flex h-full w-full items-center justify-center bg-violet-500/20">
                                            <Music2 className="h-4 w-4 text-[#A5B4FC]" />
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
                                    ) : song.artworkUrl ? (
                                      <img
                                        src={song.artworkUrl}
                                        alt={song.title}
                                        className="h-11 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                                      />
                                    ) : (
                                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-violet-500/20">
                                        <Music2 className="h-4 w-4 text-[#A5B4FC]" />
                                      </div>
                                    )}

                                    <div className="min-w-0">
                                      <Link
                                        href={`/reviews/song/${encodeURIComponent(
                                          song.itunesId
                                        )}`}
                                        className="block truncate text-sm font-bold text-[#F8FAFC] transition hover:text-[#38BDF8]"
                                      >
                                        {song.title}
                                      </Link>
                                      <p className="truncate text-xs text-[#CBD5E1]/75">
                                        {song.artist}
                                        {song.comment && (
                                          <span className="text-[#CBD5E1]/55">
                                            {" "}
                                            — {song.comment}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    {isOwner && (
                                      <button
                                        type="button"
                                        onClick={() => handleEditReview(song)}
                                        title="Edit song review"
                                        aria-label={`Edit ${song.title}`}
                                        className="rounded-lg p-1.5 text-[#A5B4FC]/70 transition hover:bg-violet-500/15 hover:text-white"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    <span className="font-telemetry rounded-xl border border-violet-500/20 bg-[#090914]/60 px-2.5 py-1 text-xs font-black text-[#F8FAFC]">
                                      {song.overallRating.toFixed(1)}
                                      <span className="text-[10px] font-semibold text-[#A5B4FC]">
                                        /10
                                      </span>
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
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
