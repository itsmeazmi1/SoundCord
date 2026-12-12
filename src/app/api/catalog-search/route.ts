import { NextRequest, NextResponse } from "next/server";

interface ItunesSearchResult {
  wrapperType?: string;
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
  artistId?: number;
}

function upscaleArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, "/300x300bb.");
}

async function fetchArtistImage(artistName: string): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(
        artistName
      )}&entity=album&attribute=artistTerm&limit=3`,
      { signal: AbortSignal.timeout(3000) }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as { results?: ItunesSearchResult[] };
    const normTarget = artistName.trim().toLowerCase();
    const match =
      (data.results ?? []).find(
        (r) =>
          r.artworkUrl100 &&
          (r.artistName || "").trim().toLowerCase().includes(normTarget)
      ) ?? data.results?.[0];
    return upscaleArtwork(match?.artworkUrl100);
  } catch {
    return undefined;
  }
}

export async function GET(req: NextRequest) {
  const lookupId = req.nextUrl.searchParams.get("lookupId")?.trim();

  // Album Tracklist Lookup: /api/catalog-search?lookupId={collectionId}
  if (lookupId) {
    try {
      const res = await fetch(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(lookupId)}&entity=song`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!res.ok) {
        return NextResponse.json({ album: null, tracks: [] });
      }
      const data = (await res.json()) as { results?: ItunesSearchResult[] };
      const all = data.results ?? [];
      const collection = all.find((r) => r.wrapperType === "collection") ?? all[0];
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
  const limitParam = Number(req.nextUrl.searchParams.get("limit") || "8");
  const limit = Number.isFinite(limitParam)
    ? Math.min(10, Math.max(1, Math.round(limitParam)))
    : 8;

  if (term.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const entity =
    entityParam === "musicArtist" || entityParam === "album"
      ? entityParam
      : "song";

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      term
    )}&entity=${entity}&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) {
      return NextResponse.json({ results: [] });
    }

    const data = (await res.json()) as { results?: ItunesSearchResult[] };
    const raw = data.results ?? [];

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

    // musicArtist: enrich with top album artwork because iTunes musicArtist lacks artworkUrl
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
