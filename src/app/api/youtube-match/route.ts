import { NextRequest, NextResponse } from "next/server";
import ytSearch, { type YtSearchVideoItem } from "yt-search";
import { prisma } from "@/lib/prisma";
import { extractYoutubeVideoId } from "@/lib/youtube";

interface MatchResult {
  youtubeId: string;
  durationSec: number;
  videoTitle: string;
  source: "youtube-data-api" | "yt-search" | "custom";
}

interface MemoryCacheEntry {
  result: MatchResult;
  expiresAt: number;
}

const MEMORY_CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const globalCache = globalThis as unknown as {
  __ytMatchMemCache?: Map<string, MemoryCacheEntry>;
};

function getMemCache(): Map<string, MemoryCacheEntry> {
  if (!globalCache.__ytMatchMemCache) {
    globalCache.__ytMatchMemCache = new Map();
  }
  return globalCache.__ytMatchMemCache;
}

function normalizeCacheKey(title: string, artist: string): string {
  const cleanTitle = title.trim().toLowerCase().replace(/\s+/g, " ");
  const cleanArtist = artist.trim().toLowerCase().replace(/\s+/g, " ");
  return `${cleanTitle}::${cleanArtist}`;
}

function parseIsoDurationSec(iso: string | undefined): number {
  if (!iso) return 240;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 240;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  const total = hours * 3600 + mins * 60 + secs;
  return total >= 30 && total <= 3600 ? total : 240;
}

async function readDbCache(cacheKey: string): Promise<MatchResult | null> {
  try {
    const cached = await prisma.youtubeMatchCache.findUnique({
      where: { cacheKey },
    });
    if (!cached || !cached.youtubeId) return null;
    return {
      youtubeId: cached.youtubeId,
      durationSec: cached.durationSec > 0 ? cached.durationSec : 240,
      videoTitle: cached.videoTitle || "",
      source:
        cached.source === "youtube-data-api" ? "youtube-data-api" : "yt-search",
    };
  } catch {
    return null;
  }
}

async function writeDbCache(cacheKey: string, match: MatchResult) {
  try {
    await prisma.youtubeMatchCache.upsert({
      where: { cacheKey },
      create: {
        cacheKey,
        youtubeId: match.youtubeId,
        durationSec: match.durationSec,
        videoTitle: match.videoTitle.slice(0, 200),
        source: match.source,
      },
      update: {
        youtubeId: match.youtubeId,
        durationSec: match.durationSec,
        videoTitle: match.videoTitle.slice(0, 200),
        source: match.source,
      },
    });
  } catch {
    // Ignore DB cache errors (e.g. local schema without cache table)
  }
}

async function lookupViaYoutubeDataApi(
  query: string,
  apiKey: string
): Promise<MatchResult | null> {
  try {
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=3&q=${encodeURIComponent(
      query
    )}&key=${encodeURIComponent(apiKey)}`;

    const searchRes = await fetch(searchUrl, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 86400 },
    });
    if (!searchRes.ok) return null;

    const searchData = (await searchRes.json()) as {
      items?: {
        id?: { videoId?: string };
        snippet?: { title?: string };
      }[];
    };

    const topItem = searchData.items?.find((item) => item.id?.videoId);
    const videoId = topItem?.id?.videoId;
    if (!videoId) return null;

    let durationSec = 240;
    try {
      const detailUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(
        videoId
      )}&key=${encodeURIComponent(apiKey)}`;
      const detailRes = await fetch(detailUrl, {
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 86400 },
      });
      if (detailRes.ok) {
        const detailData = (await detailRes.json()) as {
          items?: { contentDetails?: { duration?: string } }[];
        };
        durationSec = parseIsoDurationSec(
          detailData.items?.[0]?.contentDetails?.duration
        );
      }
    } catch {
      // Fallback to default duration
    }

    return {
      youtubeId: videoId,
      durationSec,
      videoTitle: topItem?.snippet?.title || "",
      source: "youtube-data-api",
    };
  } catch {
    return null;
  }
}

function scoreYtSearchCandidate(
  video: YtSearchVideoItem,
  title: string,
  artist: string
): number {
  const lowerTitle = (video.title || "").toLowerCase();
  const lowerChannel = (video.author?.name || "").toLowerCase();
  const secs = video.seconds || 0;
  let score = 0;

  if (secs >= 60 && secs <= 540) score += 25;
  else if (secs >= 30 && secs <= 900) score += 10;
  else score -= 30;

  if (lowerTitle.includes("official audio")) score += 30;
  else if (lowerTitle.includes("audio")) score += 18;
  if (lowerTitle.includes("lyric")) score += 10;
  if (lowerChannel.includes("topic")) score += 16;

  const cleanArtist = artist.trim().toLowerCase();
  const cleanTitle = title.trim().toLowerCase();
  if (cleanTitle && lowerTitle.includes(cleanTitle)) score += 20;
  if (
    cleanArtist &&
    (lowerTitle.includes(cleanArtist) || lowerChannel.includes(cleanArtist))
  ) {
    score += 15;
  }

  if (
    lowerTitle.includes("1 hour") ||
    lowerTitle.includes("slowed") ||
    lowerTitle.includes("nightcore") ||
    lowerTitle.includes("reaction") ||
    lowerTitle.includes("cover")
  ) {
    score -= 20;
  }

  return score;
}

