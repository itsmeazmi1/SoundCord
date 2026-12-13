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

function stripTruncatedFeatureAndParens(value: string): string {
  return stripEllipsis(value)
    .replace(/\s*[\(\[](?:feat\.?|ft\.?|with)\b[^\)\]]*[\)\]]/gi, "")
    .replace(/\s*[\(\[][^\)\]]*$/g, "")
    .replace(/\s+(?:feat(?:ur(?:ing)?)?|ft\.?|with)\b.*$/gi, "")
    .replace(/[,&\s-]+$/g, "")
    .trim();
}

function cleanArtistForLookup(value: string): string {
  return stripEllipsis(value).replace(/[,&\s]+$/g, "").trim();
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

export async function matchTrackAgainstCandidateArtists(
  title: string,
  candidateArtists: string[]
): Promise<{ title: string; artist: string; artworkUrl?: string } | null> {
  const cleanTitle = stripEllipsis(title);
  const normTargetTitle = normalizeForMatch(
    stripTruncatedFeatureAndParens(cleanTitle) || cleanTitle
  );
  if (!normTargetTitle || candidateArtists.length === 0) return null;

  const uniqueArtists = Array.from(
    new Set(candidateArtists.map((a) => a.trim()).filter(Boolean))
  ).slice(0, 5);

  const perArtistMatches = await Promise.all(
    uniqueArtists.map(async (candidateArtist) => {
      const normCandidateArtist = normalizeForMatch(candidateArtist);
      if (!normCandidateArtist) return null;

      const term = `${stripTruncatedFeatureAndParens(cleanTitle) || cleanTitle} ${candidateArtist}`.trim();
      const [itunesHits, deezerHits] = await Promise.all([
        queryItunesCatalog(term),
        queryDeezerCatalog(term),
      ]);

      const allHits = [...itunesHits, ...deezerHits];
      const strictHit = allHits.find((item) => {
        const normItemTitle = normalizeForMatch(item.title);
        const normItemBaseTitle = normalizeForMatch(
          stripTruncatedFeatureAndParens(item.title)
        );
        const titleMatches =
          normItemTitle === normTargetTitle ||
          (normTargetTitle.length >= 3 && normItemBaseTitle === normTargetTitle);

        if (!titleMatches) return false;

        const normItemArtist = normalizeForMatch(item.artist);
        const normPrimaryItemArtist = normalizeForMatch(
          item.artist.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s*/i)[0] || item.artist
        );

        return (
          normItemArtist === normCandidateArtist ||
          normPrimaryItemArtist === normCandidateArtist
        );
      });

      if (!strictHit) return null;

      return {
        candidateArtist,
        title: strictHit.title,
        artist: strictHit.artist,
        artworkUrl: upscaleItunesArtwork(strictHit.artworkUrl),
      };
    })
  );

  const valid = perArtistMatches.filter(
    (m): m is NonNullable<typeof m> => m !== null
  );

  // Only assign an artist automatically when exactly 1 of the card's Top Artists strictly matches
  if (valid.length !== 1) return null;

  return {
    title: valid[0].title,
    artist: valid[0].artist,
    artworkUrl: valid[0].artworkUrl,
  };
}

