"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Disc3,
  Loader2,
  Music2,
  Pause,
  Play,
  Search,
  Sparkles,
  Star,
  User,
  X,
} from "lucide-react";
import { StudioEqRating } from "@/components/StudioEqRating";
import type { ReviewDTO, ReviewItemType } from "@/lib/types";

interface SongSearchItem {
  itunesId: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  previewUrl?: string;
}

interface AlbumSearchItem {
  itunesId: string;
  title: string;
  artist: string;
  artworkUrl?: string;
  trackCount?: number;
  releaseYear?: string;
  matchedTrack?: string;
}

interface ArtistSearchItem {
  artistId: string;
  name: string;
  genre?: string;
  imageUrl?: string;
}

interface ArtistCatalogSong {
  itunesId: string;
  title: string;
  artist: string;
  collectionId: string;
  album: string;
  artworkUrl?: string;
  previewUrl?: string | null;
  releaseYear?: string;
}

interface ArtistCatalogWindowState {
  artist: ArtistSearchItem;
  releases: AlbumSearchItem[];
  songs: ArtistCatalogSong[];
}

interface AlbumTrackDraft {
  trackNumber: number;
  trackId: string;
  trackTitle: string;
  previewUrl?: string | null;
  rating: number | null;
  note: string;
}

export interface InitialReviewTarget {
  itemType: ReviewItemType;
  itunesId: string;
  title: string;
  artist: string;
  artworkUrl: string;
  previewUrl?: string | null;
}

