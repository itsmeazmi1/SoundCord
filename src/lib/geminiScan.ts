import {
  inferGenresFromCatalog,
  mergeUniqueGenres,
  resolveScannedTracks,
  type ScannedRecapResult,
  type ScannedTrackInput,
} from "./catalogLookup";

interface GeminiScanPayload {
  platform?: string;
  timeframe?: string;
  dateLabel?: string;
  monthYear?: string;
  topArtists?: Array<{ rank?: number; name?: string } | string>;
  topTracks?: Array<{
    rawTitle?: string;
    title?: string;
    rawArtist?: string;
    artist?: string;
    playCount?: number;
    plays?: number;
    truncated?: boolean;
  }>;
  topGenre?: string;
  genres?: string[];
  minutesPlayed?: number;
  artistsPlayed?: number;
  tracksPlayed?: number;
}

const MONTHS_MAP: Record<string, string> = {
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

function inferMonthYear(dateLabel: string): string | undefined {
  const m = dateLabel.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b.*?\b(20\d{2})\b/i
  );
  if (!m) return undefined;
  const mm = MONTHS_MAP[m[1].toLowerCase()];
  return mm ? `${m[2]}-${mm}` : undefined;
}

export function isAllowedRescanImageUrl(rawUrl: string): boolean {
  try {
    if (rawUrl.startsWith("/api/uploads/")) return true;
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    return parsed.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export async function normalizeAndResolveScan(raw: {
  platform?: string;
  timeframe?: string;
  dateLabel?: string;
  monthYear?: string;
  topArtists?: Array<{ rank?: number; name?: string } | string>;
  topTracks?: ScannedTrackInput[];
  topGenre?: string;
  genres?: string[];
  minutesPlayed?: number;
  artistsPlayed?: number;
  tracksPlayed?: number;
}): Promise<ScannedRecapResult> {
  const platform = /tunes[il1]mo/i.test(raw.platform || "")
    ? "tunesimo"
    : /spotify_listening_stats|spotify/i.test(raw.platform || "")
      ? "spotify_listening_stats"
      : "stats.fm";
  const rawTf = raw.timeframe || "";
  const timeframe = /month/i.test(rawTf)
    ? "monthly"
    : /week/i.test(rawTf)
      ? "weekly"
      : undefined;

  const topArtists = (raw.topArtists ?? [])
    .map((item, idx) => {
      if (typeof item === "string") {
        return { rank: idx + 1, name: item.trim() };
      }
      return {
        rank: typeof item.rank === "number" ? item.rank : idx + 1,
        name: (item.name || "").trim(),
      };
    })
    .filter((a) => a.name.length > 0)
    .slice(0, 5);

  const trackInputs: ScannedTrackInput[] = (raw.topTracks ?? [])
    .filter((t) => t.rawTitle?.trim())
    .slice(0, 5)
    .map((t) => ({
      rawTitle: t.rawTitle.trim(),
      rawArtist:
        platform === "spotify_listening_stats"
          ? (t.rawArtist || "").trim()
          : (t.rawArtist || topArtists[0]?.name || "").trim(),
      playCount:
        typeof t.playCount === "number" && t.playCount > 0
          ? Math.round(t.playCount)
          : undefined,
      truncated: t.truncated,
    }));

  const resolvedTracks = await resolveScannedTracks(
    trackInputs,
    platform === "spotify_listening_stats"
      ? topArtists.map((a) => a.name)
      : undefined
  );
  const initialGenres = mergeUniqueGenres(
    [raw.topGenre, ...(raw.genres ?? [])],
    5
  );
  const catalogGenres =
    initialGenres.length < 3
      ? await inferGenresFromCatalog(topArtists, resolvedTracks)
      : [];
  const mergedGenres = mergeUniqueGenres(
    [raw.topGenre, ...(raw.genres ?? []), ...catalogGenres],
    5
  );

  const rawDateLabel = raw.dateLabel?.trim() || "";
  const formattedDateLabel = rawDateLabel.replace(/^[a-z]/, (c) => c.toUpperCase());

  return {
    platform,
    timeframe,
    dateLabel: formattedDateLabel,
    monthYear:
      raw.monthYear && /^\d{4}-\d{2}$/.test(raw.monthYear)
        ? raw.monthYear
        : inferMonthYear(formattedDateLabel),
    topArtists,
    topTracks: resolvedTracks,
    topGenre: mergedGenres[0],
    genres: mergedGenres,
    minutesPlayed:
      typeof raw.minutesPlayed === "number" && raw.minutesPlayed > 0
        ? Math.round(raw.minutesPlayed)
        : undefined,
    artistsPlayed:
      typeof raw.artistsPlayed === "number" && raw.artistsPlayed > 0
        ? Math.round(raw.artistsPlayed)
        : undefined,
    tracksPlayed:
      typeof raw.tracksPlayed === "number" && raw.tracksPlayed > 0
        ? Math.round(raw.tracksPlayed)
        : undefined,
  };
}

export async function runGeminiRecapScan(
  base64Data: string,
  mimeType: string,
  apiKey: string
): Promise<ScannedRecapResult | null> {
  const prompt = `You are analyzing a music listening recap screenshot from Tunesimo, stats.fm, or Spotify Listening Stats (weekly card).
Read BOTH the text overlays AND any album cover / artist artwork carefully (use cover art visuals when titles or artist names are truncated with "...").

Return ONLY valid JSON matching this schema (omit or set null for fields not visible — Spotify Listening Stats weekly cards usually have no play counts, so set playCount/tracksPlayed to null when absent, EXCEPT topGenre and genres which should be inferred from the detected artists/tracks if not printed on the card):
{
  "platform": "tunesimo" | "stats.fm" | "spotify_listening_stats",
  "timeframe": "weekly" | "monthly" | null (ONLY set if explicitly written as weekly/7 days/Spotify Listening Stats week or monthly/4 weeks/30 days; return null if only a month name like "november 2026" is shown),
  "dateLabel": "exact date or month label visible on card, e.g. November 2026 or Dec 7 - Dec 13, 2026",
  "monthYear": "YYYY-MM",
  "topArtists": [{ "rank": 1, "name": "Artist Name" }, ... (up to 5 ranked artists)],
  "topTracks": [
    {
      "rawTitle": "exact visible title text (preserve '...' if truncated, or full title if readable on cover art)",
      "rawArtist": "exact visible artist text shown next to this song — IMPORTANT: on Spotify Listening Stats cards where Top songs have no artist text beside each song, return \"\" (empty string) unless unmistakably pictured next to that specific song; never copy Top Artists #1 onto every song",
      "playCount": integer or null,
      "truncated": true if the title or artist ends in '...' or is cut off
    }
  ],
  "topGenre": "primary music genre visible on the card, or inferred from the detected top artists & tracks (e.g. K-Pop, Hip-Hop/Rap, R&B/Soul, Indie Pop, Electronic)",
  "genres": ["2 to 4 concise music genres representing the detected top artists and tracks"],
  "minutesPlayed": integer or null,
  "artistsPlayed": integer or null,
  "tracksPlayed": integer or null
}`;

  const models = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-lite-latest",
  ];

  for (let attempt = 0; attempt < models.length; attempt++) {
    const model = models[attempt];
    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType, data: base64Data } },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.1,
            },
          }),
        }
      );

      if (!geminiRes.ok) {
        console.warn(`[scan-recap] ${model} non-OK:`, geminiRes.status);
        if (attempt < models.length - 1) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        return null;
      }

      const payload = (await geminiRes.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        console.warn(`[scan-recap] ${model} empty text payload`);
        if (attempt < models.length - 1) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        return null;
      }

      const jsonText = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const parsed = JSON.parse(jsonText) as GeminiScanPayload;

      return await normalizeAndResolveScan({
        platform: parsed.platform,
        timeframe: parsed.timeframe,
        dateLabel: parsed.dateLabel,
        monthYear: parsed.monthYear,
        topArtists: parsed.topArtists,
        topTracks: (parsed.topTracks ?? [])
          .map((t) => ({
            rawTitle: (t.rawTitle || t.title || "").trim(),
            rawArtist: (t.rawArtist || t.artist || "").trim(),
            playCount: t.playCount ?? t.plays,
            truncated: t.truncated,
          }))
          .filter((t) => Boolean(t.rawTitle)),
        topGenre: parsed.topGenre,
        genres: parsed.genres,
        minutesPlayed: parsed.minutesPlayed,
        artistsPlayed: parsed.artistsPlayed,
        tracksPlayed: parsed.tracksPlayed,
      });
    } catch (err) {
      console.warn("[scan-recap] Gemini error on attempt", attempt + 1, err);
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      return null;
    }
  }

  return null;
}

export async function scanRecapFromImageUrl(
  imageUrl: string,
  apiKey: string,
  origin?: string
): Promise<ScannedRecapResult | null> {
  if (!isAllowedRescanImageUrl(imageUrl)) return null;
  let targetUrl = imageUrl;
  if (imageUrl.startsWith("/api/uploads/")) {
    if (!origin) return null;
    targetUrl = new URL(imageUrl, origin).toString();
  }
  const imgRes = await fetch(targetUrl, { signal: AbortSignal.timeout(10000) });
  if (!imgRes.ok) return null;

  const contentTypeHeader = imgRes.headers.get("content-type") || "image/jpeg";
  const mimeType = contentTypeHeader.includes("png")
    ? "image/png"
    : contentTypeHeader.includes("webp")
      ? "image/webp"
      : "image/jpeg";
  const buf = Buffer.from(await imgRes.arrayBuffer());
  return runGeminiRecapScan(buf.toString("base64"), mimeType, apiKey);
}
