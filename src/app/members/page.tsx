"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Disc3, Search, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BadgePill } from "@/components/BadgePill";
import { MusicWatermark } from "@/components/MicroEffects";
import { StyledDisplayName } from "@/components/StyledDisplayName";
import { resolveBannerStyle } from "@/lib/profilePresets";
import type { MemberSummary, TasteBadge } from "@/lib/types";

interface MemberDirectoryItem extends MemberSummary {
  recapCount: number;
  totalMinutes: number;
  totalStreams: number;
  badges: TasteBadge[];
}

type SortKey = "minutes" | "recaps" | "recent" | "alpha";

export default function MembersDirectoryPage() {
  const [members, setMembers] = useState<MemberDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("minutes");

  useEffect(() => {
    fetch("/api/members", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setMembers(d.members ?? []))
      .finally(() => setLoading(false));
  }, []);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? members.filter(
          (m) =>
            m.displayName.toLowerCase().includes(q) ||
            m.username.toLowerCase().includes(q) ||
            (m.vibeTag?.toLowerCase().includes(q) ?? false) ||
            (m.bio?.toLowerCase().includes(q) ?? false)
        )
      : [...members];

    list.sort((a, b) => {
      if (sortBy === "minutes") {
        return b.totalMinutes - a.totalMinutes || b.recapCount - a.recapCount;
      }
      if (sortBy === "recaps") {
        return b.recapCount - a.recapCount || b.totalMinutes - a.totalMinutes;
      }
      if (sortBy === "recent") {
        return new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime();
      }
      return a.displayName.localeCompare(b.displayName);
    });

    return list;
  }, [members, query, sortBy]);

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="glass-card relative overflow-hidden rounded-3xl border border-violet-400/30 bg-gradient-to-br from-[#8B5CF6]/18 via-[#12132e]/95 to-[#090d22] p-5 shadow-[0_0_32px_rgba(139,92,246,0.16)] sm:p-7">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899]" />
          <MusicWatermark variant="wave" className="absolute right-6 top-3 hidden h-16 w-36 text-violet-300/20 sm:block" />

          <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#7DD3FC] shadow-[0_0_12px_rgba(56,189,248,0.22)]">
                <Users className="h-3.5 w-3.5" />
                Discord Community Roster • {members.length} Member
                {members.length === 1 ? "" : "s"}
              </div>
              <h1 className="font-headline text-2xl uppercase text-[#F8FAFC] sm:text-3xl">
                Server Members &amp; Profiles
              </h1>
              <p className="mt-1 text-xs text-[#CBD5E1] sm:text-sm">
                Explore listener profiles, custom banners, archived recaps, and Music Taste Badges.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A5B4FC]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search member or vibe..."
                  className="w-full rounded-xl border border-violet-500/25 bg-[#090914]/85 py-2 pl-8 pr-3 text-base font-medium text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#38BDF8] sm:text-xs"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort members"
                className="rounded-xl border border-violet-500/25 bg-[#090914]/85 px-3 py-2 text-base font-semibold text-[#CBD5E1] outline-none focus:border-[#38BDF8] sm:text-xs"
              >
                <option value="minutes">Most Minutes</option>
                <option value="recaps">Most Recaps</option>
                <option value="recent">Recently Joined</option>
                <option value="alpha">Name (A–Z)</option>
              </select>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-2xl border border-violet-500/15 bg-[#111226]/70"
              />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#CBD5E1]">
            No members match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredMembers.map((m) => {
              const banner = resolveBannerStyle(m.bannerUrl, m.bannerColor);
              const accent = m.accentColor || "#8B5CF6";
              return (
                <Link
                  key={m.id}
                  href={`/profile/${m.discordId || m.id}`}
                  className="glass-card-hover group flex flex-col justify-between overflow-hidden rounded-2xl"
                >
                  <div>
                    <div className="relative h-20 w-full overflow-hidden">
                      {banner.isImage && banner.imageUrl ? (
                        <img
                          src={banner.imageUrl}
                          alt=""
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div
                          className="h-full w-full opacity-90"
                          style={{ background: banner.backgroundStyle }}
                        />
                      )}
                    </div>
                    <div className="px-5 pb-5">
                      <div className="-mt-8 mb-3 flex items-end justify-between gap-2">
                        <img
                          src={m.avatarUrl}
                          alt={m.displayName}
                          className="relative z-10 h-16 w-16 rounded-full object-cover"
                          style={{
                            boxShadow: `0 0 0 4px #111226, 0 0 0 6px ${accent}`,
                          }}
                        />
                        {m.vibeTag ? (
                          <span
                            className="max-w-[140px] truncate rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
                            style={{
                              borderColor: `${accent}66`,
                              backgroundColor: `${accent}20`,
                              color: accent,
                            }}
                          >
                            {m.vibeTag}
                          </span>
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              m.favoritePlatform === "tunesimo"
                                ? "bg-pink-500/20 text-pink-200 ring-1 ring-pink-400/40"
                                : m.favoritePlatform === "spotify_listening_stats"
                                  ? "bg-[#1DB954]/20 text-[#4ADE80] ring-1 ring-[#1ED760]/40"
                                  : "bg-sky-500/20 text-[#7DD3FC] ring-1 ring-sky-400/40"
                            }`}
                          >
                            {m.favoritePlatform === "spotify_listening_stats"
                              ? "Spotify Stats"
                              : m.favoritePlatform}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <StyledDisplayName
                          as="h2"
                          displayName={m.displayName}
                          nameFont={m.nameFont}
                          nameGradientStart={m.nameGradientStart}
                          nameGradientEnd={m.nameGradientEnd}
                          className="truncate text-lg group-hover:underline"
                        />
                        <span className="shrink-0 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#A5B4FC]">
                          {m.roleLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#A5B4FC]/80">@{m.username}</p>

                      {m.bio && (
                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
                          {m.bio}
                        </p>
                      )}

                      {m.badges.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {m.badges.slice(0, 3).map((b) => (
                            <BadgePill key={b.id} badge={b} compact />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-violet-500/[0.14] bg-[#090914]/55 px-5 py-3 text-xs text-[#CBD5E1]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F8FAFC]">
                      <Disc3 className="h-3.5 w-3.5 text-[#EC4899]" />
                      {m.recapCount} recap{m.recapCount === 1 ? "" : "s"}
                    </span>
                    <span className="font-telemetry inline-flex items-center gap-1 font-bold text-[#38BDF8]">
                      <Clock className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      {m.totalMinutes.toLocaleString()} MIN
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#A5B4FC]/80">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(m.joinedAt).toLocaleDateString("en-US", {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
