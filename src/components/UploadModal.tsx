"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  FileJson,
  ImagePlus,
  Loader2,
  Lock,
  Music2,
  RefreshCw,
  RotateCcw,
  Save,
  ScanText,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type {
  ScannedRecapResult,
  ScannedTrackResult,
} from "@/lib/catalogLookup";
import { runClientTesseractOcr } from "@/lib/recapOcr";
import type {
  CalendarWeek,
} from "@/lib/weeks";
import {
  checkWeekUnlockStatus,
  getCalendarWeeksForMonth,
  getCurrentCalendarWeek,
  getDefaultUploadWeek,
  getDropCountdownLabel,
  getMonthYearDisplay,
  getRecentMonthYears,
  parseMonthYear,
} from "@/lib/weeks";
import { useAuth } from "./AuthContext";
import { DiscordIcon } from "./DiscordIcon";
import {
  SpotifyListeningStatsFields,
  type SpotifyArtistSlot,
  type SpotifyTrackSlot,
} from "./SpotifyListeningStatsFields";
import type { Platform, RecapDTO, Timeframe } from "@/lib/types";

const EMPTY_SPOTIFY_ARTISTS = (): SpotifyArtistSlot[] =>
  Array.from({ length: 5 }, () => ({ name: "" }));

const EMPTY_SPOTIFY_TRACKS = (): SpotifyTrackSlot[] =>
  Array.from({ length: 5 }, () => ({ title: "", artist: "" }));

interface StandardTrackSlot {
  title: string;
  artist: string;
  streams: string;
  artworkUrl?: string;
}

const EMPTY_STANDARD_TRACKS = (): StandardTrackSlot[] =>
  Array.from({ length: 3 }, () => ({ title: "", artist: "", streams: "" }));

const SAMPLE_TUNESIMO_JSON = {
  platform: "tunesimo",
  timeframe: "weekly",
  periodLabel: "Dec 9 – Dec 15, 2026",
  monthYear: "2026-12",
  topArtist: "PinkPantheress",
  topTrack: "Illegal",
  topGenre: "UK Garage",
  totalMinutes: 1940,
  totalStreams: 562,
  topArtists: [
    { name: "PinkPantheress", minutes: 640 },
    { name: "Fred again..", minutes: 480 },
    { name: "Charli xcx", minutes: 350 },
    { name: "Kaytranada", minutes: 270 },
    { name: "Magdalena Bay", minutes: 200 },
  ],
  topTracks: [
    { title: "Illegal", artist: "PinkPantheress" },
    { title: "places to be", artist: "Fred again.." },
    { title: "Sympathy is a knife", artist: "Charli xcx" },
  ],
  genres: ["UK Garage", "Hyperpop", "Alt R&B", "Synthpop"],
};

const SAMPLE_STATSFM_JSON = {
  platform: "stats.fm",
  timeframe: "monthly",
  periodLabel: "December 2026",
  monthYear: "2026-12",
  topArtist: "Jamie xx",
  topTrack: "Breathe",
  topGenre: "Electronic",
  totalMinutes: 8420,
  totalStreams: 2190,
  topArtists: [
    { name: "Jamie xx", minutes: 2850 },
    { name: "Fred again..", minutes: 2140 },
    { name: "Disclosure", minutes: 1410 },
    { name: "Kaytranada", minutes: 1120 },
    { name: "Four Tet", minutes: 900 },
  ],
  topTracks: [
    { title: "Breathe", artist: "Jamie xx" },
    { title: "places to be", artist: "Fred again.." },
    { title: "10%", artist: "Kaytranada" },
  ],
  genres: ["Electronic", "UK Garage", "House", "Indie Dance"],
};

