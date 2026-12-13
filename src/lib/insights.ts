import type {
  LeaderboardEntry,
  ListenerAvatar,
  MemberSummary,
  MusicTwinResult,
  ServerArtistRank,
  ServerInsightsDTO,
  ServerTrackRank,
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

function normalizeLookupKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function primaryArtistKey(artist: string): string {
  const first = artist.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s*/i)[0] || artist;
  return normalizeLookupKey(first) || normalizeLookupKey(artist);
}

function toListenerAvatar(m: MemberSummary): ListenerAvatar {
  return {
    id: m.id,
    discordId: m.discordId,
    username: m.username,
    displayName: m.displayName,
    avatarUrl: m.avatarUrl,
  };
}

function pushUniqueListener(list: ListenerAvatar[], member: MemberSummary) {
  if (!list.some((l) => l.id === member.id)) {
    list.push(toListenerAvatar(member));
  }
}

export function getRecapPeriodBucketKey(recap: {
  timeframe: string;
  monthYear: string;
  periodLabel: string;
}): string {
  if (recap.timeframe === "weekly") {
    const parsed = parseMonthYear(recap.monthYear);
    if (parsed) {
      const weeks = getCalendarWeeksForMonth(parsed.year, parsed.monthIndex);
      const matched = weeks.find((w) => recapMatchesCalendarWeek(recap, w));
      if (matched) {
        return `weekly:${matched.monthYear}:w${matched.weekNumber}`;
      }
    }
    return `weekly:${recap.monthYear}:${recap.periodLabel.trim().toLowerCase()}`;
  }
  return `monthly:${recap.monthYear || recap.periodLabel.trim().toLowerCase()}`;
}

