"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Link2,
  Loader2,
  Music2,
  Pause,
  Play,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { FavSong } from "@/lib/types";
import {
  extractYoutubeVideoId,
  formatClipWindow,
  formatTimestamp,
  loadYoutubeIframeApi,
  roundHalf,
  type YTPlayerInstance,
} from "@/lib/youtube";

const CLIP_LENGTH_OPTIONS = [10, 15, 20, 30] as const;

function waveformHeightAt(sec: number): number {
  const wave =
    Math.sin(sec * 0.85) * 0.32 +
    Math.cos(sec * 1.9) * 0.22 +
    Math.sin(sec * 3.7 + 0.8) * 0.14;
  return Math.max(22, Math.min(96, Math.round(54 + wave * 68)));
}

// Deterministic stylized waveform heights across the full song overview bar
const OVERVIEW_BARS = Array.from({ length: 56 }, (_, idx) =>
  waveformHeightAt(idx * 3.5)
);

export function FavoriteSongClipScrubber({
  favSong,
  matchingYoutube,
  autoPlayToken = 0,
  onChange,
}: {
  favSong: FavSong;
  matchingYoutube: boolean;
  autoPlayToken?: number;
  onChange: (next: FavSong) => void;
}) {
  const durationSec = Math.max(30, roundHalf(favSong.durationSec ?? 240));
  const clipLength = roundHalf(
    Math.min(30, Math.max(5, favSong.clipLength ?? 30))
  );
  const maxStart = roundHalf(Math.max(0, durationSec - clipLength));
  const clipStart = roundHalf(
    Math.max(0, Math.min(favSong.clipStart ?? 0, maxStart))
  );

  const zoomSpan = Math.min(
    durationSec,
    Math.max(75, roundHalf(clipLength * 2.5 + 20), Math.round(durationSec * 0.45))
  );
  const computeCenteredZoomStart = useCallback(
    (startSec: number, lenSec: number) =>
      roundHalf(
        Math.max(
          0,
          Math.min(durationSec - zoomSpan, startSec + lenSec / 2 - zoomSpan / 2)
        )
      ),
    [durationSec, zoomSpan]
  );

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(clipStart);
  const [ytError, setYtError] = useState(false);
  const [usingFallbackAudio, setUsingFallbackAudio] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [zoomViewStart, setZoomViewStart] = useState(() =>
    computeCenteredZoomStart(clipStart, clipLength)
  );

  const overviewTrackRef = useRef<HTMLDivElement | null>(null);
  const zoomTrackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<
    | {
        surface: "overview" | "zoom";
        mode: "move";
        pointerId: number;
        offsetPct: number;
        rangeStart: number;
        rangeSpan: number;
      }
    | {
        surface: "zoom";
        mode: "resize-left";
        pointerId: number;
        anchorEndSec: number;
        rangeStart: number;
        rangeSpan: number;
      }
    | {
        surface: "zoom";
        mode: "resize-right";
        pointerId: number;
        anchorStartSec: number;
        rangeStart: number;
        rangeSpan: number;
      }
    | null
  >(null);

  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const ytMountingRef = useRef(false);
  const pendingPlayAtRef = useRef<number | null>(null);
  const sliderDraggingRef = useRef(false);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeClipRef = useRef({ clipStart, clipLength, isPreviewing });
  activeClipRef.current = { clipStart, clipLength, isPreviewing };

  const stopAllPlayback = useCallback(() => {
    pendingPlayAtRef.current = null;
    setIsPreviewing(false);
    setUsingFallbackAudio(false);
    setPlayheadSec(activeClipRef.current.clipStart);
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // Ignore player teardown state
      }
    }
    if (fallbackAudioRef.current) {
      fallbackAudioRef.current.pause();
      fallbackAudioRef.current.currentTime = 0;
    }
  }, []);

  const pauseForScrub = useCallback(() => {
    pendingPlayAtRef.current = null;
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // Ignore
      }
    }
    if (fallbackAudioRef.current) {
      fallbackAudioRef.current.pause();
    }
  }, []);

  const startFallbackPreview = useCallback(() => {
    const previewUrl = favSong.previewUrl;
    if (!previewUrl) {
      setIsPreviewing(false);
      return;
    }
    if (!fallbackAudioRef.current || fallbackAudioRef.current.src !== previewUrl) {
      if (fallbackAudioRef.current) {
        fallbackAudioRef.current.pause();
      }
      const audio = new Audio(previewUrl);
      audio.volume = 0.75;
      fallbackAudioRef.current = audio;
    }
    fallbackAudioRef.current.currentTime = 0;
    fallbackAudioRef.current
      .play()
      .then(() => {
        setUsingFallbackAudio(true);
        setIsPreviewing(true);
      })
      .catch(() => {
        setIsPreviewing(false);
      });
  }, [favSong.previewUrl]);

  // Request auto-play when user newly picks a song from search results
  useEffect(() => {
    if (autoPlayToken > 0) {
      pendingPlayAtRef.current = activeClipRef.current.clipStart;
    }
  }, [autoPlayToken]);

  // Preload & warm up hidden YouTube IFrame Player the instant youtubeId is available
  useEffect(() => {
    setYtError(false);
    setIsPreviewing(false);
    setUsingFallbackAudio(false);
    setPlayheadSec(activeClipRef.current.clipStart);

    const videoId = favSong.youtubeId;
    let cancelled = false;

    const cleanupPlayer = () => {
      ytMountingRef.current = false;
      ytReadyRef.current = false;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy failure
        }
        ytPlayerRef.current = null;
      }
      if (fallbackAudioRef.current) {
        fallbackAudioRef.current.pause();
        fallbackAudioRef.current = null;
      }
    };

    if (!videoId) {
      cleanupPlayer();
      return cleanupPlayer;
    }

    ytMountingRef.current = true;
    loadYoutubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytHostRef.current) return;

        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.destroy();
          } catch {
            // Ignore
          }
          ytPlayerRef.current = null;
        }
        ytReadyRef.current = false;

        const mount = document.createElement("div");
        ytHostRef.current.innerHTML = "";
        ytHostRef.current.appendChild(mount);

        ytPlayerRef.current = new YT.Player(mount, {
          height: "1",
          width: "1",
          videoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            start: activeClipRef.current.clipStart,
            playsinline: 1,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              ytReadyRef.current = true;
              ytMountingRef.current = false;
              ev.target.setVolume(80);
              const queuedStart = pendingPlayAtRef.current;
              if (queuedStart !== null) {
                pendingPlayAtRef.current = null;
                ev.target.seekTo(queuedStart, true);
                ev.target.playVideo();
                setPlayheadSec(queuedStart);
                setUsingFallbackAudio(false);
                setIsPreviewing(true);
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              if (ev.data === YT.PlayerState?.ENDED) {
                const start = activeClipRef.current.clipStart;
                ev.target.seekTo(start, true);
                ev.target.playVideo();
                setPlayheadSec(start);
              }
            },
            onError: () => {
              if (cancelled) return;
              ytReadyRef.current = false;
              ytMountingRef.current = false;
              setYtError(true);
              if (pendingPlayAtRef.current !== null || activeClipRef.current.isPreviewing) {
                pendingPlayAtRef.current = null;
                startFallbackPreview();
              }
            },
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        ytMountingRef.current = false;
        setYtError(true);
        if (pendingPlayAtRef.current !== null) {
          pendingPlayAtRef.current = null;
          startFallbackPreview();
        }
      });

    return () => {
      cancelled = true;
      cleanupPlayer();
    };
  }, [favSong.youtubeId, startFallbackPreview]);

  // Keep zoomed trimmer window centered around the clip whenever not actively dragging on zoom track
  useEffect(() => {
    if (draggingRef.current?.surface === "zoom") return;
    setZoomViewStart(computeCenteredZoomStart(clipStart, clipLength));
  }, [clipStart, clipLength, computeCenteredZoomStart]);

  // Keep playhead clamped when clipStart moves while paused
  useEffect(() => {
    if (!isPreviewing) {
      setPlayheadSec(clipStart);
    }
  }, [clipStart, isPreviewing]);

  // Poll playback position tightly (50ms) and loop strictly inside [clipStart, clipStart + clipLength]
  useEffect(() => {
    if (!isPreviewing) return;

    const interval = window.setInterval(() => {
      if (usingFallbackAudio && fallbackAudioRef.current) {
        const audio = fallbackAudioRef.current;
        const rel = audio.currentTime || 0;
        const clampedRel = rel % Math.max(5, activeClipRef.current.clipLength);
        setPlayheadSec(activeClipRef.current.clipStart + clampedRel);
        if (rel >= activeClipRef.current.clipLength) {
          audio.currentTime = 0;
          audio.play().catch(() => undefined);
        }
        return;
      }

      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current) return;
      try {
        const cur = player.getCurrentTime();
        const { clipStart: start, clipLength: len } = activeClipRef.current;
        const end = start + len;
        if (cur >= end - 0.04 || cur < start - 0.8) {
          player.seekTo(start, true);
          setPlayheadSec(start);
        } else {
          setPlayheadSec(cur);
        }
      } catch {
        // Ignore transient player polling error
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [isPreviewing, usingFallbackAudio]);

  const seekAndPlayYoutube = useCallback(
    async (startAt: number) => {
      const videoId = favSong.youtubeId;
      if (!videoId || ytError) {
        startFallbackPreview();
        return;
      }

      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          pendingPlayAtRef.current = null;
          ytPlayerRef.current.seekTo(startAt, true);
          ytPlayerRef.current.playVideo();
          setPlayheadSec(startAt);
          setUsingFallbackAudio(false);
          setIsPreviewing(true);
          return;
        } catch {
          // Fall through if player not ready
        }
      }

      // Queue instant playback if preloaded player is still warming up
      pendingPlayAtRef.current = startAt;
      setPlayheadSec(startAt);
      setIsPreviewing(true);
    },
    [favSong.youtubeId, startFallbackPreview, ytError]
  );

  const togglePreview = () => {
    if (isPreviewing) {
      stopAllPlayback();
    } else {
      seekAndPlayYoutube(clipStart);
    }
  };

  const commitClipStart = useCallback(
    (nextStart: number) => {
      const clamped = roundHalf(Math.max(0, Math.min(nextStart, maxStart)));
      onChange({
        ...favSong,
        durationSec,
        clipLength,
        clipStart: clamped,
      });
      return clamped;
    },
    [clipLength, durationSec, favSong, maxStart, onChange]
  );

  const handleReleaseSeek = useCallback(
    (releasedStart: number) => {
      if (favSong.youtubeId && !ytError) {
        void seekAndPlayYoutube(releasedStart);
      } else if (favSong.previewUrl) {
        startFallbackPreview();
      }
    },
    [favSong.previewUrl, favSong.youtubeId, seekAndPlayYoutube, startFallbackPreview, ytError]
  );

  const updateFromDrag = (
    clientX: number,
    drag: NonNullable<typeof draggingRef.current>
  ): { clipStart: number; clipLength: number; seekTo: number } => {
    const track =
      drag.surface === "overview"
        ? overviewTrackRef.current
        : zoomTrackRef.current;
    if (!track) {
      return { clipStart, clipLength, seekTo: clipStart };
    }
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) {
      return { clipStart, clipLength, seekTo: clipStart };
    }

    const pointerPct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const pointerSec = drag.rangeStart + pointerPct * drag.rangeSpan;

    if (drag.mode === "resize-left") {
      const anchorEnd = Math.min(durationSec, Math.max(5, drag.anchorEndSec));
      const minStart = Math.max(0, anchorEnd - 30);
      const maxValidStart = Math.max(0, anchorEnd - 5);
      const nextStart = roundHalf(
        Math.max(minStart, Math.min(maxValidStart, pointerSec))
      );
      const nextLen = roundHalf(
        Math.min(30, Math.max(5, anchorEnd - nextStart))
      );
      onChange({
        ...favSong,
        durationSec,
        clipStart: nextStart,
        clipLength: nextLen,
      });
      return { clipStart: nextStart, clipLength: nextLen, seekTo: nextStart };
    }

    if (drag.mode === "resize-right") {
      const anchorStart = Math.max(0, Math.min(drag.anchorStartSec, durationSec - 5));
      const maxLen = Math.min(30, durationSec - anchorStart);
      const nextLen = roundHalf(
        Math.max(5, Math.min(maxLen, pointerSec - anchorStart))
      );
      onChange({
        ...favSong,
        durationSec,
        clipStart: anchorStart,
        clipLength: nextLen,
      });
      const auditionStart =
        nextLen > 4
          ? roundHalf(Math.max(anchorStart, anchorStart + nextLen - 4))
          : anchorStart;
      return {
        clipStart: anchorStart,
        clipLength: nextLen,
        seekTo: auditionStart,
      };
    }

    const windowWidthPct = clipLength / drag.rangeSpan;
    const rawStartSec =
      drag.rangeStart + (pointerPct - drag.offsetPct) * drag.rangeSpan;
    const clampedSec = roundHalf(
      Math.max(0, Math.min(maxStart, rawStartSec))
    );
    if (windowWidthPct > 0) {
      commitClipStart(clampedSec);
    }
    return { clipStart: clampedSec, clipLength, seekTo: clampedSec };
  };

  const handleSurfacePointerDown = (
    surface: "overview" | "zoom",
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    const track =
      surface === "overview" ? overviewTrackRef.current : zoomTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;

    const rangeStart = surface === "overview" ? 0 : zoomViewStart;
    const rangeSpan = surface === "overview" ? durationSec : zoomSpan;

    const pointerPct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const windowLeftPct = (clipStart - rangeStart) / rangeSpan;
    const windowWidthPct = clipLength / rangeSpan;
    const insideWindow =
      pointerPct >= windowLeftPct && pointerPct <= windowLeftPct + windowWidthPct;

    const offsetPct = insideWindow
      ? pointerPct - windowLeftPct
      : windowWidthPct / 2;

    const drag: NonNullable<typeof draggingRef.current> = {
      surface,
      mode: "move",
      pointerId: e.pointerId,
      offsetPct,
      rangeStart,
      rangeSpan,
    };
    track.setPointerCapture(e.pointerId);
    draggingRef.current = drag;
    pauseForScrub();
    updateFromDrag(e.clientX, drag);
  };

  const handleResizeHandlePointerDown = (
    side: "left" | "right",
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    const track = zoomTrackRef.current;
    if (!track) return;

    const drag: NonNullable<typeof draggingRef.current> =
      side === "left"
        ? {
            surface: "zoom",
            mode: "resize-left",
            pointerId: e.pointerId,
            anchorEndSec: roundHalf(clipStart + clipLength),
            rangeStart: zoomViewStart,
            rangeSpan: zoomSpan,
          }
        : {
            surface: "zoom",
            mode: "resize-right",
            pointerId: e.pointerId,
            anchorStartSec: clipStart,
            rangeStart: zoomViewStart,
            rangeSpan: zoomSpan,
          };

    track.setPointerCapture(e.pointerId);
    draggingRef.current = drag;
    pauseForScrub();
  };

  const handleSurfacePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    updateFromDrag(e.clientX, drag);
  };

  const handleSurfacePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const result = updateFromDrag(e.clientX, drag);
    const wasZoom = drag.surface === "zoom";
    draggingRef.current = null;
    try {
      const track =
        drag.surface === "overview"
          ? overviewTrackRef.current
          : zoomTrackRef.current;
      track?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (wasZoom) {
      setZoomViewStart(
        computeCenteredZoomStart(result.clipStart, result.clipLength)
      );
    }
    handleReleaseSeek(result.seekTo);
  };

  const handleClipLengthChange = (nextLen: number) => {
    const safeLen = roundHalf(Math.min(30, Math.max(5, nextLen)));
    const nextMaxStart = Math.max(0, durationSec - safeLen);
    const nextStart = roundHalf(Math.min(clipStart, nextMaxStart));
    onChange({
      ...favSong,
      durationSec,
      clipLength: safeLen,
      clipStart: nextStart,
    });
    handleReleaseSeek(nextStart);
  };

  const handleApplyCustomYoutube = async () => {
    setCustomError(null);
    const extracted = extractYoutubeVideoId(customInput);
    if (!extracted) {
      setCustomError("Paste a valid YouTube link or 11-character video ID.");
      return;
    }

    setCustomLoading(true);
    try {
      const res = await fetch(
        `/api/youtube-match?videoId=${encodeURIComponent(extracted)}`
      );
      let nextDuration = durationSec;
      if (res.ok) {
        const data = (await res.json()) as {
          youtubeId?: string;
          durationSec?: number;
        };
        if (typeof data.durationSec === "number" && data.durationSec >= 30) {
          nextDuration = data.durationSec;
        }
      }
      const nextMax = Math.max(0, nextDuration - clipLength);
      const nextStart = Math.min(clipStart, nextMax);
      pendingPlayAtRef.current = nextStart;
      onChange({
        ...favSong,
        youtubeId: extracted,
        durationSec: nextDuration,
        clipStart: nextStart,
        clipLength,
      });
      setYtError(false);
      setCustomInput("");
      setCustomOpen(false);
    } catch {
      pendingPlayAtRef.current = clipStart;
      onChange({
        ...favSong,
        youtubeId: extracted,
      });
      setYtError(false);
      setCustomOpen(false);
    } finally {
      setCustomLoading(false);
    }
  };

  const overviewLeftPct = useMemo(
    () => (clipStart / durationSec) * 100,
    [clipStart, durationSec]
  );
  const overviewWidthPct = useMemo(
    () => Math.min(100, (clipLength / durationSec) * 100),
    [clipLength, durationSec]
  );

  const zoomLeftPct = useMemo(
    () => ((clipStart - zoomViewStart) / zoomSpan) * 100,
    [clipStart, zoomViewStart, zoomSpan]
  );
  const zoomWidthPct = useMemo(
    () => Math.min(100, (clipLength / zoomSpan) * 100),
    [clipLength, zoomSpan]
  );
  const zoomPlayheadPct = useMemo(() => {
    const clamped = Math.max(
      clipStart,
      Math.min(clipStart + clipLength, playheadSec)
    );
    return Math.max(0, Math.min(100, ((clamped - zoomViewStart) / zoomSpan) * 100));
  }, [clipLength, clipStart, playheadSec, zoomSpan, zoomViewStart]);

  const zoomWaveformBars = useMemo(() => {
    const count = 48;
    return Array.from({ length: count }, (_, idx) => {
      const sec = zoomViewStart + ((idx + 0.5) / count) * zoomSpan;
      return {
        sec,
        heightPct: waveformHeightAt(sec),
      };
    });
  }, [zoomSpan, zoomViewStart]);

  const canPreview = Boolean(
    (favSong.youtubeId && !ytError) || favSong.previewUrl
  );

  return (
    <div className="mt-2.5 space-y-3 rounded-2xl border border-violet-500/30 bg-[#0d0e1f]/95 p-3.5 shadow-[0_0_24px_rgba(139,92,246,0.12)]">
      {/* Lightweight hidden YouTube IFrame container */}
      <div
        ref={ytHostRef}
        className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-px w-px overflow-hidden opacity-0"
        aria-hidden="true"
      />

      {/* Top row: status + selected window pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          {matchingYoutube ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />
              <span className="text-[#A5B4FC]">Matching full track audio...</span>
            </>
          ) : favSong.youtubeId && !ytError ? (
            <>
              <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
              <span className="text-[#CBD5E1]">Full-Song Clip Picker</span>
            </>
          ) : (
            <>
              <Music2 className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-amber-300">
                {favSong.previewUrl
                  ? "Using 30s iTunes preview fallback"
                  : "YouTube match unavailable — paste link below"}
              </span>
            </>
          )}
        </div>

        <span className="font-telemetry rounded-full border border-violet-400/35 bg-gradient-to-r from-violet-500/20 to-blue-500/20 px-2.5 py-0.5 text-[11px] font-bold text-[#38BDF8]">
          {formatClipWindow(clipStart, clipLength, durationSec)}
        </span>
      </div>

      {/* Clip length pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-zinc-400">
          Clip Length <span className="text-zinc-500">(5–30s)</span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {!CLIP_LENGTH_OPTIONS.includes(clipLength as 10 | 15 | 20 | 30) && (
            <span className="font-telemetry rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-2.5 py-1 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(139,92,246,0.45)]">
              {Math.round((clipLength % 1) * 10) !== 0
                ? clipLength.toFixed(1)
                : Math.round(clipLength)}
              s
            </span>
          )}
          {CLIP_LENGTH_OPTIONS.map((len) => {
            const active = clipLength === len;
            return (
              <button
                key={len}
                type="button"
                onClick={() => handleClipLengthChange(len)}
                className={`font-telemetry min-h-[30px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? "bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white shadow-[0_0_12px_rgba(139,92,246,0.45)]"
                    : "border border-white/10 bg-white/[0.04] text-zinc-300 hover:border-violet-400/40 hover:text-white"
                }`}
              >
                {len}s
              </button>
            );
          })}
        </div>
      </div>

      {/* Dual-Scale Instagram-style Scrubber: Full-Song Overview + Magnified Precision Trimmer */}
      <div className="space-y-2.5">
        {/* 1. Full-Song Overview Bar (jump anywhere in the song) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400">
            <span>Full Song Jump</span>
            <span className="font-telemetry">
              0:00 – {formatTimestamp(durationSec)}
            </span>
          </div>
          <div
            ref={overviewTrackRef}
            onPointerDown={(e) => handleSurfacePointerDown("overview", e)}
            onPointerMove={handleSurfacePointerMove}
            onPointerUp={handleSurfacePointerUp}
            onPointerCancel={handleSurfacePointerUp}
            className="relative flex h-8 cursor-grab touch-none select-none items-center overflow-hidden rounded-lg border border-white/10 bg-[#070712] px-1 active:cursor-grabbing"
            role="group"
            aria-label="Full song timeline overview"
          >
            <div className="relative z-0 flex h-full w-full items-center justify-between gap-[2px]">
              {OVERVIEW_BARS.map((heightPct, idx) => {
                const barPct = ((idx + 0.5) / OVERVIEW_BARS.length) * 100;
                const inWindow =
                  barPct >= overviewLeftPct &&
                  barPct <= overviewLeftPct + overviewWidthPct;
                return (
                  <div
                    key={idx}
                    className={`flex-1 rounded-full ${
                      inWindow
                        ? "bg-gradient-to-t from-[#8B5CF6] to-[#38BDF8]"
                        : "bg-white/15"
                    }`}
                    style={{ height: `${Math.max(20, Math.round(heightPct * 0.78))}%` }}
                  />
                );
              })}
            </div>
            <div
              className="pointer-events-none absolute bottom-0.5 top-0.5 z-10 rounded border border-[#A78BFA] bg-[#8B5CF6]/20 shadow-[0_0_10px_rgba(139,92,246,0.4)]"
              style={{
                left: `${overviewLeftPct}%`,
                width: `${Math.max(2, overviewWidthPct)}%`,
              }}
            />
          </div>
        </div>

        {/* 2. Magnified Precision Trimmer (0.5s resolution + wide grab handles) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-[#A5B4FC]">
            <span>Precision Trim (0.5s)</span>
            <span className="font-telemetry text-zinc-400">
              {formatTimestamp(zoomViewStart, true)} –{" "}
              {formatTimestamp(Math.min(durationSec, zoomViewStart + zoomSpan), true)}
            </span>
          </div>
          <div
            ref={zoomTrackRef}
            onPointerDown={(e) => handleSurfacePointerDown("zoom", e)}
            onPointerMove={handleSurfacePointerMove}
            onPointerUp={handleSurfacePointerUp}
            onPointerCancel={handleSurfacePointerUp}
            className="relative flex h-14 cursor-grab touch-none select-none items-center overflow-hidden rounded-xl border border-violet-500/35 bg-[#060713] px-1.5 shadow-inner active:cursor-grabbing"
            role="group"
            aria-label="Zoomed precision waveform trimmer"
          >
            {/* Magnified song waveform bars */}
            <div className="relative z-0 flex h-full w-full items-center justify-between gap-[2px]">
              {zoomWaveformBars.map((bar, idx) => {
                const inWindow =
                  bar.sec >= clipStart && bar.sec <= clipStart + clipLength;
                return (
                  <div
                    key={idx}
                    className={`flex-1 rounded-full ${
                      inWindow
                        ? "bg-gradient-to-t from-[#8B5CF6] via-[#6366F1] to-[#38BDF8]"
                        : "bg-white/15"
                    }`}
                    style={{ height: `${bar.heightPct}%` }}
                  />
                );
              })}
            </div>

            {/* Highlighted glowing draggable + resizable selection window */}
            <div
              className="pointer-events-none absolute bottom-1 top-1 z-10 rounded-lg border-2 border-[#A78BFA] bg-gradient-to-r from-[#8B5CF6]/25 to-[#3B82F6]/25 shadow-[0_0_18px_rgba(139,92,246,0.5)]"
              style={{
                left: `${zoomLeftPct}%`,
                width: `${Math.max(4, zoomWidthPct)}%`,
              }}
            >
              {/* Left trim handle */}
              <div
                role="slider"
                aria-label="Trim clip start"
                aria-valuemin={0}
                aria-valuemax={maxStart}
                aria-valuenow={clipStart}
                onPointerDown={(e) => handleResizeHandlePointerDown("left", e)}
                className="group/handle pointer-events-auto absolute -left-2 bottom-0 top-0 z-30 flex w-4 cursor-ew-resize touch-none items-center justify-center"
                title="Drag to adjust exact clip start"
              >
                <div className="h-6 w-1 rounded-full bg-white/95 shadow-[0_0_8px_rgba(255,255,255,0.65)] transition group-hover/handle:scale-y-110 group-hover/handle:bg-[#38BDF8]" />
              </div>

              {/* Right trim handle */}
              <div
                role="slider"
                aria-label="Trim clip end"
                aria-valuemin={5}
                aria-valuemax={30}
                aria-valuenow={clipLength}
                onPointerDown={(e) => handleResizeHandlePointerDown("right", e)}
                className="group/handle pointer-events-auto absolute -right-2 bottom-0 top-0 z-30 flex w-4 cursor-ew-resize touch-none items-center justify-center"
                title="Drag to adjust exact stop point"
              >
                <div className="h-6 w-1 rounded-full bg-white/95 shadow-[0_0_8px_rgba(255,255,255,0.65)] transition group-hover/handle:scale-y-110 group-hover/handle:bg-[#38BDF8]" />
              </div>
            </div>

            {/* Live playback playhead inside zoomed window */}
            {isPreviewing && (
              <div
                className="pointer-events-none absolute bottom-0.5 top-0.5 z-20 w-0.5 bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]"
                style={{ left: `${zoomPlayheadPct}%` }}
              />
            )}
          </div>
        </div>

        {/* 3. Smooth continuous 0.5s range slider */}
        <div className="flex items-center gap-2.5">
          <span className="font-telemetry text-[10px] text-zinc-400">0:00</span>
          <input
            type="range"
            min={0}
            max={maxStart}
            step={0.5}
            value={clipStart}
            onPointerDown={() => {
              sliderDraggingRef.current = true;
              pauseForScrub();
            }}
            onChange={(e) => {
              const nextVal = commitClipStart(Number(e.target.value));
              if (!sliderDraggingRef.current) {
                handleReleaseSeek(nextVal);
              }
            }}
            onPointerUp={(e) => {
              sliderDraggingRef.current = false;
              handleReleaseSeek(Number((e.target as HTMLInputElement).value));
            }}
            onPointerCancel={(e) => {
              sliderDraggingRef.current = false;
              handleReleaseSeek(Number((e.target as HTMLInputElement).value));
            }}
            onKeyUp={(e) =>
              handleReleaseSeek(Number((e.target as HTMLInputElement).value))
            }
            aria-label="Clip start second"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-[#8B5CF6]"
          />
          <span className="font-telemetry text-[10px] text-zinc-400">
            {formatTimestamp(durationSec)}
          </span>
        </div>
      </div>

      {/* Instant playback status + Pause/Play toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={!canPreview || matchingYoutube}
          onClick={togglePreview}
          className="inline-flex min-h-[36px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_0_16px_rgba(139,92,246,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPreviewing ? (
            <>
              <Pause className="h-3.5 w-3.5 fill-current" />
              <span>Pause Clip</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play Clip</span>
            </>
          )}
        </button>

        {isPreviewing ? (
          <span className="font-telemetry inline-flex items-center gap-1.5 text-[10px] font-bold text-[#38BDF8]">
            <Volume2 className="h-3.5 w-3.5 animate-pulse" />
            {usingFallbackAudio
              ? "LOOPING ITUNES PREVIEW"
              : `LOOPING ${formatClipWindow(clipStart, clipLength, durationSec)}`}
          </span>
        ) : (
          <span className="text-[11px] text-zinc-400">
            Drag edges to trim (5–30s) or slide to listen instantly
          </span>
        )}
      </div>

      {/* Subtle collapsible override for custom YouTube URL */}
      <div className="border-t border-white/[0.06] pt-2">
        <button
          type="button"
          onClick={() => setCustomOpen((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 transition hover:text-[#A5B4FC]"
        >
          <Link2 className="h-3 w-3" />
          <span>Wrong version? Paste custom YouTube link</span>
          {customOpen ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
        </button>

        {customOpen && (
          <div className="mt-2 space-y-1.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or video ID"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#18181b] px-3 py-2 text-base text-white placeholder:text-zinc-500 focus:border-[#8B5CF6] focus:outline-none sm:text-xs"
              />
              <button
                type="button"
                disabled={customLoading || !customInput.trim()}
                onClick={handleApplyCustomYoutube}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/20 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-violet-500/30 disabled:opacity-50"
              >
                {customLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>Use Link</span>
              </button>
            </div>
            {customError && (
              <p className="text-[11px] font-medium text-rose-300">
                {customError}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
