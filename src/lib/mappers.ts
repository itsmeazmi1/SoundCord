import { safeParseJson } from "./insights";
import type {
  CommentDTO,
  MemberSummary,
  Platform,
  ReactionSummary,
  RecapDTO,
  Timeframe,
  TopArtistEntry,
  TopTrackEntry,
} from "./types";

const ALLOWED_EMOJIS = ["🔥", "🎧", "💀", "💯"] as const;

export function toMemberSummary(m: {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bannerColor: string;
  roleLabel: string;
  favoritePlatform: string;
  bio: string;
  joinedAt: Date;
}): MemberSummary {
  return {
    id: m.id,
    username: m.username,
    displayName: m.displayName,
    avatarUrl: m.avatarUrl,
    bannerColor: m.bannerColor,
    roleLabel: m.roleLabel,
    favoritePlatform: m.favoritePlatform,
    bio: m.bio,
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
    member: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string;
      bannerColor: string;
      roleLabel: string;
      favoritePlatform: string;
      bio: string;
      joinedAt: Date;
    };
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
    platform: (recap.platform === "tunesimo" ? "tunesimo" : "stats.fm") as Platform,
    timeframe: (recap.timeframe === "weekly" ? "weekly" : "monthly") as Timeframe,
    periodLabel: recap.periodLabel,
    monthYear: recap.monthYear,
    imageUrl: recap.imageUrl,
    topArtist: recap.topArtist,
    topTrack: recap.topTrack,
    topGenre: recap.topGenre,
    totalMinutes: recap.totalMinutes,
    totalStreams: recap.totalStreams,
    topArtists: safeParseJson<TopArtistEntry[]>(recap.topArtistsJson, []),
    topTracks: safeParseJson<TopTrackEntry[]>(recap.topTracksJson, []),
    genres: safeParseJson<string[]>(recap.genresJson, []),
    caption: recap.caption,
    createdAt: recap.createdAt.toISOString(),
    reactions: buildReactionSummaries(recap.reactions, currentMemberId),
    comments,
  };
}
