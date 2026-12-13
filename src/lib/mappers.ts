import { cleanNameHex, resolveNameFont } from "./nameStyle";
import type {
  CommentDTO,
  FavAlbum,
  FavArtist,
  FavSong,
  MemberSummary,
  Platform,
  ReactionSummary,
  RecapDTO,
  ReviewDTO,
  ReviewItemType,
  SocialLinks,
  Timeframe,
  TopArtistEntry,
  TopTrackEntry,
} from "./types";

const ALLOWED_EMOJIS = ["🔥", "🎧", "💀", "💯"] as const;

function parseJsonOrNull<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const PUBLIC_MEMBER_SELECT = {
  id: true,
  discordId: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  bannerColor: true,
  bannerUrl: true,
  accentColor: true,
  vibeTag: true,
  favSongJson: true,
  favoriteSongYoutubeId: true,
  favoriteSongDurationSec: true,
  favoriteSongClipStart: true,
  favoriteSongClipLength: true,
  favArtistJson: true,
  favAlbumJson: true,
  socialLinksJson: true,
  roleLabel: true,
  favoritePlatform: true,
  bio: true,
  nameFont: true,
  nameGradientStart: true,
  nameGradientEnd: true,
  joinedAt: true,
} as const;

export interface MemberRowForSummary {
  id: string;
  discordId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bannerColor: string;
  bannerUrl: string | null;
  accentColor: string;
  vibeTag: string | null;
  favSongJson: string | null;
  favoriteSongYoutubeId: string | null;
  favoriteSongDurationSec: number;
  favoriteSongClipStart: number;
  favoriteSongClipLength: number;
  favArtistJson: string | null;
  favAlbumJson: string | null;
  socialLinksJson: string | null;
  roleLabel: string;
  favoritePlatform: string;
  bio: string;
  nameFont: string;
  nameGradientStart: string | null;
  nameGradientEnd: string | null;
  joinedAt: Date;
}

export function toMemberSummary(m: MemberRowForSummary): MemberSummary {
  const parsedFavSong = parseJsonOrNull<FavSong | null>(m.favSongJson, null);
  const youtubeId = m.favoriteSongYoutubeId ?? parsedFavSong?.youtubeId ?? null;
  const durationSec =
    typeof m.favoriteSongDurationSec === "number" && m.favoriteSongDurationSec > 0
      ? m.favoriteSongDurationSec
      : parsedFavSong?.durationSec ?? 240;
  const clipLengthRaw =
    typeof parsedFavSong?.clipLength === "number"
      ? parsedFavSong.clipLength
      : typeof m.favoriteSongClipLength === "number"
        ? m.favoriteSongClipLength
        : 30;
  const clipLength = Math.round(Math.min(30, Math.max(5, clipLengthRaw)) * 2) / 2;
  const clipStartRaw =
    typeof parsedFavSong?.clipStart === "number"
      ? parsedFavSong.clipStart
      : typeof m.favoriteSongClipStart === "number"
        ? m.favoriteSongClipStart
        : 0;
  const clipStart =
    Math.round(
      Math.max(0, Math.min(clipStartRaw, Math.max(0, durationSec - clipLength))) * 2
    ) / 2;

  const favSong: FavSong | null = parsedFavSong
    ? {
        ...parsedFavSong,
        youtubeId,
        durationSec,
        clipStart,
        clipLength,
      }
    : null;

  return {
    id: m.id,
    discordId: m.discordId,
    username: m.username,
    displayName: m.displayName,
    avatarUrl: m.avatarUrl,
    bannerColor: m.bannerColor,
    bannerUrl: m.bannerUrl,
    accentColor: m.accentColor || "#1DB954",
    vibeTag: m.vibeTag,
    roleLabel: m.roleLabel,
    favoritePlatform: m.favoritePlatform,
    bio: m.bio,
    nameFont: resolveNameFont(m.nameFont),
    nameGradientStart: cleanNameHex(m.nameGradientStart),
    nameGradientEnd: cleanNameHex(m.nameGradientEnd),
    favSong,
    favoriteSongYoutubeId: youtubeId,
    favoriteSongDurationSec: durationSec,
    favoriteSongClipStart: clipStart,
    favoriteSongClipLength: clipLength,
    favArtist: parseJsonOrNull<FavArtist | null>(m.favArtistJson, null),
    favAlbum: parseJsonOrNull<FavAlbum | null>(m.favAlbumJson, null),
    socialLinks: parseJsonOrNull<SocialLinks | null>(m.socialLinksJson, null),
    joinedAt: m.joinedAt.toISOString(),
  };
}

