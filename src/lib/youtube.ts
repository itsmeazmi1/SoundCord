export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setVolume: (volume: number) => void;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  destroy: () => void;
}

export interface YTPlayerOptions {
  height?: string | number;
  width?: string | number;
  videoId?: string;
  playerVars?: Record<string, string | number | undefined>;
  events?: {
    onReady?: (event: { target: YTPlayerInstance }) => void;
    onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
    onError?: (event: { data: number; target: YTPlayerInstance }) => void;
  };
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: YTPlayerOptions
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function extractYoutubeVideoId(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;

  try {
    const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const seg = url.pathname.split("/").filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = url.pathname.split("/").filter(Boolean);
      const markerIdx = parts.findIndex((p) =>
        ["embed", "shorts", "live", "v"].includes(p)
      );
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        const candidate = parts[markerIdx + 1];
        if (/^[a-zA-Z0-9_-]{11}$/.test(candidate)) return candidate;
      }
    }
  } catch {
    // Fallback regex match below
  }

  const fallback = input.match(
    /(?:v=|youtu\.be\/|\/embed\/|\/shorts\/)([a-zA-Z0-9_-]{11})/
  );
  return fallback?.[1] ?? null;
}

export function roundHalf(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 2) / 2;
}

export function formatTimestamp(totalSeconds: number, allowHalf = false): string {
  const safe = Math.max(0, roundHalf(totalSeconds));
  const whole = Math.floor(safe + 0.0001);
  const hasHalf = safe - whole >= 0.25;
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  const base = `${mins}:${secs.toString().padStart(2, "0")}`;
  if (allowHalf && hasHalf) {
    return `${base}.5`;
  }
  return base;
}

export function formatClipWindow(
  clipStart: number,
  clipLength: number,
  durationSec = 240
): string {
  const safeLen = roundHalf(Math.min(30, Math.max(5, clipLength || 30)));
  const maxStart = Math.max(0, roundHalf(durationSec) - safeLen);
  const safeStart = roundHalf(Math.max(0, Math.min(clipStart || 0, maxStart)));
  const end = roundHalf(safeStart + safeLen);
  const hasFrac =
    Math.abs(safeStart - Math.round(safeStart)) >= 0.25 ||
    Math.abs(safeLen - Math.round(safeLen)) >= 0.25;
  const lenText =
    Math.abs(safeLen - Math.round(safeLen)) >= 0.25
      ? safeLen.toFixed(1)
      : String(Math.round(safeLen));
  return `${formatTimestamp(safeStart, hasFrac)} – ${formatTimestamp(end, hasFrac)} • ${lenText}s`;
}

let ytApiPromise: Promise<NonNullable<Window["YT"]>> | null = null;

export function loadYoutubeIframeApi(): Promise<NonNullable<Window["YT"]>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube IFrame API requires a browser"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );
    const prevCallback = window.onYouTubeIframeAPIReady;

    const timeout = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error("Timed out loading YouTube IFrame API"));
    }, 10000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (typeof prevCallback === "function") {
        try {
          prevCallback();
        } catch {
          // Ignore prior callback error
        }
      }
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube IFrame API failed to initialize"));
      }
    };

    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame API script"));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}
