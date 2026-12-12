"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Flame,
  LogOut,
  Menu,
  PlusCircle,
  Star,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { DiscordIcon } from "./DiscordIcon";
import { RecapPiumBrandMark } from "./MicroEffects";

const NAV_ITEMS = [
  { href: "/", label: "Server Feed", icon: Flame },
  { href: "/leaderboards", label: "Leaderboards", icon: Trophy },
  { href: "/reviews", label: "Reviews", icon: Star },
  { href: "/members", label: "Members", icon: Users },
  { href: "/upload", label: "Upload", icon: PlusCircle },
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  const handleUploadClick = (e: React.MouseEvent) => {
    if (!member) {
      e.preventDefault();
      setMobileNavOpen(false);
      openAuthModal("Sign in with Discord to upload your Tunesimo or stats.fm recap.");
      return;
    }
    if (onOpenUpload) {
      e.preventDefault();
      setMobileNavOpen(false);
      onOpenUpload();
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#090914] text-[#F8FAFC]">
      {/* Subtle micro-dot texture + radial violet/blue atmospheric glows */}
      <div className="bg-micro-grid pointer-events-none fixed inset-0 opacity-60" />
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -left-40 -top-36 h-[460px] w-[460px] rounded-full blur-[130px]"
          style={{ background: "rgba(139, 92, 246, 0.16)" }}
        />
        <div
          className="absolute -right-32 -top-24 h-[440px] w-[440px] rounded-full blur-[130px]"
          style={{ background: "rgba(59, 130, 246, 0.15)" }}
        />
        <div
          className="absolute bottom-0 left-1/3 h-[340px] w-[420px] rounded-full blur-[140px]"
          style={{ background: "rgba(56, 189, 248, 0.06)" }}
        />
      </div>

      <div className="relative flex min-h-screen flex-col pb-10">
        {/* Unified Sleek Translucent Dark-Indigo Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-violet-500/[0.16] bg-[#0b0c1c]/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8">
            {/* Brand Mark */}
            <Link href="/" className="group flex min-w-0 items-center gap-2.5 sm:gap-3">
              <RecapPiumBrandMark className="h-8 w-8 shrink-0 transition group-hover:scale-105 sm:h-9 sm:w-9" />
              <div className="min-w-0">
                <span className="font-headline block truncate text-sm uppercase tracking-tight text-[#F8FAFC] sm:text-base">
                  RecapPium
                </span>
                <span className="font-telemetry block truncate text-[10px] font-medium text-[#A5B4FC]">
                  #music-recaps
                </span>
              </div>
            </Link>

            {/* Primary Navigation Links with Active Underline Indicators (Desktop) */}
            <nav className="hidden items-center gap-1 md:flex">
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
                    onClick={item.href === "/upload" ? handleUploadClick : undefined}
                    className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "text-[#F8FAFC]"
                        : "text-[#CBD5E1]/75 hover:bg-violet-500/[0.08] hover:text-[#F8FAFC]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        active ? "text-[#38BDF8]" : "text-[#A5B4FC]/70"
                      }`}
                    />
                    <span>{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 -bottom-[13px] h-[2.5px] rounded-full"
                        style={{
                          background: "linear-gradient(90deg, #8B5CF6 0%, #3B82F6 60%, #38BDF8 100%)",
                          boxShadow: "0 0 12px rgba(139, 92, 246, 0.75)",
                        }}
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Session Controls + Mobile Drawer Toggle */}
            <div className="flex shrink-0 items-center gap-2">
              {loading ? (
                <div className="h-9 w-24 animate-pulse rounded-xl bg-violet-500/10 sm:w-36" />
              ) : member ? (
                <>
                  <Link
                    href="/upload"
                    onClick={handleUploadClick}
                    className="btn-primary-gradient hidden items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold sm:inline-flex"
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
                      className="flex min-h-[40px] items-center gap-2 rounded-xl border border-violet-500/25 bg-[#111226]/90 px-2.5 py-1.5 text-xs font-semibold text-[#F8FAFC] transition hover:border-violet-400/50 hover:bg-[#171936]"
                    >
                      <img
                        src={member.avatarUrl}
                        alt={member.username}
                        className="h-6 w-6 rounded-full object-cover ring-1 ring-violet-400/50"
                      />
                      <span className="hidden max-w-[120px] truncate sm:inline">
                        @{member.username}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-[#A5B4FC]" />
                    </button>

                    {menuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-violet-500/25 bg-[#111226]/95 p-1.5 shadow-2xl backdrop-blur-xl"
                      >
                        <div className="border-b border-violet-500/[0.14] px-3 py-2">
                          <p className="truncate text-xs font-bold text-[#F8FAFC]">
                            {member.displayName}
                          </p>
                          <p className="truncate text-[11px] text-[#A5B4FC]">
                            @{member.username}
                          </p>
                        </div>
                        <Link
                          href={`/profile/${member.discordId || member.id}`}
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="mt-1 flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#CBD5E1] transition hover:bg-violet-500/15 hover:text-white"
                        >
                          <User className="h-3.5 w-3.5 text-[#38BDF8]" />
                          My Profile
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={async () => {
                            setMenuOpen(false);
                            await logout();
                          }}
                          className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-300 transition hover:bg-rose-500/15"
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
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5865F2] px-3 py-2 text-xs font-bold text-white shadow-glowBlurple transition hover:-translate-y-0.5 hover:bg-[#4752C4] sm:gap-2 sm:px-4"
                >
                  <DiscordIcon className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Login with Discord</span>
                  <span className="sm:hidden">Login</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-expanded={mobileNavOpen}
                aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-violet-500/25 bg-[#111226]/90 text-[#F8FAFC] transition hover:border-violet-400/50 md:hidden"
              >
                {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Compact Scrollable Pill Strip (< md) */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-violet-500/[0.12] px-3 py-2 md:hidden">
            {NAV_ITEMS.filter((item) => item.href !== "/upload").map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition ${
                    active
                      ? "btn-primary-gradient border-transparent"
                      : "border-violet-500/20 bg-[#111226]/75 text-[#CBD5E1]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label === "Server Feed" ? "Feed" : item.label}</span>
                </Link>
              );
            })}
            {member && (
              <Link
                href={`/profile/${member.discordId || member.id}`}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition ${
                  pathname.startsWith("/profile")
                    ? "btn-primary-gradient border-transparent"
                    : "border-violet-500/20 bg-[#111226]/75 text-[#CBD5E1]"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Profile</span>
              </Link>
            )}
          </div>

          {/* Mobile Slide-Down Drawer (< md) */}
          {mobileNavOpen && (
            <nav
              aria-label="Mobile navigation"
              className="space-y-1.5 border-t border-violet-500/20 bg-[#0b0c1c]/98 px-3 py-3 md:hidden"
            >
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
                    onClick={
                      item.href === "/upload"
                        ? handleUploadClick
                        : () => setMobileNavOpen(false)
                    }
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                      active
                        ? "btn-primary-gradient"
                        : "border border-violet-500/15 bg-[#111226]/75 text-[#CBD5E1] hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {member && (
                <Link
                  href={`/profile/${member.discordId || member.id}`}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                    pathname.startsWith("/profile")
                      ? "btn-primary-gradient"
                      : "border border-violet-500/15 bg-[#111226]/75 text-[#CBD5E1] hover:text-white"
                  }`}
                >
                  <User className="h-4 w-4 shrink-0" />
                  <span>My Profile</span>
                </Link>
              )}
            </nav>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
