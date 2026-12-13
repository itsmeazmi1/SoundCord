"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Disc3, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BadgePill } from "@/components/BadgePill";
import { StyledDisplayName } from "@/components/StyledDisplayName";
import { resolveBannerStyle } from "@/lib/profilePresets";
import type { MemberSummary, TasteBadge } from "@/lib/types";

interface MemberDirectoryItem extends MemberSummary {
  recapCount: number;
  totalMinutes: number;
  totalStreams: number;
  badges: TasteBadge[];
}

export default function MembersDirectoryPage() {
  const [members, setMembers] = useState<MemberDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/members", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setMembers(d.members ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/[0.08] bg-gradient-to-r from-[#191a24] to-[#141a17] p-4 sm:p-6">
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-blurple/15 px-3 py-1 text-xs font-bold text-blurple-bright">
            <Users className="h-3.5 w-3.5" />
            Discord Community Roster
          </div>
          <h1 className="font-headline text-2xl uppercase text-white sm:text-3xl">
            Server Members &amp; Taste Badges
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Explore listener profiles, archived recaps, and earned Music Taste Badges.
          </p>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-2xl bg-white/[0.04]"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => {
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
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="h-full w-full opacity-90"
                        style={{ background: banner.backgroundStyle }}
                      />
                    )}
                  </div>
                  <div className="px-5 pb-5">
                    <div className="-mt-8 mb-3 flex items-end justify-between">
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
                          className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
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
                              ? "bg-pink-500/20 text-pink-300"
                              : "bg-spotify/20 text-spotify-bright"
                          }`}
                        >
                          {m.favoritePlatform}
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
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                        {m.roleLabel}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">@{m.username}</p>

                    {m.bio && (
                      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-zinc-300">
                        {m.bio}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {m.badges.slice(0, 3).map((b) => (
                        <BadgePill key={b.id} badge={b} compact />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.07] bg-black/20 px-5 py-3 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1 font-semibold text-zinc-200">
                    <Disc3 className="h-3.5 w-3.5 text-spotify" />
                    {m.recapCount} recap{m.recapCount === 1 ? "" : "s"}
                  </span>
                  <span className="font-telemetry inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-blurple-bright" />
                    {m.totalMinutes.toLocaleString()} MIN
                  </span>
                  <span className="inline-flex items-center gap-1">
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