export function computeDeduplicatedMemberMinutes(
  recaps: Array<{
    timeframe: string;
    monthYear: string;
    periodLabel: string;
    totalMinutes: number;
  }>
): number {
  const bestByPeriod = new Map<string, number>();
  for (const r of recaps) {
    const key = getRecapPeriodBucketKey(r);
    const prev = bestByPeriod.get(key) ?? 0;
    if (r.totalMinutes > prev) {
      bestByPeriod.set(key, r.totalMinutes);
    }
  }
  let total = 0;
  for (const mins of bestByPeriod.values()) {
    total += mins;
  }
  return total;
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

  const artistScores = new Map<
    string,
    {
      name: string;
      score: number;
      mentions: number;
      trackPlays: number;
      imageUrl?: string;
      listeners: ListenerAvatar[];
    }
  >();
  const artistTrackPlays = new Map<string, number>();
  const trackScores = new Map<
    string,
    {
      title: string;
      artist: string;
      score: number;
      mentions: number;
      artworkUrl?: string;
      listeners: ListenerAvatar[];
    }
  >();
  const genreCounts = new Map<string, { name: string; count: number }>();
  const memberAgg = new Map<
    string,
    {
      member: MemberSummary;
      totalMinutes: number;
      totalStreams: number;
      recapCount: number;
      artists: Map<string, number>;
      uniqueArtists: Set<string>;
      genres: Map<string, number>;
      platforms: Map<string, number>;
    }
  >();

  const memberPeriodMinutes = new Map<string, Map<string, number>>();
  let totalMinutes = 0;
  let totalStreams = 0;
  let tunesimo = 0;
  let statsfm = 0;
  let spotifyListeningStats = 0;

  for (const r of filtered) {
    totalStreams += r.totalStreams;
    const periodKey = getRecapPeriodBucketKey(r);
    const perMemberPeriods =
      memberPeriodMinutes.get(r.memberId) ?? new Map<string, number>();
    const prevBestMinutes = perMemberPeriods.get(periodKey) ?? 0;
    if (r.totalMinutes > prevBestMinutes) {
      perMemberPeriods.set(periodKey, r.totalMinutes);
    }
    memberPeriodMinutes.set(r.memberId, perMemberPeriods);

    if (r.platform === "tunesimo") tunesimo += 1;
    else if (r.platform === "spotify_listening_stats") spotifyListeningStats += 1;
    else statsfm += 1;

    // 1. Aggregate Top Artists (#1 = 3 pts, #2 = 2 pts, #3 = 1 pt per member recap)
    const parsedArtists = safeParseJson<TopArtistEntry[]>(r.topArtistsJson, []);
    const orderedArtists: Array<{ name: string; imageUrl?: string }> = [];
    const seenArtistsInRecap = new Set<string>();

    if (r.topArtist.trim()) {
      const k = normalizeLookupKey(r.topArtist);
      if (k) {
        seenArtistsInRecap.add(k);
        const matchedImg = parsedArtists.find(
          (a) => normalizeLookupKey(a.name || "") === k && a.imageUrl
        )?.imageUrl;
        orderedArtists.push({ name: r.topArtist.trim(), imageUrl: matchedImg });
      }
    }
    for (const a of parsedArtists) {
      const name = a.name?.trim();
      const k = normalizeLookupKey(name || "");
      if (!name || !k || seenArtistsInRecap.has(k)) continue;
      seenArtistsInRecap.add(k);
      orderedArtists.push({ name, imageUrl: a.imageUrl });
    }
    const orderedArtistNames = orderedArtists.map((a) => a.name);

    orderedArtists.slice(0, 3).forEach((artistEntry, idx) => {
      const name = artistEntry.name;
      const key = normalizeLookupKey(name);
      if (!key) return;
      const pts = idx === 0 ? 3 : idx === 1 ? 2 : 1;
      const existing = artistScores.get(key) ?? {
        name,
        score: 0,
        mentions: 0,
        trackPlays: 0,
        imageUrl: artistEntry.imageUrl,
        listeners: [],
      };
      if (!existing.imageUrl && artistEntry.imageUrl) {
        existing.imageUrl = artistEntry.imageUrl;
      }
      existing.score += pts;
      existing.mentions += 1;
      pushUniqueListener(existing.listeners, r.member);
      artistScores.set(key, existing);
    });

    // 2. Aggregate Top Tracks by normalized title + primary artist, summing playCount
    const parsedTracks = safeParseJson<TopTrackEntry[]>(r.topTracksJson, []);
    const recapTracks: TopTrackEntry[] = [];
    const seenTrackTitlesInRecap = new Set<string>();

    for (const t of parsedTracks) {
      const title = t.title?.trim();
      if (!title) continue;
      const normTitle = normalizeLookupKey(title);
      if (!normTitle || seenTrackTitlesInRecap.has(normTitle)) continue;
      seenTrackTitlesInRecap.add(normTitle);
      recapTracks.push({
        title,
        artist: t.artist?.trim() || r.topArtist.trim(),
        streams: t.streams,
        artworkUrl: t.artworkUrl,
      });
    }

    const primaryTitle = r.topTrack.trim();
    const normPrimaryTitle = normalizeLookupKey(primaryTitle);
    if (primaryTitle && normPrimaryTitle && !seenTrackTitlesInRecap.has(normPrimaryTitle)) {
      recapTracks.unshift({
        title: primaryTitle,
        artist: r.topArtist.trim(),
      });
    }

    recapTracks.forEach((t) => {
      if (typeof t.streams !== "number" || t.streams <= 0) {
        return;
      }
      const title = t.title.trim();
      const artist = (t.artist || r.topArtist).trim();
      const key = `${normalizeLookupKey(title)}::${primaryArtistKey(artist)}`;
      const existing = trackScores.get(key) ?? {
        title,
        artist,
        score: 0,
        mentions: 0,
        artworkUrl: t.artworkUrl,
        listeners: [],
      };
      if (!existing.artworkUrl && t.artworkUrl) {
        existing.artworkUrl = t.artworkUrl;
      }
      const trackWeight = t.streams;
      existing.score += trackWeight;
      existing.mentions += 1;
      pushUniqueListener(existing.listeners, r.member);
      trackScores.set(key, existing);

      const pArtist = primaryArtistKey(artist);
      if (pArtist) {
        artistTrackPlays.set(
          pArtist,
          (artistTrackPlays.get(pArtist) ?? 0) + trackWeight
        );
      }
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
      uniqueArtists: new Set<string>(),
      genres: new Map<string, number>(),
      platforms: new Map<string, number>(),
    };
    mEntry.totalStreams += r.totalStreams;
    mEntry.recapCount += 1;
    mEntry.artists.set(r.topArtist, (mEntry.artists.get(r.topArtist) ?? 0) + r.totalMinutes);
    for (const aName of orderedArtistNames) {
      const ak = normalizeLookupKey(aName);
      if (ak) mEntry.uniqueArtists.add(ak);
    }
    mEntry.genres.set(r.topGenre, (mEntry.genres.get(r.topGenre) ?? 0) + 1);
    mEntry.platforms.set(r.platform, (mEntry.platforms.get(r.platform) ?? 0) + 1);
    memberAgg.set(r.memberId, mEntry);
  }

  for (const [mId, mEntry] of memberAgg.entries()) {
    const periods = memberPeriodMinutes.get(mId);
    let memberMinutes = 0;
    if (periods) {
      for (const mins of periods.values()) {
        memberMinutes += mins;
      }
    }
    mEntry.totalMinutes = memberMinutes;
    totalMinutes += memberMinutes;
  }

  const topArtistsChart: ServerArtistRank[] = Array.from(artistScores.entries())
    .map(([key, entry]) => ({
      name: entry.name,
      score: entry.score,
      mentions: entry.mentions,
      trackPlays: artistTrackPlays.get(key) ?? 0,
      ...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {}),
      listeners: entry.listeners,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.trackPlays - a.trackPlays ||
        b.mentions - a.mentions
    )
    .slice(0, 10);

  const topTracksChart: ServerTrackRank[] = Array.from(trackScores.values())
    .sort((a, b) => b.score - a.score || b.mentions - a.mentions)
    .slice(0, 12);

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
        uniqueArtistsCount: entry.uniqueArtists.size,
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
    platformSplit: { tunesimo, statsfm, spotifyListeningStats },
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
