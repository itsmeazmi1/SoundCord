import type { Platform, Timeframe } from "./types";

export interface CatalogMatch {
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  genre?: string;
  source: "itunes" | "musicbrainz";
  score: number;
}

export interface ScannedTrackInput {
  rawTitle: string;
  rawArtist: string;
  playCount?: number;
  truncated?: boolean;
}

export interface ScannedTrackResult {
  rawTitle: string;
  rawArtist: string;
  playCount?: number;
  resolvedTitle: string;
  resolvedArtist: string;
  artworkUrl?: string;
  wasTruncated: boolean;
  matches: CatalogMatch[];
}

export interface ScannedRecapResult {
  platform: Platform;
  timeframe?: Timeframe;
  dateLabel: string;
  monthYear?: string;
  topArtists: { rank: number; name: string }[];
  topTracks: ScannedTrackResult[];
  topGenre?: string;
  genres?: string[];
  minutesPlayed?: number;
  artistsPlayed?: number;
  tracksPlayed?: number;
}

export function isTruncatedText(value: string): boolean {
  const trimmed = value.trim();
  return /(\.{2,}|…)$/.test(trimmed);
}

export function stripEllipsis(value: string): string {
  return value.replace(/(\.{2,}|…)+$/g, "").trim();
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface ItunesResultItem {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  primaryGenreName?: string;
}

interface MusicBrainzRecordingItem {
  title?: string;
  "artist-credit"?: Array<{ name?: string }>;
  releases?: Array<{ title?: string }>;
}

async function queryItunesCatalog(
  term: string,
  attribute?: "artistTerm"
): Promise<CatalogMatch[]> {
  try {
    const attrParam = attribute ? `&attribute=${attribute}` : "";
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      term
    )}&entity=song${attrParam}&limit=8`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: ItunesResultItem[] };
    return (data.results ?? [])
      .filter((r) => r.trackName && r.artistName)
      .map((r) => ({
        title: r.trackName!.trim(),
        artist: r.artistName!.trim(),
        album: r.collectionName?.trim(),
        artworkUrl: r.artworkUrl100,
        genre: r.primaryGenreName,
        source: "itunes" as const,
        score: 0,
      }));
  } catch {
    return [];
  }
}

async function queryMusicBrainzCatalog(
  titlePrefix: string,
  primaryArtist: string
): Promise<CatalogMatch[]> {
  try {
    const parts: string[] = [];
    if (titlePrefix) parts.push(`recording:${titlePrefix}*`);
    if (primaryArtist) parts.push(`artist:${primaryArtist}`);
    const query = parts.join(" AND ") || titlePrefix || primaryArtist;
    if (!query) return [];

    const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(
      query
    )}&fmt=json&limit=8`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "RecapPiumArchive/1.0 (https://recappium.vercel.app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      recordings?: MusicBrainzRecordingItem[];
    };

    return (data.recordings ?? [])
      .filter((rec) => rec.title && rec["artist-credit"]?.length)
      .map((rec) => {
        const artistNames = (rec["artist-credit"] ?? [])
          .map((ac) => ac.name)
          .filter(Boolean)
          .join(", ");
        return {
          title: rec.title!.trim(),
          artist: artistNames || primaryArtist,
          album: rec.releases?.[0]?.title?.trim(),
          source: "musicbrainz" as const,
          score: 0,
        };
      });
  } catch {
    return [];
  }
}

function scoreMatch(
  candidate: CatalogMatch,
  titlePrefix: string,
  artistParts: string[]
): number {
  const normCandTitle = normalizeForMatch(candidate.title);
  const normCandArtist = normalizeForMatch(candidate.artist);
  const normPrefix = normalizeForMatch(titlePrefix);
  const primaryArtist = normalizeForMatch(artistParts[0] || "");

  let score = candidate.source === "itunes" ? 5 : 0;

  if (normPrefix) {
    if (normCandTitle === normPrefix) score += 75;
    else if (normCandTitle.startsWith(normPrefix)) score += 60;
    else if (normCandTitle.includes(normPrefix)) score += 30;
    else {
      // Partial word overlap (helps if OCR dropped a letter like "Flowe A...")
      const prefixWords = normPrefix.split(" ").filter((w) => w.length >= 2);
      const matchedWords = prefixWords.filter((w) => normCandTitle.includes(w));
      score += matchedWords.length * 14;
    }
  }

  if (primaryArtist) {
    if (normCandArtist === primaryArtist) score += 45;
    else if (normCandArtist.includes(primaryArtist)) score += 35;
    else if (primaryArtist.includes(normCandArtist)) score += 20;
  }

  for (let i = 1; i < artistParts.length; i++) {
    const extra = normalizeForMatch(artistParts[i]);
    if (extra && (normCandArtist.includes(extra) || normCandTitle.includes(extra))) {
      score += 15;
    }
  }

  return score;
}

