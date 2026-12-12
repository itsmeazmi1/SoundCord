"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Disc3,
  Loader2,
  Music2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthContext";
import { ReviewComposerModal } from "@/components/ReviewComposerModal";
import type {
  AggregatedReviewItem,
  ReviewerAccountSummary,
} from "@/lib/types";

export default function ReviewsPage() {
  const { member, openAuthModal } = useAuth();
  const [accounts, setAccounts] = useState<ReviewerAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AggregatedReviewItem[]>(
    []
  );
  const [searching, setSearching] = useState(false);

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

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(
        `/api/reviews?q=${encodeURIComponent(trimmed)}&includeReviews=true`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.items ?? []);
      }
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(() => {
      runSearch(trimmed);
    }, 180);

    return () => clearTimeout(timer);
  }, [searchQuery, runSearch]);

  const handleOpenComposer = () => {
    if (!member) {
      openAuthModal("Sign in with Discord to write album and song reviews.");
      return;
    }
    setComposerOpen(true);
  };

  const hasSearch = searchQuery.trim().length > 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Clean Minimal Header + Search Bar */}
        <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-7">
          <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-[#8B5CF6]/15 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 -top-16 h-56 w-56 rounded-full bg-[#3B82F6]/15 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="font-headline text-2xl uppercase text-[#F8FAFC] sm:text-3xl">
                Server Music Reviews
              </h1>
              <p className="mt-1 text-sm text-[#CBD5E1]/85">
                Pick a member or search any reviewed song or album across the
                server.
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

          {/* Search Songs & Albums Bar */}
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4FC]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reviewed songs, albums, or artists..."
              aria-label="Search reviewed songs or albums"
              className="w-full rounded-2xl border border-violet-500/20 bg-[#090914]/80 py-3 pl-11 pr-10 text-sm text-[#F8FAFC] placeholder-[#CBD5E1]/45 outline-none transition focus:border-[#38BDF8]/50 focus:ring-2 focus:ring-[#38BDF8]/15"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#A5B4FC]/70 transition hover:bg-violet-500/15 hover:text-white"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <X className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
        </section>

        {/* Search Results Section (shows every review each matching album/song had) */}
        {hasSearch && (
          <section className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
                Matching Songs &amp; Albums
              </h2>
              {!searching && (
                <span className="font-telemetry text-xs text-[#CBD5E1]/70">
                  {searchResults.length}{" "}
                  {searchResults.length === 1 ? "result" : "results"}
                </span>
              )}
            </div>

            {searching && searchResults.length === 0 ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-36 animate-pulse rounded-2xl border border-violet-500/15 bg-[#111226]/60"
                  />
                ))}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center text-sm text-[#CBD5E1]/80">
                No reviewed songs or albums found for &ldquo;{searchQuery.trim()}
                &rdquo;.
              </div>
            ) : (
              <div className="space-y-4">
                {searchResults.map((item) => (
                  <article
                    key={`${item.itemType}-${item.itunesId}`}
                    className="glass-card rounded-2xl p-5"
                  >
                    {/* Release Header */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-4">
                        <Link
                          href={`/reviews/${item.itemType}/${encodeURIComponent(
                            item.itunesId
                          )}`}
                          className="shrink-0"
                        >
                          {item.artworkUrl ? (
                            <img
                              src={item.artworkUrl}
                              alt={item.title}
                              className="h-14 w-14 rounded-xl border border-white/10 object-cover transition hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-violet-500/20">
                              {item.itemType === "album" ? (
                                <Disc3 className="h-6 w-6 text-[#A5B4FC]" />
                              ) : (
                                <Music2 className="h-6 w-6 text-[#A5B4FC]" />
                              )}
                            </div>
                          )}
                        </Link>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                              {item.itemType === "album" ? "Album" : "Song"}
                            </span>
                            <Link
                              href={`/reviews/${item.itemType}/${encodeURIComponent(
                                item.itunesId
                              )}`}
                              className="font-headline truncate text-base text-[#F8FAFC] transition hover:text-[#38BDF8] sm:text-lg"
                            >
                              {item.title}
                            </Link>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#CBD5E1]/80">
                            {item.artist} • {item.reviewCount}{" "}
                            {item.reviewCount === 1 ? "review" : "reviews"}
                          </p>
                        </div>
                      </div>

                      <Link
                        href={`/reviews/${item.itemType}/${encodeURIComponent(
                          item.itunesId
                        )}`}
                        className="font-telemetry shrink-0 rounded-xl border border-violet-500/25 bg-[#090914]/75 px-3 py-1.5 text-sm font-black text-[#F8FAFC] transition hover:border-[#38BDF8]/50"
                      >
                        {item.serverAverage.toFixed(1)}
                        <span className="text-[11px] font-semibold text-[#A5B4FC]">
                          /10
                        </span>
                      </Link>
                    </div>

                    {/* Every member review this album or song received */}
                    {item.reviews && item.reviews.length > 0 && (
                      <div className="mt-4 divide-y divide-violet-500/[0.1] rounded-xl border border-violet-500/15 bg-[#090914]/55">
                        {item.reviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="flex items-start justify-between gap-3 px-4 py-3"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <Link
                                href={`/reviews/member/${encodeURIComponent(
                                  rev.member.discordId || rev.member.id
                                )}`}
                                className="mt-0.5 shrink-0"
                              >
                                <img
                                  src={rev.member.avatarUrl}
                                  alt={rev.member.displayName}
                                  className="h-7 w-7 rounded-full object-cover ring-1 ring-violet-400/40"
                                />
                              </Link>
                              <div className="min-w-0">
                                <Link
                                  href={`/reviews/member/${encodeURIComponent(
                                    rev.member.discordId || rev.member.id
                                  )}`}
                                  className="text-xs font-bold text-[#F8FAFC] transition hover:text-[#38BDF8]"
                                >
                                  {rev.member.displayName}
                                </Link>
                                {rev.comment ? (
                                  <p className="mt-0.5 text-xs leading-relaxed text-[#CBD5E1]/85">
                                    {rev.comment}
                                  </p>
                                ) : (
                                  <p className="mt-0.5 text-[11px] text-[#CBD5E1]/45">
                                    Score only
                                  </p>
                                )}
                              </div>
                            </div>

                            <span className="font-telemetry shrink-0 text-xs font-bold text-[#38BDF8]">
                              {rev.overallRating.toFixed(1)}/10
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Reviewer Accounts Directory */}
        <section className="space-y-4">
          {hasSearch && (
            <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[#A5B4FC]">
              Members
            </h2>
          )}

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
                        {acc.songCount}{" "}
                        {acc.songCount === 1 ? "Song" : "Songs"}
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
        </section>
      </div>

      <ReviewComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSaved={() => {
          loadAccounts();
          if (hasSearch) {
            runSearch(searchQuery);
          }
        }}
      />
    </AppShell>
  );
}
