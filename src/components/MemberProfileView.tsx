"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Disc3,
  ExternalLink,
  Flame,
  Headphones,
  Music2,
  Pause,
  Pencil,
  Play,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import { BadgePill } from "@/components/BadgePill";
import { EditProfileModal } from "@/components/EditProfileModal";
import {
  MusicWatermark,
  SoundwaveDivider,
  SpinningVinylRing,
} from "@/components/MicroEffects";
import { MusicTwinWidget } from "@/components/MusicTwinWidget";
import { RecapCard } from "@/components/RecapCard";
import { RecapDetailModal } from "@/components/RecapDetailModal";
import { StyledDisplayName } from "@/components/StyledDisplayName";
import { EditRecapModal } from "@/components/UploadModal";
import { resolveBannerStyle } from "@/lib/profilePresets";
import type {
  MemberProfileDTO,
  MemberSummary,
  MusicTwinResult,
  RecapDTO,
} from "@/lib/types";
import {
  formatClipWindow,
  loadYoutubeIframeApi,
  type YTPlayerInstance,
} from "@/lib/youtube";

export function MemberProfileView({
  idOrDiscordId,
}: {
  idOrDiscordId: string;
}) {
  const { member: currentUser, openAuthModal, refreshSession } = useAuth();
  const [profile, setProfile] = useState<MemberProfileDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRecap, setSelectedRecap] = useState<RecapDTO | null>(null);
  const [editingRecap, setEditingRecap] = useState<RecapDTO | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  // Taste Match % comparison state
  const [allMembers, setAllMembers] = useState<MemberSummary[]>([]);
  const [compareWithId, setCompareWithId] = useState<string>("");
  const [twinResult, setTwinResult] = useState<MusicTwinResult | null>(null);
  const [twinLoading, setTwinLoading] = useState(false);

  // Profile Anthem clip player (YouTube slice + iTunes preview fallback)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const [ytPlaybackError, setYtPlaybackError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const anthemClipRef = useRef({
    youtubeId: null as string | null,
    clipStart: 0,
    clipLength: 30,
    previewUrl: undefined as string | undefined,
  });

  const favSongYoutubeId =
    profile?.favSong?.youtubeId ?? profile?.favoriteSongYoutubeId ?? null;
  const favSongDurationSec =
    profile?.favSong?.durationSec ?? profile?.favoriteSongDurationSec ?? 240;
  const favSongClipLength = Math.min(
    30,
    Math.max(5, profile?.favSong?.clipLength ?? profile?.favoriteSongClipLength ?? 30)
  );
  const favSongClipStart = Math.max(
    0,
    Math.min(
      profile?.favSong?.clipStart ?? profile?.favoriteSongClipStart ?? 0,
      Math.max(0, favSongDurationSec - favSongClipLength)
    )
  );
  anthemClipRef.current = {
    youtubeId: favSongYoutubeId,
    clipStart: favSongClipStart,
    clipLength: favSongClipLength,
    previewUrl: profile?.favSong?.previewUrl,
  };

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/members/${encodeURIComponent(idOrDiscordId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile ?? null);
      } else {
        setProfile(null);
      }
    } finally {
      setLoading(false);
    }
  }, [idOrDiscordId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Stop audio / YouTube clip player on unmount or song change
  useEffect(() => {
    setIsPlaying(false);
    setAudioProgress(0);
    setYtPlaybackError(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.destroy();
      } catch {
        // Ignore teardown error
      }
      ytPlayerRef.current = null;
      ytReadyRef.current = false;
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore teardown error
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
    };
  }, [
    favSongYoutubeId,
    favSongClipStart,
    favSongClipLength,
    profile?.favSong?.previewUrl,
  ]);

  // Poll YouTube clip playback progress & loop exact slice
  useEffect(() => {
    if (!isPlaying || !favSongYoutubeId || ytPlaybackError) return;

    const timer = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current) return;
      try {
        const { clipStart, clipLength } = anthemClipRef.current;
        const cur = player.getCurrentTime();
        const end = clipStart + clipLength;
        if (cur >= end - 0.04 || cur < clipStart - 0.8) {
          player.seekTo(clipStart, true);
          setAudioProgress(0);
        } else {
          const pct = Math.max(
            0,
            Math.min(100, Math.round(((cur - clipStart) / clipLength) * 100))
          );
          setAudioProgress(pct);
        }
      } catch {
        // Ignore transient polling issue
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [isPlaying, favSongYoutubeId, ytPlaybackError]);

  // Load members & Taste Match %
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/members", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const list = (data.members ?? []) as MemberSummary[];
        setAllMembers(list);

        const defaultOther =
          (currentUser && currentUser.id !== profile.id ? currentUser.id : null) ||
          list.find((m) => m.id !== profile.id)?.id ||
          profile.id;
        setCompareWithId(defaultOther);
      } catch {
        // Ignore taste match helper errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, currentUser]);

  useEffect(() => {
    if (!profile || !compareWithId) return;
    let cancelled = false;
    (async () => {
      setTwinLoading(true);
      try {
        const res = await fetch(
          `/api/insights?twinA=${encodeURIComponent(compareWithId)}&twinB=${encodeURIComponent(profile.id)}`,
          { cache: "no-store" }
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          setTwinResult(data.twin ?? null);
        }
      } finally {
        if (!cancelled) setTwinLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, compareWithId]);

  const playFallbackItunesAudio = useCallback(() => {
    const previewUrl = anthemClipRef.current.previewUrl;
    if (!previewUrl) {
      setIsPlaying(false);
      return;
    }

    if (!audioRef.current) {
      const audio = new Audio(previewUrl);
      audio.volume = 0.7;
      audio.addEventListener("timeupdate", () => {
        if (audio.duration) {
          setAudioProgress(Math.round((audio.currentTime / audio.duration) * 100));
        }
      });
      audio.addEventListener("ended", () => {
        setIsPlaying(false);
        setAudioProgress(0);
      });
      audioRef.current = audio;
    }

    audioRef.current
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, []);

  const toggleAnthemPlay = async () => {
    const useYoutube = Boolean(favSongYoutubeId && !ytPlaybackError);

    if (isPlaying) {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // Ignore
        }
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }

    if (!useYoutube) {
      playFallbackItunesAudio();
      return;
    }

    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.seekTo(favSongClipStart, true);
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
        return;
      } catch {
        // Re-init below
      }
    }

    try {
      const YT = await loadYoutubeIframeApi();
      if (!ytHostRef.current || !favSongYoutubeId) {
        playFallbackItunesAudio();
        return;
      }

      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }

      const mount = document.createElement("div");
      ytHostRef.current.innerHTML = "";
      ytHostRef.current.appendChild(mount);

      setIsPlaying(true);
      ytPlayerRef.current = new YT.Player(mount, {
        height: "1",
        width: "1",
        videoId: favSongYoutubeId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          start: favSongClipStart,
          playsinline: 1,
        },
        events: {
          onReady: (ev) => {
            ytReadyRef.current = true;
            ev.target.setVolume(80);
            ev.target.seekTo(anthemClipRef.current.clipStart, true);
            ev.target.playVideo();
            setIsPlaying(true);
          },
          onStateChange: (ev) => {
            if (ev.data === YT.PlayerState?.ENDED) {
              ev.target.seekTo(anthemClipRef.current.clipStart, true);
              ev.target.playVideo();
            }
          },
          onError: () => {
            setYtPlaybackError(true);
            setIsPlaying(false);
            playFallbackItunesAudio();
          },
        },
      });
    } catch {
      setYtPlaybackError(true);
      playFallbackItunesAudio();
    }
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
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            recaps: prev.recaps.map((r) =>
              r.id === recapId ? { ...r, reactions: data.reactions } : r
            ),
          }
        : prev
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
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            recaps: prev.recaps.map((r) =>
              r.id === recapId
                ? { ...r, comments: [...r.comments, data.comment] }
                : r
            ),
          }
        : prev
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
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            recaps: prev.recaps.map((r) =>
              r.id === recapId
                ? {
                    ...r,
                    comments: r.comments.map((c) =>
                      c.id === commentId ? data.comment : c
                    ),
                  }
                : r
            ),
          }
        : prev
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
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            recaps: prev.recaps.map((r) =>
              r.id === recapId
                ? {
                    ...r,
                    comments: r.comments.filter((c) => c.id !== commentId),
                  }
                : r
            ),
          }
        : prev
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
      fetchProfile();
    }
  };

  const handleRecapUpdated = (updated: RecapDTO) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            recaps: prev.recaps.map((r) => (r.id === updated.id ? updated : r)),
          }
        : prev
    );
    setSelectedRecap((prev) =>
      prev && prev.id === updated.id ? updated : prev
    );
  };

  const handleProfileSaved = async (updated: MemberSummary) => {
    setProfile((prev) => (prev ? { ...prev, ...updated } : prev));
    await refreshSession();
  };

  const isOwner = Boolean(currentUser && profile && currentUser.id === profile.id);
  const accentColor = profile?.accentColor || "#8B5CF6";
  const resolvedBanner = profile
    ? resolveBannerStyle(profile.bannerUrl, profile.bannerColor)
    : null;

  const socialItems = [
    profile?.socialLinks?.spotify
      ? { label: "Spotify", url: profile.socialLinks.spotify, color: "#1DB954" }
      : null,
    profile?.socialLinks?.statsfm
      ? { label: "stats.fm", url: profile.socialLinks.statsfm, color: "#22C55E" }
      : null,
    profile?.socialLinks?.lastfm
      ? { label: "Last.fm", url: profile.socialLinks.lastfm, color: "#F43F5E" }
      : null,
  ].filter(Boolean) as { label: string; url: string; color: string }[];

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/members"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Server Members
        </Link>

        {loading ? (
          <div className="h-72 animate-pulse rounded-3xl bg-white/[0.04]" />
        ) : !profile ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <h1 className="text-xl font-bold text-white">Member not found</h1>
          </div>
        ) : (
          <>
            {/* Customized Banner + Profile Header Card */}
            <section className="glass-card overflow-hidden rounded-3xl">
              <div className="relative aspect-[16/5] min-h-[130px] max-h-[260px] w-full overflow-hidden">
                {resolvedBanner?.isImage && resolvedBanner.imageUrl ? (
                  <img
                    src={resolvedBanner.imageUrl}
                    alt={`${profile.displayName} banner`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{ background: resolvedBanner?.backgroundStyle }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111226] via-transparent to-black/25" />

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setEditProfileOpen(true)}
                    className="absolute right-3 top-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-black/65 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md transition hover:border-white/40 hover:bg-black/85 sm:right-4 sm:top-4 sm:px-3.5 sm:py-2"
                  >
                    <Pencil className="h-3.5 w-3.5" style={{ color: accentColor }} />
                    Edit Profile
                  </button>
                )}
              </div>

              <div className="px-4 pb-5 sm:px-6 sm:pb-6">
                <div className="-mt-10 flex flex-col gap-3 sm:-mt-14 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
                  <div className="flex min-w-0 items-end gap-3.5 sm:gap-4">
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="relative z-10 h-20 w-20 shrink-0 rounded-full object-cover sm:h-28 sm:w-28"
                      style={{
                        boxShadow: `0 0 0 4px #111226, 0 0 0 7px ${accentColor}`,
                      }}
                    />
                    <div className="min-w-0 pb-0.5 sm:pb-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <StyledDisplayName
                          as="h1"
                          displayName={profile.displayName}
                          nameFont={profile.nameFont}
                          nameGradientStart={profile.nameGradientStart}
                          nameGradientEnd={profile.nameGradientEnd}
                          className="truncate text-xl sm:text-3xl"
                        />
                        <span className="rounded-lg bg-blurple/20 px-2.5 py-0.5 text-xs font-bold text-blurple-bright">
                          {profile.roleLabel}
                        </span>
                        {profile.vibeTag && (
                          <span
                            className="rounded-full border px-3 py-0.5 text-xs font-bold"
                            style={{
                              borderColor: `${accentColor}66`,
                              backgroundColor: `${accentColor}22`,
                              color: accentColor,
                            }}
                          >
                            {profile.vibeTag}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-zinc-400">
                        @{profile.username} • Joined{" "}
                        {new Date(profile.joinedAt).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {socialItems.map((item) => (
                      <a
                        key={item.label}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-xs font-bold text-zinc-200 transition hover:border-white/30 hover:bg-white/10"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.label}
                        <ExternalLink className="h-3 w-3 text-zinc-400" />
                      </a>
                    ))}
                  </div>
                </div>

                {profile.bio && (
                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-200">
                    {profile.bio}
                  </p>
                )}

                {/* Music Taste Badges */}
                <div className="mt-5">
                  <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                    <Sparkles className="h-3.5 w-3.5" style={{ color: accentColor }} />
                    Music Taste Badges ({profile.badges.length})
                  </h2>
                  {profile.badges.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {profile.badges.map((badge) => (
                        <BadgePill key={badge.id} badge={badge} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      Upload more recaps to unlock Music Taste Badges!
                    </p>
                  )}
                </div>

                {/* 3-Card Sound Identity Showcase */}
                <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
                  {/* 1. Profile Anthem */}
                  <div className="group relative overflow-hidden rounded-2xl border border-violet-500/[0.18] bg-[#090914]/75 p-4 sm:p-5">
                    <div
                      ref={ytHostRef}
                      className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-px w-px overflow-hidden opacity-0"
                      aria-hidden="true"
                    />
                    <MusicWatermark variant="note" className="absolute -bottom-3 -right-2 h-20 w-20" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A78BFA]">
                        <Music2 className="h-3.5 w-3.5" />
                        Profile Anthem
                      </span>
                      {profile.favSong && favSongYoutubeId && !ytPlaybackError && (
                        <span className="font-telemetry rounded-full border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                          {formatClipWindow(
                            favSongClipStart,
                            favSongClipLength,
                            favSongDurationSec
                          )}
                        </span>
                      )}
                    </div>
                    {profile.favSong ? (
                      <div className="relative mt-3 space-y-3">
                        <div className="flex items-center gap-3.5">
                          <div className="relative shrink-0">
                            <SpinningVinylRing
                              sizeClass="h-14 w-14"
                              className="absolute -right-3 top-0 opacity-85"
                            />
                            {profile.favSong.artworkUrl ? (
                              <div className="cd-sleeve relative z-10 h-14 w-14">
                                <img
                                  src={profile.favSong.artworkUrl}
                                  alt={profile.favSong.title}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="cd-sleeve relative z-10 flex h-14 w-14 items-center justify-center bg-violet-500/20">
                                <Music2 className="h-6 w-6 text-[#A78BFA]" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1 pl-1">
                            <p className="truncate text-sm font-extrabold text-[#F8FAFC]">
                              {profile.favSong.title}
                            </p>
                            <p className="truncate text-xs text-[#CBD5E1]">
                              {profile.favSong.artist}
                            </p>
                          </div>
                          {((favSongYoutubeId && !ytPlaybackError) ||
                            profile.favSong.previewUrl) && (
                            <button
                              type="button"
                              onClick={toggleAnthemPlay}
                              aria-label={isPlaying ? "Pause anthem clip" : "Play anthem clip"}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#F8FAFC] shadow-glowVioletBlue transition hover:scale-105"
                              style={{ backgroundColor: accentColor }}
                            >
                              {isPlaying ? (
                                <Pause className="h-4 w-4 fill-current" />
                              ) : (
                                <Play className="ml-0.5 h-4 w-4 fill-current" />
                              )}
                            </button>
                          )}
                        </div>
                        {((favSongYoutubeId && !ytPlaybackError) ||
                          profile.favSong.previewUrl) && (
                          <div className="space-y-1">
                            <div className="h-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${audioProgress}%`,
                                  backgroundColor: accentColor,
                                }}
                              />
                            </div>
                            <p className="font-telemetry text-[10px] text-[#38BDF8]">
                              {favSongYoutubeId && !ytPlaybackError
                                ? isPlaying
                                  ? `PLAYING ${formatClipWindow(
                                      favSongClipStart,
                                      favSongClipLength,
                                      favSongDurationSec
                                    )}`
                                  : `CLIP READY • ${formatClipWindow(
                                      favSongClipStart,
                                      favSongClipLength,
                                      favSongDurationSec
                                    )}`
                                : isPlaying
                                  ? "PLAYING 30S PREVIEW"
                                  : "30S PREVIEW READY"}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-400">
                        {isOwner
                          ? "Pick a Profile Anthem in Edit Profile."
                          : "No profile anthem pinned yet."}
                      </p>
                    )}
                  </div>

                  {/* 2. Favorite Artist */}
                  <div className="relative overflow-hidden rounded-2xl border border-violet-500/[0.18] bg-[#090914]/75 p-4 sm:p-5">
                    <MusicWatermark variant="wave" className="absolute -bottom-2 -right-3 h-16 w-32" />
                    <span
                      className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: accentColor }}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Favorite Artist
                    </span>
                    {profile.favArtist ? (
                      <div className="relative mt-3 flex items-center gap-3">
                        {profile.favArtist.imageUrl ? (
                          <img
                            src={profile.favArtist.imageUrl}
                            alt={profile.favArtist.name}
                            className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-violet-400/40"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-violet-500/20">
                            <UserCheck className="h-6 w-6 text-[#A78BFA]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-base font-extrabold text-[#F8FAFC]">
                            {profile.favArtist.name}
                          </p>
                          <p className="text-xs text-[#CBD5E1]">Artist Spotlight</p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-400">
                        {isOwner
                          ? "Choose a Favorite Artist in Edit Profile."
                          : "No favorite artist set yet."}
                      </p>
                    )}
                  </div>

                  {/* 3. Favorite Album */}
                  <div className="relative overflow-hidden rounded-2xl border border-violet-500/[0.18] bg-[#090914]/75 p-4 sm:p-5">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                      <Disc3 className="h-3.5 w-3.5" />
                      Favorite Album
                    </span>
                    {profile.favAlbum ? (
                      <div className="mt-3 flex items-center gap-3">
                        {profile.favAlbum.artworkUrl ? (
                          <div className="cd-sleeve h-14 w-14 shrink-0">
                            <img
                              src={profile.favAlbum.artworkUrl}
                              alt={profile.favAlbum.title}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="cd-sleeve flex h-14 w-14 shrink-0 items-center justify-center bg-blue-500/20">
                            <Disc3 className="h-6 w-6 text-[#38BDF8]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-[#F8FAFC]">
                            {profile.favAlbum.title}
                          </p>
                          <p className="truncate text-xs text-[#CBD5E1]">
                            {profile.favAlbum.artist}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-400">
                        {isOwner
                          ? "Select a Favorite Album in Edit Profile."
                          : "No favorite album pinned yet."}
                      </p>
                    )}
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-4 sm:gap-4">
                  <div className="rounded-2xl border border-violet-500/[0.14] bg-[#090914]/70 p-3.5 sm:p-4">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#A5B4FC]">
                      <Clock className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      Archived Mins
                    </span>
                    <p className="font-telemetry mt-1 text-lg font-black text-[#38BDF8] sm:text-xl">
                      {profile.stats.totalMinutes.toLocaleString()} MIN
                    </p>
                  </div>
                  <div className="rounded-2xl border border-violet-500/[0.14] bg-[#090914]/70 p-3.5 sm:p-4">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#A5B4FC]">
                      <Headphones className="h-3.5 w-3.5 text-[#3B82F6]" />
                      Total Streams
                    </span>
                    <p className="font-telemetry mt-1 text-lg font-black text-[#F8FAFC] sm:text-xl">
                      {profile.stats.totalStreams.toLocaleString()}x
                    </p>
                  </div>
                  <div className="rounded-2xl border border-violet-500/[0.14] bg-[#090914]/70 p-3.5 sm:p-4">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#A5B4FC]">
                      <Disc3 className="h-3.5 w-3.5 text-[#38BDF8]" />
                      Recaps
                    </span>
                    <p className="font-telemetry mt-1 text-lg font-black text-[#F8FAFC] sm:text-xl">
                      {profile.stats.totalRecaps}
                    </p>
                    <p className="font-telemetry text-[11px] text-[#A5B4FC]/75">
                      {profile.stats.weeklyCount}W / {profile.stats.monthlyCount}M
                    </p>
                  </div>
                  <div className="rounded-2xl border border-violet-500/[0.14] bg-[#090914]/70 p-3.5 sm:p-4">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#A5B4FC]">
                      <Flame className="h-3.5 w-3.5 text-[#A78BFA]" />
                      Reactions
                    </span>
                    <p className="font-telemetry mt-1 text-lg font-black text-[#F8FAFC] sm:text-xl">
                      {profile.stats.reactionsReceived}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <SoundwaveDivider />

            {/* Taste Match % Comparison */}
            {allMembers.length > 0 && (
              <MusicTwinWidget
                members={allMembers}
                selectedA={compareWithId || profile.id}
                selectedB={profile.id}
                twin={twinResult}
                onChangeA={(nextA) => setCompareWithId(nextA)}
                onChangeB={(nextB) => setCompareWithId(nextB)}
                loading={twinLoading}
              />
            )}

            <SoundwaveDivider />

            {/* Member Recap History */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline flex items-center gap-2 text-lg uppercase text-[#F8FAFC]">
                  <Calendar className="h-5 w-5 text-[#38BDF8]" />
                  Weekly &amp; Monthly Recaps ({profile.recaps.length})
                </h2>
              </div>

              {profile.recaps.length === 0 ? (
                <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#CBD5E1]">
                  No recaps uploaded yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {profile.recaps.map((recap) => (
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
            </section>
          </>
        )}
      </div>

      {profile && (
        <EditProfileModal
          open={editProfileOpen}
          member={profile}
          onClose={() => setEditProfileOpen(false)}
          onSaved={handleProfileSaved}
        />
      )}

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