async function lookupViaYtSearch(
  title: string,
  artist: string
): Promise<MatchResult | null> {
  try {
    const primaryQuery = `${title} ${artist} official audio`.trim();
    let res = await ytSearch(primaryQuery);
    let candidates = (res?.videos ?? []).filter((v) => v.videoId);

    if (candidates.length === 0) {
      res = await ytSearch(`${title} ${artist}`.trim());
      candidates = (res?.videos ?? []).filter((v) => v.videoId);
    }

    if (candidates.length === 0) return null;

    const ranked = [...candidates.slice(0, 6)].sort(
      (a, b) =>
        scoreYtSearchCandidate(b, title, artist) -
        scoreYtSearchCandidate(a, title, artist)
    );
    const best = ranked[0];
    const durationSec =
      best.seconds >= 30 && best.seconds <= 3600 ? best.seconds : 240;

    return {
      youtubeId: best.videoId,
      durationSec,
      videoTitle: best.title || "",
      source: "yt-search",
    };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const customInput =
    req.nextUrl.searchParams.get("videoId")?.trim() ||
    req.nextUrl.searchParams.get("url")?.trim() ||
    "";

  // Direct metadata lookup for a custom YouTube link / ID
  if (customInput) {
    const videoId = extractYoutubeVideoId(customInput);
    if (!videoId) {
      return NextResponse.json(
        { error: "Invalid YouTube link or video ID." },
        { status: 400 }
      );
    }

    let durationSec = 240;
    let videoTitle = "";
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();

    if (apiKey) {
      try {
        const detailRes = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${encodeURIComponent(
            videoId
          )}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(4000) }
        );
        if (detailRes.ok) {
          const data = (await detailRes.json()) as {
            items?: {
              contentDetails?: { duration?: string };
              snippet?: { title?: string };
            }[];
          };
          const item = data.items?.[0];
          if (item) {
            durationSec = parseIsoDurationSec(item.contentDetails?.duration);
            videoTitle = item.snippet?.title || "";
          }
        }
      } catch {
        // Fallback to yt-search below
      }
    }

    if (!videoTitle) {
      try {
        const meta = await ytSearch({ videoId });
        if (meta) {
          const secs = meta.duration?.seconds || meta.seconds || 0;
          if (secs >= 30 && secs <= 3600) durationSec = secs;
          videoTitle = meta.title || "";
        }
      } catch {
        // Keep defaults
      }
    }

    return NextResponse.json(
      {
        youtubeId: videoId,
        durationSec,
        videoTitle,
        cached: false,
        source: "custom",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  }

  const title = req.nextUrl.searchParams.get("title")?.trim() || "";
  const artist = req.nextUrl.searchParams.get("artist")?.trim() || "";

  if (!title) {
    return NextResponse.json(
      { error: "Missing title parameter." },
      { status: 400 }
    );
  }

  const cacheKey = normalizeCacheKey(title, artist);
  const memCache = getMemCache();
  const memHit = memCache.get(cacheKey);
  if (memHit && memHit.expiresAt > Date.now()) {
    return NextResponse.json(
      { ...memHit.result, cached: true },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  }

  const dbHit = await readDbCache(cacheKey);
  if (dbHit) {
    memCache.set(cacheKey, {
      result: dbHit,
      expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
    });
    return NextResponse.json(
      { ...dbHit, cached: true },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  }

  const query = `${title} ${artist} official audio`.trim();
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();

  let matched: MatchResult | null = null;
  if (apiKey) {
    matched = await lookupViaYoutubeDataApi(query, apiKey);
  }
  if (!matched) {
    matched = await lookupViaYtSearch(title, artist);
  }

  if (!matched) {
    return NextResponse.json(
      {
        youtubeId: null,
        durationSec: 240,
        videoTitle: "",
        cached: false,
        source: null,
      },
      { status: 200 }
    );
  }

  memCache.set(cacheKey, {
    result: matched,
    expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
  });
  await writeDbCache(cacheKey, matched);

  return NextResponse.json(
    { ...matched, cached: false },
    {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
