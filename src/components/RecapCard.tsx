"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Disc3,
  Expand,
  Headphones,
  MessageSquare,
  MoreHorizontal,
  Music2,
  Pencil,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { MusicWatermark, SpinningVinylRing } from "./MicroEffects";
import { StyledDisplayName } from "./StyledDisplayName";
import { formatCompactPeriodLabel } from "@/lib/weeks";
import type { RecapDTO } from "@/lib/types";

export function RecapCard({
  recap,
  onToggleReaction,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onEditRecap,
  onDeleteRecap,
  onOpenDetail,
}: {
  recap: RecapDTO;
  onToggleReaction: (recapId: string, emoji: string) => Promise<void>;
  onAddComment: (recapId: string, content: string) => Promise<void>;
  onEditComment?: (recapId: string, commentId: string, content: string) => Promise<void>;
  onDeleteComment?: (recapId: string, commentId: string) => Promise<void>;
  onEditRecap?: (recap: RecapDTO) => void;
  onDeleteRecap?: (recapId: string) => Promise<void>;
  onOpenDetail: (recap: RecapDTO) => void;
}) {
  const { member, openAuthModal } = useAuth();
  const [commentInput, setCommentInput] = useState("");
  const [showComments, setShowComments] = useState(false);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [posting, setPosting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const isTunesimo = recap.platform === "tunesimo";
  const isSpotifyStats = recap.platform === "spotify_listening_stats";
  const isOwner = Boolean(member && member.id === recap.memberId);
  const compactPeriod = formatCompactPeriodLabel(recap);
  const visibleTracks =
    isSpotifyStats || showAllTracks
      ? recap.topTracks
      : recap.topTracks.slice(0, 3);
  const visibleArtists = isSpotifyStats
    ? recap.topArtists.slice(0, 5)
    : recap.topArtists.slice(0, 3);
  const platformLabel = isSpotifyStats
    ? "Spotify Stats"
    : isTunesimo
      ? "Tunesimo"
      : recap.platform;

  const theme = isSpotifyStats
    ? {
        card: "border-[#1DB954]/40 bg-gradient-to-br from-[#1DB954]/[0.24] via-[#0c291b]/[0.94] to-[#07140e] hover:border-[#1ED760]/70 hover:shadow-[0_14px_36px_rgba(29,185,84,0.22)]",
        divider: "border-[#1DB954]/20",
        badge: "bg-[#1DB954]/25 text-[#4ADE80] ring-1 ring-[#1ED760]/50",
        dot: "bg-[#1ED760]",
        panel: "border-[#1DB954]/25 bg-[#06170f]/80",
        fallback: "from-[#1DB954]/25 via-[#0c291b] to-[#07140e]",
        fade: "from-[#0c291b]",
        accentText: "text-[#4ADE80]",
        accentSoft: "text-[#86EFAC]/80",
        icon: "text-[#1ED760]",
        chip: "border-[#1DB954]/25 bg-[#0c291b]/75 text-[#ECFDF5]",
        rolePill: "bg-[#1DB954]/20 text-[#86EFAC]",
        ringHover: "group-hover:ring-[#1ED760]",
        reactActive: "border-[#1ED760] bg-[#1DB954]/30 text-white shadow-[0_0_12px_rgba(29,185,84,0.35)]",
      }
    : isTunesimo
      ? {
          card: "border-pink-400/40 bg-gradient-to-br from-[#EC4899]/[0.26] via-[#2b1024]/[0.94] to-[#160815] hover:border-pink-400/70 hover:shadow-[0_14px_36px_rgba(236,72,153,0.22)]",
          divider: "border-pink-500/20",
          badge: "bg-pink-500/25 text-pink-200 ring-1 ring-pink-400/55",
          dot: "bg-pink-400",
          panel: "border-pink-500/25 bg-[#190917]/80",
          fallback: "from-pink-500/25 via-[#2b1024] to-[#160815]",
          fade: "from-[#2b1024]",
          accentText: "text-pink-300",
          accentSoft: "text-pink-200/75",
          icon: "text-pink-400",
          chip: "border-pink-400/25 bg-[#2b1024]/75 text-pink-50",
          rolePill: "bg-pink-500/20 text-pink-200",
          ringHover: "group-hover:ring-pink-400",
          reactActive: "border-pink-400 bg-pink-500/30 text-white shadow-[0_0_12px_rgba(236,72,153,0.35)]",
        }
      : {
          card: "border-sky-400/40 bg-gradient-to-br from-[#38BDF8]/[0.22] via-[#0e1f3a]/[0.94] to-[#071022] hover:border-sky-400/70 hover:shadow-[0_14px_36px_rgba(56,189,248,0.22)]",
          divider: "border-sky-500/20",
          badge: "bg-sky-500/25 text-[#7DD3FC] ring-1 ring-sky-400/55",
          dot: "bg-[#38BDF8]",
          panel: "border-sky-500/25 bg-[#071224]/80",
          fallback: "from-sky-500/25 via-[#0e1f3a] to-[#071022]",
          fade: "from-[#0e1f3a]",
          accentText: "text-[#38BDF8]",
          accentSoft: "text-sky-200/75",
          icon: "text-[#38BDF8]",
          chip: "border-sky-400/25 bg-[#0e1f3a]/75 text-sky-50",
          rolePill: "bg-sky-500/20 text-sky-200",
          ringHover: "group-hover:ring-[#38BDF8]",
          reactActive: "border-[#38BDF8] bg-sky-500/30 text-white shadow-[0_0_12px_rgba(56,189,248,0.35)]",
        };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) {
      openAuthModal("Sign in with Discord to post comments on recaps.");
      return;
    }
    if (!commentInput.trim()) return;
    setPosting(true);
    try {
      await onAddComment(recap.id, commentInput.trim());
      setCommentInput("");
      setShowComments(true);
    } finally {
      setPosting(false);
    }
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border backdrop-blur-md shadow-xl transition-all duration-300 hover:-translate-y-0.5 ${theme.card}`}
    >
      {/* Card Header: Member + Platform/Timeframe Pills + Owner Controls */}
      <div className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${theme.divider}`}>
        <Link
          href={`/profile/${recap.member.discordId || recap.member.id}`}
          className="flex min-w-0 items-center gap-3"
        >
          <img
            src={recap.member.avatarUrl}
            alt={recap.member.displayName}
            className={`h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-white/20 transition ${theme.ringHover}`}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <StyledDisplayName
                displayName={recap.member.displayName}
                nameFont={recap.member.nameFont}
                nameGradientStart={recap.member.nameGradientStart}
                nameGradientEnd={recap.member.nameGradientEnd}
                className="truncate text-sm group-hover:underline"
              />
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${theme.rolePill}`}>
                {recap.member.roleLabel}
              </span>
            </div>
            <p className={`font-telemetry truncate text-[11px] ${theme.accentSoft}`}>
              @{recap.member.username} • {compactPeriod}
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex flex-col items-end gap-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${theme.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />
              {platformLabel}
            </span>
          </div>

          {isOwner && (onEditRecap || onDeleteRecap) && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                title="Recap actions"
                aria-label="Recap actions"
                aria-expanded={menuOpen}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10 text-[#CBD5E1] transition hover:border-violet-400/45 hover:bg-violet-500/20 hover:text-white"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-1.5 w-36 overflow-hidden rounded-xl border border-violet-500/25 bg-[#111226] p-1 shadow-2xl"
                >
                  {onEditRecap && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onEditRecap(recap);
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-[#CBD5E1] transition hover:bg-violet-500/15 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#38BDF8]" />
                      Edit
                    </button>
                  )}
                  {onDeleteRecap && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteRecap(recap.id);
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-rose-300 transition hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Graphic Preview (Clickable to open Detail Lightbox) */}
      <div
        onClick={() => onOpenDetail(recap)}
        className="relative cursor-pointer overflow-hidden bg-[#090914]"
      >
        {recap.imageUrl ? (
          <div className="relative aspect-[580/400] w-full overflow-hidden">
            <img
              src={recap.imageUrl}
              alt={`${recap.member.displayName}'s ${recap.platform} recap`}
              className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]"
            />
            <div
              className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${theme.fade} via-transparent to-transparent opacity-85`}
            />
          </div>
        ) : (
          <div
            className={`relative flex aspect-[580/320] flex-col justify-between overflow-hidden bg-gradient-to-br p-6 ${theme.fallback}`}
          >
            <MusicWatermark variant="note" className="absolute -bottom-3 -right-2 h-24 w-24" />
            <div className="flex items-center justify-between">
              <span className="font-telemetry text-[11px] font-bold uppercase tracking-widest text-[#A5B4FC]">
                {recap.timeframe} summary
              </span>
              <SpinningVinylRing sizeClass="h-8 w-8" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#A5B4FC]">
                #1 Artist
              </p>
              <p className="font-headline truncate text-2xl text-[#F8FAFC]">
                {recap.topArtist}
              </p>
              <p className="mt-1 truncate text-xs text-[#CBD5E1]">
                Top Track:{" "}
                <span className="font-semibold text-[#F8FAFC]">{recap.topTrack}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {recap.genres.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="rounded-full border border-violet-400/20 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-[#CBD5E1]"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>
        )}

        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-violet-400/25 bg-[#090914]/80 px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC] opacity-0 backdrop-blur-md transition group-hover:opacity-100">
          <Expand className="h-3 w-3 text-[#38BDF8]" />
          Expand
        </span>
      </div>

      {/* Structured Stat Strip */}
      <div className="space-y-3 p-5">
        <div className={`grid grid-cols-3 gap-2.5 rounded-xl border p-3 text-xs ${theme.panel}`}>
          <div className="min-w-0">
            <span className={`block text-[10px] font-semibold uppercase tracking-wider ${theme.accentSoft}`}>
              Top Artist
            </span>
            <span className="block truncate font-bold text-[#F8FAFC]">
              {recap.topArtist}
            </span>
          </div>
          <div className="min-w-0">
            <span className={`block text-[10px] font-semibold uppercase tracking-wider ${theme.accentSoft}`}>
              Top Track
            </span>
            <span className="line-clamp-2 break-words font-semibold leading-snug text-[#CBD5E1]">
              {recap.topTrack}
            </span>
          </div>
          <div className="min-w-0 text-right">
            <span className={`block text-[10px] font-semibold uppercase tracking-wider ${theme.accentSoft}`}>
              Genre
            </span>
            <span className={`block truncate font-semibold ${theme.accentText}`}>
              {recap.topGenre}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
          <span className={`font-telemetry inline-flex items-center gap-1.5 font-semibold ${theme.accentText}`}>
            <Clock className={`h-3.5 w-3.5 ${theme.icon}`} />
            {recap.totalMinutes.toLocaleString()} MIN
          </span>
          {!isSpotifyStats && recap.totalStreams > 0 ? (
            <span className={`font-telemetry inline-flex items-center gap-1.5 ${theme.accentSoft}`}>
              <Headphones className={`h-3.5 w-3.5 ${theme.icon}`} />
              {recap.totalStreams.toLocaleString()}x STREAMS
            </span>
          ) : isSpotifyStats ? (
            <span className={`font-telemetry text-[10px] uppercase tracking-wider ${theme.accentSoft}`}>
              Top {recap.topArtists.length} Artists • Top {recap.topTracks.length} Tracks
            </span>
          ) : null}
        </div>

        {visibleArtists.length > 0 && (
          <div className={`rounded-xl border p-2.5 ${theme.panel}`}>
            <p className={`pb-1.5 text-[10px] font-bold uppercase tracking-wider ${theme.accentText}`}>
              Top Artists
            </p>
            <div className="flex flex-wrap gap-1.5">
              {visibleArtists.map((artist, idx) => (
                <span
                  key={`${artist.name}-${idx}`}
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${theme.chip}`}
                >
                  <span className={`font-telemetry shrink-0 text-[10px] ${theme.accentText}`}>
                    #{idx + 1}
                  </span>
                  {artist.imageUrl ? (
                    <img
                      src={artist.imageUrl}
                      alt={artist.name}
                      className="h-3.5 w-3.5 shrink-0 rounded-full object-cover ring-1 ring-white/20"
                    />
                  ) : null}
                  <span className="truncate">{artist.name}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {recap.topTracks.length > 0 && (
          <div className={`space-y-1 rounded-xl border p-2.5 ${theme.panel}`}>
            <p className={`pb-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.accentText}`}>
              Top Tracks
            </p>
            {visibleTracks.map((t, idx) => (
              <div
                key={`${t.title}-${idx}`}
                className="flex items-center justify-between gap-2.5 py-0.5 text-[11px]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2 text-[#F8FAFC]">
                  <span className={`font-telemetry w-3.5 shrink-0 ${theme.accentSoft}`}>
                    {idx + 1}.
                  </span>
                  {t.artworkUrl ? (
                    <img
                      src={t.artworkUrl}
                      alt={t.title}
                      className="h-6 w-6 shrink-0 rounded object-cover ring-1 ring-white/20"
                    />
                  ) : (
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border ${theme.chip}`}
                    >
                      <Disc3 className={`h-3 w-3 ${theme.icon}`} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words font-medium leading-snug text-[#F8FAFC]">
                      {t.title}
                    </p>
                    {t.artist ? (
                      <p className="truncate text-[10px] text-[#CBD5E1]/70">
                        {t.artist}
                      </p>
                    ) : null}
                  </div>
                </div>
                {!isSpotifyStats && typeof t.streams === "number" && t.streams > 0 ? (
                  <span className={`font-telemetry shrink-0 ${theme.accentText}`}>
                    {t.streams.toLocaleString()} {t.streams === 1 ? "time" : "times"}
                  </span>
                ) : null}
              </div>
            ))}
            {!isSpotifyStats && recap.topTracks.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllTracks((prev) => !prev)}
                className={`inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold transition hover:text-white ${theme.accentText}`}
              >
                <Music2 className="h-3 w-3" />
                {showAllTracks
                  ? "Show top 3 tracks"
                  : `+ Show all ${recap.topTracks.length} tracks`}
              </button>
            )}
          </div>
        )}

        {recap.caption && (
          <p className="line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
            {recap.caption}
          </p>
        )}

        {/* Reactions & Comments Footer */}
        <div
          data-tour-step="5"
          className={`space-y-3 border-t pt-3.5 ${theme.divider}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {recap.reactions.map((rx) => (
                <button
                  key={rx.emoji}
                  type="button"
                  onClick={() => {
                    if (!member) {
                      openAuthModal("Log in with Discord to react to recaps.");
                      return;
                    }
                    onToggleReaction(recap.id, rx.emoji);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition ${
                    rx.reactedByMe
                      ? theme.reactActive
                      : "border-white/15 bg-black/25 text-[#CBD5E1] hover:border-white/35 hover:bg-white/10"
                  }`}
                >
                  <span>{rx.emoji}</span>
                  <span className="font-telemetry text-[11px]">{rx.count}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowComments(!showComments)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#A5B4FC] transition hover:bg-violet-500/15 hover:text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="font-telemetry">{recap.comments.length}</span>
            </button>
          </div>

          {/* Latest Comment Preview or Expanded Thread */}
          {(showComments || recap.comments.length > 0) && (
            <div className="space-y-1.5">
              {(showComments ? recap.comments : recap.comments.slice(-1)).map((c) => {
                const isCommentOwner = Boolean(member && member.id === c.memberId);
                const isEditingThis = editingCommentId === c.id;

                return (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2">
                      <img
                        src={c.member.avatarUrl}
                        alt={c.member.displayName}
                        className="mt-0.5 h-5 w-5 shrink-0 rounded-full object-cover"
                      />
                      {isEditingThis ? (
                        <div className="flex flex-1 items-center gap-1">
                          <input
                            type="text"
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            maxLength={280}
                            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#121212] px-2 py-1 text-xs text-white outline-none focus:border-blurple"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (onEditComment && editingCommentText.trim()) {
                                await onEditComment(
                                  recap.id,
                                  c.id,
                                  editingCommentText.trim()
                                );
                              }
                              setEditingCommentId(null);
                            }}
                            aria-label="Save comment"
                            className="rounded p-1 text-spotify hover:bg-white/10"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCommentId(null)}
                            aria-label="Cancel edit"
                            className="rounded p-1 text-zinc-400 hover:bg-white/10"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <p className="min-w-0 text-zinc-300">
                          <span className="mr-1.5 font-bold text-white">
                            {c.member.displayName}
                          </span>
                          {c.content}
                        </p>
                      )}
                    </div>

                    {isCommentOwner && !isEditingThis && showComments && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        {onEditComment && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(c.id);
                              setEditingCommentText(c.content);
                            }}
                            aria-label="Edit comment"
                            className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                        {onDeleteComment && (
                          <button
                            type="button"
                            onClick={() => onDeleteComment(recap.id, c.id)}
                            aria-label="Delete comment"
                            className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {showComments &&
            (member ? (
              <form onSubmit={handleCommentSubmit} className="flex gap-1.5">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Hype or roast..."
                  maxLength={280}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#121212] px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-blurple"
                />
                <button
                  type="submit"
                  disabled={posting}
                  aria-label="Send comment"
                  className="rounded-xl bg-blurple px-2.5 py-1.5 text-white transition hover:bg-blurple/90 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() =>
                  openAuthModal("Log in with Discord to comment on recaps.")
                }
                className="w-full rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/10 py-1.5 text-xs font-semibold text-[#99aab5] transition hover:bg-[#5865F2]/20 hover:text-white"
              >
                Login with Discord to comment
              </button>
            ))}
        </div>
      </div>
    </article>
  );
}
