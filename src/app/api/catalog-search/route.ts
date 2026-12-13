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

interface ArtistMatchItem {
  artistId: string;
  name: string;
  genre?: string;
  imageUrl?: string;
}

interface ArtistSongItem {
  itunesId: string;
  title: string;
  artist: string;
  collectionId: string;
  album: string;
  artworkUrl?: string;
  previewUrl?: string | null;
  releaseYear?: string;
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
  timeoutMs = 5000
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

async function lookupArtistCatalog(artistId: string) {
  const encodedId = encodeURIComponent(artistId);
  const [albumLookupRaw, songLookupRaw] = await Promise.all([
    fetchJsonSafe(
      `https://itunes.apple.com/lookup?id=${encodedId}&entity=album&limit=200`,
      6000
    ),
    fetchJsonSafe(
      `https://itunes.apple.com/lookup?id=${encodedId}&entity=song&limit=200`,
      6000
    ),
  ]);

  const artistRow =
    albumLookupRaw.find((r) => r.wrapperType === "artist") ??
    songLookupRaw.find((r) => r.wrapperType === "artist");

  const rawReleases = albumLookupRaw
    .filter((r) => r.wrapperType === "collection" && r.collectionName)
    .sort((a, b) => (b.releaseDate || "").localeCompare(a.releaseDate || ""));

  const releaseMap = new Map<string, ReleaseResultItem>();
  for (const r of rawReleases) {
    const item = toReleaseItem(r);
    if (item && !releaseMap.has(item.itunesId)) {
      releaseMap.set(item.itunesId, item);
    }
  }
  const releases = Array.from(releaseMap.values());

  const songMap = new Map<string, ArtistSongItem>();
  for (const r of songLookupRaw) {
    if (r.wrapperType !== "track" || !r.trackName || !r.trackId) continue;
    const id = String(r.trackId);
    if (songMap.has(id)) continue;
    songMap.set(id, {
      itunesId: id,
      title: r.trackName.trim(),
      artist: (r.artistName || artistRow?.artistName || "").trim(),
      collectionId: String(r.collectionId ?? ""),
      album: (r.collectionName || "").trim(),
      artworkUrl: upscaleArtwork(r.artworkUrl100 || r.artworkUrl60),
      previewUrl: r.previewUrl || null,
      releaseYear: r.releaseDate ? r.releaseDate.slice(0, 4) : undefined,
    });
  }
  const songs = Array.from(songMap.values());

  return {
    artist: {
      artistId: String(artistRow?.artistId ?? artistId),
      name:
        artistRow?.artistName?.trim() ||
        releases[0]?.artist ||
        songs[0]?.artist ||
        "Artist",
      genre: artistRow?.primaryGenreName || releases[0]?.genre,
      imageUrl: releases[0]?.artworkUrl || songs[0]?.artworkUrl,
    },
    releases,
    songs,
  };
}

async function searchFullReleases(
  term: string,
  limit: number
): Promise<{ results: ReleaseResultItem[]; artists: ArtistMatchItem[] }> {
  const encoded = encodeURIComponent(term);
  const normQuery = normText(term);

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

  // Build deduplicated matching Artists list with artwork derived from already-fetched releases or quick fallback
  const artworkByArtistId = new Map<string, string>();
  for (const r of [...artistDiscographyRaw, ...albumRaw, ...songRaw]) {
    if (r.artistId && (r.artworkUrl100 || r.artworkUrl60)) {
      const aid = String(r.artistId);
      if (!artworkByArtistId.has(aid)) {
        const up = upscaleArtwork(r.artworkUrl100 || r.artworkUrl60);
        if (up) artworkByArtistId.set(aid, up);
      }
    }
  }

  const uniqueArtists: ItunesSearchResult[] = [];
  const seenArtistIds = new Set<string>();
  for (const a of artistRaw) {
    if (!a.artistId || !a.artistName) continue;
    const aid = String(a.artistId);
    if (seenArtistIds.has(aid)) continue;
    seenArtistIds.add(aid);
    uniqueArtists.push(a);
    if (uniqueArtists.length >= 4) break;
  }

  const artists: ArtistMatchItem[] = await Promise.all(
    uniqueArtists.map(async (a) => {
      const aid = String(a.artistId!);
      const name = a.artistName!.trim();
      const imageUrl =
        artworkByArtistId.get(aid) ?? (await fetchArtistImage(name));
      return {
        artistId: aid,
        name,
        genre: a.primaryGenreName,
        imageUrl,
      };
    })
  );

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

  return { results: results.slice(0, limit), artists };
}

export async function GET(req: NextRequest) {
  const lookupId = req.nextUrl.searchParams.get("lookupId")?.trim();
  const artistLookupId = req.nextUrl.searchParams.get("artistLookupId")?.trim();

  // Artist Full Discography Lookup: /api/catalog-search?artistLookupId={artistId}
  if (artistLookupId) {
    try {
      const catalog = await lookupArtistCatalog(artistLookupId);
      return NextResponse.json(catalog);
    } catch {
      return NextResponse.json({ artist: null, releases: [], songs: [] });
    }
  }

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
    return NextResponse.json({ results: [], artists: [] });
  }

  if (entityParam === "release") {
    const payload = await searchFullReleases(term, limit);
    return NextResponse.json(payload);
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
          durationSec:
            typeof r.trackTimeMillis === "number" && r.trackTimeMillis > 0
              ? Math.max(30, Math.round(r.trackTimeMillis / 1000))
              : undefined,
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