export async function resolveTrackViaCatalog(
  input: ScannedTrackInput,
  candidateArtists?: string[]
): Promise<ScannedTrackResult> {
  const rawTitle = input.rawTitle.trim();
  const rawArtist = input.rawArtist.trim();
  const wasTruncated = Boolean(
    input.truncated || isTruncatedText(rawTitle) || isTruncatedText(rawArtist)
  );

  const cleanTitle = stripEllipsis(rawTitle);
  const baseTitle = stripTruncatedFeatureAndParens(cleanTitle);
  const cleanArtistRaw = cleanArtistForLookup(rawArtist);
  const artistParts = cleanArtistRaw
    .split(",")
    .map((s) => cleanArtistForLookup(s))
    .filter(Boolean);
  const primaryArtist =
    cleanArtistForLookup(
      cleanArtistRaw.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s*/i)[0] || cleanArtistRaw
    ) || artistParts[0] || "";

  // When no explicit artist is printed on the card (e.g. Spotify Listening Stats),
  // strictly match only against the card's own Top Artists; otherwise leave artist blank.
  if (!primaryArtist) {
    if (cleanTitle && candidateArtists && candidateArtists.length > 0) {
      const matched = await matchTrackAgainstCandidateArtists(
        cleanTitle,
        candidateArtists
      );
      if (matched) {
        return {
          rawTitle,
          rawArtist: "",
          playCount: input.playCount,
          resolvedTitle: matched.title || cleanTitle,
          resolvedArtist: matched.artist,
          artworkUrl: matched.artworkUrl,
          wasTruncated,
          matches: [
            {
              title: matched.title,
              artist: matched.artist,
              artworkUrl: matched.artworkUrl,
              source: "itunes",
              score: 120,
            },
          ],
        };
      }
    }

    return {
      rawTitle,
      rawArtist: "",
      playCount: input.playCount,
      resolvedTitle: cleanTitle || rawTitle,
      resolvedArtist: "",
      artworkUrl: undefined,
      wasTruncated,
      matches: [],
    };
  }

  if (!wasTruncated || (!cleanTitle && !baseTitle && !primaryArtist)) {
    const artworkUrl =
      (baseTitle || cleanTitle) && primaryArtist
        ? await lookupTrackArtworkUrl(baseTitle || cleanTitle, primaryArtist)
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

  const queryTitles = Array.from(
    new Set(
      [
        cleanTitle,
        baseTitle,
        baseTitle && baseTitle.split(/\s+/).length >= 3 && baseTitle === cleanTitle
          ? baseTitle.replace(/\s+\S+$/, "").trim()
          : "",
      ].filter(Boolean)
    )
  ).slice(0, 2);

  const searchTerms = queryTitles.map((qt) =>
    [qt, primaryArtist].filter(Boolean).join(" ")
  );

  const searchPromises = [
    ...searchTerms.map((term) => queryItunesCatalog(term)),
    ...searchTerms.map((term) => queryDeezerCatalog(term)),
    queryMusicBrainzCatalog(baseTitle || cleanTitle, primaryArtist),
  ];

  const candidateBatches = await Promise.all(searchPromises);
  const allCandidates = candidateBatches.flat();

  const combined = allCandidates.map((c) => {
    const s1 = cleanTitle ? scoreMatch(c, cleanTitle, artistParts) : 0;
    const s2 = baseTitle ? scoreMatch(c, baseTitle, artistParts) : 0;
    return {
      ...c,
      score: Math.max(s1, s2),
    };
  });

  // Deduplicate by normalized title + artist, keeping highest-scored entry (prefer entries with artwork)
  const deduped = new Map<string, CatalogMatch>();
  for (const cand of combined.sort(
    (a, b) => b.score - a.score || (b.artworkUrl ? 1 : 0) - (a.artworkUrl ? 1 : 0)
  )) {
    const key = `${normalizeForMatch(cand.title)}::${normalizeForMatch(cand.artist)}`;
    if (!deduped.has(key)) {
      deduped.set(key, cand);
    }
  }

  const normBase = normalizeForMatch(baseTitle || cleanTitle);
  const minScore = normBase.length >= 4 ? 58 : 40;

  const top3 = Array.from(deduped.values())
    .filter((c) => c.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const best = top3[0];
  let artworkUrl = upscaleItunesArtwork(
    best?.artworkUrl || top3.find((m) => m.artworkUrl)?.artworkUrl
  );
  if (!artworkUrl && best) {
    artworkUrl = await lookupTrackArtworkUrl(best.title, best.artist);
  } else if (!artworkUrl && baseTitle) {
    artworkUrl = await lookupTrackArtworkUrl(baseTitle, primaryArtist);
  }

  const artistWasTruncated = isTruncatedText(rawArtist) || /[,&\s]$/.test(rawArtist.trim());

  return {
    rawTitle,
    rawArtist,
    playCount: input.playCount,
    resolvedTitle: best ? best.title : rawTitle,
    resolvedArtist: best
      ? artistWasTruncated || !cleanArtistRaw
        ? best.artist
        : cleanArtistRaw
      : cleanArtistRaw || rawArtist,
    artworkUrl,
    wasTruncated,
    matches: top3,
  };
}

const trackArtworkCache = new Map<string, string | null>();
const artistImageCache = new Map<string, string | null>();

interface DeezerArtistSearchItem {
  name?: string;
  picture_medium?: string;
  picture_big?: string;
  nb_fan?: number;
}

export async function lookupArtistImageUrl(
  artistName: string
): Promise<string | undefined> {
  const cleanName = cleanArtistForLookup(artistName);
  const normTarget = normalizeForMatch(cleanName);
  if (!normTarget) return undefined;

  if (artistImageCache.has(normTarget)) {
    return artistImageCache.get(normTarget) || undefined;
  }

  let resolvedUrl: string | undefined;

  try {
    const dzRes = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(
        cleanName
      )}&limit=6`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (dzRes.ok) {
      const dzData = (await dzRes.json()) as { data?: DeezerArtistSearchItem[] };
      const artists = (dzData.data ?? []).filter(
        (a) => a.name && (a.picture_big || a.picture_medium)
      );
      const exact = artists.find(
        (a) => normalizeForMatch(a.name!) === normTarget
      );
      const partial = artists.find((a) => {
        const normItem = normalizeForMatch(a.name!);
        return normItem.includes(normTarget) || normTarget.includes(normItem);
      });
      const picked = exact || partial;
      resolvedUrl = picked?.picture_big || picked?.picture_medium;
    }
  } catch {
    // fallback below
  }

  if (!resolvedUrl) {
    try {
      const itunesRes = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(
          cleanName
        )}&entity=album&attribute=artistTerm&limit=4`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (itunesRes.ok) {
        const itData = (await itunesRes.json()) as { results?: ItunesResultItem[] };
        const items = (itData.results ?? []).filter((r) => r.artworkUrl100);
        const match =
          items.find((r) => {
            const normArt = normalizeForMatch(r.artistName || "");
            return (
              normArt === normTarget ||
              normArt.includes(normTarget) ||
              normTarget.includes(normArt)
            );
          }) ?? items[0];
        resolvedUrl = upscaleItunesArtwork(match?.artworkUrl100);
      }
    } catch {
      // ignore
    }
  }

  if (artistImageCache.size > 500) {
    artistImageCache.clear();
  }
  artistImageCache.set(normTarget, resolvedUrl ?? null);
  return resolvedUrl;
}

