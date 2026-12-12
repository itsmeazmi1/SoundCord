"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Disc3, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import { ReviewComposerModal } from "@/components/ReviewComposerModal";
import type { ReviewerAccountSummary } from "@/lib/types";

export default function ReviewsPage() {
  const { member, openAuthModal } = useAuth();
  const [accounts, setAccounts] = useState<ReviewerAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reviews/accounts", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleOpenComposer = () => {
    if (!member) {
      openAuthModal("Sign in with Discord to write album and song reviews.");
      return;
    }
    setComposerOpen(true);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Clean Minimal Header */}
        <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-7">
          <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-[#8B5CF6]/15 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 -top-16 h-56 w-56 rounded-full bg-[#3B82F6]/15 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="font-headline text-2xl uppercase text-[#F8FAFC] sm:text-3xl">
                Server Music Reviews
              </h1>
              <p className="mt-1 text-sm text-[#CBD5E1]/85">
                Pick a member to view every album and song they have reviewed.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenComposer}
              className="btn-primary-gradient inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Write a Review
            </button>
          </div>
        </section>

        {/* Reviewer Accounts Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-violet-500/15 bg-[#111226]/60"
              />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center rounded-3xl py-16 text-center">
            <Sparkles className="mb-3 h-9 w-9 text-[#A78BFA]" />
            <h2 className="font-headline text-lg text-[#F8FAFC]">
              No reviews yet
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]/80">
              Be the first member in the server to review an album or song.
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((acc) => {
              const profileKey = acc.member.discordId || acc.member.id;
              const accent = acc.member.accentColor || "#8B5CF6";
              return (
                <Link
                  key={acc.member.id}
                  href={`/reviews/member/${encodeURIComponent(profileKey)}`}
                  className="glass-card-hover group flex flex-col justify-between rounded-2xl p-6 transition"
                >
                  {/* Member Info & Average Score */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <img
                        src={acc.member.avatarUrl}
                        alt={acc.member.displayName}
                        className="h-12 w-12 shrink-0 rounded-full object-cover"
                        style={{
                          boxShadow: `0 0 0 2px #111226, 0 0 0 4px ${accent}`,
                        }}
                      />
                      <div className="min-w-0">
                        <h2 className="font-headline truncate text-lg text-[#F8FAFC] transition group-hover:text-[#38BDF8]">
                          {acc.member.displayName}
                        </h2>
                        <p className="truncate text-xs font-medium text-[#A5B4FC]/80">
                          @{acc.member.username}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-xl border border-violet-500/25 bg-[#090914]/70 px-2.5 py-1 text-right">
                      <span className="font-telemetry block text-sm font-black text-[#F8FAFC]">
                        {acc.averageRating.toFixed(1)}
                        <span className="text-[11px] font-semibold text-[#A5B4FC]">
                          /10
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Clean Counts */}
                  <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#CBD5E1]/90">
                    <span>
                      {acc.albumCount}{" "}
                      {acc.albumCount === 1 ? "Album" : "Albums"}
                    </span>
                    <span className="text-violet-400/50">•</span>
                    <span>
                      {acc.songCount} {acc.songCount === 1 ? "Song" : "Songs"}
                    </span>
                  </div>

                  {/* Subtle Artwork Preview Strip */}
                  <div className="mt-4 flex items-center justify-between border-t border-violet-500/[0.12] pt-4">
                    <div className="flex items-center gap-2">
                      {acc.recentArtworks.length > 0 ? (
                        acc.recentArtworks.map((art, idx) => (
                          <img
                            key={`${art.artworkUrl}-${idx}`}
                            src={art.artworkUrl}
                            alt={art.title}
                            title={art.title}
                            className="h-10 w-10 rounded-lg border border-white/10 object-cover"
                          />
                        ))
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10">
                          <Disc3 className="h-4 w-4 text-[#A5B4FC]" />
                        </div>
                      )}
                    </div>

                    <ChevronRight className="h-4 w-4 text-[#A5B4FC]/60 transition group-hover:translate-x-0.5 group-hover:text-[#38BDF8]" />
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
        onSaved={() => {
          loadAccounts();
        }}
      />
    </AppShell>
  );
}
