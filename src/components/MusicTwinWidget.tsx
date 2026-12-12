"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeftRight, HeartHandshake, Music2, Sparkles } from "lucide-react";
import type { MemberSummary, MusicTwinResult } from "@/lib/types";

export function MusicTwinWidget({
  members,
  twin,
  selectedA,
  selectedB,
  onChangeA,
  onChangeB,
  loading,
}: {
  members: MemberSummary[];
  twin: MusicTwinResult | null;
  selectedA: string;
  selectedB: string;
  onChangeA: (id: string) => void;
  onChangeB: (id: string) => void;
  loading?: boolean;
}) {
  const score = twin?.matchPercentage ?? 0;

  return (
    <section className="glass-card rounded-2xl p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500/25 to-blurple/25 text-pink-300 ring-1 ring-pink-500/30">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-headline text-lg uppercase text-white">
              Music Twin Matcher
            </h2>
            <p className="text-xs text-zinc-400">
              Compare two members’ archived artists, tracks, and genres
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onChangeA(selectedB);
            onChangeB(selectedA);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Swap
        </button>
      </div>

      {/* Member Pickers */}
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-3">
        <select
          value={selectedA}
          onChange={(e) => onChangeA(e.target.value)}
          aria-label="First member for Music Twin comparison"
          className="w-full min-w-0 rounded-xl border border-violet-500/20 bg-[#090914] px-3.5 py-2.5 text-base font-semibold text-[#F8FAFC] outline-none focus:border-[#8B5CF6] sm:text-sm"
        >
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName} (@{m.username})
            </option>
          ))}
        </select>

        {/* Match % Score Centerpiece */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-violet-500/20 bg-[#090914]/90 px-4 py-3 text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
            Taste Match
          </span>
          <span
            className={`font-telemetry text-3xl font-black ${
              loading
                ? "opacity-50"
                : score >= 75
                  ? "text-spotify-bright"
                  : score >= 50
                    ? "text-blurple-bright"
                    : "text-pink-400"
            }`}
          >
            {score}%
          </span>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blurple via-pink-500 to-spotify transition-all duration-500"
              style={{ width: `${score}%` }}
            />
          </div>
        </div>

        <select
          value={selectedB}
          onChange={(e) => onChangeB(e.target.value)}
          aria-label="Second member for Music Twin comparison"
          className="w-full min-w-0 rounded-xl border border-violet-500/20 bg-[#090914] px-3.5 py-2.5 text-base font-semibold text-[#F8FAFC] outline-none focus:border-[#3B82F6] sm:text-sm"
        >
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName} (@{m.username})
            </option>
          ))}
        </select>
      </div>

      {twin && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2.5">
                <Link href={`/members/${twin.memberA.id}`}>
                  <img
                    src={twin.memberA.avatarUrl}
                    alt={twin.memberA.displayName}
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-[#18181b]"
                  />
                </Link>
                <Link href={`/members/${twin.memberB.id}`}>
                  <img
                    src={twin.memberB.avatarUrl}
                    alt={twin.memberB.displayName}
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-[#18181b]"
                  />
                </Link>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                  <Sparkles className="h-4 w-4 text-spotify" />
                  {twin.verdict}
                </div>
                <p className="text-xs text-zinc-400">{twin.verdictSubtitle}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-[#121212]/70 p-3.5">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                <Music2 className="h-3.5 w-3.5 text-spotify" />
                Shared Artists ({twin.sharedArtists.length})
              </p>
              {twin.sharedArtists.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {twin.sharedArtists.map((a) => (
                    <span
                      key={a}
                      className="rounded-full border border-spotify/30 bg-spotify/15 px-2.5 py-0.5 text-xs font-semibold text-spotify-bright"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  No overlapping top artists yet — time for a playlist swap.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#121212]/70 p-3.5">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                Shared Genres ({twin.sharedGenres.length})
              </p>
              {twin.sharedGenres.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {twin.sharedGenres.map((g) => (
                    <span
                      key={g}
                      className="rounded-full border border-blurple/30 bg-blurple/15 px-2.5 py-0.5 text-xs font-semibold text-blurple-bright"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  Completely distinct genre lanes!
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
