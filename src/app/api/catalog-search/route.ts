import { NextRequest, NextResponse } from "next/server";

interface ItunesSearchResult {
  wrapperType?: string;
  collectionType?: string;
  trackId?: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  primaryGenreName?: string;
  trackNumber?: number;
  discNumber?: number;
  trackTimeMillis?: number;
  trackCount?: number;
  releaseDate?: string;
  artistId?: number;
}

interface ReleaseResultItem {
  itunesId: string;
  title: string;
  artist: string;
  artworkUrl?: string;
  genre?: string;
  trackCount?: number;
  releaseYear?: string;
  releaseDate?: string;
  matchedTrack?: string;
}

function upscaleArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, "/300x300bb.");
}

function normText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function fetchJsonSafe(
  url: string,
  timeoutMs = 4500
): Promise<ItunesSearchResult[]> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: ItunesSearchResult[] };
    return data.results ?? [];
  } catch {
    return [];
  }
}

async function fetchArtistImage(artistName: string): Promise<string | undefined> {
  const results = await fetchJsonSafe(
    `https://itunes.apple.com/search?term=${encodeURIComponent(
      artistName
    )}&entity=album&attribute=artistTerm&limit=3`,
    3000
  );
  const normTarget = artistName.trim().toLowerCase();
  const match =
    results.find(
      (r) =>
        r.artworkUrl100 &&
        (r.artistName || "").trim().toLowerCase().includes(normTarget)
    ) ?? results[0];
  return upscaleArtwork(match?.artworkUrl100);
}

function toReleaseItem(
  r: ItunesSearchResult,
  matchedTrack?: string
): ReleaseResultItem | null {
  if (!r.collectionName || !r.artistName || !r.collectionId) return null;
  const releaseDate = r.releaseDate || undefined;
  const releaseYear = releaseDate ? releaseDate.slice(0, 4) : undefined;
  return {
    itunesId: String(r.collectionId),
    title: r.collectionName.trim(),
    artist: r.artistName.trim(),
    artworkUrl: upscaleArtwork(r.artworkUrl100 || r.artworkUrl60),
    genre: r.primaryGenreName,
    trackCount: typeof r.trackCount === "number" ? r.trackCount : undefined,
    releaseYear,
    releaseDate,
    ...(matchedTrack ? { matchedTrack } : {}),
  };
}

async function searchFullReleases(
  term: string,
  limit: number
): Promise<ReleaseResultItem[]> {
  const encoded = encodeURIComponent(term);
  const normQuery = normText(term);

  // Run album search, song search, and artist search in parallel so both full discographies and deep-cut tracks resolve
  const [albumRaw, songRaw, artistRaw] = await Promise.all([
    fetchJsonSafe(
      `https://itunes.apple.com/search?term=${encoded}&entity=album&limit=50`,
      5000
    ),
    fetchJsonSafe(
      `https://itunes.apple.com/search?term=${encoded}&entity=song&limit=35`,
      5000
    ),
    fetchJsonSafe(
      `https://itunes.apple.com/search?term=${encoded}&entity=musicArtist&limit=5`,
      4000
    ),
  ]);

  // Identify if query matches a specific artist cleanly -> pull their entire official discography
  const exactArtist = artistRaw.find(
    (a) => a.artistId && a.artistName && normText(a.artistName) === normQuery
  );
  const fallbackArtist =
    exactArtist ??
    artistRaw.find(
      (a) =>
        a.artistId &&
        a.artistName &&
        normQuery.length >= 3 &&
        normText(a.artistName).startsWith(normQuery)
    );

  // Also check if album/song results overwhelmingly point to one artist matching query
  let targetArtistId = fallbackArtist?.artistId;
  if (!targetArtistId && normQuery.length >= 3) {
    const artistHit = albumRaw.find(
      (r) => r.artistId && r.artistName && normText(r.artistName) === normQuery
    );
    targetArtistId = artistHit?.artistId;
  }

  const artistDiscographyRaw = targetArtistId
    ? (
        await fetchJsonSafe(
          `https://itunes.apple.com/lookup?id=${targetArtistId}&entity=album&limit=100`,
          5000
        )
      ).filter((r) => r.wrapperType === "collection" && r.collectionName)
    : [];

  const merged = new Map<string, ReleaseResultItem>();

  const upsert = (item: ReleaseResultItem | null) => {
    if (!item) return;
    const prev = merged.get(item.itunesId);
    if (!prev) {
      merged.set(item.itunesId, item);
      return;
    }
    merged.set(item.itunesId, {
      ...prev,
      ...item,
      matchedTrack: prev.matchedTrack || item.matchedTrack,
      trackCount: prev.trackCount ?? item.trackCount,
      releaseYear: prev.releaseYear ?? item.releaseYear,
      releaseDate: prev.releaseDate ?? item.releaseDate,
    });
  };

  // Sort artist discography newest first so latest singles/EPs/albums are immediately visible
  const sortedDiscography = [...artistDiscographyRaw].sort((a, b) =>
    (b.releaseDate || "").localeCompare(a.releaseDate || "")
  );

  if (exactArtist || sortedDiscography.length > 0) {
    for (const r of sortedDiscography) {
      upsert(toReleaseItem(r));
    }
  }

  for (const r of albumRaw) {
    upsert(toReleaseItem(r));
  }

  for (const r of songRaw) {
    const trackHint =
      r.trackName &&
      (!r.collectionName ||
        normText(r.trackName) !== normText(r.collectionName))
        ? r.trackName.trim()
        : undefined;
    upsert(toReleaseItem(r, trackHint));
  }

  const results = Array.from(merged.values());

  // Rank exact/title/artist matches first when query is not purely an exact artist discography lookup
  if (!exactArtist && sortedDiscography.length === 0) {
    results.sort((a, b) => {
      const aTitleMatch = normText(a.title).includes(normQuery) ? 1 : 0;
      const bTitleMatch = normText(b.title).includes(normQuery) ? 1 : 0;
      if (aTitleMatch !== bTitleMatch) return bTitleMatch - aTitleMatch;

      const aTrackMatch =
        a.matchedTrack && normText(a.matchedTrack).includes(normQuery) ? 1 : 0;
      const bTrackMatch =
        b.matchedTrack && normText(b.matchedTrack).includes(normQuery) ? 1 : 0;
      if (aTrackMatch !== bTrackMatch) return bTrackMatch - aTrackMatch;

      return 0;
    });
  }

  return results.slice(0, limit);
}

