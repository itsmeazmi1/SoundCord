import type { Platform, Timeframe } from "./types";

export interface ExtractedTrackOcr {
  rawTitle: string;
  rawArtist: string;
  playCount?: number;
}

export interface ExtractedRecapFields {
  platform?: Platform;
  timeframe?: Timeframe;
  periodLabel?: string;
  monthYear?: string;
  topArtist?: string;
  topTrack?: string;
  topGenre?: string;
  totalMinutes?: number;
  totalStreams?: number;
  artistsPlayed?: number;
  topArtists?: string[];
  topTracks?: ExtractedTrackOcr[];
  genres?: string[];
  rawText?: string;
}

export interface OcrBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrWord {
  text: string;
  bbox: OcrBBox;
}

export interface OcrLine {
  text: string;
  bbox: OcrBBox;
  words: OcrWord[];
}

const KNOWN_GENRES = [
  "UK Garage",
  "Indie Dance",
  "Dream Pop",
  "Indie Pop",
  "Indie Rock",
  "Post-Punk",
  "Alt R&B",
  "Neo-Soul",
  "Hip-Hop",
  "Synthwave",
  "Synthpop",
  "Hyperpop",
  "Electronic",
  "Shoegaze",
  "City Pop",
  "Psychedelic",
  "K-Pop",
  "Afrobeats",
  "Drum & Bass",
  "Lo-Fi",
  "Techno",
  "House",
  "Metal",
  "Punk",
  "Jazz",
  "Soul",
  "R&B",
  "Rap",
  "Pop",
  "Rock",
];

const MONTHS: Record<string, string> = {
  january: "01",
  jan: "01",
  february: "02",
  feb: "02",
  march: "03",
  mar: "03",
  april: "04",
  apr: "04",
  may: "05",
  june: "06",
  jun: "06",
  july: "07",
  jul: "07",
  august: "08",
  aug: "08",
  september: "09",
  sep: "09",
  sept: "09",
  october: "10",
  oct: "10",
  november: "11",
  nov: "11",
  december: "12",
  dec: "12",
};

