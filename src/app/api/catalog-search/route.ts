import { NextRequest, NextResponse } from "next/server";

interface ItunesSearchResult {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  primaryGenreName?: string;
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
  const term = req.nextUrl.searchParams.get("term")?.trim() || "";
  const entityParam = req.nextUrl.searchParams.get("entity") || "song";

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
    )}&entity=${entity}&limit=6`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) {
      return NextResponse.json({ results: [] });
    }

    const data = (await res.json()) as { results?: ItunesSearchResult[] };
    const raw = data.results ?? [];

    if (entity === "song") {
      const results = raw
        .filter((r) => r.trackName && r.artistName)
        .slice(0, 6)
        .map((r) => ({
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
        .slice(0, 6)
        .map((r) => ({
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
      .slice(0, 6);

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
