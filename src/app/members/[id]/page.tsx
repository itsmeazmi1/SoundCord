"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Disc3,
  Flame,
  Headphones,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import { BadgePill } from "@/components/BadgePill";
import { RecapCard } from "@/components/RecapCard";
import { RecapDetailModal } from "@/components/RecapDetailModal";
import { EditRecapModal } from "@/components/UploadModal";
import type { MemberProfileDTO, RecapDTO } from "@/lib/types";

export default function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { openAuthModal } = useAuth();
  const [profile, setProfile] = useState<MemberProfileDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRecap, setSelectedRecap] = useState<RecapDTO | null>(null);
  const [editingRecap, setEditingRecap] = useState<RecapDTO | null>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/members/${id}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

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
            {/* Discord-style Profile Banner Card */}
            <section className="glass-card overflow-hidden rounded-3xl">
              <div
                className="h-28 w-full sm:h-36"
                style={{
                  background: `linear-gradient(135deg, ${profile.bannerColor}, #18181b 85%)`,
                }}
              />
              <div className="px-6 pb-6">
                <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="h-24 w-24 rounded-full object-cover ring-4 ring-[#18181b]"
                    />
                    <div className="pb-1">
                      <div className="flex items-center gap-2">
                        <h1 className="font-headline text-2xl text-white">
                          {profile.displayName}
                        </h1>
                        <span className="rounded-lg bg-blurple/20 px-2.5 py-0.5 text-xs font-bold text-blurple-bright">
                          {profile.roleLabel}
                        </span>
                      </div>
                      <p className="text-sm text-zinc-400">
                        @{profile.username} • Joined{" "}
                        {new Date(profile.joinedAt).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                      profile.favoritePlatform === "tunesimo"
                        ? "bg-pink-500/20 text-pink-300 ring-1 ring-pink-500/40"
                        : "bg-spotify/20 text-spotify-bright ring-1 ring-spotify/40"
                    }`}
                  >
                    Main: {profile.favoritePlatform}
                  </span>
                </div>

                {profile.bio && (
                  <p className="mt-4 max-w-2xl text-sm text-zinc-300">
                    {profile.bio}
                  </p>
                )}

                {/* Music Taste Badges */}
                <div className="mt-5">
                  <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                    <Sparkles className="h-3.5 w-3.5 text-spotify" />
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

                {/* Stats Grid */}
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-white/[0.06] bg-[#121212]/80 p-3.5">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-zinc-400">
                      <Clock className="h-3.5 w-3.5 text-spotify" />
                      Archived Mins
                    </span>
                    <p className="font-telemetry mt-1 text-xl font-black text-white">
                      {profile.stats.totalMinutes.toLocaleString()} MIN
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.06] bg-[#121212]/80 p-3.5">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-zinc-400">
                      <Headphones className="h-3.5 w-3.5 text-blurple-bright" />
                      Total Streams
                    </span>
                    <p className="font-telemetry mt-1 text-xl font-black text-white">
                      {profile.stats.totalStreams.toLocaleString()}x
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.06] bg-[#121212]/80 p-3.5">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-zinc-400">
                      <Disc3 className="h-3.5 w-3.5 text-pink-400" />
                      Recaps
                    </span>
                    <p className="mt-1 text-xl font-black text-white">
                      {profile.stats.totalRecaps}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {profile.stats.weeklyCount}W / {profile.stats.monthlyCount}M
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.06] bg-[#121212]/80 p-3.5">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-zinc-400">
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                      Reactions
                    </span>
                    <p className="mt-1 text-xl font-black text-white">
                      {profile.stats.reactionsReceived}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Member Recap History */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
                  <Calendar className="h-5 w-5 text-spotify" />
                  Uploaded Recap History ({profile.recaps.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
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
            </section>
          </>
        )}
      </div>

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