export async function resolveTrackViaCatalog(
  input: ScannedTrackInput
): Promise<ScannedTrackResult> {
  const rawTitle = input.rawTitle.trim();
  const rawArtist = input.rawArtist.trim();
  const wasTruncated = Boolean(
    input.truncated || isTruncatedText(rawTitle) || isTruncatedText(rawArtist)
  );

  const cleanTitle = stripEllipsis(rawTitle);
  const cleanArtistRaw = stripEllipsis(rawArtist);
  const artistParts = cleanArtistRaw
    .split(",")
    .map((s) => stripEllipsis(s))
    .filter(Boolean);
  const primaryArtist = artistParts[0] || "";

  if (!wasTruncated || (!cleanTitle && !primaryArtist)) {
    const artworkUrl =
      cleanTitle && primaryArtist
        ? await lookupTrackArtworkUrl(cleanTitle, primaryArtist)
        : undefined;
    return {
      rawTitle,
      rawArtist,
      playCount: input.playCount,
      resolvedTitle: cleanTitle || rawTitle,
      resolvedArtist: cleanArtistRaw || rawArtist,
      artworkUrl,
      wasTruncated,
      matches: [],
    };
  }

  const searchTerm = [cleanTitle, primaryArtist].filter(Boolean).join(" ");
  const [itunesCandidates, mbCandidates] = await Promise.all([
    queryItunesCatalog(searchTerm),
    queryMusicBrainzCatalog(cleanTitle, primaryArtist),
  ]);

  const combined = [...itunesCandidates, ...mbCandidates].map((c) => ({
    ...c,
    score: scoreMatch(c, cleanTitle, artistParts),
  }));

  // Deduplicate by normalized title + artist, keeping highest-scored entry
  const deduped = new Map<string, CatalogMatch>();
  for (const cand of combined.sort((a, b) => b.score - a.score)) {
    const key = `${normalizeForMatch(cand.title)}::${normalizeForMatch(cand.artist)}`;
    if (!deduped.has(key)) {
      deduped.set(key, cand);
    }
  }

  const normCleanTitle = normalizeForMatch(cleanTitle);
  const minScore = normCleanTitle.length >= 4 ? 65 : 40;

  const top3 = Array.from(deduped.values())
    .filter((c) => c.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const best = top3[0];
  return {
    rawTitle,
    rawArtist,
    playCount: input.playCount,
    resolvedTitle: best ? best.title : rawTitle,
    resolvedArtist: best ? best.artist : cleanArtistRaw,
    artworkUrl: upscaleItunesArtwork(best?.artworkUrl),
    wasTruncated,
    matches: top3,
  };
}

const trackArtworkCache = new Map<string, string | null>();

function upscaleItunesArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, "/300x300bb.");
}

function stripParentheticalCredits(value: string): string {
  return value.replace(/\s*\((?:feat\.?|ft\.?|with).*?\)/gi, "").trim();
}

interface DeezerTrackItem {
  title?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_medium?: string; cover_big?: string };
}