function parseIntegerToken(token: string): number | undefined {
  const digits = token.replace(/[^\d]/g, "");
  if (!digits) return undefined;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function cleanLineValue(val: string): string {
  return val
    .replace(/^[#:\-\s•|]+/, "")
    .replace(/\s{2,}.*$/, "")
    .replace(/\b\d[\d,]*[ \t]*(?:m\b|mins?|minutes?|streams?|plays?)\b.*$/i, "")
    .trim();
}

function cleanTitleCase(val: string): string {
  return val
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function detectPlatform(lower: string): Platform | undefined {
  if (/tunesimo|tunes1mo/i.test(lower)) return "tunesimo";
  if (/stats\.?\s*fm|spotistats|statsfm/i.test(lower)) return "stats.fm";
  if (/listening\s*stats|spotify|minutes\s*listened|time\s*listened/i.test(lower)) {
    return "spotify_listening_stats";
  }
  return undefined;
}

function detectTimeframe(lower: string, monthYear?: string): Timeframe | undefined {
  if (
    /\b(weekly|this week|past 7 days|last 7 days|7 days|week of|weekly report)\b/i.test(
      lower
    )
  ) {
    return "weekly";
  }
  if (
    /\b(monthly|this month|past 4 weeks|4 weeks|30 days|monthly archive|monthly wrap)\b/i.test(
      lower
    )
  ) {
    return "monthly";
  }
  if (monthYear) {
    return "monthly";
  }
  return undefined;
}

function extractMetric(text: string, patterns: RegExp[]): number | undefined {
  for (const re of patterns) {
    const match = text.match(re);
    if (match?.[1]) {
      const val = parseIntegerToken(match[1]);
      if (val !== undefined) return val;
    }
  }
  return undefined;
}

function extractPeriodAndMonth(
  lines: string[],
  fullText: string
): {
  periodLabel?: string;
  monthYear?: string;
  isRange?: boolean;
} {
  const rangeMatch = fullText.match(
    /\b([A-Z][a-z]{2,8}\s+\d{1,2}\s*[–\-—to]+\s*[A-Z][a-z]{2,8}\s+\d{1,2}(?:,?\s*\d{4})?)/i
  );
  if (rangeMatch?.[1]) {
    const label = rangeMatch[1].trim();
    const monthToken = label.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i
    );
    const yearToken = label.match(/\b(20\d{2})\b/);
    const mm = monthToken ? MONTHS[monthToken[1].toLowerCase()] : undefined;
    const yyyy = yearToken?.[1] || String(new Date().getFullYear());
    return {
      periodLabel: label,
      monthYear: mm ? `${yyyy}-${mm}` : undefined,
      isRange: true,
    };
  }

  for (const line of lines) {
    const monthYearMatch = line.match(
      /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/i
    );
    if (monthYearMatch) {
      const mm = MONTHS[monthYearMatch[1].toLowerCase()];
      const yyyy = monthYearMatch[2];
      return {
        periodLabel: `${cleanTitleCase(monthYearMatch[1])} ${yyyy}`,
        monthYear: mm ? `${yyyy}-${mm}` : undefined,
        isRange: false,
      };
    }
  }

  return {};
}

function extractStackedGridMetrics(lines: string[]): {
  totalMinutes?: number;
  artistsPlayed?: number;
  totalStreams?: number;
} {
  let totalMinutes: number | undefined;
  let artistsPlayed: number | undefined;
  let totalStreams: number | undefined;

  for (let i = 1; i < lines.length; i++) {
    const labelLine = lines[i].toLowerCase();
    if (
      /(min(?:s|utes?)?[ \t]+played|artists?[ \t]+played|tracks?[ \t]+played|streams)/i.test(
        labelLine
      )
    ) {
      const prevNums = lines[i - 1].match(/\b\d[\d,]*\b/g);
      if (!prevNums || prevNums.length === 0) continue;

      const hasMin = /\bmin(?:s|utes?)?\b/i.test(labelLine);
      const hasArtists = /\bartists?\s*played\b/i.test(labelLine);
      const hasTracksOrStreams = /\b(?:tracks?\s*played|songs?\s*played|streams?)\b/i.test(
        labelLine
      );

      if (hasMin && prevNums[0]) {
        totalMinutes = parseIntegerToken(prevNums[0]);
      }
      if (hasArtists && prevNums.length >= 3 && prevNums[1]) {
        artistsPlayed = parseIntegerToken(prevNums[1]);
      }
      if (hasTracksOrStreams && prevNums.length >= 2) {
        totalStreams = parseIntegerToken(prevNums[prevNums.length - 1]);
      }
    }
  }

  return { totalMinutes, artistsPlayed, totalStreams };
}

export function parseRecapOcrText(rawText: string): ExtractedRecapFields {
  const normalized = rawText.replace(/\r/g, "\n");
  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const lower = normalized.toLowerCase();

  const platform = detectPlatform(lower);
  const { periodLabel, monthYear, isRange } = extractPeriodAndMonth(lines, normalized);
  const timeframe = isRange
    ? "weekly"
    : detectTimeframe(lower, monthYear);

  let totalMinutes = extractMetric(normalized, [
    /([\d,]+)[ \t]*(?:minutes?(?:[ \t]*(?:streamed|listened|played))?|mins?[ \t]*(?:played)?\b)/i,
    /(?:minutes(?:[ \t]*(?:streamed|listened|played))?|total[ \t]*mins?)[ \t]*[:\-]?[ \t]*([\d,]+)/i,
    /MINUTES[ \t]*\n+[ \t]*([\d,]+)/i,
  ]);

  let totalStreams = extractMetric(normalized, [
    /([\d,]+)[ \t]*(?:streams?|tracks?[ \t]*played|songs?[ \t]*played|plays?)\b/i,
    /(?:streams|tracks?[ \t]*played|songs?[ \t]*played)[ \t]*[:\-]?[ \t]*([\d,]+)/i,
    /STREAMS[ \t]*\n+[ \t]*([\d,]+)/i,
  ]);

  let artistsPlayed: number | undefined;

  if (totalMinutes === undefined || totalStreams === undefined) {
    const stacked = extractStackedGridMetrics(lines);
    if (totalMinutes === undefined) totalMinutes = stacked.totalMinutes;
    if (artistsPlayed === undefined) artistsPlayed = stacked.artistsPlayed;
    if (totalStreams === undefined) totalStreams = stacked.totalStreams;
  }

  let topArtist: string | undefined;
  let topTrack: string | undefined;
  let topGenre: string | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!topArtist) {
      const m = line.match(/(?:top\s*artist|#1\s*artist)\s*[:\-]\s*(.+)/i);
      if (m?.[1]) topArtist = cleanLineValue(m[1]);
    }

    if (!topTrack) {
      const m = line.match(
        /(?:top\s*(?:track|song)|#1\s*(?:track|song))\s*[:\-]\s*(.+)/i
      );
      if (m?.[1]) topTrack = cleanLineValue(m[1]);
    }

    if (!topGenre) {
      const m = line.match(/(?:top\s*genre)\s*[:\-]\s*(.+)/i);
      if (m?.[1]) topGenre = cleanLineValue(m[1]);
    }
  }

  const topArtistsList: string[] = [];
  const topTracksList: ExtractedTrackOcr[] = [];
  let section: "none" | "artists" | "tracks" | "genres" = "none";

  for (const line of lines) {
    if (/top\s*artists?/i.test(line)) {
      section = "artists";
      continue;
    }
    if (/(?:top\s*(?:tracks?|songs?)|on\s*heavy\s*rotation|on\s*repeat)/i.test(line)) {
      section = "tracks";
      continue;
    }
    if (/top\s*genres?/i.test(line)) {
      section = "genres";
      continue;
    }

    const numbered = line.match(/^(?:#?0?([1-5])[.)\s]+)(.+)/);
    if (numbered && numbered[2]) {
      const item = cleanLineValue(numbered[2]);
      if (!item) continue;
      if (section === "artists" && topArtistsList.length < 5) {
        topArtistsList.push(item);
        if (!topArtist && numbered[1] === "1") topArtist = item;
      } else if (section === "tracks" && topTracksList.length < 5) {
        const [titlePart, artistPart] = item.split(/\s+[–—-]\s+|\s+by\s+/i);
        topTracksList.push({
          rawTitle: (titlePart || item).trim(),
          rawArtist: (artistPart || topArtist || "").trim(),
        });
        if (!topTrack && numbered[1] === "1") topTrack = (titlePart || item).trim();
      }
      continue;
    }

    // Handle unnumbered stacked lists under Top Artists / Top Songs (common on Spotify Listening Stats cards)
    if (
      (section === "artists" || section === "tracks") &&
      !/\b(minutes?|mins?|listened|listening\s*stats|spotify|your\s*week)\b/i.test(line)
    ) {
      const item = cleanLineValue(line);
      if (!item || item.length < 2) continue;
      if (section === "artists" && topArtistsList.length < 5) {
        topArtistsList.push(item);
        if (!topArtist) topArtist = item;
      } else if (section === "tracks" && topTracksList.length < 5) {
        const [titlePart, artistPart] = item.split(/\s+[–—•·-]\s+|\s+by\s+/i);
        topTracksList.push({
          rawTitle: (titlePart || item).trim(),
          rawArtist: (artistPart || topArtist || "").trim(),
        });
        if (!topTrack) topTrack = (titlePart || item).trim();
      }
    }
  }

  if (!topArtist && topArtistsList.length > 0) {
    topArtist = topArtistsList[0];
  }
  if (!topTrack && topTracksList.length > 0) {
    topTrack = topTracksList[0].rawTitle;
  }
  if (topTrack && topTracksList.length === 0) {
    topTracksList.push({ rawTitle: topTrack, rawArtist: topArtist || "" });
  }

  const foundGenres: string[] = [];
  for (const g of KNOWN_GENRES) {
    const escaped = g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(normalized)) {
      foundGenres.push(g);
    }
  }
  if (!topGenre && foundGenres.length > 0) {
    topGenre = foundGenres[0];
  }

  totalMinutes = sanitizeOcrMinutes(totalMinutes, totalStreams);

  return {
    platform,
    timeframe,
    periodLabel,
    monthYear,
    topArtist,
    topTrack,
    topGenre,
    totalMinutes,
    totalStreams,
    artistsPlayed,
    topArtists: topArtistsList.length > 0 ? topArtistsList : undefined,
    topTracks: topTracksList.length > 0 ? topTracksList : undefined,
    genres: foundGenres.length > 0 ? foundGenres.slice(0, 4) : undefined,
    rawText,
  };
}

function sanitizeOcrMinutes(
  totalMinutes: number | undefined,
  totalStreams: number | undefined
): number | undefined {
  if (
    totalMinutes !== undefined &&
    totalStreams !== undefined &&
    totalStreams >= 20 &&
    totalMinutes < Math.max(15, Math.round(totalStreams * 0.35))
  ) {
    return undefined;
  }
  return totalMinutes;
}

function joinColWords(words: OcrWord[]): string {
  return words
    .slice()
    .sort((a, b) => a.bbox.x0 - b.bbox.x0)
    .map((w) => w.text.trim())
    .filter((t) => t && !/^[|•\\/_—\-]+$/.test(t))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNoiseText(text: string): boolean {
  const cleaned = text.replace(/[^a-zA-Z0-9]/g, "");
  return cleaned.length < 2;
}

function splitThreeColumns(
  words: OcrWord[],
  imgWidth: number,
  excludeFilter?: (w: OcrWord) => boolean
): [string, string, string] {
  const col1MaxX = imgWidth * 0.36;
  const col2MaxX = imgWidth * 0.67;

  const filtered = excludeFilter ? words.filter((w) => !excludeFilter(w)) : words;
  const c1 = joinColWords(
    filtered.filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 < col1MaxX)
  );
  const c2 = joinColWords(
    filtered.filter((w) => {
      const cx = (w.bbox.x0 + w.bbox.x1) / 2;
      return cx >= col1MaxX && cx < col2MaxX;
    })
  );
  const c3 = joinColWords(
    filtered.filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 >= col2MaxX)
  );

  return [c1, c2, c3];
}

export function parseRecapOcrBlocks(
  rawText: string,
  lines: OcrLine[],
  imgWidth: number,
  imgHeight: number
): ExtractedRecapFields {
  const base = parseRecapOcrText(rawText);
  if (!lines.length || imgWidth <= 0 || imgHeight <= 0) {
    return base;
  }

  const allWords = lines.flatMap((l) => l.words || []);

  // 1) Spatial metric matching: find numbers directly above "min played", "artists played", "tracks played"
  const metricLabelWords = allWords.filter((w) =>
    /^(min|mins|minutes|artists|tracks|streams)$/i.test(w.text.trim())
  );
  const numericWords = allWords.filter((w) =>
    /^\d[\d,]{0,6}$/.test(w.text.trim())
  );

  for (const lbl of metricLabelWords) {
    const lblCenter = (lbl.bbox.x0 + lbl.bbox.x1) / 2;
    const candidate = numericWords
      .filter((num) => {
        const numCenter = (num.bbox.x0 + num.bbox.x1) / 2;
        const xClose = Math.abs(numCenter - lblCenter) < imgWidth * 0.16;
        const yAbove =
          num.bbox.y1 <= lbl.bbox.y0 + 15 &&
          lbl.bbox.y0 - num.bbox.y1 < imgHeight * 0.08;
        return xClose && yAbove;
      })
      .sort((a, b) => b.bbox.y1 - a.bbox.y1)[0];

    if (candidate) {
      const val = parseIntegerToken(candidate.text);
      if (val !== undefined) {
        const tag = lbl.text.trim().toLowerCase();
        if (tag === "min" || tag === "mins" || tag === "minutes") {
          base.totalMinutes = val;
        } else if (tag === "artists") {
          base.artistsPlayed = val;
        } else if (tag === "tracks" || tag === "streams") {
          base.totalStreams = val;
        }
      }
    }
  }

  // 2) Spatial 3-column Tunesimo layout extraction ("top artists" & "on repeat")
  const repeatLine = lines.find(
    (l) => /\brepeat\b/i.test(l.text) || /on\s*repeat/i.test(l.text)
  );
  const metricLine = lines.find((l) =>
    /\b(min\s*played|artists\s*played|tracks\s*played)\b/i.test(l.text)
  );
  const topArtistsHeader = lines.find((l) => /top\s*artists?/i.test(l.text));

  if (repeatLine) {
    const artistUpperY = topArtistsHeader
      ? topArtistsHeader.bbox.y1 + imgHeight * 0.04
      : imgHeight * 0.25;
    const artistLowerY = repeatLine.bbox.y0 - 5;

    const artistRows = lines
      .filter(
        (l) =>
          l.bbox.y0 >= artistUpperY &&
          l.bbox.y1 <= artistLowerY &&
          !isNoiseText(l.text) &&
          !/^\d\s*\d?\s*\d?$/.test(l.text.trim())
      )
      .sort((a, b) => b.bbox.y0 - a.bbox.y0);

    for (const row of artistRows) {
      const [c1, c2, c3] = splitThreeColumns(row.words || [], imgWidth, (w) =>
        /^[123]$/.test(w.text.trim())
      );
      if (c1 && !isNoiseText(c1) && /[a-zA-Z]{2,}/.test(c1)) {
        base.topArtist = c1;
        const list = [c1, c2, c3].filter((s) => s && /[a-zA-Z]{2,}/.test(s));
        if (list.length > 0) base.topArtists = list;
        break;
      }
    }

    // Extract Top Tracks + Artists + Play Counts below "on repeat"
    const trackUpperY = repeatLine.bbox.y1;
    const trackLowerY = metricLine
      ? metricLine.bbox.y0 - imgHeight * 0.06
      : imgHeight * 0.78;

    const sectionLines = lines
      .filter((l) => l.bbox.y0 > trackUpperY && l.bbox.y1 < trackLowerY)
      .sort((a, b) => a.bbox.y0 - b.bbox.y0);

    const timesLine = sectionLines.find((l) => /\btimes\b/i.test(l.text));
    const playCounts: [number?, number?, number?] = [undefined, undefined, undefined];
    if (timesLine) {
      const [p1, p2, p3] = splitThreeColumns(timesLine.words || [], imgWidth);
      playCounts[0] = parseIntegerToken(p1);
      playCounts[1] = parseIntegerToken(p2);
      playCounts[2] = parseIntegerToken(p3);
    }

    const contentRows = sectionLines.filter((l) => !/\btimes\b/i.test(l.text));
    const colsPerRow: [string, string, string][] = [];
    for (const row of contentRows) {
      const cols = splitThreeColumns(row.words || [], imgWidth);
      if (cols.some((c) => c && /[a-zA-Z]{2,}/.test(c))) {
        colsPerRow.push(cols);
      }
    }

    // Last 2 rows above metrics are Track Titles row and Track Artists row
    const relevant = colsPerRow.length > 2 ? colsPerRow.slice(-2) : colsPerRow;
    const titlesRow = relevant[0] || ["", "", ""];
    const artistsRow = relevant[1] || ["", "", ""];

    const extractedTracks: ExtractedTrackOcr[] = [];
    for (let idx = 0; idx < 3; idx++) {
      const rawTitle = titlesRow[idx]?.trim();
      const rawArtist = (artistsRow[idx] || base.topArtists?.[idx] || "").trim();
      if (rawTitle && /[a-zA-Z]{2,}/.test(rawTitle)) {
        extractedTracks.push({
          rawTitle,
          rawArtist,
          playCount: playCounts[idx],
        });
      }
    }

    if (extractedTracks.length > 0) {
      base.topTracks = extractedTracks;
      base.topTrack = extractedTracks[0].rawTitle;
      if (!base.topArtist && extractedTracks[0].rawArtist) {
        base.topArtist = extractedTracks[0].rawArtist.replace(/,\s*.*$/, "").trim();
      }
    }
  }

  base.totalMinutes = sanitizeOcrMinutes(base.totalMinutes, base.totalStreams);

  return base;
}

async function preprocessImageForOcr(
  file: File
): Promise<{ source: HTMLCanvasElement | File; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width < 1200 ? 1.5 : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    bitmap.close();
    return { source: file, width: bitmap.width, height: bitmap.height };
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  let lumSum = 0;
  const step = 16;
  let samples = 0;
  for (let i = 0; i < data.length; i += 4 * step) {
    lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    samples++;
  }
  const avgLum = samples > 0 ? lumSum / samples : 100;

  if (avgLum < 165) {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isSpotifyGreen = g >= 165 && r < 110 && b < 130;

      if (lum >= 195 || isSpotifyGreen) {
        data[i] = 15;
        data[i + 1] = 15;
        data[i + 2] = 15;
      } else if (lum >= 165) {
        const v = Math.round(((195 - lum) / 30) * 200);
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
      } else {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      }
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return { source: canvas, width, height };
}

export async function runClientTesseractOcr(
  file: File,
  onProgress?: (pct: number) => void
): Promise<ExtractedRecapFields> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });

  try {
    const { source, width, height } = await preprocessImageForOcr(file);
    const res = await worker.recognize(source, {}, { blocks: true });
    const text = res.data.text || "";

    const lines: OcrLine[] = [];
    for (const block of res.data.blocks || []) {
      for (const para of block.paragraphs || []) {
        for (const line of para.lines || []) {
          lines.push({
            text: line.text.trim(),
            bbox: line.bbox,
            words: (line.words || []).map((w) => ({
              text: w.text,
              bbox: w.bbox,
            })),
          });
        }
      }
    }

    return parseRecapOcrBlocks(text, lines, width, height);
  } finally {
    await worker.terminate();
  }
}
