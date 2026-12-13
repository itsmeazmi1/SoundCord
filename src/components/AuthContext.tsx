"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { AlertCircle, Lock, ShieldCheck, X } from "lucide-react";
import { DiscordIcon } from "./DiscordIcon";
import { OnboardingTour } from "./OnboardingTour";
import type { MemberSummary } from "@/lib/types";

interface AuthContextValue {
  member: MemberSummary | null;
  recapCount: number;
  discordOAuthConfigured: boolean;
  guildGateEnabled: boolean;
  loading: boolean;
  authError: string | null;
  tourOpen: boolean;
  openTour: () => void;
  closeTour: () => void;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  clearAuthError: () => void;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOUR_STORAGE_KEY = "recappium_tour_done";

const ERROR_MESSAGES: Record<string, string> = {
  missing_oauth_config:
    "Discord OAuth2 credentials are not set yet. Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET to your .env file with redirect URI /api/auth/callback/discord.",
  oauth_state_invalid:
    "Your Discord OAuth2 state check expired or was invalid. Please try logging in again.",
  token_exchange_failed:
    "Could not exchange the authorization code with Discord. Verify your DISCORD_CLIENT_SECRET and redirect URI.",
  discord_user_failed:
    "Failed to fetch your Discord profile. Please try again.",
  guild_check_failed:
    "Could not verify your Discord server membership. Please try again.",
  guild_required:
    "Access is restricted to members of this community's Discord server.",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [member, setMember] = useState<MemberSummary | null>(null);
  const [recapCount, setRecapCount] = useState(0);
  const [discordOAuthConfigured, setDiscordOAuthConfigured] = useState(false);
  const [guildGateEnabled, setGuildGateEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setMember(data.member ?? null);
      setRecapCount(typeof data.recapCount === "number" ? data.recapCount : 0);
      setDiscordOAuthConfigured(Boolean(data.discordOAuthConfigured));
      setGuildGateEnabled(Boolean(data.guildGateEnabled));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Auto-launch once on first login when recappium_tour_done is unset AND member has 0 recaps
  useEffect(() => {
    if (loading || !member || recapCount > 0) return;
    if (typeof window === "undefined") return;
    const done = window.localStorage.getItem(TOUR_STORAGE_KEY);
    if (!done) {
      const timer = setTimeout(() => setTourOpen(true), 450);
      return () => clearTimeout(timer);
    }
  }, [loading, member, recapCount]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get("auth_error");
    if (err) {
      setAuthError(err);
      setModalOpen(true);
      params.delete("auth_error");
      const cleanUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);

  const openTour = useCallback(() => {
    setTourOpen(true);
  }, []);

  const closeTour = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "true");
    }
    setTourOpen(false);
  }, []);

  const openAuthModal = useCallback((reason?: string) => {
    setModalReason(reason ?? null);
    setModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setModalOpen(false);
    setModalReason(null);
  }, []);

  const logout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    setMember(null);
    setRecapCount(0);
    setTourOpen(false);
  };

  const errorMessage = authError
    ? ERROR_MESSAGES[authError] || "Discord authentication failed. Please try again."
    : null;

  return (
    <AuthContext.Provider
      value={{
        member,
        recapCount,
        discordOAuthConfigured,
        guildGateEnabled,
        loading,
        authError,
        tourOpen,
        openTour,
        closeTour,
        openAuthModal,
        closeAuthModal,
        clearAuthError: () => setAuthError(null),
        logout,
        refreshSession,
      }}
    >
      {children}

      <OnboardingTour open={tourOpen} onClose={closeTour} />

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center sm:p-4"
          onClick={closeAuthModal}
        >
          <div
            className="glass-card relative max-h-[90vh] w-[95vw] max-w-md overflow-y-auto rounded-2xl border border-violet-500/25 bg-[#111226] p-5 shadow-2xl sm:w-full sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeAuthModal}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close Discord login modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-5 flex flex-col items-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5865F2]/20 text-[#7289da] ring-1 ring-[#5865F2]/40">
                <DiscordIcon className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-extrabold text-white">
                Sign in with Discord
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                {modalReason ||
                  "Authenticate with your own Discord account to upload recaps, react, comment, and manage your archive."}
              </p>
            </div>

            {errorMessage && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-semibold text-amber-100">Discord OAuth Notice</p>
                  <p className="mt-0.5 leading-relaxed text-amber-200/90">
                    {errorMessage}
                  </p>
                </div>
              </div>
            )}

            <div className="mb-5 space-y-2 rounded-xl border border-violet-500/20 bg-[#090914]/85 p-3.5 text-xs text-[#CBD5E1]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-spotify" />
                <span>Encrypted HttpOnly, Secure session cookie</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0 text-[#7289da]" />
                <span>
                  {guildGateEnabled
                    ? "Verifies Discord identity & community server membership"
                    : "Reads only your public Discord username & avatar"}
                </span>
              </div>
            </div>

            <a
              href="/api/auth/discord"
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#5865F2] px-4 py-3 text-sm font-bold text-white shadow-glowBlurple transition hover:bg-[#4752C4]"
            >
              <DiscordIcon className="h-5 w-5" />
              Continue with Discord
            </a>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
