"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Disc3,
  ImagePlus,
  Link2,
  Loader2,
  Music2,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Type,
  UserCheck,
  X,
} from "lucide-react";
import { FavoriteSongClipScrubber } from "@/components/FavoriteSongClipScrubber";
import { StyledDisplayName } from "@/components/StyledDisplayName";
import {
  NAME_FONT_OPTIONS,
  NAME_GRADIENT_PRESETS,
  resolveNameFont,
  type NameFontId,
} from "@/lib/nameStyle";
import {
  ACCENT_SWATCHES,
  BANNER_PRESETS,
  resolveBannerStyle,
} from "@/lib/profilePresets";
import type {
  FavAlbum,
  FavArtist,
  FavSong,
  MemberSummary,
  SocialLinks,
} from "@/lib/types";

interface SongCandidate {
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  previewUrl?: string;
  durationSec?: number;
}

interface ArtistCandidate {
  name: string;
  genre?: string;
  imageUrl?: string;
}

interface AlbumCandidate {
  title: string;
  artist: string;
  artworkUrl?: string;
}

export function EditProfileModal({
  open,
  member,
  onClose,
  onSaved,
}: {
  open: boolean;
  member: MemberSummary;
  onClose: () => void;
  onSaved: (updated: MemberSummary) => void;
}) {
  const [bannerUrl, setBannerUrl] = useState<string | null>(member.bannerUrl);
  const [accentColor, setAccentColor] = useState<string>(
    member.accentColor || "#1DB954"
  );
  const [bio, setBio] = useState<string>(member.bio || "");
  const [vibeTag, setVibeTag] = useState<string>(member.vibeTag || "");
  const [nameFont, setNameFont] = useState<NameFontId>(
    resolveNameFont(member.nameFont)
  );
  const [nameGradientStart, setNameGradientStart] = useState<string | null>(
    member.nameGradientStart ?? null
  );
  const [nameGradientEnd, setNameGradientEnd] = useState<string | null>(
    member.nameGradientEnd ?? null
  );
  const [favSong, setFavSong] = useState<FavSong | null>(member.favSong);
  const [favArtist, setFavArtist] = useState<FavArtist | null>(member.favArtist);
  const [favAlbum, setFavAlbum] = useState<FavAlbum | null>(member.favAlbum);
  const [spotifyUrl, setSpotifyUrl] = useState<string>(
    member.socialLinks?.spotify || ""
  );
  const [statsfmUrl, setStatsfmUrl] = useState<string>(
    member.socialLinks?.statsfm || ""
  );
  const [lastfmUrl, setLastfmUrl] = useState<string>(
    member.socialLinks?.lastfm || ""
  );

  const [songQuery, setSongQuery] = useState("");
  const [songResults, setSongResults] = useState<SongCandidate[]>([]);
  const [searchingSong, setSearchingSong] = useState(false);
  const [matchingYoutube, setMatchingYoutube] = useState(false);
  const [autoPlayToken, setAutoPlayToken] = useState(0);
  const matchRequestIdRef = useRef(0);

  const [artistQuery, setArtistQuery] = useState("");
  const [artistResults, setArtistResults] = useState<ArtistCandidate[]>([]);
  const [searchingArtist, setSearchingArtist] = useState(false);

  const [albumQuery, setAlbumQuery] = useState("");
  const [albumResults, setAlbumResults] = useState<AlbumCandidate[]>([]);
  const [searchingAlbum, setSearchingAlbum] = useState(false);

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runYoutubeMatch = useCallback(
    async (title: string, artist: string, fallbackDuration = 240) => {
      const reqId = ++matchRequestIdRef.current;
      setMatchingYoutube(true);
      try {
        const res = await fetch(
          `/api/youtube-match?title=${encodeURIComponent(
            title
          )}&artist=${encodeURIComponent(artist)}`
        );
        if (!res.ok || matchRequestIdRef.current !== reqId) return;
        const data = (await res.json()) as {
          youtubeId?: string | null;
          durationSec?: number;
        };
        if (matchRequestIdRef.current !== reqId) return;

        setFavSong((prev) => {
          if (!prev) return prev;
          if (
            prev.title.toLowerCase() !== title.toLowerCase() ||
            prev.artist.toLowerCase() !== artist.toLowerCase()
          ) {
            return prev;
          }
          const nextDuration =
            typeof data.durationSec === "number" && data.durationSec >= 30
              ? data.durationSec
              : prev.durationSec ?? fallbackDuration;
          const safeLen = Math.min(30, Math.max(5, prev.clipLength ?? 30));
          const maxStart = Math.max(0, nextDuration - safeLen);
          return {
            ...prev,
            youtubeId: data.youtubeId ?? null,
            durationSec: nextDuration,
            clipLength: safeLen,
            clipStart: Math.min(prev.clipStart ?? 0, maxStart),
          };
        });
      } catch {
        // Fallback to iTunes previewUrl cleanly if matching fails
      } finally {
        if (matchRequestIdRef.current === reqId) {
          setMatchingYoutube(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!open) return;
    setBannerUrl(member.bannerUrl);
    setAccentColor(member.accentColor || "#1DB954");
    setBio(member.bio || "");
    setVibeTag(member.vibeTag || "");
    setNameFont(resolveNameFont(member.nameFont));
    setNameGradientStart(member.nameGradientStart ?? null);
    setNameGradientEnd(member.nameGradientEnd ?? null);
    setFavSong(member.favSong);
    setFavArtist(member.favArtist);
    setFavAlbum(member.favAlbum);
    setSpotifyUrl(member.socialLinks?.spotify || "");
    setStatsfmUrl(member.socialLinks?.statsfm || "");
    setLastfmUrl(member.socialLinks?.lastfm || "");
    setSongQuery("");
    setSongResults([]);
    setArtistQuery("");
    setArtistResults([]);
    setAlbumQuery("");
    setAlbumResults([]);
    setMatchingYoutube(false);
    setAutoPlayToken(0);
    setError(null);

    if (
      member.favSong?.title &&
      member.favSong?.artist &&
      !member.favSong.youtubeId
    ) {
      void runYoutubeMatch(
        member.favSong.title,
        member.favSong.artist,
        member.favSong.durationSec ?? 240
      );
    }
  }, [open, member, runYoutubeMatch]);

  useEffect(() => {
    const q = songQuery.trim();
    if (q.length < 2) {
      setSongResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingSong(true);
      try {
        const res = await fetch(
          `/api/catalog-search?entity=song&term=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = await res.json();
          setSongResults(data.results ?? []);
        }
      } finally {
        setSearchingSong(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [songQuery]);

  useEffect(() => {
    const q = artistQuery.trim();
    if (q.length < 2) {
      setArtistResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingArtist(true);
      try {
        const res = await fetch(
          `/api/catalog-search?entity=musicArtist&term=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = await res.json();
          setArtistResults(data.results ?? []);
        }
      } finally {
        setSearchingArtist(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [artistQuery]);

  useEffect(() => {
    const q = albumQuery.trim();
    if (q.length < 2) {
      setAlbumResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingAlbum(true);
      try {
        const res = await fetch(
          `/api/catalog-search?entity=album&term=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = await res.json();
          setAlbumResults(data.results ?? []);
        }
      } finally {
        setSearchingAlbum(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [albumQuery]);

  if (!open) return null;

  const handleBannerUpload = async (file: File) => {
    setError(null);
    if (file.size > 4 * 1024 * 1024) {
      setError("Banner image must be under 4 MB.");
      return;
    }
    setUploadingBanner(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "banner");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Banner upload failed.");
        return;
      }
      setBannerUrl(data.imageUrl);
    } catch {
      setError("Banner upload failed.");
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const socialLinks: SocialLinks = {
        spotify: spotifyUrl.trim() || undefined,
        statsfm: statsfmUrl.trim() || undefined,
        lastfm: lastfmUrl.trim() || undefined,
      };
      const res = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bannerUrl,
          accentColor,
          bio,
          vibeTag: vibeTag.trim() || null,
          nameFont,
          nameGradientStart,
          nameGradientEnd,
          favSong,
          favArtist,
          favAlbum,
          socialLinks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save profile.");
        return;
      }
      onSaved(data.member);
      onClose();
    } catch {
      setError("Could not save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  const previewBanner = resolveBannerStyle(bannerUrl, member.bannerColor);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-2 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-[95vw] max-w-2xl overflow-y-auto rounded-2xl border border-violet-500/25 bg-[#111226] p-4 shadow-2xl sm:w-full sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-violet-500/[0.16] pb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#F8FAFC]"
              style={{ backgroundColor: accentColor }}
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-headline text-lg uppercase text-white">
                Customize Profile
              </h2>
              <p className="text-xs text-zinc-400">
                Set your banner, theme color, profile anthem, and music spotlight.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
            aria-label="Close profile editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Banner 16:5 Live Preview & Upload */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Profile Banner (16:5 Preview)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10">
                {uploadingBanner ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5 text-spotify" />
                )}
                <span>{uploadingBanner ? "Uploading..." : "Upload Image (Max 4MB)"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleBannerUpload(f);
                  }}
                />
              </label>
            </div>

            <div className="relative aspect-[16/5] w-full overflow-hidden rounded-2xl border border-white/10">
              {previewBanner.isImage && previewBanner.imageUrl ? (
                <img
                  src={previewBanner.imageUrl}
                  alt="Banner preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className="h-full w-full"
                  style={{ background: previewBanner.backgroundStyle }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 flex items-center gap-2.5">
                <img
                  src={member.avatarUrl}
                  alt={member.displayName}
                  className="h-10 w-10 rounded-full object-cover"
                  style={{ boxShadow: `0 0 0 3px ${accentColor}` }}
                />
                <StyledDisplayName
                  displayName={member.displayName}
                  nameFont={nameFont}
                  nameGradientStart={nameGradientStart}
                  nameGradientEnd={nameGradientEnd}
                  className="text-sm drop-shadow"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {BANNER_PRESETS.map((preset) => {
                const selected = bannerUrl === `preset:${preset.id}`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setBannerUrl(`preset:${preset.id}`)}
                    className={`group relative h-11 overflow-hidden rounded-xl border text-[10px] font-bold text-white transition ${
                      selected
                        ? "border-white ring-2 ring-spotify"
                        : "border-white/10 hover:border-white/30"
                    }`}
                    style={{ background: preset.style }}
                    title={preset.label}
                  >
                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1 py-0.5 text-[9px]">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color Swatch Picker */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
              <Palette className="h-3.5 w-3.5 text-spotify" />
              Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = accentColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setAccentColor(swatch.hex)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                      active ? "scale-110 border-white" : "border-transparent opacity-85 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                    title={swatch.name}
                  >
                    {active && <Check className="h-4 w-4 text-[#F8FAFC] drop-shadow" />}
                  </button>
                );
              })}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#121212] px-3 py-1.5 text-xs text-zinc-300">
                <span>Custom</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
            </div>
          </div>

          {/* Name Style: Font & 2-Color Gradient Picker */}
          <div className="space-y-4 rounded-2xl border border-violet-500/25 bg-[#090914]/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200">
                <Type className="h-3.5 w-3.5 text-[#A78BFA]" />
                Name Style (Font &amp; Gradient)
              </label>
              <span className="text-[11px] text-zinc-400">
                Discord-inspired display name styling
              </span>
            </div>

            {/* Live Name Preview Box */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#111226] px-4 py-4 text-center shadow-inner">
              <span className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Live Name Preview
              </span>
              <div className="max-w-full overflow-hidden">
                <StyledDisplayName
                  displayName={member.displayName}
                  nameFont={nameFont}
                  nameGradientStart={nameGradientStart}
                  nameGradientEnd={nameGradientEnd}
                  className="block max-w-full truncate text-2xl sm:text-3xl"
                />
              </div>
              <span className="mt-1 text-xs text-zinc-400">
                @{member.username}
              </span>
            </div>

            {/* 5 Font Selector Cards */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-zinc-400">
                Choose Font
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {NAME_FONT_OPTIONS.map((opt) => {
                  const selected = nameFont === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNameFont(opt.id)}
                      className={`flex min-w-0 flex-col items-start rounded-xl border p-3 text-left transition ${
                        selected
                          ? "border-[#8B5CF6] bg-violet-500/15 shadow-[0_0_16px_rgba(139,92,246,0.3)]"
                          : "border-white/10 bg-[#14162d]/80 hover:border-white/25 hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="mb-1.5 flex w-full items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#A5B4FC]">
                          {opt.label}
                        </span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                        )}
                      </div>
                      <StyledDisplayName
                        displayName={member.displayName}
                        nameFont={opt.id}
                        nameGradientStart={nameGradientStart}
                        nameGradientEnd={nameGradientEnd}
                        className="block w-full truncate text-base"
                      />
                      <span className="mt-1 text-[10px] text-zinc-400">
                        {opt.tagline}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2-Color Gradient Picker */}
            <div className="space-y-3 border-t border-white/[0.08] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-400">
                  2-Color Name Gradient
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const curStart = nameGradientStart ?? "#8B5CF6";
                      const curEnd = nameGradientEnd ?? "#3B82F6";
                      setNameGradientStart(curEnd);
                      setNameGradientEnd(curStart);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-violet-400/40 hover:text-white"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Swap Colors
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNameGradientStart(null);
                      setNameGradientEnd(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:border-white/30 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset to White
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#14162d] px-3 py-2">
                  <input
                    type="color"
                    value={nameGradientStart ?? "#8B5CF6"}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase();
                      setNameGradientStart(next);
                      if (!nameGradientEnd) setNameGradientEnd("#3B82F6");
                    }}
                    className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    aria-label="Gradient Start Color"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase text-zinc-400">
                      Start Color
                    </p>
                    <p className="font-telemetry text-xs font-bold text-white">
                      {nameGradientStart ?? "Off-White"}
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#14162d] px-3 py-2">
                  <input
                    type="color"
                    value={nameGradientEnd ?? "#3B82F6"}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase();
                      setNameGradientEnd(next);
                      if (!nameGradientStart) setNameGradientStart("#8B5CF6");
                    }}
                    className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    aria-label="Gradient End Color"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase text-zinc-400">
                      End Color
                    </p>
                    <p className="font-telemetry text-xs font-bold text-white">
                      {nameGradientEnd ?? "Off-White"}
                    </p>
                  </div>
                </label>
              </div>

              {/* Quick-tap Gradient Presets */}
              <div className="flex flex-wrap gap-2">
                {NAME_GRADIENT_PRESETS.map((preset) => {
                  const active =
                    nameGradientStart?.toUpperCase() === preset.start &&
                    nameGradientEnd?.toUpperCase() === preset.end;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setNameGradientStart(preset.start);
                        setNameGradientEnd(preset.end);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                        active
                          ? "border-white bg-white/15 text-white"
                          : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white"
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          backgroundImage: `linear-gradient(135deg, ${preset.start}, ${preset.end})`,
                        }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bio & Vibe Tag */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-300">
                <span>Vibe Tag</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {vibeTag.length}/32
                </span>
              </label>
              <input
                type="text"
                maxLength={32}
                value={vibeTag}
                onChange={(e) => setVibeTag(e.target.value)}
                placeholder="e.g. 24/7 On Repeat"
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-spotify focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-300">
                <span>Bio</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {bio.length}/160
                </span>
              </label>
              <input
                type="text"
                maxLength={160}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Late night synthwave & K-Pop rotation..."
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-spotify focus:outline-none"
              />
            </div>
          </div>

          {/* Sound Identity Searches (Fav Song, Fav Artist, Fav Album) */}
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#121212]/70 p-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-300">
              Sound Identity Showcase (iTunes Catalog Search)
            </h3>

            {/* 1. Profile Anthem */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-pink-300">
                  <Music2 className="h-3.5 w-3.5" />
                  Profile Anthem (30s Full-Song Clip Picker)
                </span>
                {favSong && (
                  <button
                    type="button"
                    onClick={() => {
                      matchRequestIdRef.current += 1;
                      setMatchingYoutube(false);
                      setFavSong(null);
                    }}
                    className="text-[11px] text-zinc-400 hover:text-rose-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              {favSong && (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 rounded-xl border border-pink-500/30 bg-pink-500/10 p-2.5">
                    {favSong.artworkUrl && (
                      <img
                        src={favSong.artworkUrl}
                        alt={favSong.title}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">
                        {favSong.title}
                      </p>
                      <p className="truncate text-[11px] text-zinc-300">
                        {favSong.artist}
                      </p>
                    </div>
                  </div>

                  <FavoriteSongClipScrubber
                    favSong={favSong}
                    matchingYoutube={matchingYoutube}
                    autoPlayToken={autoPlayToken}
                    onChange={setFavSong}
                  />
                </div>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  value={songQuery}
                  onChange={(e) => setSongQuery(e.target.value)}
                  placeholder="Search a favorite song for your profile anthem..."
                  className="w-full rounded-xl border border-white/10 bg-[#18181b] py-2 pl-9 pr-3 text-base text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none sm:text-xs"
                />
                {searchingSong && (
                  <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-zinc-400" />
                )}
              </div>

              {songResults.length > 0 && (
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#18181b] p-1.5">
                  {songResults.map((s, idx) => (
                    <button
                      key={`${s.title}-${s.artist}-${idx}`}
                      type="button"
                      onClick={() => {
                        const initialDuration = s.durationSec ?? 240;
                        setFavSong({
                          title: s.title,
                          artist: s.artist,
                          artworkUrl: s.artworkUrl,
                          previewUrl: s.previewUrl,
                          youtubeId: null,
                          durationSec: initialDuration,
                          clipStart: 0,
                          clipLength: 30,
                        });
                        setSongQuery("");
                        setSongResults([]);
                        setAutoPlayToken((n) => n + 1);
                        void runYoutubeMatch(s.title, s.artist, initialDuration);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-white/[0.07]"
                    >
                      {s.artworkUrl && (
                        <img
                          src={s.artworkUrl}
                          alt={s.title}
                          className="h-9 w-9 rounded object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">
                          {s.title}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">
                          {s.artist}
                        </p>
                      </div>
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-[#A5B4FC]">
                        Pick Clip
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Favorite Artist & 3. Favorite Album */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-spotify-bright">
                    <UserCheck className="h-3.5 w-3.5" />
                    Favorite Artist
                  </span>
                  {favArtist && (
                    <button
                      type="button"
                      onClick={() => setFavArtist(null)}
                      className="text-[11px] text-zinc-400 hover:text-rose-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {favArtist && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-spotify/30 bg-spotify/10 p-2">
                    {favArtist.imageUrl && (
                      <img
                        src={favArtist.imageUrl}
                        alt={favArtist.name}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    )}
                    <span className="truncate text-xs font-bold text-white">
                      {favArtist.name}
                    </span>
                  </div>
                )}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={artistQuery}
                    onChange={(e) => setArtistQuery(e.target.value)}
                    placeholder="Search artist..."
                    className="w-full rounded-xl border border-white/10 bg-[#18181b] py-2 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-spotify focus:outline-none"
                  />
                  {searchingArtist && (
                    <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 animate-spin text-zinc-400" />
                  )}
                </div>
                {artistResults.length > 0 && (
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#18181b] p-1.5">
                    {artistResults.map((a, idx) => (
                      <button
                        key={`${a.name}-${idx}`}
                        type="button"
                        onClick={() => {
                          setFavArtist({ name: a.name, imageUrl: a.imageUrl });
                          setArtistQuery("");
                          setArtistResults([]);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-white/[0.07]"
                      >
                        {a.imageUrl && (
                          <img
                            src={a.imageUrl}
                            alt={a.name}
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {a.name}
                          </p>
                          {a.genre && (
                            <p className="truncate text-[10px] text-zinc-400">
                              {a.genre}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-blurple-bright">
                    <Disc3 className="h-3.5 w-3.5" />
                    Favorite Album
                  </span>
                  {favAlbum && (
                    <button
                      type="button"
                      onClick={() => setFavAlbum(null)}
                      className="text-[11px] text-zinc-400 hover:text-rose-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {favAlbum && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-blurple/35 bg-blurple/10 p-2">
                    {favAlbum.artworkUrl && (
                      <img
                        src={favAlbum.artworkUrl}
                        alt={favAlbum.title}
                        className="h-8 w-8 rounded object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {favAlbum.title}
                      </p>
                      <p className="truncate text-[10px] text-zinc-300">
                        {favAlbum.artist}
                      </p>
                    </div>
                  </div>
                )}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={albumQuery}
                    onChange={(e) => setAlbumQuery(e.target.value)}
                    placeholder="Search album..."
                    className="w-full rounded-xl border border-white/10 bg-[#18181b] py-2 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-blurple focus:outline-none"
                  />
                  {searchingAlbum && (
                    <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 animate-spin text-zinc-400" />
                  )}
                </div>
                {albumResults.length > 0 && (
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#18181b] p-1.5">
                    {albumResults.map((al, idx) => (
                      <button
                        key={`${al.title}-${al.artist}-${idx}`}
                        type="button"
                        onClick={() => {
                          setFavAlbum({
                            title: al.title,
                            artist: al.artist,
                            artworkUrl: al.artworkUrl,
                          });
                          setAlbumQuery("");
                          setAlbumResults([]);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-white/[0.07]"
                      >
                        {al.artworkUrl && (
                          <img
                            src={al.artworkUrl}
                            alt={al.title}
                            className="h-7 w-7 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {al.title}
                          </p>
                          <p className="truncate text-[10px] text-zinc-400">
                            {al.artist}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Music Profile Links */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
              <Link2 className="h-3.5 w-3.5 text-blurple-bright" />
              External Music Links (Optional)
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="url"
                value={spotifyUrl}
                onChange={(e) => setSpotifyUrl(e.target.value)}
                placeholder="https://open.spotify.com/user/..."
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-spotify focus:outline-none"
              />
              <input
                type="url"
                value={statsfmUrl}
                onChange={(e) => setStatsfmUrl(e.target.value)}
                placeholder="https://stats.fm/..."
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-spotify focus:outline-none"
              />
              <input
                type="url"
                value={lastfmUrl}
                onChange={(e) => setLastfmUrl(e.target.value)}
                placeholder="https://www.last.fm/user/..."
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-spotify focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingBanner}
              className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{saving ? "Saving..." : "Save Profile"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