export async function enrichArtistChartImages<
  T extends { name: string; imageUrl?: string },
>(artists: T[]): Promise<T[]> {
  return Promise.all(
    artists.map(async (artist) => {
      if (artist.imageUrl) return artist;
      const imageUrl = await lookupArtistImageUrl(artist.name);
      return imageUrl ? { ...artist, imageUrl } : artist;
    })
  );
}

function upscaleItunesArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, "/300x300bb.");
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
  const cleanTitle = stripTruncatedFeatureAndParens(title);
  const cleanArtist = cleanArtistForLookup(artist);
  const primaryArtist = (
    cleanArtist.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s*/i)[0] || cleanArtist
  ).trim();
  if (!cleanTitle) return undefined;

  const cacheKey = `${normalizeForMatch(cleanTitle)}::${normalizeForMatch(primaryArtist)}`;
  if (trackArtworkCache.has(cacheKey)) {
    return trackArtworkCache.get(cacheKey) || undefined;
  }

  const term = [cleanTitle, primaryArtist].filter(Boolean).join(" ");
  const [itunesCandidates, deezerCandidates] = await Promise.all([
    queryItunesCatalog(term),
    queryDeezerCatalog(term),
  ]);

  let resolvedUrl = upscaleItunesArtwork(
    pickBestArtworkMatch(itunesCandidates, cleanTitle, primaryArtist)
  );
  if (!resolvedUrl) {
    resolvedUrl = pickBestArtworkMatch(
      deezerCandidates,
      cleanTitle,
      primaryArtist
    );
  }

  // Secondary title-only check when combined artist/feature string hurt search recall
  if (!resolvedUrl && primaryArtist && normalizeForMatch(cleanTitle).length >= 5) {
    const [itunesTitleOnly, deezerTitleOnly] = await Promise.all([
      queryItunesCatalog(cleanTitle),
      queryDeezerCatalog(cleanTitle),
    ]);
    resolvedUrl =
      upscaleItunesArtwork(
        pickBestArtworkMatch(itunesTitleOnly, cleanTitle, primaryArtist)
      ) ||
      pickBestArtworkMatch(deezerTitleOnly, cleanTitle, primaryArtist);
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
      let nextTitle = track.title;
      let nextArtist = track.artist;
      let nextArtwork = track.artworkUrl;

      if (isTruncatedText(track.title) || isTruncatedText(track.artist)) {
        const resolved = await resolveTrackViaCatalog({
          rawTitle: track.title,
          rawArtist: track.artist,
          truncated: true,
        });
        if (resolved.resolvedTitle && !isTruncatedText(resolved.resolvedTitle)) {
          nextTitle = resolved.resolvedTitle;
        }
        if (
          isTruncatedText(track.artist) &&
          resolved.resolvedArtist &&
          !isTruncatedText(resolved.resolvedArtist)
        ) {
          nextArtist = resolved.resolvedArtist;
        }
        if (!nextArtwork && resolved.artworkUrl) {
          nextArtwork = resolved.artworkUrl;
        }
      }

      if (!nextArtwork) {
        nextArtwork = await lookupTrackArtworkUrl(nextTitle, nextArtist);
      }

      return {
        ...track,
        title: nextTitle,
        artist: nextArtist,
        ...(nextArtwork ? { artworkUrl: nextArtwork } : {}),
      };
    })
  );
}

export async function resolveScannedTracks(
  inputs: ScannedTrackInput[],
  candidateArtists?: string[]
): Promise<ScannedTrackResult[]> {
  return Promise.all(
    inputs.map((t) => resolveTrackViaCatalog(t, candidateArtists))
  );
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
