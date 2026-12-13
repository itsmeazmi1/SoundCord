import {
  isTruncatedText,
  lookupTrackArtworkUrl,
  resolveTrackViaCatalog,
} from "./catalogLookup";
import { prisma } from "./prisma";
import type { RecapDTO, TopTrackEntry } from "./types";

const recentlyCheckedRecaps = new Map<string, number>();
const RECHECK_TTL_MS = 10 * 60 * 1000;

/**
 * Resolves missing track album covers and truncated (`...`) track titles via iTunes/Deezer/MusicBrainz.
 */
export async function enrichTopTracksList(
  tracks: TopTrackEntry[],
  fallbackArtist: string
): Promise<{ tracks: TopTrackEntry[]; changed: boolean }> {
  let changed = false;

  const enriched = await Promise.all(
    tracks.map(async (t) => {
      const title = t.title.trim();
      const artist = (t.artist || fallbackArtist).trim();
      const titleTruncated = isTruncatedText(title);
      const artistTruncated =
        isTruncatedText(artist) || /[,&\s]$/.test(artist);

      if (titleTruncated || artistTruncated) {
        const resolved = await resolveTrackViaCatalog({
          rawTitle: title,
          rawArtist: artist,
          playCount: t.streams,
          truncated: true,
        });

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

      if (!t.artworkUrl) {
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
 * Enriches recap DTOs missing track album art or carrying truncated (`...`) titles,
 * and persists healed fields asynchronously to Postgres so subsequent reads stay instant.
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
      const needsTrackWork = recap.topTracks.some(
        (t) =>
          !t.artworkUrl ||
          isTruncatedText(t.title) ||
          isTruncatedText(t.artist) ||
          /[,&\s]$/.test(t.artist.trim())
      );

      if (!needsTrackWork) return recap;

      const lastChecked = recentlyCheckedRecaps.get(recap.id);
      if (lastChecked && now - lastChecked < RECHECK_TTL_MS) {
        return recap;
      }
      recentlyCheckedRecaps.set(recap.id, now);

      try {
        const { tracks, changed } = await enrichTopTracksList(
          recap.topTracks,
          recap.topArtist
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
          await prisma.recap
            .update({
              where: { id: recap.id },
              data: {
                topTracksJson: JSON.stringify(tracks),
                ...(nextTopTrack !== recap.topTrack
                  ? { topTrack: nextTopTrack }
                  : {}),
              },
            })
            .catch(() => {});

          return {
            ...recap,
            topTrack: nextTopTrack,
            topTracks: tracks,
          };
        }
      } catch {
        // Non-blocking fallback
      }

      return recap;
    })
  );
}