export async function GET(req: NextRequest) {
  const lookupId = req.nextUrl.searchParams.get("lookupId")?.trim();

  // Album Tracklist Lookup: /api/catalog-search?lookupId={collectionId}
  if (lookupId) {
    try {
      const all = await fetchJsonSafe(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(lookupId)}&entity=song`,
        5000
      );
      const collection =
        all.find((r) => r.wrapperType === "collection") ?? all[0];
      const tracks = all
        .filter((r) => r.wrapperType === "track" && r.trackName)
        .sort((a, b) => {
          const discDiff = (a.discNumber ?? 1) - (b.discNumber ?? 1);
          if (discDiff !== 0) return discDiff;
          return (a.trackNumber ?? 0) - (b.trackNumber ?? 0);
        })
        .map((r, idx) => ({
          trackNumber: idx + 1,
          trackId: String(r.trackId ?? `${lookupId}-${idx + 1}`),
          trackTitle: r.trackName!.trim(),
          previewUrl: r.previewUrl || null,
          durationMs: r.trackTimeMillis ?? null,
        }));

      return NextResponse.json({
        album: collection
          ? {
              itunesId: String(collection.collectionId ?? lookupId),
              title: collection.collectionName?.trim() || "",
              artist: collection.artistName?.trim() || "",
              artworkUrl: upscaleArtwork(
                collection.artworkUrl100 || collection.artworkUrl60
              ),
            }
          : null,
        tracks,
      });
    } catch {
      return NextResponse.json({ album: null, tracks: [] });
    }
  }

  const term = req.nextUrl.searchParams.get("term")?.trim() || "";
  const entityParam = req.nextUrl.searchParams.get("entity") || "song";
  const limitParam = Number(req.nextUrl.searchParams.get("limit") || "12");
  const maxLimit = entityParam === "release" ? 100 : 50;
  const limit = Number.isFinite(limitParam)
    ? Math.min(maxLimit, Math.max(1, Math.round(limitParam)))
    : 12;

  if (term.length < 2) {
    return NextResponse.json({ results: [] });
  }

  if (entityParam === "release") {
    const results = await searchFullReleases(term, limit);
    return NextResponse.json({ results });
  }

  const entity =
    entityParam === "musicArtist" || entityParam === "album"
      ? entityParam
      : "song";

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      term
    )}&entity=${entity}&limit=${limit}`;
    const raw = await fetchJsonSafe(url, 4500);

    if (entity === "song") {
      const results = raw
        .filter((r) => r.trackName && r.artistName)
        .slice(0, limit)
        .map((r) => ({
          itunesId: String(r.trackId ?? `${r.trackName}-${r.artistName}`),
          title: r.trackName!.trim(),
          artist: r.artistName!.trim(),
          album: r.collectionName?.trim(),
          artworkUrl: upscaleArtwork(r.artworkUrl100 || r.artworkUrl60),
          previewUrl: r.previewUrl,
          genre: r.primaryGenreName,
        }));
      return NextResponse.json({ results });
    }

    if (entity === "album") {
      const results = raw
        .filter((r) => r.collectionName && r.artistName)
        .slice(0, limit)
        .map((r) => ({
          itunesId: String(
            r.collectionId ?? `${r.collectionName}-${r.artistName}`
          ),
          title: r.collectionName!.trim(),
          artist: r.artistName!.trim(),
          artworkUrl: upscaleArtwork(r.artworkUrl100 || r.artworkUrl60),
          genre: r.primaryGenreName,
        }));
      return NextResponse.json({ results });
    }

    const seenArtists = new Set<string>();
    const uniqueArtists = raw
      .filter((r) => {
        const name = r.artistName?.trim();
        if (!name) return false;
        const key = name.toLowerCase();
        if (seenArtists.has(key)) return false;
        seenArtists.add(key);
        return true;
      })
      .slice(0, limit);

    const results = await Promise.all(
      uniqueArtists.map(async (r) => ({
        name: r.artistName!.trim(),
        genre: r.primaryGenreName,
        imageUrl: await fetchArtistImage(r.artistName!.trim()),
      }))
    );

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