export function ReviewComposerModal({
  open,
  initialReview,
  initialTarget,
  onClose,
  onSaved,
}: {
  open: boolean;
  initialReview?: ReviewDTO | null;
  initialTarget?: InitialReviewTarget | null;
  onClose: () => void;
  onSaved: (saved: ReviewDTO) => void;
}) {
  const [itemType, setItemType] = useState<ReviewItemType>("album");
  const [searchTerm, setSearchTerm] = useState("");
  const [searching, setSearching] = useState(false);
  const [songResults, setSongResults] = useState<SongSearchItem[]>([]);
  const [albumResults, setAlbumResults] = useState<AlbumSearchItem[]>([]);
  const [artistResults, setArtistResults] = useState<ArtistSearchItem[]>([]);

  const [activeArtist, setActiveArtist] =
    useState<ArtistCatalogWindowState | null>(null);
  const [loadingArtist, setLoadingArtist] = useState(false);
  const [artistTab, setArtistTab] = useState<"releases" | "songs">("releases");
  const [artistFilter, setArtistFilter] = useState("");

  const [selected, setSelected] = useState<InitialReviewTarget | null>(null);
  const [tracks, setTracks] = useState<AlbumTrackDraft[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(false);

  const [overallRating, setOverallRating] = useState<number>(8.0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingTrackId(null);
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
      return;
    }

    setError(null);
    setSearchTerm("");
    setSongResults([]);
    setAlbumResults([]);
    setArtistResults([]);
    setActiveArtist(null);
    setLoadingArtist(false);
    setArtistTab("releases");
    setArtistFilter("");

    if (initialReview) {
      setItemType(initialReview.itemType);
      setSelected({
        itemType: initialReview.itemType,
        itunesId: initialReview.itunesId,
        title: initialReview.title,
        artist: initialReview.artist,
        artworkUrl: initialReview.artworkUrl,
        previewUrl: initialReview.previewUrl,
      });
      setOverallRating(initialReview.overallRating);
      setComment(initialReview.comment);

      if (initialReview.itemType === "album") {
        const existingMap = new Map(
          initialReview.trackRatings.map((tr) => [tr.trackId, tr])
        );
        setLoadingTracks(true);
        fetch(
          `/api/catalog-search?lookupId=${encodeURIComponent(initialReview.itunesId)}`
        )
          .then((r) => r.json())
          .then((data) => {
            const loaded = (data.tracks ?? []) as Array<{
              trackNumber: number;
              trackId: string;
              trackTitle: string;
              previewUrl?: string | null;
            }>;
            if (loaded.length > 0) {
              setTracks(
                loaded.map((t) => {
                  const match = existingMap.get(t.trackId);
                  return {
                    trackNumber: t.trackNumber,
                    trackId: t.trackId,
                    trackTitle: t.trackTitle,
                    previewUrl: t.previewUrl ?? null,
                    rating: match ? match.rating : null,
                    note: match?.note || "",
                  };
                })
              );
            } else {
              setTracks(
                initialReview.trackRatings.map((tr) => ({
                  trackNumber: tr.trackNumber,
                  trackId: tr.trackId,
                  trackTitle: tr.trackTitle,
                  rating: tr.rating,
                  note: tr.note || "",
                }))
              );
            }
          })
          .finally(() => setLoadingTracks(false));
      } else {
        setTracks([]);
      }
      return;
    }

    if (initialTarget) {
      setItemType(initialTarget.itemType);
      setSelected(initialTarget);
      setOverallRating(8.0);
      setComment("");
      if (initialTarget.itemType === "album") {
        loadAlbumTracklist(initialTarget.itunesId);
      } else {
        setTracks([]);
      }
      return;
    }

    setItemType("album");
    setSelected(null);
    setTracks([]);
    setOverallRating(8.0);
    setComment("");
  }, [open, initialReview, initialTarget]);

  useEffect(() => {
    const q = searchTerm.trim();
    if (!open || selected || activeArtist || q.length < 2) {
      setSongResults([]);
      setAlbumResults([]);
      setArtistResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const entityQuery = itemType === "album" ? "release" : "song";
        const res = await fetch(
          `/api/catalog-search?entity=${entityQuery}&limit=60&term=${encodeURIComponent(
            q
          )}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (itemType === "album") {
          setAlbumResults(data.results ?? []);
          setArtistResults(data.artists ?? []);
          setSongResults([]);
        } else {
          setSongResults(data.results ?? []);
          setAlbumResults([]);
          setArtistResults([]);
        }
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [open, selected, activeArtist, searchTerm, itemType]);

  const openArtistWindow = async (artist: ArtistSearchItem) => {
    stopPreview();
    setLoadingArtist(true);
    setArtistTab("releases");
    setArtistFilter("");
    setActiveArtist({ artist, releases: [], songs: [] });
    try {
      const res = await fetch(
        `/api/catalog-search?artistLookupId=${encodeURIComponent(artist.artistId)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        artist?: ArtistSearchItem | null;
        releases?: AlbumSearchItem[];
        songs?: ArtistCatalogSong[];
      };
      setActiveArtist({
        artist: data.artist ?? artist,
        releases: data.releases ?? [],
        songs: data.songs ?? [],
      });
    } finally {
      setLoadingArtist(false);
    }
  };

  const loadAlbumTracklist = async (collectionId: string) => {
    setLoadingTracks(true);
    try {
      const res = await fetch(
        `/api/catalog-search?lookupId=${encodeURIComponent(collectionId)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const loaded = (data.tracks ?? []) as Array<{
        trackNumber: number;
        trackId: string;
        trackTitle: string;
        previewUrl?: string | null;
      }>;
      setTracks(
        loaded.map((t) => ({
          trackNumber: t.trackNumber,
          trackId: t.trackId,
          trackTitle: t.trackTitle,
          previewUrl: t.previewUrl ?? null,
          rating: null,
          note: "",
        }))
      );
    } finally {
      setLoadingTracks(false);
    }
  };

  const trackAverage = useMemo(() => {
    const rated = tracks.filter((t) => typeof t.rating === "number");
    if (rated.length === 0) return null;
    const sum = rated.reduce((s, t) => s + (t.rating ?? 0), 0);
    return {
      avg: Math.round((sum / rated.length) * 10) / 10,
      count: rated.length,
    };
  }, [tracks]);

  if (!open) return null;

  const toggleAudioPreview = (trackKey: string, url?: string | null) => {
    if (!url) return;
    if (playingTrackId === trackKey && audioRef.current) {
      audioRef.current.pause();
      setPlayingTrackId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const audio = new Audio(url);
    audio.volume = 0.7;
    audio.addEventListener("ended", () => setPlayingTrackId(null));
    audioRef.current = audio;
    audio
      .play()
      .then(() => setPlayingTrackId(trackKey))
      .catch(() => setPlayingTrackId(null));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) {
      setError(`Please search and select a${itemType === "album" ? "n album" : " song"} first.`);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: selected.itemType,
          itunesId: selected.itunesId,
          title: selected.title,
          artist: selected.artist,
          artworkUrl: selected.artworkUrl,
          previewUrl: selected.previewUrl ?? null,
          overallRating,
          comment,
          trackRatings:
            selected.itemType === "album"
              ? tracks
                  .filter((t) => typeof t.rating === "number")
                  .map((t) => ({
                    trackNumber: t.trackNumber,
                    trackId: t.trackId,
                    trackTitle: t.trackTitle,
                    previewUrl: t.previewUrl ?? null,
                    rating: t.rating!,
                    note: t.note.trim() || null,
                  }))
              : [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not publish review.");
        return;
      }

      stopPreview();
      onSaved(data.review);
      onClose();
    } catch {
      setError("Network error while saving review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-2 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => {
        stopPreview();
        onClose();
      }}
    >
      <div
        className="max-h-[90vh] w-[95vw] max-w-2xl overflow-y-auto rounded-2xl border border-violet-500/25 bg-[#111226] p-4 shadow-2xl sm:w-full sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-violet-500/[0.16] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="btn-primary-gradient flex h-9 w-9 items-center justify-center rounded-xl">
              <Star className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-headline text-lg uppercase text-[#F8FAFC]">
                {initialReview ? "Edit Review" : "Write a Music Review"}
              </h2>
              <p className="text-xs text-[#CBD5E1]">
                Search any song, digital single, or album — rate every track inside.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
            }}
            className="rounded-lg p-2 text-[#A5B4FC] hover:bg-violet-500/15 hover:text-white"
            aria-label="Close review composer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Search Bar OR Artist Discography Window */}
          {!selected && activeArtist ? (
            <div className="space-y-4">
              {/* Back + Artist Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/20 bg-[#090914]/85 p-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      stopPreview();
                      setActiveArtist(null);
                    }}
                    className="rounded-xl border border-violet-500/25 p-2 text-[#A5B4FC] transition hover:bg-violet-500/15 hover:text-white"
                    aria-label="Back to search"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  {activeArtist.artist.imageUrl ? (
                    <img
                      src={activeArtist.artist.imageUrl}
                      alt={activeArtist.artist.name}
                      className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#8B5CF6]/50"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-violet-500/20">
                      <User className="h-5 w-5 text-[#A5B4FC]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-headline truncate text-lg text-[#F8FAFC]">
                      {activeArtist.artist.name}
                    </h3>
                    <p className="text-xs text-[#A5B4FC]/85">
                      {activeArtist.artist.genre
                        ? `${activeArtist.artist.genre} • `
                        : ""}
                      {loadingArtist
                        ? "Loading full catalog..."
                        : `${activeArtist.releases.length} albums & singles • ${activeArtist.songs.length} songs`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Artist Tabs + Quick Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-violet-500/20 bg-[#090914] p-1">
                  <button
                    type="button"
                    onClick={() => setArtistTab("releases")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      artistTab === "releases"
                        ? "btn-primary-gradient"
                        : "text-[#CBD5E1]/75 hover:text-white"
                    }`}
                  >
                    <Disc3 className="h-3.5 w-3.5" />
                    Albums &amp; Singles ({activeArtist.releases.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtistTab("songs")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      artistTab === "songs"
                        ? "btn-primary-gradient"
                        : "text-[#CBD5E1]/75 hover:text-white"
                    }`}
                  >
                    <Music2 className="h-3.5 w-3.5" />
                    All Songs ({activeArtist.songs.length})
                  </button>
                </div>

                <input
                  type="text"
                  value={artistFilter}
                  onChange={(e) => setArtistFilter(e.target.value)}
                  placeholder="Filter artist catalog..."
                  className="w-full rounded-xl border border-violet-500/20 bg-[#090914] px-3 py-1.5 text-xs text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#38BDF8]/50 sm:w-52"
                />
              </div>

              {loadingArtist ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-violet-500/20 bg-[#090914]/80 py-14 text-xs text-[#A5B4FC]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
                  Loading every album and song by {activeArtist.artist.name}...
                </div>
              ) : artistTab === "releases" ? (
                <div className="max-h-[380px] space-y-1.5 overflow-y-auto rounded-2xl border border-violet-500/20 bg-[#090914]/90 p-2">
                  {activeArtist.releases
                    .filter((al) => {
                      const q = artistFilter.trim().toLowerCase();
                      return !q || al.title.toLowerCase().includes(q);
                    })
                    .map((al) => (
                      <button
                        key={al.itunesId}
                        type="button"
                        onClick={() => {
                          stopPreview();
                          setSelected({
                            itemType: "album",
                            itunesId: al.itunesId,
                            title: al.title,
                            artist: al.artist,
                            artworkUrl: al.artworkUrl || "",
                          });
                          loadAlbumTracklist(al.itunesId);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-violet-500/15"
                      >
                        {al.artworkUrl && (
                          <img
                            src={al.artworkUrl}
                            alt={al.title}
                            className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#F8FAFC]">
                            {al.title}
                          </p>
                          <p className="truncate text-xs text-[#CBD5E1]">
                            {al.releaseYear || ""}
                            {al.releaseYear && al.trackCount ? " • " : ""}
                            {al.trackCount
                              ? `${al.trackCount} ${
                                  al.trackCount === 1 ? "track" : "tracks"
                                }`
                              : ""}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-violet-500/20 px-2.5 py-1 text-[11px] font-bold text-[#A5B4FC]">
                          Select
                        </span>
                      </button>
                    ))}
                </div>
              ) : (
                <div className="max-h-[380px] space-y-1.5 overflow-y-auto rounded-2xl border border-violet-500/20 bg-[#090914]/90 p-2">
                  {activeArtist.songs
                    .filter((s) => {
                      const q = artistFilter.trim().toLowerCase();
                      return (
                        !q ||
                        s.title.toLowerCase().includes(q) ||
                        s.album.toLowerCase().includes(q)
                      );
                    })
                    .map((s) => {
                      const isSongPlaying = playingTrackId === s.itunesId;
                      return (
                        <div
                          key={s.itunesId}
                          className="flex items-center justify-between gap-3 rounded-xl p-2 transition hover:bg-violet-500/15"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            {s.previewUrl ? (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleAudioPreview(s.itunesId, s.previewUrl)
                                }
                                title={
                                  isSongPlaying
                                    ? "Pause 30s preview"
                                    : "Play 30s preview"
                                }
                                className="group/art relative h-10 w-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-white/15"
                              >
                                {s.artworkUrl ? (
                                  <img
                                    src={s.artworkUrl}
                                    alt={s.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-violet-500/20">
                                    <Music2 className="h-4 w-4 text-[#A5B4FC]" />
                                  </div>
                                )}
                                <span
                                  className={`absolute inset-0 flex items-center justify-center bg-black/55 text-white transition ${
                                    isSongPlaying
                                      ? "opacity-100"
                                      : "opacity-0 group-hover/art:opacity-100"
                                  }`}
                                >
                                  {isSongPlaying ? (
                                    <Pause className="h-3.5 w-3.5 fill-current" />
                                  ) : (
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                  )}
                                </span>
                              </button>
                            ) : (
                              s.artworkUrl && (
                                <img
                                  src={s.artworkUrl}
                                  alt={s.title}
                                  className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                                />
                              )
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-[#F8FAFC]">
                                {s.title}
                              </p>
                              <p className="truncate text-xs text-[#CBD5E1]/80">
                                {s.album}
                                {s.releaseYear ? ` • ${s.releaseYear}` : ""}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              stopPreview();
                              if (s.collectionId) {
                                setSelected({
                                  itemType: "album",
                                  itunesId: s.collectionId,
                                  title: s.album || s.title,
                                  artist: s.artist,
                                  artworkUrl: s.artworkUrl || "",
                                });
                                loadAlbumTracklist(s.collectionId);
                              } else {
                                setSelected({
                                  itemType: "song",
                                  itunesId: s.itunesId,
                                  title: s.title,
                                  artist: s.artist,
                                  artworkUrl: s.artworkUrl || "",
                                  previewUrl: s.previewUrl ?? null,
                                });
                                setTracks([]);
                              }
                            }}
                            className="shrink-0 rounded-lg bg-violet-500/20 px-2.5 py-1 text-[11px] font-bold text-[#A5B4FC] transition hover:bg-violet-500/35 hover:text-white"
                          >
                            Select
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          ) : !selected ? (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#A5B4FC]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search artist, song, digital single, or album..."
                  className="w-full rounded-xl border border-violet-500/25 bg-[#090914] py-2.5 pl-10 pr-10 text-sm text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#8B5CF6]"
                />
                {searching && (
                  <Loader2 className="absolute right-3.5 top-3 h-4 w-4 animate-spin text-[#38BDF8]" />
                )}
              </div>

              {/* Matching Artists — clicking opens full Artist Discography Window */}
              {itemType === "album" && artistResults.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-violet-500/25 bg-[#090914]/90 p-2.5">
                  <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                    Artists
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {artistResults.map((ar) => (
                      <button
                        key={ar.artistId}
                        type="button"
                        onClick={() => openArtistWindow(ar)}
                        className="group flex items-center justify-between gap-2.5 rounded-xl border border-violet-500/15 bg-[#111226]/70 p-2 text-left transition hover:border-[#38BDF8]/40 hover:bg-violet-500/15"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {ar.imageUrl ? (
                            <img
                              src={ar.imageUrl}
                              alt={ar.name}
                              className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-violet-400/40"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/20">
                              <User className="h-4 w-4 text-[#A5B4FC]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#F8FAFC] group-hover:text-[#38BDF8]">
                              {ar.name}
                            </p>
                            <p className="truncate text-[11px] text-[#A5B4FC]/80">
                              {ar.genre || "Artist"} • View all
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#A5B4FC]/60 group-hover:text-[#38BDF8]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {itemType === "album" && albumResults.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-violet-500/20 bg-[#090914]/90 p-2">
                  <div className="flex items-center justify-between px-2 pt-1 text-[11px] font-semibold text-[#A5B4FC]/80">
                    <span>{albumResults.length} releases found</span>
                    <span>Scroll to see full discography</span>
                  </div>
                  <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                    {albumResults.map((al) => (
                      <button
                        key={al.itunesId}
                        type="button"
                        onClick={() => {
                          setSelected({
                            itemType: "album",
                            itunesId: al.itunesId,
                            title: al.title,
                            artist: al.artist,
                            artworkUrl: al.artworkUrl || "",
                          });
                          setAlbumResults([]);
                          loadAlbumTracklist(al.itunesId);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-violet-500/15"
                      >
                        {al.artworkUrl && (
                          <img
                            src={al.artworkUrl}
                            alt={al.title}
                            className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#F8FAFC]">
                            {al.title}
                          </p>
                          <p className="truncate text-xs text-[#CBD5E1]">
                            {al.artist}
                            {al.releaseYear ? ` • ${al.releaseYear}` : ""}
                            {al.trackCount
                              ? ` • ${al.trackCount} ${
                                  al.trackCount === 1 ? "track" : "tracks"
                                }`
                              : ""}
                          </p>
                          {al.matchedTrack && (
                            <p className="truncate text-[11px] font-medium text-[#38BDF8]">
                              Includes &ldquo;{al.matchedTrack}&rdquo;
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 rounded-lg bg-violet-500/20 px-2.5 py-1 text-[11px] font-bold text-[#A5B4FC]">
                          Select
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {itemType === "song" && songResults.length > 0 && (
                <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-2xl border border-violet-500/20 bg-[#090914]/90 p-2">
                  {songResults.map((s) => (
                    <button
                      key={s.itunesId}
                      type="button"
                      onClick={() => {
                        setSelected({
                          itemType: "song",
                          itunesId: s.itunesId,
                          title: s.title,
                          artist: s.artist,
                          artworkUrl: s.artworkUrl || "",
                          previewUrl: s.previewUrl ?? null,
                        });
                        setSongResults([]);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-violet-500/15"
                    >
                      {s.artworkUrl && (
                        <img
                          src={s.artworkUrl}
                          alt={s.title}
                          className="h-11 w-11 rounded-lg object-cover ring-1 ring-white/15"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#F8FAFC]">
                          {s.title}
                        </p>
                        <p className="truncate text-xs text-[#CBD5E1]">
                          {s.artist}
                          {s.album ? ` • ${s.album}` : ""}
                        </p>
                      </div>
                      {s.previewUrl && (
                        <span className="rounded-lg bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-[#38BDF8]">
                          30s Clip
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Selected Release Card */}
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-violet-400/30 bg-[#090914]/85 p-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  {selected.artworkUrl ? (
                    <div className="cd-sleeve h-16 w-16 shrink-0">
                      <img
                        src={selected.artworkUrl}
                        alt={selected.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="cd-sleeve flex h-16 w-16 shrink-0 items-center justify-center bg-violet-500/20">
                      <Disc3 className="h-7 w-7 text-[#A5B4FC]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="font-telemetry text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                      {selected.itemType === "album" ? "Album Review" : "Song Review"}
                    </span>
                    <p className="truncate text-base font-extrabold text-[#F8FAFC]">
                      {selected.title}
                    </p>
                    <p className="truncate text-xs text-[#CBD5E1]">
                      {selected.artist}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {selected.itemType === "song" && selected.previewUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        toggleAudioPreview(selected.itunesId, selected.previewUrl)
                      }
                      className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
                    >
                      {playingTrackId === selected.itunesId ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      {playingTrackId === selected.itunesId ? "Pause" : "30s Preview"}
                    </button>
                  )}

                  {!initialReview && !initialTarget && (
                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        setSelected(null);
                        setTracks([]);
                      }}
                      className="rounded-xl border border-violet-500/25 px-3 py-2 text-xs font-semibold text-[#A5B4FC] hover:bg-violet-500/15"
                    >
                      Change
                    </button>
                  )}
                </div>
              </div>

              {/* Album Mode Track-by-Track Scoring */}
              {selected.itemType === "album" && (
                <div className="space-y-3 rounded-2xl border border-violet-500/20 bg-[#090914]/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#F8FAFC]">
                        Track-by-Track Ratings (1–10)
                      </h3>
                      <p className="text-[11px] text-[#CBD5E1]/80">
                        Score individual tracks and add optional quick notes.
                      </p>
                    </div>
                    {trackAverage ? (
                      <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-sky-400/10 px-3 py-1 text-xs font-bold text-[#38BDF8]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span className="font-telemetry">
                          Tracklist Avg: {trackAverage.avg.toFixed(1)} / 10 (
                          {trackAverage.count})
                        </span>
                        <button
                          type="button"
                          onClick={() => setOverallRating(trackAverage.avg)}
                          className="rounded bg-[#38BDF8] px-1.5 py-0.5 text-[10px] font-extrabold text-[#090914] hover:brightness-110"
                        >
                          Use
                        </button>
                      </div>
                    ) : (
                      <span className="font-telemetry text-[11px] text-[#A5B4FC]">
                        {tracks.length} tracks loaded
                      </span>
                    )}
                  </div>

                  {loadingTracks ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#A5B4FC]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading official tracklist...
                    </div>
                  ) : tracks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No tracklist returned for this album; rate the overall album below.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {tracks.map((tr) => {
                        const isTrackPlaying = playingTrackId === tr.trackId;
                        return (
                        <div
                          key={tr.trackId}
                          className="rounded-xl border border-violet-500/[0.14] bg-[#111226]/85 p-3"
                        >
                          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <span className="font-telemetry w-6 shrink-0 text-xs font-bold text-[#A5B4FC]">
                                {String(tr.trackNumber).padStart(2, "0")}
                              </span>
                              {tr.previewUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleAudioPreview(tr.trackId, tr.previewUrl)
                                  }
                                  aria-label={
                                    isTrackPlaying
                                      ? `Pause ${tr.trackTitle}`
                                      : `Play ${tr.trackTitle}`
                                  }
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                                    isTrackPlaying
                                      ? "border-sky-400 bg-sky-400/20 text-[#38BDF8]"
                                      : "border-violet-500/25 bg-[#090914] text-[#A5B4FC] hover:text-white"
                                  }`}
                                >
                                  {isTrackPlaying ? (
                                    <Pause className="h-3 w-3 fill-current" />
                                  ) : (
                                    <Play className="ml-0.5 h-3 w-3 fill-current" />
                                  )}
                                </button>
                              )}
                              <span className="truncate text-xs font-bold text-[#F8FAFC]">
                                {tr.trackTitle}
                              </span>
                            </div>

                            <StudioEqRating
                              size="md"
                              value={tr.rating}
                              ariaLabel={`Rate ${tr.trackTitle}`}
                              onChange={(val) =>
                                setTracks((prev) =>
                                  prev.map((x) =>
                                    x.trackId === tr.trackId
                                      ? { ...x, rating: val }
                                      : x
                                  )
                                )
                              }
                              onClear={() =>
                                setTracks((prev) =>
                                  prev.map((x) =>
                                    x.trackId === tr.trackId
                                      ? { ...x, rating: null }
                                      : x
                                  )
                                )
                              }
                            />
                          </div>

                          <input
                            type="text"
                            maxLength={140}
                            value={tr.note}
                            onChange={(e) => {
                              const noteVal = e.target.value;
                              setTracks((prev) =>
                                prev.map((x) =>
                                  x.trackId === tr.trackId
                                    ? { ...x, note: noteVal }
                                    : x
                                )
                              );
                            }}
                            placeholder="Optional one-line track note..."
                            className="mt-2 w-full rounded-lg border border-violet-500/15 bg-[#090914]/75 px-2.5 py-1.5 text-[11px] text-[#CBD5E1] placeholder-slate-500 outline-none focus:border-[#3B82F6]"
                          />
                        </div>
                      );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Overall Rating + Written Review */}
              <div className="space-y-4 rounded-2xl border border-violet-500/20 bg-[#090914]/75 p-4">
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-[#F8FAFC]">
                      Overall Rating (1.0 – 10.0)
                    </label>
                    <p className="text-[11px] text-[#CBD5E1]/75">
                      Click or scrub across the Studio EQ meter; tap +.5 to fine-tune half points.
                    </p>
                  </div>

                  <StudioEqRating
                    size="lg"
                    value={overallRating}
                    ariaLabel="Overall rating"
                    onChange={setOverallRating}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                    Written Review
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      selected.itemType === "album"
                        ? "Share your thoughts on production, highlights, cohesiveness..."
                        : "What makes this track hit or miss?"
                    }
                    className="w-full rounded-xl border border-violet-500/20 bg-[#111226] p-3 text-sm text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-violet-500/[0.16] pt-4">
            <button
              type="button"
              onClick={() => {
                stopPreview();
                onClose();
              }}
              className="rounded-xl border border-violet-500/20 px-4 py-2 text-xs font-bold text-[#CBD5E1] hover:bg-violet-500/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !selected}
              className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {saving
                  ? "Publishing..."
                  : initialReview
                    ? "Save Review Changes"
                    : "Publish Review"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
