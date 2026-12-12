"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AudioWaveform,
  ChevronDown,
  Disc3,
  Flame,
  LogOut,
  PlusCircle,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { DiscordIcon } from "./DiscordIcon";

const NAV_ITEMS = [
  { href: "/", label: "Server Feed", icon: Flame },
  { href: "/leaderboards", label: "Leaderboards & Wrapped", icon: Trophy },
  { href: "/members", label: "Members", icon: Users },
  { href: "/upload", label: "Upload Recap", icon: PlusCircle },
];

export function AppShell({
  children,
  onOpenUpload,
}: {
  children: React.ReactNode;
  onOpenUpload?: () => void;
}) {
  const pathname = usePathname();
  const { member, loading, openAuthModal, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleUploadClick = (e: React.MouseEvent) => {
    if (!member) {
      e.preventDefault();
      openAuthModal("Sign in with Discord to upload your Tunesimo or stats.fm recap.");
      return;
    }
    if (onOpenUpload) {
      e.preventDefault();
      onOpenUpload();
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-zinc-100">
      {/* Subtle ambient background glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blurple/10 blur-[120px]" />
        <div className="absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-spotify/10 blur-[120px]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-white/[0.07] bg-[#16161a]/90 p-5 backdrop-blur-xl lg:flex">
          <div>
            <Link href="/" className="group mb-7 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blurple via-indigo-500 to-spotify text-white shadow-glowBlurple transition group-hover:scale-105">
                <AudioWaveform className="h-5 w-5" />
              </div>
              <div>
                <span className="font-headline block text-base uppercase text-white">
                  RecapPium
                </span>
                <span className="block text-[11px] font-medium text-zinc-400">
                  #music-recaps archive
                </span>
              </div>
            </Link>

            <nav className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-white/[0.09] text-white shadow-sm ring-1 ring-white/10"
                        : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-spotify" : "text-zinc-400"
                      }`}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-blurple/15 via-transparent to-spotify/10 p-4">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <Disc3 className="h-3.5 w-3.5 text-spotify" />
                Weekly Drop Ready
              </div>
              <p className="mb-3 text-xs leading-relaxed text-zinc-400">
                Archive your Tunesimo or stats.fm card to update the server charts.
              </p>
              <Link
                href="/upload"
                onClick={handleUploadClick}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-spotify px-3 py-2 text-xs font-bold text-black transition hover:bg-spotify-bright"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Post Recap
              </Link>
            </div>
          </div>

          {/* Discord Session Sidebar Footer */}
          <div className="border-t border-white/[0.08] pt-4">
            {member ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
                <Link href={`/members/${member.id}`} className="shrink-0">
                  <img
                    src={member.avatarUrl}
                    alt={member.displayName}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-spotify/50"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/members/${member.id}`}
                    className="block truncate text-xs font-bold text-white hover:underline"
                  >
                    {member.displayName}
                  </Link>
                  <span className="block truncate text-[11px] text-zinc-400">
                    @{member.username}
                  </span>
                </div>
                <button
                  onClick={logout}
                  title="Log Out"
                  aria-label="Log Out"
                  className="rounded-lg bg-white/[0.06] p-1.5 text-zinc-300 transition hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <a
                href="/api/auth/discord"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-sm font-bold text-white shadow-glowBlurple transition hover:bg-[#4752C4]"
              >
                <DiscordIcon className="h-4 w-4" />
                Login with Discord
              </a>
            )}
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-8">
          {/* Unified Top Navigation Bar (Desktop + Mobile) */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#121212]/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <Link href="/" className="flex items-center gap-2 lg:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blurple to-spotify text-white">
                  <AudioWaveform className="h-4 w-4" />
                </div>
                <span className="text-sm font-extrabold text-white">RecapPium</span>
              </Link>
              <div className="hidden items-center gap-2 text-xs text-zinc-400 lg:flex">
                <span className="inline-block h-2 w-2 rounded-full bg-spotify" />
                <span>Discord Community Listening Archive</span>
              </div>
            </div>

            {/* Session Controls */}
            <div className="flex items-center gap-2.5">
              {loading ? (
                <div className="h-9 w-36 animate-pulse rounded-xl bg-white/[0.06]" />
              ) : member ? (
                <>
                  <Link
                    href="/upload"
                    onClick={handleUploadClick}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-spotify px-3.5 py-2 text-xs font-bold text-black shadow-glowGreen transition hover:bg-spotify-bright"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Upload Recap</span>
                  </Link>

                  <div className="relative" ref={dropdownRef}>
                    <button
                      type="button"
                      onClick={() => setMenuOpen((prev) => !prev)}
                      aria-expanded={menuOpen}
                      aria-haspopup="menu"
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-white/20 hover:bg-white/[0.09]"
                    >
                      <img
                        src={member.avatarUrl}
                        alt={member.username}
                        className="h-6 w-6 rounded-full object-cover ring-1 ring-white/20"
                      />
                      <span className="hidden max-w-[120px] truncate sm:inline">
                        @{member.username}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    </button>

                    {menuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#18181b] p-1.5 shadow-2xl"
                      >
                        <div className="border-b border-white/[0.07] px-3 py-2">
                          <p className="truncate text-xs font-bold text-white">
                            {member.displayName}
                          </p>
                          <p className="truncate text-[11px] text-zinc-400">
                            @{member.username}
                          </p>
                        </div>
                        <Link
                          href={`/profile/${member.discordId || member.id}`}
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.07]"
                        >
                          <User className="h-3.5 w-3.5 text-blurple-bright" />
                          My Profile
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={async () => {
                            setMenuOpen(false);
                            await logout();
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition hover:bg-rose-500/15"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Log Out
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <a
                  href="/api/auth/discord"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-bold text-white shadow-glowBlurple transition hover:bg-[#4752C4]"
                >
                  <DiscordIcon className="h-4 w-4" />
                  <span>Login with Discord</span>
                </a>
              )}
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-white/[0.08] bg-[#16161a]/95 py-2 backdrop-blur-xl lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
                active ? "text-spotify" : "text-zinc-400"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
