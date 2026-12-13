"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  Clock,
  Disc3,
  Music2,
  Pencil,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { StyledDisplayName } from "./StyledDisplayName";
import type { RecapDTO } from "@/lib/types";

export function RecapDetailModal({
  recap,
  onClose,
  onToggleReaction,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onEditRecap,
  onDelete,
}: {
  recap: RecapDTO | null;
  onClose: () => void;
  onToggleReaction: (recapId: string, emoji: string) => Promise<void>;
  onAddComment: (recapId: string, content: string) => Promise<void>;
  onEditComment?: (recapId: string, commentId: string, content: string) => Promise<void>;
  onDeleteComment?: (recapId: string, commentId: string) => Promise<void>;
  onEditRecap?: (recap: RecapDTO) => void;
  onDelete?: (recapId: string) => Promise<void>;
}) {
  const { member, openAuthModal } = useAuth();
  const [commentText, setCommentText] = useState("");
  const [sending, setSending] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [showAllTracks, setShowAllTracks] = useState(false);

  if (!recap) return null;

  const isOwner = Boolean(member && member.id === recap.memberId);
  const isSpotifyStats = recap.platform === "spotify_listening_stats";
  const platformLabel = isSpotifyStats ? "Spotify Stats" : recap.platform;

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) {
      openAuthModal("Log in with Discord to comment on recaps.");
      return;
    }
    if (!commentText.trim()) return;
    setSending(true);
    try {
      await onAddComment(recap.id, commentText.trim());
      setCommentText("");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-2 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card relative grid max-h-[90vh] w-[95vw] max-w-4xl grid-cols-1 overflow-y-auto rounded-2xl border border-violet-500/25 bg-[#111226] sm:w-full md:grid-cols-2 md:overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-lg bg-black/50 p-1.5 text-zinc-300 hover:bg-white/15 hover:text-white"
          aria-label="Close detail view"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left: Graphic / Visual Preview */}
        <div className="flex items-center justify-center bg-[#090914] p-4 sm:p-6">
          {recap.imageUrl ? (
            <img
              src={recap.imageUrl}
              alt={`${recap.member.displayName} ${recap.platform} recap`}
              className="max-h-[75vh] w-full rounded-xl object-contain shadow-2xl"
            />
          ) : (
            <div className="w-full rounded-2xl border border-violet-500/20 bg-gradient-to-br from-[#171936] to-[#090914] p-6">
              <div className="mb-4 flex items-center justify-between">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                    isSpotifyStats
                      ? "bg-[#1DB954]/25 text-[#4ADE80] ring-1 ring-[#1ED760]/45"
                      : recap.platform === "tunesimo"
                        ? "bg-pink-500/25 text-pink-200 ring-1 ring-pink-400/45"
                        : "bg-sky-500/20 text-[#38BDF8] ring-1 ring-sky-400/45"
                  }`}
                >
                  {platformLabel}
                </span>
                <span className="text-xs font-semibold text-zinc-400">
                  {recap.periodLabel}
                </span>
              </div>
              <p className="text-xs uppercase tracking-wider text-zinc-500">
                Top Artist
              </p>
              <h3 className="text-3xl font-extrabold text-white">
                {recap.topArtist}
              </h3>
              <p className="mt-1 text-sm text-zinc-300">
                Top Track:{" "}
                <span className="font-semibold text-white">{recap.topTrack}</span>
              </p>
              <div className={`mt-5 grid gap-3 ${isSpotifyStats ? "grid-cols-1" : "grid-cols-2"}`}>
                <div className="rounded-xl bg-white/[0.04] p-3">
                  <span className="text-[11px] uppercase text-zinc-400">Minutes</span>
                  <p className="text-xl font-bold text-white">
                    {recap.totalMinutes.toLocaleString()}
                  </p>
                </div>
                {!isSpotifyStats && (
                  <div className="rounded-xl bg-white/[0.04] p-3">
                    <span className="text-[11px] uppercase text-zinc-400">Streams</span>
                    <p className="text-xl font-bold text-spotify">
                      {recap.totalStreams.toLocaleString()}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Structured Breakdown + Comments */}
        <div className="flex flex-col justify-between p-4 sm:p-6 md:max-h-[85vh] md:overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between pr-8">
              <Link
                href={`/members/${recap.member.id}`}
                onClick={onClose}
                className="group flex items-center gap-2.5"
              >
                <img
                  src={recap.member.avatarUrl}
                  alt={recap.member.displayName}
                  className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15"
                />
                <div>
                  <StyledDisplayName
                    displayName={recap.member.displayName}
                    nameFont={recap.member.nameFont}
                    nameGradientStart={recap.member.nameGradientStart}
                    nameGradientEnd={recap.member.nameGradientEnd}
                    className="block text-sm group-hover:underline"
                  />
                  <span className="block text-xs text-zinc-400">
                    @{recap.member.username} • {recap.member.roleLabel}
                  </span>
                </div>
              </Link>

              {isOwner && (
                <div className="flex items-center gap-1.5">
                  {onEditRecap && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditRecap(recap);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:bg-white/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(recap.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            {recap.caption && (
              <p className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 text-sm text-zinc-200">
                “{recap.caption}”
              </p>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2.5 py-1 text-zinc-300">
                <Calendar className="h-3.5 w-3.5 text-blurple-bright" />
                {recap.periodLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2.5 py-1 text-zinc-300">
                <Clock className="h-3.5 w-3.5 text-spotify" />
                {recap.totalMinutes.toLocaleString()} mins
                {!isSpotifyStats && recap.totalStreams > 0
                  ? ` • ${recap.totalStreams.toLocaleString()} streams`
                  : ""}
              </span>
            </div>

            {recap.topArtists.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  <Disc3 className="h-3.5 w-3.5 text-spotify" />
                  Top Artists
                </h4>
                <div className="space-y-1.5">
                  {recap.topArtists.slice(0, 5).map((artist, idx) => (
                    <div
                      key={`${artist.name}-${idx}`}
                      className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs"
                    >
                      <span className="font-mono text-zinc-500">0{idx + 1}</span>
                      {artist.imageUrl ? (
                        <img
                          src={artist.imageUrl}
                          alt={artist.name}
                          className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-white/15"
                        />
                      ) : null}
                      <span className="truncate font-medium text-zinc-100">
                        {artist.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {recap.topTracks.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  <Music2 className="h-3.5 w-3.5 text-pink-400" />
                  Top Tracks
                </h4>
                <div className="space-y-1.5">
                  {(isSpotifyStats || showAllTracks
                    ? recap.topTracks
                    : recap.topTracks.slice(0, 3)
                  ).map((t, idx) => (
                    <div
                      key={`${t.title}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {t.artworkUrl ? (
                          <img
                            src={t.artworkUrl}
                            alt={t.title}
                            className="h-7 w-7 shrink-0 rounded object-cover ring-1 ring-white/15"
                          />
                        ) : (
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white/[0.06] ring-1 ring-white/10">
                            <Disc3 className="h-3.5 w-3.5 text-zinc-400" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="block break-words font-medium leading-snug text-zinc-100">
                            {idx + 1}. {t.title}
                          </span>
                          {t.artist && (
                            <span className="block break-words text-[11px] text-zinc-400">
                              {t.artist}
                            </span>
                          )}
                        </div>
                      </div>
                      {!isSpotifyStats && typeof t.streams === "number" && t.streams > 0 ? (
                        <span className="font-mono shrink-0 text-[#38BDF8]">
                          {t.streams.toLocaleString()} {t.streams === 1 ? "time" : "times"}
                        </span>
                      ) : null}
                    </div>
                  ))}
                  {!isSpotifyStats && recap.topTracks.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTracks((prev) => !prev)}
                      className="text-xs font-semibold text-[#A5B4FC] transition hover:text-[#38BDF8]"
                    >
                      {showAllTracks
                        ? "Show top 3 tracks"
                        : `+ Show all ${recap.topTracks.length} tracks`}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Reactions */}
            <div className="flex flex-wrap gap-2 pt-1">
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
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    rx.reactedByMe
                      ? "border-blurple bg-blurple/25 text-white"
                      : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  <span>{rx.emoji}</span>
                  <span>{rx.count}</span>
                </button>
              ))}
            </div>

            {/* Comments */}
            <div className="border-t border-white/[0.08] pt-4">
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                Server Chat ({recap.comments.length})
              </h4>
              <div className="max-h-48 space-y-2.5 overflow-y-auto pr-1">
                {recap.comments.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No comments yet — hype or roast this taste first.
                  </p>
                ) : (
                  recap.comments.map((c) => {
                    const isCommentOwner = Boolean(member && member.id === c.memberId);
                    const isEditingThis = editingCommentId === c.id;

                    return (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2">
                          <img
                            src={c.member.avatarUrl}
                            alt={c.member.displayName}
                            className="mt-0.5 h-6 w-6 rounded-full object-cover"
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
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCommentId(null)}
                                aria-label="Cancel edit"
                                className="rounded p-1 text-zinc-400 hover:bg-white/10"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-white/[0.04] px-3 py-1.5">
                              <span className="mr-1.5 font-bold text-white">
                                {c.member.displayName}
                              </span>
                              <span className="text-zinc-300">{c.content}</span>
                            </div>
                          )}
                        </div>

                        {isCommentOwner && !isEditingThis && (
                          <div className="flex shrink-0 items-center gap-0.5 pt-1">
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
                  })
                )}
              </div>
            </div>
          </div>

          {member ? (
            <form
              onSubmit={submitComment}
              className="mt-4 flex gap-2 border-t border-white/[0.08] pt-3"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Drop a hot take..."
                maxLength={280}
                className="flex-1 rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-blurple"
              />
              <button
                type="submit"
                disabled={sending}
                aria-label="Send comment"
                className="inline-flex items-center justify-center rounded-xl bg-blurple px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blurple/90 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <div className="mt-4 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() =>
                  openAuthModal("Log in with Discord to comment on recaps.")
                }
                className="w-full rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/15 py-2.5 text-xs font-bold text-white transition hover:bg-[#5865F2]/25"
              >
                Login with Discord to Comment
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
