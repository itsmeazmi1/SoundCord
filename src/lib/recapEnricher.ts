import {
  isTruncatedText,
  lookupTrackArtworkUrl,
  matchTrackAgainstCandidateArtists,
  resolveTrackViaCatalog,
} from "./catalogLookup";
import { prisma } from "./prisma";
import type { RecapDTO, TopTrackEntry } from "./types";

const recentlyCheckedRecaps = new Map<string, number>();
const RECHECK_TTL_MS = 10 * 60 * 1000;

/**
 * Resolves missing track album covers and truncated (`...`) track titles via iTunes/Deezer/MusicBrainz.
 * For Spotify Listening Stats recaps (which omit track artists on screenshots), only assigns an artist
 * when strictly matched against the member's Top Artists; otherwise leaves artist blank rather than guessing.
 */
export async function enrichTopTracksList(
  tracks: TopTrackEntry[],
  fallbackArtist: string,
  options?: {
    platform?: string;
    candidateArtists?: string[];
  }
): Promise<{ tracks: TopTrackEntry[]; changed: boolean }> {
  let changed = false;
  const isSpotifyStats = options?.platform === "spotify_listening_stats";
  const candidateArtists = (options?.candidateArtists ?? []).filter(Boolean);

  // Detect legacy Spotify Listening Stats uploads where all/most tracks were accidentally tagged with topArtist
  const fallbackLower = fallbackArtist.trim().toLowerCase();
  const topArtistRepeatCount =
    isSpotifyStats && fallbackLower
      ? tracks.filter((t) => t.artist.trim().toLowerCase() === fallbackLower).length
      : 0;
  const suspectMassFallback =
    isSpotifyStats && candidateArtists.length > 1 && topArtistRepeatCount >= 2;

  const enriched = await Promise.all(
    tracks.map(async (t) => {
      const title = t.title.trim();
      const artist = isSpotifyStats
        ? t.artist.trim()
        : (t.artist || fallbackArtist).trim();

      if (
        isSpotifyStats &&
        (!artist ||
          (suspectMassFallback &&
            artist.toLowerCase() === fallbackLower))
      ) {
        const matched = await matchTrackAgainstCandidateArtists(
          title,
          candidateArtists
        );

        const nextTitle = matched?.title || title;
        const nextArtist = matched?.artist || "";
        const nextArtwork = matched?.artworkUrl;

        if (
          nextTitle !== t.title ||
          nextArtist !== t.artist ||
          nextArtwork !== t.artworkUrl
        ) {
          changed = true;
        }

        return {
          ...t,
          title: nextTitle,
          artist: nextArtist,
          ...(nextArtwork ? { artworkUrl: nextArtwork } : { artworkUrl: undefined }),
        };
      }

      const titleTruncated = isTruncatedText(title);
      const artistTruncated =
        Boolean(artist) && (isTruncatedText(artist) || /[,&\s]$/.test(artist));

      if (titleTruncated || artistTruncated) {
        const resolved = await resolveTrackViaCatalog(
          {
            rawTitle: title,
            rawArtist: artist,
            playCount: t.streams,
            truncated: true,
          },
          isSpotifyStats ? candidateArtists : undefined
        );

        const nextTitle =
          resolved.resolvedTitle && !isTruncatedText(resolved.resolvedTitle)
            ? resolved.resolvedTitle
            : title;
        const nextArtist =
          artistTruncated &&
          resolved.resolvedArtist &&
          !isTruncatedText(resolved.resolvedArtist)
            ? resolved.resolvedArtist
            : artist;
        const nextArtwork = t.artworkUrl || resolved.artworkUrl;

        if (
          nextTitle !== title ||
          nextArtist !== artist ||
          (nextArtwork && nextArtwork !== t.artworkUrl)
        ) {
          changed = true;
        }

        return {
          ...t,
          title: nextTitle,
          artist: nextArtist,
          ...(nextArtwork ? { artworkUrl: nextArtwork } : {}),
        };
      }

      if (!t.artworkUrl && artist) {
        const artworkUrl = await lookupTrackArtworkUrl(title, artist);
        if (artworkUrl) {
          changed = true;
          return { ...t, artworkUrl };
        }
      }

      return t;
    })
  );

  return { tracks: enriched, changed };
}

/**
 * Enriches recap DTOs missing track album art, carrying truncated (`...`) titles,
 * or carrying misattributed Spotify Listening Stats track artists,
 * and persists healed fields to Postgres so subsequent reads stay instant.
 */
export async function enrichRecapsWithCatalog(
  recaps: RecapDTO[]
): Promise<RecapDTO[]> {
  const now = Date.now();
  if (recentlyCheckedRecaps.size > 500) {
    recentlyCheckedRecaps.clear();
  }

  return Promise.all(
    recaps.map(async (recap) => {
      const isSpotifyStats = recap.platform === "spotify_listening_stats";
      const topArtistLower = recap.topArtist.trim().toLowerCase();
      const repeatedTopArtistCount =
        isSpotifyStats && topArtistLower && recap.topArtists.length > 1
          ? recap.topTracks.filter(
              (t) => t.artist.trim().toLowerCase() === topArtistLower
            ).length
          : 0;
      const needsSpotifyReverify = repeatedTopArtistCount >= 2;

      const needsTrackWork =
        needsSpotifyReverify ||
        recap.topTracks.some((t) => {
          if (isSpotifyStats) {
            return (
              isTruncatedText(t.title) ||
              (Boolean(t.artist.trim()) && !t.artworkUrl)
            );
          }
          return (
            !t.artworkUrl ||
            isTruncatedText(t.title) ||
            isTruncatedText(t.artist) ||
            /[,&\s]$/.test(t.artist.trim())
          );
        });

      if (!needsTrackWork) return recap;

      const lastChecked = recentlyCheckedRecaps.get(recap.id);
      if (lastChecked && now - lastChecked < RECHECK_TTL_MS) {
        return recap;
      }
      recentlyCheckedRecaps.set(recap.id, now);

      try {
        const candidateArtists = recap.topArtists.map((a) => a.name);
        const { tracks, changed } = await enrichTopTracksList(
          recap.topTracks,
          recap.topArtist,
          {
            platform: recap.platform,
            candidateArtists,
          }
        );

        let nextTopTrack = recap.topTrack;
        if (
          tracks[0]?.title &&
          !isTruncatedText(tracks[0].title) &&
          isTruncatedText(recap.topTrack)
        ) {
          nextTopTrack = tracks[0].title;
        }

        if (changed || nextTopTrack !== recap.topTrack) {
          const cleanStoredTracks = tracks.map((track) => ({
            title: track.title,
            artist: track.artist,
            ...(typeof track.streams === "number" ? { streams: track.streams } : {}),
            ...(track.artworkUrl ? { artworkUrl: track.artworkUrl } : {}),
          }));

          await prisma.recap
            .update({
              where: { id: recap.id },
              data: {
                topTracksJson: JSON.stringify(cleanStoredTracks),
                ...(nextTopTrack !== recap.topTrack
                  ? { topTrack: nextTopTrack }
                  : {}),
              },
            })
            .catch(() => {});

          return {
            ...recap,
            topTrack: nextTopTrack,
            topTracks: cleanStoredTracks,
          };
        }
      } catch {
        // Non-blocking fallback
      }

      return recap;
    })
  );
}