export function buildReactionSummaries(
  reactions: { emoji: string; memberId: string }[],
  currentMemberId?: string | null
): ReactionSummary[] {
  return ALLOWED_EMOJIS.map((emoji) => {
    const matching = reactions.filter((r) => r.emoji === emoji);
    return {
      emoji,
      count: matching.length,
      reactedByMe: Boolean(
        currentMemberId && matching.some((r) => r.memberId === currentMemberId)
      ),
    };
  });
}

export function toRecapDTO(
  recap: {
    id: string;
    memberId: string;
    platform: string;
    timeframe: string;
    periodLabel: string;
    monthYear: string;
    imageUrl: string | null;
    topArtist: string;
    topTrack: string;
    topGenre: string;
    totalMinutes: number;
    totalStreams: number;
    topArtistsJson: string;
    topTracksJson: string;
    genresJson: string;
    caption: string | null;
    createdAt: Date;
    member: MemberRowForSummary;
    reactions: { emoji: string; memberId: string }[];
    comments: {
      id: string;
      recapId: string;
      memberId: string;
      content: string;
      createdAt: Date;
      member: {
        id: string;
        username: string;
        displayName: string;
        avatarUrl: string;
        roleLabel: string;
      };
    }[];
  },
  currentMemberId?: string | null
): RecapDTO {
  const comments: CommentDTO[] = recap.comments.map((c) => ({
    id: c.id,
    recapId: c.recapId,
    memberId: c.memberId,
    content: c.content,
    createdAt: c.createdAt.toISOString(),
    member: {
      id: c.member.id,
      username: c.member.username,
      displayName: c.member.displayName,
      avatarUrl: c.member.avatarUrl,
      roleLabel: c.member.roleLabel,
    },
  }));

  return {
    id: recap.id,
    memberId: recap.memberId,
    member: toMemberSummary(recap.member),
    platform: (recap.platform === "tunesimo"
      ? "tunesimo"
      : recap.platform === "spotify_listening_stats"
        ? "spotify_listening_stats"
        : "stats.fm") as Platform,
    timeframe: (recap.timeframe === "weekly" ? "weekly" : "monthly") as Timeframe,
    periodLabel: recap.periodLabel,
    monthYear: recap.monthYear,
    imageUrl: recap.imageUrl,
    topArtist: recap.topArtist,
    topTrack: recap.topTrack,
    topGenre: recap.topGenre,
    totalMinutes: recap.totalMinutes,
    totalStreams: recap.totalStreams,
    topArtists: parseJsonOrNull<TopArtistEntry[]>(recap.topArtistsJson, []),
    topTracks: parseJsonOrNull<TopTrackEntry[]>(recap.topTracksJson, []),
    genres: parseJsonOrNull<string[]>(recap.genresJson, []),
    caption: recap.caption,
    createdAt: recap.createdAt.toISOString(),
    reactions: buildReactionSummaries(recap.reactions, currentMemberId),
    comments,
  };
}

export function toReviewDTO(review: {
  id: string;
  memberId: string;
  itemType: string;
  itunesId: string;
  title: string;
  artist: string;
  artworkUrl: string;
  previewUrl: string | null;
  overallRating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  member: MemberRowForSummary;
  trackRatings: {
    id: string;
    trackNumber: number;
    trackId: string;
    trackTitle: string;
    rating: number;
    note: string | null;
  }[];
}): ReviewDTO {
  return {
    id: review.id,
    memberId: review.memberId,
    member: toMemberSummary(review.member),
    itemType: (review.itemType === "album" ? "album" : "song") as ReviewItemType,
    itunesId: review.itunesId,
    title: review.title,
    artist: review.artist,
    artworkUrl: review.artworkUrl,
    previewUrl: review.previewUrl,
    overallRating: review.overallRating,
    comment: review.comment,
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
    trackRatings: [...review.trackRatings]
      .sort((a, b) => a.trackNumber - b.trackNumber)
      .map((tr) => ({
        id: tr.id,
        trackNumber: tr.trackNumber,
        trackId: tr.trackId,
        trackTitle: tr.trackTitle,
        rating: tr.rating,
        note: tr.note,
      })),
  };
}