export function UploadRecapForm({
  onSuccess,
  onCancel,
  initialWeek,
}: {
  onSuccess?: (recap: RecapDTO) => void;
  onCancel?: () => void;
  initialWeek?: CalendarWeek | null;
}) {
  const { member, openAuthModal } = useAuth();

  const currentWeek = useMemo(() => getCurrentCalendarWeek(), []);
  const defaultUnlockedWeek = useMemo(() => getDefaultUploadWeek(), []);
  const startingWeek = initialWeek || defaultUnlockedWeek;
  const recentMonths = useMemo(() => getRecentMonthYears(12), []);

  const [timeframe, setTimeframe] = useState<Timeframe>("weekly");
  const [weeklySource, setWeeklySource] = useState<
    "tunesimo" | "spotify_listening_stats"
  >("tunesimo");
  const platform: Platform =
    timeframe === "weekly" ? weeklySource : "stats.fm";
  const timeframeTouchedRef = useRef(Boolean(initialWeek));
  const sourceTouchedRef = useRef(false);
  const weekTouchedRef = useRef(Boolean(initialWeek));
  const [monthYear, setMonthYear] = useState(startingWeek.monthYear);
  const [selectedWeekNum, setSelectedWeekNum] = useState<number>(
    startingWeek.weekNumber
  );
  const [periodLabel, setPeriodLabel] = useState(startingWeek.periodLabel);

  const monthWeeks = useMemo(() => {
    const parsed = parseMonthYear(monthYear);
    if (!parsed) return [];
    return getCalendarWeeksForMonth(parsed.year, parsed.monthIndex);
  }, [monthYear]);

  const nextLockedWeek = useMemo(
    () => monthWeeks.find((w) => w.isLocked) || null,
    [monthWeeks]
  );

  const lockStatus = useMemo(
    () => checkWeekUnlockStatus(timeframe, periodLabel, monthYear),
    [timeframe, periodLabel, monthYear]
  );
  const [topArtist, setTopArtist] = useState("");
  const [topTrack, setTopTrack] = useState("");
  const [topGenre, setTopGenre] = useState("");
  const [totalMinutes, setTotalMinutes] = useState("");
  const [totalStreams, setTotalStreams] = useState("");
  const [artistsCsv, setArtistsCsv] = useState("");
  const [genresCsv, setGenresCsv] = useState("");
  const [spotifyArtists, setSpotifyArtists] = useState<SpotifyArtistSlot[]>(
    EMPTY_SPOTIFY_ARTISTS
  );
  const [spotifyTracks, setSpotifyTracks] = useState<SpotifyTrackSlot[]>(
    EMPTY_SPOTIFY_TRACKS
  );
  const [manualTracks, setManualTracks] = useState<StandardTrackSlot[]>(
    EMPTY_STANDARD_TRACKS
  );
  const [caption, setCaption] = useState("");

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [scanningOcr, setScanningOcr] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatusText, setScanStatusText] = useState("Scanning recap image...");
  const [scanResult, setScanResult] = useState<ScannedRecapResult | null>(null);
  const [scannedTracks, setScannedTracks] = useState<ScannedTrackResult[]>([]);
  const [scanSummary, setScanSummary] = useState<{
    engine: string;
    fields: string[];
  } | null>(null);

  const [jsonMode, setJsonMode] = useState(false);
  const [jsonInput, setJsonInput] = useState("");
  const [parsedRawJson, setParsedRawJson] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!member) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#5865F2]/30 bg-[#5865F2]/10 px-6 py-10 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5865F2]/20 text-[#7289da]">
          <DiscordIcon className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-extrabold text-white">
          Discord Login Required
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-300">
          You must authenticate with your own Discord account before uploading recaps or graphics.
        </p>
        <a
          href="/api/auth/discord"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-5 py-2.5 text-sm font-bold text-white shadow-glowBlurple transition hover:bg-[#4752C4]"
        >
          <DiscordIcon className="h-4 w-4" />
          Login with Discord
        </a>
      </div>
    );
  }

  const applyScanResult = (
    result: ScannedRecapResult,
    engineLabel: string
  ) => {
    const filled: string[] = [];

    const nextTimeframe =
      result.timeframe && !timeframeTouchedRef.current
        ? result.timeframe
        : timeframe;

    if (result.timeframe && !timeframeTouchedRef.current) {
      setTimeframe(result.timeframe);
      filled.push("Timeframe");
    }

    const effectiveSource =
      nextTimeframe === "weekly" &&
      !sourceTouchedRef.current &&
      result.platform === "spotify_listening_stats"
        ? "spotify_listening_stats"
        : nextTimeframe === "weekly"
          ? weeklySource
          : "stats.fm";

    if (
      nextTimeframe === "weekly" &&
      !sourceTouchedRef.current &&
      (result.platform === "spotify_listening_stats" ||
        result.platform === "tunesimo")
    ) {
      setWeeklySource(result.platform);
    }
    if (!weekTouchedRef.current) {
      const hasExplicitRange = Boolean(
        result.dateLabel && /[–\-—]/.test(result.dateLabel)
      );
      if (nextTimeframe === "monthly") {
        if (result.dateLabel) {
          setPeriodLabel(result.dateLabel);
          filled.push("Date Range");
        }
        if (result.monthYear) {
          setMonthYear(result.monthYear);
        }
      } else if (hasExplicitRange && result.dateLabel) {
        setPeriodLabel(result.dateLabel);
        filled.push("Date Range");
        if (result.monthYear) {
          setMonthYear(result.monthYear);
        }
      }
    }

    const primaryArtist =
      result.topArtists[0]?.name || result.topTracks[0]?.resolvedArtist;
    if (primaryArtist) {
      setTopArtist(primaryArtist);
      filled.push("Top Artist");
    }

    const primaryTrack = result.topTracks[0]?.resolvedTitle;
    if (primaryTrack) {
      setTopTrack(primaryTrack);
      filled.push("Top Track");
    }

    const primaryGenre = result.topGenre || result.genres?.[0];
    if (primaryGenre) {
      setTopGenre(primaryGenre);
      filled.push("Top Genre");
    }
    const secondaryGenres = (result.genres ?? []).filter(
      (g) => !primaryGenre || g.toLowerCase() !== primaryGenre.toLowerCase()
    );
    if (secondaryGenres.length > 0) {
      setGenresCsv(secondaryGenres.join(", "));
    }
    if (result.minutesPlayed !== undefined) {
      setTotalMinutes(String(result.minutesPlayed));
      filled.push("Minutes Played");
    }
    if (
      result.tracksPlayed !== undefined &&
      effectiveSource !== "spotify_listening_stats"
    ) {
      setTotalStreams(String(result.tracksPlayed));
      filled.push("Tracks Played");
    }
    if (result.topArtists.length > 0) {
      setArtistsCsv(result.topArtists.map((a) => a.name).join(", "));
      const nextArtists = EMPTY_SPOTIFY_ARTISTS();
      result.topArtists.slice(0, 5).forEach((a, i) => {
        nextArtists[i] = { name: a.name };
      });
      setSpotifyArtists(nextArtists);
    }
    if (result.topTracks.length > 0) {
      const nextTracks = EMPTY_SPOTIFY_TRACKS();
      result.topTracks.slice(0, 5).forEach((t, i) => {
        nextTracks[i] = {
          title: t.resolvedTitle,
          artist:
            effectiveSource === "spotify_listening_stats"
              ? t.resolvedArtist || ""
              : t.resolvedArtist || primaryArtist || "",
          artworkUrl: t.artworkUrl || t.matches[0]?.artworkUrl,
        };
      });
      setSpotifyTracks(nextTracks);

      const standardCount = Math.max(3, Math.min(5, result.topTracks.length));
      const nextStandard: StandardTrackSlot[] = Array.from(
        { length: standardCount },
        (_, i) => {
          const item = result.topTracks[i];
          if (!item) return { title: "", artist: "", streams: "" };
          return {
            title: item.resolvedTitle,
            artist: item.resolvedArtist || primaryArtist || "",
            streams:
              typeof item.playCount === "number" && item.playCount > 0
                ? String(item.playCount)
                : "",
            artworkUrl: item.artworkUrl || item.matches[0]?.artworkUrl,
          };
        }
      );
      setManualTracks(nextStandard);
    }

    setScanResult(result);
    setScannedTracks(result.topTracks);
    setScanSummary({ engine: engineLabel, fields: filled });
  };

  const scanRecapImage = async (file: File) => {
    setScanningOcr(true);
    setScanProgress(10);
    setScanStatusText("Scanning recap image...");
    setScanSummary(null);
    setScanResult(null);
    setScannedTracks([]);

    try {
      const scanForm = new FormData();
      scanForm.append("file", file);
      const scanRes = await fetch("/api/scan-recap", {
        method: "POST",
        body: scanForm,
      });

      if (scanRes.ok) {
        const scanData = (await scanRes.json()) as {
          mode?: string;
          scanResult?: ScannedRecapResult;
        };

        if (scanData.mode === "gemini_vision" && scanData.scanResult) {
          setScanProgress(100);
          applyScanResult(scanData.scanResult, "Gemini Vision + Catalog");
          return;
        }
      }

      // Default zero-cost client-side Tesseract.js OCR
      setScanStatusText("Scanning recap image (Tesseract OCR)...");
      const ocrExtracted = await runClientTesseractOcr(file, (pct) => {
        setScanProgress(Math.min(82, Math.max(15, Math.round(pct * 0.8))));
      });

      // Resolve any truncated track/artist names via iTunes & MusicBrainz on server
      setScanProgress(88);
      setScanStatusText("Matching truncated tracks against catalog...");
      const resolveRes = await fetch("/api/scan-recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ocrExtracted }),
      });

      if (resolveRes.ok) {
        const resolvedData = (await resolveRes.json()) as {
          scanResult?: ScannedRecapResult;
        };
        if (resolvedData.scanResult) {
          setScanProgress(100);
          applyScanResult(resolvedData.scanResult, "Tesseract OCR + Catalog");
          return;
        }
      }

      // Fallback if resolve call returned non-OK
      setScanProgress(100);
      applyScanResult(
        {
          platform: ocrExtracted.platform || "tunesimo",
          timeframe: ocrExtracted.timeframe || "monthly",
          dateLabel: ocrExtracted.periodLabel || "",
          monthYear: ocrExtracted.monthYear,
          topArtists: (ocrExtracted.topArtists ?? []).map((name, idx) => ({
            rank: idx + 1,
            name,
          })),
          topTracks: (ocrExtracted.topTracks ?? []).map((t) => ({
            rawTitle: t.rawTitle,
            rawArtist: t.rawArtist,
            playCount: t.playCount,
            resolvedTitle: t.rawTitle,
            resolvedArtist: t.rawArtist,
            wasTruncated: false,
            matches: [],
          })),
          topGenre: ocrExtracted.topGenre,
          minutesPlayed: ocrExtracted.totalMinutes,
          artistsPlayed: ocrExtracted.artistsPlayed,
          tracksPlayed: ocrExtracted.totalStreams,
        },
        "Tesseract OCR"
      );
    } catch {
      setScanSummary({ engine: "Tesseract OCR", fields: [] });
    } finally {
      setScanningOcr(false);
    }
  };

  const handleSelectCatalogMatch = (
    trackIndex: number,
    matchTitle: string,
    matchArtist: string
  ) => {
    setScannedTracks((prev) =>
      prev.map((t, idx) =>
        idx === trackIndex
          ? { ...t, resolvedTitle: matchTitle, resolvedArtist: matchArtist }
          : t
      )
    );
    setManualTracks((prev) =>
      prev.map((t, idx) =>
        idx === trackIndex
          ? {
              ...t,
              title: matchTitle,
              artist: matchArtist || t.artist,
            }
          : t
      )
    );
    if (trackIndex === 0) {
      setTopTrack(matchTitle);
      if (matchArtist) {
        setTopArtist(matchArtist.split(",")[0].trim());
      }
    }
  };

  const handleImageFile = async (file: File) => {
    setError(null);
    setLastFile(file);
    setUploadingImage(true);

    // Run upload and OCR scan in parallel so form populates smoothly
    const uploadPromise = (async () => {
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 401) {
            openAuthModal("Session expired. Please log in with Discord again.");
            return;
          }
          setError(data.error || "Image upload failed");
        } else {
          setImageUrl(data.imageUrl);
        }
      } catch {
        setError("Network error while uploading image.");
      } finally {
        setUploadingImage(false);
      }
    })();

    await Promise.all([uploadPromise, scanRecapImage(file)]);
  };

  const applyImportedJson = (raw: string) => {
    setError(null);
    try {
      const obj = JSON.parse(raw);
      if (obj.timeframe === "weekly" || obj.timeframe === "monthly") {
        setTimeframe(obj.timeframe);
      } else if (obj.platform === "tunesimo" || obj.platform === "stats.fm") {
        setTimeframe(obj.platform === "tunesimo" ? "weekly" : "monthly");
      }
      if (obj.periodLabel) setPeriodLabel(String(obj.periodLabel));
      if (obj.monthYear) setMonthYear(String(obj.monthYear));
      if (obj.topArtist) setTopArtist(String(obj.topArtist));
      if (obj.topTrack) setTopTrack(String(obj.topTrack));
      if (obj.topGenre) setTopGenre(String(obj.topGenre));
      if (obj.totalMinutes !== undefined) setTotalMinutes(String(obj.totalMinutes));
      if (obj.totalStreams !== undefined) setTotalStreams(String(obj.totalStreams));
      if (Array.isArray(obj.topArtists)) {
        setArtistsCsv(
          obj.topArtists
            .map((a: { name?: string } | string) =>
              typeof a === "string" ? a : a.name || ""
            )
            .filter(Boolean)
            .join(", ")
        );
      }
      if (Array.isArray(obj.genres)) {
        setGenresCsv(obj.genres.filter(Boolean).join(", "));
      }
      setParsedRawJson(raw);
      setJsonMode(false);
    } catch {
      setError("Invalid JSON format. Check brackets and quotes or use a sample template.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const isSpotifyWeekly = platform === "spotify_listening_stats";
      const parsedMinutes = Math.max(0, Math.round(Number(totalMinutes) || 0));
      const parsedStreams = Math.max(0, Math.round(Number(totalStreams) || 0));

      if (parsedMinutes <= 0) {
        setError("Total Minutes is required and must be greater than 0.");
        setSubmitting(false);
        return;
      }

      if (platform === "tunesimo" && parsedStreams <= 0) {
        setError("Total Streams / Tracks Played is required for Tunesimo recaps.");
        setSubmitting(false);
        return;
      }

      const genres = genresCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const finalTopArtist = isSpotifyWeekly
        ? spotifyArtists[0]?.name.trim() || ""
        : topArtist.trim();
      const finalTopTrack = isSpotifyWeekly
        ? spotifyTracks[0]?.title.trim() || ""
        : topTrack.trim();

      if (!finalTopArtist || !finalTopTrack) {
        setError("Top #1 Artist and Top #1 Track are required.");
        setSubmitting(false);
        return;
      }

      const topArtists = isSpotifyWeekly
        ? spotifyArtists
            .filter((a) => a.name.trim())
            .slice(0, 5)
            .map((a) => ({
              name: a.name.trim(),
              ...(a.imageUrl ? { imageUrl: a.imageUrl } : {}),
            }))
        : artistsCsv
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .map((name, idx) => ({
              name,
              minutes: Math.max(
                60,
                Math.round(
                  (Number(totalMinutes) || 1000) * Math.max(0.08, 0.35 - idx * 0.06)
                )
              ),
            }));

      const nonEmptyManualTracks = manualTracks
        .filter((t) => t.title.trim())
        .slice(0, 5)
        .map((t, idx) => ({
          title:
            idx === 0 && topTrack.trim() ? topTrack.trim() : t.title.trim(),
          artist: t.artist.trim() || finalTopArtist,
          ...(Number(t.streams) > 0 ? { streams: Math.round(Number(t.streams)) } : {}),
          ...(t.artworkUrl ? { artworkUrl: t.artworkUrl } : {}),
        }));

      const topTracks = isSpotifyWeekly
        ? spotifyTracks
            .filter((t) => t.title.trim())
            .slice(0, 5)
            .map((t) => ({
              title: t.title.trim(),
              artist: t.artist.trim(),
              ...(t.artworkUrl ? { artworkUrl: t.artworkUrl } : {}),
            }))
        : nonEmptyManualTracks.length > 0
          ? nonEmptyManualTracks
          : scannedTracks.length > 0
            ? scannedTracks.map((t, idx) => ({
                title:
                  idx === 0 && topTrack.trim() ? topTrack.trim() : t.resolvedTitle,
                artist: t.resolvedArtist || topArtist.trim(),
                streams: t.playCount,
                artworkUrl: t.artworkUrl || t.matches[0]?.artworkUrl,
              }))
            : [{ title: finalTopTrack, artist: finalTopArtist }];

      const res = await fetch("/api/recaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          timeframe,
          periodLabel,
          monthYear,
          imageUrl,
          topArtist: finalTopArtist,
          topTrack: finalTopTrack,
          topGenre: topGenre || genres[0] || "Pop",
          totalMinutes: parsedMinutes,
          totalStreams: isSpotifyWeekly ? 0 : Number(totalStreams) || 0,
          topArtists,
          topTracks,
          genres,
          caption,
          rawJson: parsedRawJson,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          openAuthModal("Please sign in with Discord to publish your recap.");
          return;
        }
        setError(data.error || "Could not create recap.");
        return;
      }

      if (typeof window !== "undefined") {
        window.localStorage.setItem("recappium_tour_done", "true");
      }
      onSuccess?.(data.recap);
    } catch {
      setError("Unexpected error submitting recap.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Single Timeframe + Auto-Platform Switcher + JSON Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-violet-500/20 bg-[#090914] p-1">
          <button
            type="button"
            onClick={() => {
              setTimeframe("weekly");
              timeframeTouchedRef.current = true;
              if (!weekTouchedRef.current) {
                setMonthYear(defaultUnlockedWeek.monthYear);
                setSelectedWeekNum(defaultUnlockedWeek.weekNumber);
                setPeriodLabel(defaultUnlockedWeek.periodLabel);
              }
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              timeframe === "weekly"
                ? "bg-gradient-to-r from-[#8B5CF6] to-pink-500 text-white shadow-glowGreen"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <span>Weekly</span>
            <span className="rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] font-semibold opacity-90">
              {weeklySource === "spotify_listening_stats"
                ? "Spotify Stats"
                : "Tunesimo"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTimeframe("monthly");
              timeframeTouchedRef.current = true;
              if (!weekTouchedRef.current) {
                setPeriodLabel(getMonthYearDisplay(monthYear));
              }
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              timeframe === "monthly"
                ? "bg-gradient-to-r from-[#3B82F6] to-[#38BDF8] text-white shadow-glowBlurple"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <span>Monthly</span>
            <span className="rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] font-semibold opacity-90">
              stats.fm
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setJsonMode(!jsonMode)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            jsonMode
              ? "border-blurple bg-blurple/20 text-white"
              : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
          }`}
        >
          <FileJson className="h-3.5 w-3.5 text-blurple-bright" />
          {jsonMode ? "Hide JSON Importer" : "Import JSON"}
        </button>
      </div>

      {/* Weekly Source Selector (Tunesimo vs Spotify Listening Stats) */}
      {timeframe === "weekly" && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              sourceTouchedRef.current = true;
              setWeeklySource("tunesimo");
            }}
            className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
              weeklySource === "tunesimo"
                ? "border-pink-400 bg-gradient-to-br from-[#EC4899]/25 to-rose-500/10 shadow-[0_0_20px_rgba(236,72,153,0.28)]"
                : "border-white/10 bg-[#090914]/75 hover:border-pink-400/35"
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-pink-200">
                Tunesimo Weekly
              </span>
              {weeklySource === "tunesimo" && (
                <span className="rounded-full bg-pink-500/30 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                  Selected
                </span>
              )}
            </div>
            <span className="mt-1 text-[11px] text-[#CBD5E1]/80">
              Includes play counts, streams &amp; weekly graphic OCR
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sourceTouchedRef.current = true;
              setWeeklySource("spotify_listening_stats");
            }}
            className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
              weeklySource === "spotify_listening_stats"
                ? "border-[#1ED760] bg-gradient-to-br from-[#1DB954]/25 to-emerald-500/10 shadow-[0_0_20px_rgba(29,185,84,0.28)]"
                : "border-white/10 bg-[#090914]/75 hover:border-[#1DB954]/40"
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#4ADE80]">
                Spotify Listening Stats
              </span>
              {weeklySource === "spotify_listening_stats" && (
                <span className="rounded-full bg-[#1DB954]/30 px-2 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                  Selected
                </span>
              )}
            </div>
            <span className="mt-1 text-[11px] text-[#CBD5E1]/80">
              Total minutes + Top 5 artists &amp; tracks (no play counts)
            </span>
          </button>
        </div>
      )}

      {/* Current Week Badge + Missed-Week Catch-Up Picker */}
      {timeframe === "weekly" && (
        <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#121212]/90 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${
                currentWeek.isLocked
                  ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                  : "border-spotify/35 bg-spotify/15 text-spotify-bright"
              }`}
            >
              {currentWeek.isLocked ? (
                <Lock className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Calendar className="h-3.5 w-3.5" />
              )}
              <span>
                {currentWeek.isLocked
                  ? `Next Drop: ${currentWeek.dropLabel} (${getDropCountdownLabel(currentWeek)})`
                  : `Live Drop: ${currentWeek.dropLabel} • ${currentWeek.fullRange}`}
              </span>
            </div>

            {(monthYear !== defaultUnlockedWeek.monthYear ||
              selectedWeekNum !== defaultUnlockedWeek.weekNumber ||
              periodLabel !== defaultUnlockedWeek.periodLabel) && (
              <button
                type="button"
                onClick={() => {
                  weekTouchedRef.current = false;
                  setMonthYear(defaultUnlockedWeek.monthYear);
                  setSelectedWeekNum(defaultUnlockedWeek.weekNumber);
                  setPeriodLabel(defaultUnlockedWeek.periodLabel);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3 text-spotify" />
                {currentWeek.isLocked ? "Use Latest Completed Week" : "Use Current Week"}
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-zinc-400">
              {currentWeek.isLocked
                ? "Pick a completed Sunday week to upload:"
                : "Missed a week? Choose another week:"}
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                aria-label="Choose month and year for catch-up week"
                value={monthYear}
                onChange={(e) => {
                  const nextYm = e.target.value;
                  weekTouchedRef.current = true;
                  setMonthYear(nextYm);
                  const parsed = parseMonthYear(nextYm);
                  if (parsed) {
                    const wks = getCalendarWeeksForMonth(
                      parsed.year,
                      parsed.monthIndex
                    );
                    const picked =
                      wks.find((w) => w.isCurrent && !w.isLocked) ||
                      [...wks].reverse().find((w) => !w.isLocked) ||
                      wks[0];
                    if (picked) {
                      setSelectedWeekNum(picked.weekNumber);
                      setPeriodLabel(picked.periodLabel);
                    }
                  }
                }}
                className="rounded-xl border border-white/10 bg-[#18181b] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-blurple"
              >
                {!recentMonths.includes(monthYear) && (
                  <option value={monthYear}>
                    {getMonthYearDisplay(monthYear)}
                  </option>
                )}
                {recentMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {getMonthYearDisplay(ym)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Choose Monday to Sunday calendar week"
                value={selectedWeekNum}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  weekTouchedRef.current = true;
                  setSelectedWeekNum(num);
                  const chosen = monthWeeks.find((w) => w.weekNumber === num);
                  if (chosen) {
                    setPeriodLabel(chosen.periodLabel);
                  }
                }}
                className="rounded-xl border border-white/10 bg-[#18181b] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-spotify"
              >
                {monthWeeks.map((w) => (
                  <option
                    key={w.weekNumber}
                    value={w.weekNumber}
                    disabled={w.isLocked}
                  >
                    {w.isLocked
                      ? `🔒 ${w.dropLabel} (Unlocks Sun, ${w.sundayShort})`
                      : `${w.dropLabel}${w.isCurrent ? " • Live Today" : ""}`}
                  </option>
                ))}
              </select>
            </div>
            {nextLockedWeek && (
              <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Lock className="h-3 w-3 shrink-0 text-amber-400" />
                <span>{nextLockedWeek.unlockNote}.</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Optional JSON Import Drawer */}
      {jsonMode && (
        <div className="space-y-3 rounded-2xl border border-blurple/30 bg-[#121212] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-300">
              Paste Tunesimo / stats.fm JSON export or load a sample:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setJsonInput(JSON.stringify(SAMPLE_TUNESIMO_JSON, null, 2))}
                className="rounded-lg border border-pink-500/30 bg-pink-500/10 px-2.5 py-1 text-[11px] font-semibold text-pink-300 hover:bg-pink-500/20"
              >
                Sample Tunesimo JSON
              </button>
              <button
                type="button"
                onClick={() => setJsonInput(JSON.stringify(SAMPLE_STATSFM_JSON, null, 2))}
                className="rounded-lg border border-spotify/30 bg-spotify/10 px-2.5 py-1 text-[11px] font-semibold text-spotify-bright hover:bg-spotify/20"
              >
                Sample stats.fm JSON
              </button>
            </div>
          </div>
          <textarea
            rows={5}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{"platform":"stats.fm","timeframe":"weekly","topArtist":"..."}'
            className="w-full rounded-xl border border-white/10 bg-[#18181b] p-3 font-mono text-xs text-zinc-200 placeholder-zinc-500 outline-none focus:border-blurple"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => applyImportedJson(jsonInput)}
              disabled={!jsonInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blurple px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blurple/90 disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto-Fill Fields from JSON
            </button>
          </div>
        </div>
      )}

      {/* Screenshot / Graphic Dropzone */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Recap Screenshot / Graphic (PNG, JPG, WebP — Optional)
        </label>
        {imageUrl ? (
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#121212] p-3">
            <div className="flex items-center gap-4">
              <img
                src={imageUrl}
                alt="Uploaded recap preview"
                className="h-24 w-24 rounded-xl object-cover ring-1 ring-white/10"
              />
              <div className="flex-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-spotify">
                  <CheckCircle2 className="h-4 w-4" />
                  Screenshot attached
                </div>
                <p className="mt-1 truncate text-xs text-zinc-400">{imageUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImageUrl(null);
                  setLastFile(null);
                  setScanSummary(null);
                  setScanResult(null);
                  setScannedTracks([]);
                }}
                className="rounded-lg bg-white/5 p-2 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {scanningOcr && (
              <div className="mt-3 rounded-xl border border-blurple/35 bg-blurple/10 p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-white">
                  <span className="inline-flex items-center gap-2">
                    <ScanText className="h-4 w-4 animate-pulse text-blurple-bright" />
                    {scanStatusText}
                  </span>
                  <span className="font-mono text-[11px] text-blurple-bright">
                    {scanProgress}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blurple via-pink-500 to-spotify transition-all duration-300"
                    style={{ width: `${Math.max(12, scanProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {!scanningOcr && scanSummary && (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-spotify/30 bg-spotify/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 text-zinc-200">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-spotify" />
                    {scanSummary.fields.length > 0 ? (
                      <span>
                        Auto-filled{" "}
                        <strong className="text-white">
                          {scanSummary.fields.join(", ")}
                        </strong>{" "}
                        via {scanSummary.engine} — review &amp; tweak below.
                      </span>
                    ) : (
                      <span>
                        Scanned via {scanSummary.engine} — verify or fill any missing fields below.
                      </span>
                    )}
                  </div>
                  {lastFile && (
                    <button
                      type="button"
                      onClick={() => scanRecapImage(lastFile)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/15"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Re-scan
                    </button>
                  )}
                </div>

                {/* Scanned Summary Chips & Truncated Track Catalog Autocomplete Review */}
                {scanResult && (scanResult.artistsPlayed || scannedTracks.length > 0) && (
                  <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#18181b]/90 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-zinc-300">
                        <Music2 className="h-3.5 w-3.5 text-pink-400" />
                        Scanned Tracks &amp; Stats Review
                      </span>
                      {scanResult.artistsPlayed && (
                        <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-semibold text-zinc-200">
                          {scanResult.artistsPlayed.toLocaleString()} artists played
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {scannedTracks.map((track, idx) => (
                        <div
                          key={`${track.rawTitle}-${idx}`}
                          className="rounded-xl border border-white/[0.06] bg-[#121212] p-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="mr-1.5 font-mono text-zinc-500">
                                #{idx + 1}
                              </span>
                              <span className="font-bold text-white">
                                {track.resolvedTitle}
                              </span>
                              {track.resolvedArtist && (
                                <span className="text-zinc-400">
                                  {" "}
                                  — {track.resolvedArtist}
                                </span>
                              )}
                              {track.playCount && platform !== "spotify_listening_stats" ? (
                                <span className="ml-2 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                                  {track.playCount}× plays
                                </span>
                              ) : null}
                            </div>

                            {track.wasTruncated && track.matches.length > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-blurple/35 bg-blurple/15 px-2 py-0.5 text-[10px] font-semibold text-blurple-bright">
                                <Sparkles className="h-2.5 w-2.5" />
                                Auto-completed from &lsquo;{track.rawTitle}&rsquo;
                              </span>
                            )}
                          </div>

                          {track.matches.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] text-zinc-500">
                                Catalog match:
                              </span>
                              <select
                                aria-label={`Catalog match for ${track.rawTitle}`}
                                value={`${track.resolvedTitle}::${track.resolvedArtist}`}
                                onChange={(e) => {
                                  const [mTitle, mArtist] = e.target.value.split("::");
                                  if (mTitle) {
                                    handleSelectCatalogMatch(idx, mTitle, mArtist || "");
                                  }
                                }}
                                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#18181b] px-2.5 py-1 text-xs font-medium text-zinc-100 outline-none focus:border-spotify"
                              >
                                {track.matches.map((m, mIdx) => (
                                  <option
                                    key={`${m.title}-${m.artist}-${mIdx}`}
                                    value={`${m.title}::${m.artist}`}
                                  >
                                    {m.title} — {m.artist} ({m.source === "itunes" ? "iTunes" : "MusicBrainz"})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleImageFile(file);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#121212]/70 px-4 py-6 text-center transition hover:border-spotify/50 hover:bg-white/[0.03]"
          >
            {uploadingImage || scanningOcr ? (
              <Loader2 className="mb-2 h-7 w-7 animate-spin text-blurple-bright" />
            ) : (
              <ImagePlus className="mb-2 h-7 w-7 text-zinc-400" />
            )}
            <span className="text-sm font-semibold text-zinc-200">
              {scanningOcr
                ? `Scanning recap image... (${scanProgress}%)`
                : uploadingImage
                  ? "Uploading graphic..."
                  : platform === "spotify_listening_stats"
                    ? "Drop your Spotify Listening Stats weekly card here, or click to browse"
                    : "Drop your Tunesimo / stats.fm screenshot here, or click to browse"}
            </span>
            <span className="mt-1 text-xs text-zinc-500">
              {platform === "spotify_listening_stats"
                ? "PNG, JPG, or WebP up to 8 MB — auto-extracts minutes, Top 5 artists & Top 5 tracks"
                : "PNG, JPG, or WebP up to 8 MB — auto-extracts artist, track, minutes & streams"}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
              }}
            />
          </label>
        )}
      </div>

      {/* Date Range & Month/Year */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Date Range Label *
          </label>
          <input
            type="text"
            required
            value={periodLabel}
            onChange={(e) => {
              weekTouchedRef.current = true;
              setPeriodLabel(e.target.value);
            }}
            placeholder="e.g. Week 2 • Mon, Dec 7 – Sun, Dec 13, 2026"
            className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Month / Year Tag *
          </label>
          <input
            type="month"
            required
            value={monthYear}
            onChange={(e) => {
              const nextYm = e.target.value;
              weekTouchedRef.current = true;
              setMonthYear(nextYm);
              if (timeframe === "monthly") {
                setPeriodLabel(getMonthYearDisplay(nextYm));
              }
            }}
            className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white outline-none focus:border-spotify"
          />
        </div>
      </div>

      {platform === "spotify_listening_stats" ? (
        <SpotifyListeningStatsFields
          totalMinutes={totalMinutes}
          onChangeMinutes={setTotalMinutes}
          topGenre={topGenre}
          onChangeTopGenre={setTopGenre}
          genresCsv={genresCsv}
          onChangeGenresCsv={setGenresCsv}
          artists={spotifyArtists}
          onChangeArtists={setSpotifyArtists}
          tracks={spotifyTracks}
          onChangeTracks={setSpotifyTracks}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Top Artist *
            </label>
            <input
              type="text"
              required
              value={topArtist}
              onChange={(e) => setTopArtist(e.target.value)}
              placeholder="e.g. Fred again.."
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Top Track *
            </label>
            <input
              type="text"
              required
              value={topTrack}
              onChange={(e) => {
                const nextVal = e.target.value;
                setTopTrack(nextVal);
                setManualTracks((prev) =>
                  prev.map((t, idx) => (idx === 0 ? { ...t, title: nextVal } : t))
                );
              }}
              placeholder="e.g. places to be"
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Top Genre *
            </label>
            <input
              type="text"
              required
              value={topGenre}
              onChange={(e) => setTopGenre(e.target.value)}
              placeholder="e.g. UK Garage"
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                Total Minutes *
              </label>
              <input
                type="number"
                required
                min={1}
                value={totalMinutes}
                onChange={(e) => setTotalMinutes(e.target.value)}
                placeholder="2150"
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                Total Streams {platform === "tunesimo" ? "*" : ""}
              </label>
              <input
                type="number"
                required={platform === "tunesimo"}
                min={platform === "tunesimo" ? 1 : 0}
                value={totalStreams}
                onChange={(e) => setTotalStreams(e.target.value)}
                placeholder="580"
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Top Artists (comma-separated, #1–#3 or #1–#5)
            </label>
            <input
              type="text"
              value={artistsCsv}
              onChange={(e) => setArtistsCsv(e.target.value)}
              placeholder="Fred again.., Jamie xx, Kaytranada"
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-white/10 bg-[#121212]/70 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300">
                Top Tracks &amp; Plays (auto-filled or edit manually)
              </span>
              {manualTracks.length < 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setManualTracks((prev) => [
                      ...prev,
                      { title: "", artist: "", streams: "" },
                    ])
                  }
                  className="text-[11px] font-semibold text-[#38BDF8] hover:underline"
                >
                  + Add track
                </button>
              )}
            </div>
            {manualTracks.map((slot, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-1.5">
                <input
                  type="text"
                  value={idx === 0 ? topTrack : slot.title}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (idx === 0) setTopTrack(nextVal);
                    setManualTracks((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, title: nextVal, artworkUrl: undefined }
                          : item
                      )
                    );
                  }}
                  placeholder={`#${idx + 1} Song title`}
                  className="col-span-5 rounded-lg border border-white/10 bg-[#18181b] px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-spotify"
                />
                <input
                  type="text"
                  value={slot.artist}
                  onChange={(e) =>
                    setManualTracks((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, artist: e.target.value, artworkUrl: undefined }
                          : item
                      )
                    )
                  }
                  placeholder="Artist"
                  className="col-span-4 rounded-lg border border-white/10 bg-[#18181b] px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-spotify"
                />
                <input
                  type="number"
                  min={0}
                  value={slot.streams}
                  onChange={(e) =>
                    setManualTracks((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, streams: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Plays"
                  className="col-span-3 rounded-lg border border-white/10 bg-[#18181b] px-2 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-spotify"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Other Genres (comma-separated)
            </label>
            <input
              type="text"
              value={genresCsv}
              onChange={(e) => setGenresCsv(e.target.value)}
              placeholder="UK Garage, Electronic, Synthpop"
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
            />
          </div>
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
          Caption / Hot Take for the Server
        </label>
        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Say something about this week's rotation..."
          className="w-full rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify"
        />
      </div>

      {lockStatus.locked && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <Lock className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            {lockStatus.unlockNote ||
              `${lockStatus.weekLabel || "This week"} is locked until ${lockStatus.unlocksOnLabel}`}
            .
          </span>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-zinc-300 hover:bg-white/5"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || scanningOcr || uploadingImage || lockStatus.locked}
          className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-50"
        >
          {submitting || scanningOcr || uploadingImage ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {scanningOcr
            ? "Scanning Image..."
            : uploadingImage
              ? "Uploading Image..."
              : submitting
                ? "Archiving..."
                : "Publish to Server Feed"}
        </button>
      </div>
    </form>
  );
}

export function UploadModal({
  open,
  onClose,
  onSuccess,
  initialWeek,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (recap: RecapDTO) => void;
  initialWeek?: CalendarWeek | null;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card relative max-h-[90vh] w-[95vw] max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#18181b] p-4 sm:w-full sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          aria-label="Close upload modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <h2 className="font-headline text-xl uppercase text-white">
            Upload Listening Recap
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Drop a Tunesimo or stats.fm screenshot, import JSON, or enter structured stats.
          </p>
        </div>

        <UploadRecapForm
          key={initialWeek ? `${initialWeek.monthYear}-${initialWeek.weekNumber}` : "default"}
          initialWeek={initialWeek}
          onCancel={onClose}
          onSuccess={(recap) => {
            onSuccess(recap);
            onClose();
          }}
        />
      </div>
    </div>
  );
}

export function EditRecapModal({
  recap,
  onClose,
  onSaved,
}: {
  recap: RecapDTO | null;
  onClose: () => void;
  onSaved: (updated: RecapDTO) => void;
}) {
  const [periodLabel, setPeriodLabel] = useState(recap?.periodLabel || "");
  const [topArtist, setTopArtist] = useState(recap?.topArtist || "");
  const [topTrack, setTopTrack] = useState(recap?.topTrack || "");
  const [topGenre, setTopGenre] = useState(recap?.topGenre || "");
  const [totalMinutes, setTotalMinutes] = useState(
    String(recap?.totalMinutes ?? 0)
  );
  const [totalStreams, setTotalStreams] = useState(
    String(recap?.totalStreams ?? 0)
  );
  const [topArtistsCsv, setTopArtistsCsv] = useState("");
  const [editTracks, setEditTracks] = useState<StandardTrackSlot[]>([]);
  const [caption, setCaption] = useState(recap?.caption || "");
  const [rescanning, setRescanning] = useState(false);
  const [rescanMessage, setRescanMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (recap) {
      setPeriodLabel(recap.periodLabel);
      setTopArtist(recap.topArtist);
      setTopTrack(recap.topTrack);
      setTopGenre(recap.topGenre);
      setTotalMinutes(String(recap.totalMinutes));
      setTotalStreams(String(recap.totalStreams));
      setTopArtistsCsv(recap.topArtists.map((a) => a.name).join(", "));
      const minSlots = recap.platform === "spotify_listening_stats" ? 5 : 3;
      const count = Math.max(minSlots, recap.topTracks.length);
      setEditTracks(
        Array.from({ length: count }, (_, idx) => {
          const item = recap.topTracks[idx];
          return item
            ? {
                title: item.title,
                artist: item.artist,
                streams:
                  typeof item.streams === "number" && item.streams > 0
                    ? String(item.streams)
                    : "",
                artworkUrl: item.artworkUrl,
              }
            : { title: "", artist: "", streams: "" };
        })
      );
      setCaption(recap.caption || "");
      setRescanMessage(null);
      setError(null);
    }
  }, [recap]);

  if (!recap) return null;

  const isSpotifyStats = recap.platform === "spotify_listening_stats";

  const handleRescanImage = async () => {
    if (!recap.imageUrl) return;
    setRescanning(true);
    setError(null);
    setRescanMessage(null);
    try {
      const res = await fetch("/api/scan-recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: recap.imageUrl }),
      });
      const data = (await res.json()) as {
        scanResult?: ScannedRecapResult;
        error?: string;
      };
      if (!res.ok || !data.scanResult) {
        setError(data.error || "Could not scan this recap image right now.");
        return;
      }
      const sr = data.scanResult;
      if (sr.topArtists.length > 0) {
        setTopArtist(sr.topArtists[0].name);
        setTopArtistsCsv(sr.topArtists.map((a) => a.name).join(", "));
      }
      if (sr.topTracks.length > 0) {
        setTopTrack(sr.topTracks[0].resolvedTitle);
        const slotCount = isSpotifyStats ? 5 : Math.max(3, sr.topTracks.length);
        setEditTracks(
          Array.from({ length: slotCount }, (_, idx) => {
            const t = sr.topTracks[idx];
            return t
              ? {
                  title: t.resolvedTitle,
                  artist: t.resolvedArtist || "",
                  streams:
                    typeof t.playCount === "number" && t.playCount > 0
                      ? String(t.playCount)
                      : "",
                  artworkUrl: t.artworkUrl || t.matches[0]?.artworkUrl,
                }
              : { title: "", artist: "", streams: "" };
          })
        );
      }
      if (sr.topGenre) setTopGenre(sr.topGenre);
      if (sr.minutesPlayed) setTotalMinutes(String(sr.minutesPlayed));
      if (!isSpotifyStats && sr.tracksPlayed) {
        setTotalStreams(String(sr.tracksPlayed));
      }
      setRescanMessage("Scanned stats & tracks from image! Review and click Save Changes.");
    } catch {
      setError("Network error while scanning image.");
    } finally {
      setRescanning(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const topArtists = topArtistsCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5)
        .map((name) => ({ name }));

      const topTracks = editTracks
        .filter((t) => t.title.trim())
        .slice(0, 5)
        .map((t, idx) => ({
          title: idx === 0 && topTrack.trim() ? topTrack.trim() : t.title.trim(),
          artist: isSpotifyStats
            ? t.artist.trim()
            : t.artist.trim() || topArtist.trim(),
          ...(!isSpotifyStats && Number(t.streams) > 0
            ? { streams: Math.round(Number(t.streams)) }
            : {}),
          ...(t.artworkUrl ? { artworkUrl: t.artworkUrl } : {}),
        }));

      const res = await fetch(`/api/recaps/${recap.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodLabel,
          topArtist,
          topTrack,
          topGenre,
          totalMinutes: Number(totalMinutes) || 0,
          totalStreams: Number(totalStreams) || 0,
          ...(topArtists.length > 0 ? { topArtists } : {}),
          ...(topTracks.length > 0 ? { topTracks } : {}),
          caption,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update recap.");
        return;
      }
      onSaved(data.recap);
      onClose();
    } catch {
      setError("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card relative max-h-[90vh] w-[95vw] max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#18181b] p-4 sm:w-full sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          aria-label="Close edit modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 pr-8">
          <div>
            <h2 className="text-lg font-extrabold text-white">Edit Recap</h2>
            <p className="text-xs text-zinc-400">
              Update stats, top artists, tracks, or re-scan your uploaded graphic.
            </p>
          </div>
          {recap.imageUrl && (
            <button
              type="button"
              disabled={rescanning}
              onClick={handleRescanImage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3 py-1.5 text-xs font-bold text-[#A5B4FC] transition hover:bg-violet-500/25 disabled:opacity-50"
            >
              {rescanning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {rescanning ? "Scanning..." : "Re-scan Image"}
            </button>
          )}
        </div>

        {rescanMessage && (
          <p className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {rescanMessage}
          </p>
        )}

        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-400">
              Date Range Label
            </label>
            <input
              type="text"
              required
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Top Artist
              </label>
              <input
                type="text"
                required
                value={topArtist}
                onChange={(e) => setTopArtist(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Top Track
              </label>
              <input
                type="text"
                required
                value={topTrack}
                onChange={(e) => {
                  const val = e.target.value;
                  setTopTrack(val);
                  setEditTracks((prev) =>
                    prev.map((t, i) => (i === 0 ? { ...t, title: val } : t))
                  );
                }}
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
              />
            </div>
          </div>

          <div
            className={`grid gap-2.5 ${
              isSpotifyStats ? "grid-cols-2" : "grid-cols-3"
            }`}
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Genre
              </label>
              <input
                type="text"
                required
                value={topGenre}
                onChange={(e) => setTopGenre(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Minutes
              </label>
              <input
                type="number"
                min={1}
                required
                value={totalMinutes}
                onChange={(e) => setTotalMinutes(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
              />
            </div>
            {!isSpotifyStats && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">
                  Streams
                </label>
                <input
                  type="number"
                  min={0}
                  value={totalStreams}
                  onChange={(e) => setTotalStreams(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-400">
              Top Artists (comma-separated)
            </label>
            <input
              type="text"
              value={topArtistsCsv}
              onChange={(e) => setTopArtistsCsv(e.target.value)}
              placeholder="Artist 1, Artist 2, Artist 3"
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-white/10 bg-[#121212]/80 p-3">
            <span className="block text-xs font-semibold text-zinc-300">
              Top Tracks
            </span>
            {editTracks.map((slot, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-1.5">
                <input
                  type="text"
                  value={idx === 0 ? topTrack : slot.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (idx === 0) setTopTrack(val);
                    setEditTracks((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, title: val, artworkUrl: undefined }
                          : item
                      )
                    );
                  }}
                  placeholder={`#${idx + 1} Song`}
                  className="col-span-6 rounded-lg border border-white/10 bg-[#18181b] px-2.5 py-1.5 text-xs text-white outline-none focus:border-spotify"
                />
                <input
                  type="text"
                  value={slot.artist}
                  onChange={(e) =>
                    setEditTracks((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, artist: e.target.value, artworkUrl: undefined }
                          : item
                      )
                    )
                  }
                  placeholder={isSpotifyStats ? "Artist (optional)" : "Artist"}
                  className={`${
                    isSpotifyStats ? "col-span-6" : "col-span-4"
                  } rounded-lg border border-white/10 bg-[#18181b] px-2.5 py-1.5 text-xs text-white outline-none focus:border-spotify`}
                />
                {!isSpotifyStats && (
                  <input
                    type="number"
                    min={0}
                    value={slot.streams}
                    onChange={(e) =>
                      setEditTracks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, streams: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Plays"
                    className="col-span-2 rounded-lg border border-white/10 bg-[#18181b] px-2 py-1.5 text-xs text-white outline-none focus:border-spotify"
                  />
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-400">
              Caption
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white outline-none focus:border-spotify"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