async function queryDeezerCatalog(term: string): Promise<CatalogMatch[]> {
  try {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(
      term
    )}&limit=6`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: DeezerTrackItem[] };
    return (data.data ?? [])
      .filter((r) => r.title && r.artist?.name)
      .map((r) => ({
        title: r.title!.trim(),
        artist: r.artist!.name!.trim(),
        album: r.album?.title?.trim(),
        artworkUrl: r.album?.cover_big || r.album?.cover_medium,
        source: "itunes" as const,
        score: 0,
      }));
  } catch {
    return [];
  }
}

function pickBestArtworkMatch(
  candidates: CatalogMatch[],
  cleanTitle: string,
  primaryArtist: string
): string | undefined {
  const scored = candidates
    .filter((c) => Boolean(c.artworkUrl))
    .map((c) => ({
      ...c,
      score: scoreMatch(c, cleanTitle, [primaryArtist].filter(Boolean)),
    }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  return best && best.score >= 55 ? best.artworkUrl : undefined;
}

export async function lookupTrackArtworkUrl(
  title: string,
  artist: string
): Promise<string | undefined> {
  const cleanTitle = stripParentheticalCredits(stripEllipsis(title));
  const primaryArtist = (artist.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s*/i)[0] || artist).trim();
  if (!cleanTitle) return undefined;

  const cacheKey = `${normalizeForMatch(cleanTitle)}::${normalizeForMatch(primaryArtist)}`;
  if (trackArtworkCache.has(cacheKey)) {
    return trackArtworkCache.get(cacheKey) || undefined;
  }

  const term = [cleanTitle, primaryArtist].filter(Boolean).join(" ");
  const itunesCandidates = await queryItunesCatalog(term);
  let resolvedUrl = upscaleItunesArtwork(
    pickBestArtworkMatch(itunesCandidates, cleanTitle, primaryArtist)
  );

  if (!resolvedUrl) {
    const deezerCandidates = await queryDeezerCatalog(term);
    resolvedUrl = pickBestArtworkMatch(
      deezerCandidates,
      cleanTitle,
      primaryArtist
    );
  }

  if (trackArtworkCache.size > 500) {
    trackArtworkCache.clear();
  }
  trackArtworkCache.set(cacheKey, resolvedUrl ?? null);
  return resolvedUrl;
}

export async function enrichTrackChartArtwork<
  T extends { title: string; artist: string; artworkUrl?: string },
>(tracks: T[]): Promise<T[]> {
  return Promise.all(
    tracks.map(async (track) => {
      if (track.artworkUrl) return track;
      const artworkUrl = await lookupTrackArtworkUrl(track.title, track.artist);
      return artworkUrl ? { ...track, artworkUrl } : track;
    })
  );
}

export async function resolveScannedTracks(
  inputs: ScannedTrackInput[]
): Promise<ScannedTrackResult[]> {
  return Promise.all(inputs.map((t) => resolveTrackViaCatalog(t)));
}

function isUsableGenre(genre?: string): genre is string {
  if (!genre) return false;
  const trimmed = genre.trim();
  return trimmed.length > 0 && trimmed.toLowerCase() !== "music";
}

function pickMatchingItunesGenre(
  candidates: CatalogMatch[],
  expectedArtist?: string
): string | undefined {
  const normExpected = normalizeForMatch(expectedArtist || "");
  if (normExpected) {
    const exactOrPartial = candidates.find((c) => {
      if (!isUsableGenre(c.genre)) return false;
      const normCand = normalizeForMatch(c.artist);
      return (
        normCand === normExpected ||
        normCand.includes(normExpected) ||
        normExpected.includes(normCand)
      );
    });
    return exactOrPartial?.genre?.trim();
  }
  const firstUsable = candidates.find((c) => isUsableGenre(c.genre));
  return firstUsable?.genre?.trim();
}

export function mergeUniqueGenres(
  candidates: Array<string | undefined | null>,
  limit = 5
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of candidates) {
    const clean = item?.trim();
    if (!isUsableGenre(clean)) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/**
 * Queries iTunes Search API for track/artist `primaryGenreName` tags so cards
 * without printed genre labels (or non-truncated titles) still populate genres.
 */
export async function inferGenresFromCatalog(
  topArtists: { rank: number; name: string }[],
  resolvedTracks: ScannedTrackResult[]
): Promise<string[]> {
  const existing = resolvedTracks.map((t) => t.matches[0]?.genre);
  const queries: Array<{
    term: string;
    expectedArtist?: string;
    attribute?: "artistTerm";
  }> = [];
  const seenTerms = new Set<string>();

  for (const track of resolvedTracks.slice(0, 2)) {
    if (isUsableGenre(track.matches[0]?.genre)) continue;
    const artist = track.resolvedArtist || topArtists[0]?.name || "";
    const term = [track.resolvedTitle, artist].filter(Boolean).join(" ").trim();
    const key = `song:${term.toLowerCase()}`;
    if (term && !seenTerms.has(key)) {
      seenTerms.add(key);
      queries.push({ term, expectedArtist: artist });
    }
  }

  for (const artistItem of topArtists.slice(0, 3)) {
    const term = artistItem.name.trim();
    const key = `artist:${term.toLowerCase()}`;
    if (term && !seenTerms.has(key)) {
      seenTerms.add(key);
      queries.push({ term, expectedArtist: term, attribute: "artistTerm" });
    }
  }

  const fetchedGenres = await Promise.all(
    queries.slice(0, 4).map(async (q) => {
      const results = await queryItunesCatalog(q.term, q.attribute);
      return pickMatchingItunesGenre(results, q.expectedArtist);
    })
  );

  return mergeUniqueGenres([...existing, ...fetchedGenres], 5);
}
