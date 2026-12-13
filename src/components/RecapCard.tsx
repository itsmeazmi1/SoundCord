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
  const platformLabel = isSpotifyStats ? "Spotify Stats" : recap.platform;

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
    <article className="glass-card-hover group flex flex-col overflow-hidden rounded-2xl">
      {/* Card Header: Member + Platform/Timeframe Pills + Owner Controls */}
      <div className="flex items-center justify-between gap-3 border-b border-violet-500/[0.14] px-5 py-3.5">
        <Link
          href={`/profile/${recap.member.discordId || recap.member.id}`}
          className="flex min-w-0 items-center gap-3"
        >
          <img
            src={recap.member.avatarUrl}
            alt={recap.member.displayName}
            className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-violet-400/35 transition group-hover:ring-[#38BDF8]"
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
              <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#A5B4FC]">
                {recap.member.roleLabel}
              </span>
            </div>
            <p className="font-telemetry truncate text-[11px] text-[#A5B4FC]/80">
              @{recap.member.username} • {compactPeriod}
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex flex-col items-end gap-1">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                isSpotifyStats
                  ? "bg-gradient-to-r from-[#8B5CF6]/25 to-[#3B82F6]/25 text-[#E0E7FF] ring-1 ring-[#38BDF8]/40"
                  : isTunesimo
                    ? "bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/40"
                    : "bg-sky-500/15 text-[#38BDF8] ring-1 ring-sky-400/40"
              }`}
            >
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
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111226] via-transparent to-transparent opacity-80" />
          </div>
        ) : (
          <div className="relative flex aspect-[580/320] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#171936] via-[#111226] to-[#0c1428] p-6">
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
      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-violet-500/[0.16] bg-[#090914]/70 p-3 text-xs">
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A5B4FC]/70">
                Top Artist
              </span>
              <span className="block truncate font-bold text-[#F8FAFC]">
                {recap.topArtist}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A5B4FC]/70">
                Top Track
              </span>
              <span className="block truncate font-semibold text-[#CBD5E1]">
                {recap.topTrack}
              </span>
            </div>
            <div className="min-w-0 text-right">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A5B4FC]/70">
                Genre
              </span>
              <span className="block truncate font-semibold text-[#38BDF8]">
                {recap.topGenre}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-[#CBD5E1]">
            <span className="font-telemetry inline-flex items-center gap-1.5 font-semibold text-[#38BDF8]">
              <Clock className="h-3.5 w-3.5 text-[#8B5CF6]" />
              {recap.totalMinutes.toLocaleString()} MIN
            </span>
            {!isSpotifyStats && recap.totalStreams > 0 ? (
              <span className="font-telemetry inline-flex items-center gap-1.5 text-[#A5B4FC]">
                <Headphones className="h-3.5 w-3.5 text-[#3B82F6]" />
                {recap.totalStreams.toLocaleString()}x STREAMS
              </span>
            ) : isSpotifyStats ? (
              <span className="font-telemetry text-[10px] uppercase tracking-wider text-[#A5B4FC]/80">
                Top {recap.topArtists.length} Artists • Top {recap.topTracks.length} Tracks
              </span>
            ) : null}
          </div>

          {isSpotifyStats && recap.topArtists.length > 0 && (
            <div className="mt-3 space-y-1 rounded-xl border border-violet-500/[0.12] bg-[#090914]/55 p-2.5">
              <p className="pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]/80">
                Top Artists
              </p>
              {recap.topArtists.slice(0, 5).map((artist, idx) => (
                <div
                  key={`${artist.name}-${idx}`}
                  className="flex items-center gap-2 text-[11px]"
                >
                  <span className="font-telemetry w-4 shrink-0 text-[#A5B4FC]/60">
                    {idx + 1}.
                  </span>
                  {artist.imageUrl ? (
                    <img
                      src={artist.imageUrl}
                      alt={artist.name}
                      className="h-4 w-4 shrink-0 rounded-full object-cover ring-1 ring-violet-400/25"
                    />
                  ) : null}
                  <span className="min-w-0 truncate font-medium text-[#F8FAFC]">
                    {artist.name}
                  </span>
                </div>
              ))}
            </div>
          )}

          {recap.topTracks.length > 0 && (
            <div className="mt-3 space-y-1 rounded-xl border border-violet-500/[0.12] bg-[#090914]/55 p-2.5">
              {isSpotifyStats && (
                <p className="pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]/80">
                  Top Tracks
                </p>
              )}
              {visibleTracks.map((t, idx) => (
                <div
                  key={`${t.title}-${idx}`}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="flex min-w-0 items-center gap-1.5 text-[#F8FAFC]">
                    <span className="font-telemetry shrink-0 text-[#A5B4FC]/60">
                      {idx + 1}.
                    </span>
                    {isSpotifyStats && t.artworkUrl ? (
                      <img
                        src={t.artworkUrl}
                        alt={t.title}
                        className="h-4 w-4 shrink-0 rounded object-cover ring-1 ring-violet-400/25"
                      />
                    ) : null}
                    <span className="truncate">
                      {t.title}
                      {t.artist ? (
                        <span className="text-[#CBD5E1]/60"> • {t.artist}</span>
                      ) : null}
                    </span>
                  </span>
                  {!isSpotifyStats && typeof t.streams === "number" && t.streams > 0 ? (
                    <span className="font-telemetry shrink-0 text-[#38BDF8]">
                      {t.streams.toLocaleString()} {t.streams === 1 ? "time" : "times"}
                    </span>
                  ) : null}
                </div>
              ))}
              {!isSpotifyStats && recap.topTracks.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllTracks((prev) => !prev)}
                  className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-[#A5B4FC] transition hover:text-[#38BDF8]"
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
            <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
              {recap.caption}
            </p>
          )}
        </div>

        {/* Reactions & Comments Footer */}
        <div
          data-tour-step="5"
          className="mt-4 space-y-3 border-t border-violet-500/[0.14] pt-3.5"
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
                      ? "border-violet-400 bg-violet-500/25 text-white shadow-glowGreen"
                      : "border-violet-500/20 bg-[#090914]/60 text-[#CBD5E1] hover:border-violet-400/45 hover:bg-violet-500/15"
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
