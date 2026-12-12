import type {
  LeaderboardEntry,
  MemberSummary,
  MusicTwinResult,
  ServerInsightsDTO,
  TopArtistEntry,
  TopTrackEntry,
} from "./types";
import {
  getCalendarWeeksForMonth,
  getCurrentCalendarWeek,
  parseMonthYear,
  recapMatchesCalendarWeek,
} from "./weeks";

export interface RawRecapForInsights {
  id: string;
  memberId: string;
  platform: string;
  timeframe: string;
  periodLabel: string;
  monthYear: string;
  topArtist: string;
  topTrack: string;
  topGenre: string;
  totalMinutes: number;
  totalStreams: number;
  topArtistsJson: string;
  topTracksJson: string;
  genresJson: string;
  member: MemberSummary;
}

export function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function computeServerInsights(
  allRecaps: RawRecapForInsights[],
  timeframe: "all" | "weekly" | "monthly" = "all",
  monthYear: string = "all",
  weekNumber: string = "all"
): ServerInsightsDTO {
  const availableMonths = Array.from(new Set(allRecaps.map((r) => r.monthYear)))
    .sort()
    .reverse();

  let targetWeekObj = null;
  if (weekNumber && weekNumber !== "all") {
    const num = Number(weekNumber);
    const activeYm =
      monthYear !== "all" ? monthYear : getCurrentCalendarWeek().monthYear;
    const parsedYm = parseMonthYear(activeYm);
    if (parsedYm && Number.isFinite(num)) {
      targetWeekObj =
        getCalendarWeeksForMonth(parsedYm.year, parsedYm.monthIndex).find(
          (w) => w.weekNumber === num
        ) || null;
    }
  }

  const filtered = allRecaps.filter((r) => {
    if (timeframe !== "all" && r.timeframe !== timeframe) return false;
    if (monthYear !== "all" && r.monthYear !== monthYear) return false;
    if (targetWeekObj && !recapMatchesCalendarWeek(r, targetWeekObj)) return false;
    return true;
  });

  const artistScores = new Map<string, { name: string; score: number; mentions: number }>();
  const trackScores = new Map<string, { title: string; artist: string; score: number; mentions: number }>();
  const genreCounts = new Map<string, { name: string; count: number }>();
  const memberAgg = new Map<
    string,
    {
      member: MemberSummary;
      totalMinutes: number;
      totalStreams: number;
      recapCount: number;
      artists: Map<string, number>;
      genres: Map<string, number>;
      platforms: Map<string, number>;
    }
  >();

  let totalMinutes = 0;
  let totalStreams = 0;
  let tunesimo = 0;
  let statsfm = 0;

  for (const r of filtered) {
    totalMinutes += r.totalMinutes;
    totalStreams += r.totalStreams;
    if (r.platform === "tunesimo") tunesimo += 1;
    else statsfm += 1;

    // Aggregate top artists (weight primary topArtist + topArtistsJson)
    const parsedArtists = safeParseJson<TopArtistEntry[]>(r.topArtistsJson, []);
    const seenArtistsInRecap = new Set<string>();

    const primaryArtistKey = r.topArtist.trim().toLowerCase();
    if (primaryArtistKey) {
      seenArtistsInRecap.add(primaryArtistKey);
      const existing = artistScores.get(primaryArtistKey) ?? {
        name: r.topArtist.trim(),
        score: 0,
        mentions: 0,
      };
      existing.score += 100 + Math.round(r.totalMinutes / 80);
      existing.mentions += 1;
      artistScores.set(primaryArtistKey, existing);
    }

    parsedArtists.forEach((a, idx) => {
      const key = a.name?.trim().toLowerCase();
      if (!key || seenArtistsInRecap.has(key)) return;
      seenArtistsInRecap.add(key);
      const existing = artistScores.get(key) ?? {
        name: a.name.trim(),
        score: 0,
        mentions: 0,
      };
      existing.score += Math.max(20, 75 - idx * 12);
      existing.mentions += 1;
      artistScores.set(key, existing);
    });

    // Aggregate top tracks using actual per-track play counts when available
    // (avoid double-counting when r.topTrack appears in topTracksJson with its real track artist)
    const parsedTracks = safeParseJson<TopTrackEntry[]>(r.topTracksJson, []);
    const recapTracks: TopTrackEntry[] = [];
    const seenTrackTitlesInRecap = new Set<string>();

    for (const t of parsedTracks) {
      const title = t.title?.trim();
      if (!title) continue;
      const normTitle = title.toLowerCase();
      if (seenTrackTitlesInRecap.has(normTitle)) continue;
      seenTrackTitlesInRecap.add(normTitle);
      recapTracks.push({
        title,
        artist: t.artist?.trim() || r.topArtist.trim(),
        streams: t.streams,
      });
    }

    const primaryTitle = r.topTrack.trim();
    if (primaryTitle && !seenTrackTitlesInRecap.has(primaryTitle.toLowerCase())) {
      recapTracks.unshift({
        title: primaryTitle,
        artist: r.topArtist.trim(),
      });
    }

    recapTracks.forEach((t, idx) => {
      const title = t.title.trim();
      const artist = (t.artist || r.topArtist).trim();
      const key = `${title.toLowerCase()}::${artist.toLowerCase()}`;
      const existing = trackScores.get(key) ?? {
        title,
        artist,
        score: 0,
        mentions: 0,
      };
      const trackWeight =
        typeof t.streams === "number" && t.streams > 0
          ? t.streams
          : idx === 0
            ? Math.max(5, Math.round(r.totalStreams / 50))
            : Math.max(2, 5 - idx);
      existing.score += trackWeight;
      existing.mentions += 1;
      trackScores.set(key, existing);
    });

    // Aggregate genres (merge formatting variants such as "K-Pop" and "kpop")
    const parsedGenres = safeParseJson<string[]>(r.genresJson, []);
    const allGenres = Array.from(new Set([r.topGenre, ...parsedGenres].filter(Boolean)));
    const primaryGenreKey = r.topGenre.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const seenGenreKeysInRecap = new Set<string>();
    for (const g of allGenres) {
      const cleanName = g.trim();
      const key = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!key || seenGenreKeysInRecap.has(key)) continue;
      seenGenreKeysInRecap.add(key);
      const existing = genreCounts.get(key) ?? { name: cleanName, count: 0 };
      if (
        existing.name === existing.name.toLowerCase() &&
        cleanName !== cleanName.toLowerCase()
      ) {
        existing.name = cleanName;
      }
      existing.count += key === primaryGenreKey ? 2 : 1;
      genreCounts.set(key, existing);
    }

    // Member aggregation for leaderboard
    const mEntry = memberAgg.get(r.memberId) ?? {
      member: r.member,
      totalMinutes: 0,
      totalStreams: 0,
      recapCount: 0,
      artists: new Map<string, number>(),
      genres: new Map<string, number>(),
      platforms: new Map<string, number>(),
    };
    mEntry.totalMinutes += r.totalMinutes;
    mEntry.totalStreams += r.totalStreams;
    mEntry.recapCount += 1;
    mEntry.artists.set(r.topArtist, (mEntry.artists.get(r.topArtist) ?? 0) + r.totalMinutes);
    mEntry.genres.set(r.topGenre, (mEntry.genres.get(r.topGenre) ?? 0) + 1);
    mEntry.platforms.set(r.platform, (mEntry.platforms.get(r.platform) ?? 0) + 1);
    memberAgg.set(r.memberId, mEntry);
  }

  const topArtistsChart = Array.from(artistScores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const topTracksChart = Array.from(trackScores.values())
    .sort((a, b) => b.score - a.score || b.mentions - a.mentions)
    .slice(0, 6);

  const totalGenreWeight = Array.from(genreCounts.values()).reduce((sum, g) => sum + g.count, 0) || 1;
  const dominantGenres = Array.from(genreCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((g) => ({
      name: g.name,
      count: g.count,
      percentage: Math.round((g.count / totalGenreWeight) * 100),
    }));

  const leaderboard: LeaderboardEntry[] = Array.from(memberAgg.values())
    .sort((a, b) => b.totalMinutes - a.totalMinutes)
    .map((entry, idx) => {
      const topArtist =
        Array.from(entry.artists.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      const topGenre =
        Array.from(entry.genres.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      const favoritePlatform =
        Array.from(entry.platforms.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
        entry.member.favoritePlatform;

      return {
        rank: idx + 1,
        member: entry.member,
        totalMinutes: entry.totalMinutes,
        totalStreams: entry.totalStreams,
        recapCount: entry.recapCount,
        topArtist,
        topGenre,
        favoritePlatform,
      };
    });

  return {
    timeframe,
    monthYear,
    totalMinutes,
    totalStreams,
    recapCount: filtered.length,
    activeMembers: memberAgg.size,
    topArtist: topArtistsChart[0] ?? null,
    topTrack: topTracksChart[0] ?? null,
    topArtistsChart,
    topTracksChart,
    dominantGenres,
    platformSplit: { tunesimo, statsfm },
    leaderboard,
    availableMonths,
  };
}

function collectTasteProfile(recaps: RawRecapForInsights[]) {
  const artists = new Map<string, string>();
  const tracks = new Map<string, string>();
  const genres = new Map<string, string>();

  for (const r of recaps) {
    if (r.topArtist) artists.set(r.topArtist.trim().toLowerCase(), r.topArtist.trim());
    for (const a of safeParseJson<TopArtistEntry[]>(r.topArtistsJson, [])) {
      if (a.name) artists.set(a.name.trim().toLowerCase(), a.name.trim());
    }

    if (r.topTrack) tracks.set(r.topTrack.trim().toLowerCase(), r.topTrack.trim());
    for (const t of safeParseJson<TopTrackEntry[]>(r.topTracksJson, [])) {
      if (t.title) tracks.set(t.title.trim().toLowerCase(), t.title.trim());
    }

    if (r.topGenre) genres.set(r.topGenre.trim().toLowerCase(), r.topGenre.trim());
    for (const g of safeParseJson<string[]>(r.genresJson, [])) {
      if (g) genres.set(g.trim().toLowerCase(), g.trim());
    }
  }

  return { artists, tracks, genres };
}

export function computeMusicTwin(
  memberA: MemberSummary,
  recapsA: RawRecapForInsights[],
  memberB: MemberSummary,
  recapsB: RawRecapForInsights[]
): MusicTwinResult {
  const profileA = collectTasteProfile(recapsA);
  const profileB = collectTasteProfile(recapsB);

  const sharedArtists: string[] = [];
  for (const [key, label] of profileA.artists) {
    if (profileB.artists.has(key)) sharedArtists.push(label);
  }

  const sharedTracks: string[] = [];
  for (const [key, label] of profileA.tracks) {
    if (profileB.tracks.has(key)) sharedTracks.push(label);
  }

  const sharedGenres: string[] = [];
  for (const [key, label] of profileA.genres) {
    if (profileB.genres.has(key)) sharedGenres.push(label);
  }

  if (memberA.id === memberB.id) {
    return {
      memberA,
      memberB,
      matchPercentage: 100,
      verdict: "Mirror Match",
      verdictSubtitle: "100% identical — you never fight yourself for the aux.",
      sharedArtists: Array.from(profileA.artists.values()).slice(0, 6),
      sharedTracks: Array.from(profileA.tracks.values()).slice(0, 4),
      sharedGenres: Array.from(profileA.genres.values()).slice(0, 5),
      memberATopGenres: Array.from(profileA.genres.values()).slice(0, 5),
      memberBTopGenres: Array.from(profileB.genres.values()).slice(0, 5),
    };
  }

  const artistUnion = new Set([...profileA.artists.keys(), ...profileB.artists.keys()]).size || 1;
  const genreUnion = new Set([...profileA.genres.keys(), ...profileB.genres.keys()]).size || 1;
  const trackUnion = new Set([...profileA.tracks.keys(), ...profileB.tracks.keys()]).size || 1;

  const artistScore = (sharedArtists.length / artistUnion) * 100;
  const genreScore = (sharedGenres.length / genreUnion) * 100;
  const trackScore = (sharedTracks.length / trackUnion) * 100;

  // Weighted blend boosted slightly for meaningful overlap in small sample sets
  const rawScore = artistScore * 0.52 + genreScore * 0.34 + trackScore * 0.14;
  const bonus = sharedArtists.length * 8 + sharedGenres.length * 5 + sharedTracks.length * 7;
  const matchPercentage = Math.min(
    99,
    Math.max(12, Math.round(rawScore * 0.75 + bonus))
  );

  let verdict = "Musical Opposites";
  let verdictSubtitle = "Two totally different playlists — great way to discover new tracks.";

  if (matchPercentage >= 82) {
    verdict = "Aux Cord Soulmates";
    verdictSubtitle = "Basically sharing the same Spotify braincell. Instant road-trip co-DJ.";
  } else if (matchPercentage >= 62) {
    verdict = "Vibe Twins";
    verdictSubtitle = "Strong overlap in core artists and late-night rotation energy.";
  } else if (matchPercentage >= 40) {
    verdict = "Friendly Rivals";
    verdictSubtitle = "Enough shared taste to jam together, enough variety to spark debates.";
  }

  return {
    memberA,
    memberB,
    matchPercentage,
    verdict,
    verdictSubtitle,
    sharedArtists,
    sharedTracks,
    sharedGenres,
    memberATopGenres: Array.from(profileA.genres.values()).slice(0, 5),
    memberBTopGenres: Array.from(profileB.genres.values()).slice(0, 5),
  };
}
