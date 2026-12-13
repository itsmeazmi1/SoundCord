import {
  isTruncatedText,
  lookupTrackArtworkUrl,
  matchTrackAgainstCandidateArtists,
  resolveTrackViaCatalog,
  stripEllipsis,
} from "./catalogLookup";
import { scanRecapFromImageUrl } from "./geminiScan";
import { prisma } from "./prisma";
import type { RecapDTO, TopArtistEntry, TopTrackEntry } from "./types";

const recentlyCheckedRecaps = new Map<string, number>();
const RECHECK_TTL_MS = 30 * 60 * 1000;

function mergePreferringFullerArtistNames(
  scannedArtists: { name: string }[],
  existingArtists: TopArtistEntry[],
  isSpotifyStats: boolean,
  nextMinutes: number
): TopArtistEntry[] {
  return scannedArtists.map((a, idx) => {
    const cleanScanned = stripEllipsis(a.name).toLowerCase();
    const existingFuller = existingArtists.find((ea) => {
      const existingName = ea.name.trim();
      if (!existingName || isTruncatedText(existingName)) return false;
      return (
        existingName.toLowerCase() === cleanScanned ||
        (cleanScanned.length >= 4 &&
          existingName.toLowerCase().startsWith(cleanScanned))
      );
    });
    const finalName = existingFuller ? existingFuller.name.trim() : a.name.trim();
    return {
      name: finalName,
      ...(isSpotifyStats
        ? {}
        : {
            minutes: Math.max(
              60,
              Math.round(
                (nextMinutes || 1000) * Math.max(0.08, 0.35 - idx * 0.06)
              )
            ),
          }),
    };
  });
}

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
      const missingTunesimoFields =
        recap.platform === "tunesimo" &&
        (recap.totalStreams <= 0 ||
          recap.topArtists.length < 3 ||
          recap.topTracks.length < 3 ||
          recap.topTracks.some(
            (t) => typeof t.streams !== "number" || t.streams <= 0
          ));
      const missingSpotifyFields =
        isSpotifyStats &&
        (recap.topArtists.length < 5 || recap.topTracks.length < 5);

      const suspiciousMinutes =
        recap.totalMinutes <= 0 ||
        (recap.totalMinutes < 25 && recap.totalStreams >= 20) ||
        (recap.totalStreams >= 40 &&
          recap.totalMinutes < Math.round(recap.totalStreams * 0.4));

      const needsImageBackfill =
        Boolean(recap.imageUrl) &&
        Boolean(process.env.GEMINI_API_KEY?.trim()) &&
        (suspiciousMinutes || missingTunesimoFields || missingSpotifyFields);

      const needsTrackWork =
        needsImageBackfill ||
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
        let workingRecap: RecapDTO = recap;
        let healedFromImage = false;

        if (needsImageBackfill && recap.imageUrl) {
          const apiKey = process.env.GEMINI_API_KEY!.trim();
          const sr = await scanRecapFromImageUrl(recap.imageUrl, apiKey);
          if (sr) {
            const nextMinutes =
              suspiciousMinutes && sr.minutesPlayed && sr.minutesPlayed > recap.totalMinutes
                ? sr.minutesPlayed
                : recap.totalMinutes;
            const nextStreams =
              recap.platform === "tunesimo" &&
              recap.totalStreams <= 0 &&
              sr.tracksPlayed
                ? sr.tracksPlayed
                : recap.totalStreams;
            const nextTopArtists: TopArtistEntry[] =
              sr.topArtists.length > recap.topArtists.length ||
              (sr.topArtists.length >= recap.topArtists.length &&
                recap.topArtists.some((a) => isTruncatedText(a.name)) &&
                sr.topArtists.some((a) => !isTruncatedText(a.name))) ||
              (nextMinutes !== recap.totalMinutes &&
                !isSpotifyStats &&
                sr.topArtists.length >= recap.topArtists.length)
                ? mergePreferringFullerArtistNames(
                    sr.topArtists,
                    recap.topArtists,
                    isSpotifyStats,
                    nextMinutes
                  )
                : recap.topArtists;

            const scannedAsTracks: TopTrackEntry[] = sr.topTracks.map((t) => ({
              title: t.resolvedTitle,
              artist: isSpotifyStats
                ? t.resolvedArtist || ""
                : t.resolvedArtist || sr.topArtists[0]?.name || recap.topArtist,
              ...(!isSpotifyStats &&
              typeof t.playCount === "number" &&
              t.playCount > 0
                ? { streams: t.playCount }
                : {}),
              ...(t.artworkUrl || t.matches[0]?.artworkUrl
                ? { artworkUrl: t.artworkUrl || t.matches[0]?.artworkUrl }
                : {}),
            }));

            let nextTopTracks: TopTrackEntry[] = recap.topTracks;
            if (scannedAsTracks.length > recap.topTracks.length) {
              nextTopTracks = scannedAsTracks;
            } else if (
              recap.platform === "tunesimo" &&
              recap.topTracks.some(
                (t) => typeof t.streams !== "number" || t.streams <= 0
              )
            ) {
              nextTopTracks = recap.topTracks.map((t, idx) => {
                if (typeof t.streams === "number" && t.streams > 0) return t;
                const matchByTitle = scannedAsTracks.find(
                  (st) =>
                    st.title.trim().toLowerCase() === t.title.trim().toLowerCase()
                );
                const fallbackAtIdx = scannedAsTracks[idx];
                const resolvedStreams =
                  matchByTitle?.streams ?? fallbackAtIdx?.streams;
                const resolvedArtwork =
                  t.artworkUrl ||
                  matchByTitle?.artworkUrl ||
                  fallbackAtIdx?.artworkUrl;
                return {
                  ...t,
                  ...(typeof resolvedStreams === "number" && resolvedStreams > 0
                    ? { streams: resolvedStreams }
                    : {}),
                  ...(resolvedArtwork ? { artworkUrl: resolvedArtwork } : {}),
                };
              });
            }

            const nextGenres =
              recap.genres.length <= 1 && (sr.genres?.length ?? 0) > 1
                ? sr.genres!
                : recap.genres;
            const nextTopGenre =
              recap.topGenre || sr.topGenre || nextGenres[0] || "Pop";
            const nextTopArtist =
              sr.topArtists.length > recap.topArtists.length
                ? nextTopArtists[0]?.name || recap.topArtist
                : recap.topArtist || nextTopArtists[0]?.name || "";
            const nextTopTrack =
              sr.topTracks.length > recap.topTracks.length
                ? nextTopTracks[0]?.title || recap.topTrack
                : recap.topTrack || nextTopTracks[0]?.title || "";

            const artistsChanged =
              JSON.stringify(nextTopArtists) !== JSON.stringify(recap.topArtists);
            const tracksChanged =
              JSON.stringify(nextTopTracks) !== JSON.stringify(recap.topTracks);

            if (
              nextMinutes !== recap.totalMinutes ||
              nextStreams !== recap.totalStreams ||
              artistsChanged ||
              tracksChanged ||
              nextTopArtist !== recap.topArtist ||
              nextTopTrack !== recap.topTrack
            ) {
              healedFromImage = true;
              workingRecap = {
                ...recap,
                totalMinutes: nextMinutes,
                totalStreams: nextStreams,
                topArtists: nextTopArtists,
                topTracks: nextTopTracks,
                topArtist: nextTopArtist,
                topTrack: nextTopTrack,
                topGenre: nextTopGenre,
                genres: nextGenres,
              };
            }
          }
        }

        const candidateArtists = workingRecap.topArtists.map((a) => a.name);
        const { tracks, changed } = await enrichTopTracksList(
          workingRecap.topTracks,
          workingRecap.topArtist,
          {
            platform: workingRecap.platform,
            candidateArtists,
          }
        );

        let nextTopTrack = workingRecap.topTrack;
        if (
          tracks[0]?.title &&
          !isTruncatedText(tracks[0].title) &&
          isTruncatedText(workingRecap.topTrack)
        ) {
          nextTopTrack = tracks[0].title;
        }

        if (healedFromImage || changed || nextTopTrack !== workingRecap.topTrack) {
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
                ...(healedFromImage
                  ? {
                      totalMinutes: workingRecap.totalMinutes,
                      totalStreams: workingRecap.totalStreams,
                      topArtist: workingRecap.topArtist,
                      topGenre: workingRecap.topGenre,
                      topArtistsJson: JSON.stringify(workingRecap.topArtists),
                      genresJson: JSON.stringify(workingRecap.genres),
                    }
                  : {}),
                topTracksJson: JSON.stringify(cleanStoredTracks),
                ...(nextTopTrack !== recap.topTrack
                  ? { topTrack: nextTopTrack }
                  : {}),
              },
            })
            .catch(() => {});

          return {
            ...workingRecap,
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
