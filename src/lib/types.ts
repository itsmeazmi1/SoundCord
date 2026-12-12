export type Platform = "tunesimo" | "stats.fm";
export type Timeframe = "weekly" | "monthly";

export interface TopArtistEntry {
  name: string;
  minutes?: number;
  streams?: number;
}

export interface TopTrackEntry {
  title: string;
  artist: string;
  streams?: number;
}

export interface MemberSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bannerColor: string;
  roleLabel: string;
  favoritePlatform: string;
  bio: string;
  joinedAt: string;
}

export interface ReactionSummary {
  emoji: string;
  count: number;
  reactedByMe: boolean;
}

export interface CommentDTO {
  id: string;
  recapId: string;
  memberId: string;
  content: string;
  createdAt: string;
  member: Pick<MemberSummary, "id" | "username" | "displayName" | "avatarUrl" | "roleLabel">;
}

export interface RecapDTO {
  id: string;
  memberId: string;
  member: MemberSummary;
  platform: Platform;
  timeframe: Timeframe;
  periodLabel: string;
  monthYear: string;
  imageUrl: string | null;
  topArtist: string;
  topTrack: string;
  topGenre: string;
  totalMinutes: number;
  totalStreams: number;
  topArtists: TopArtistEntry[];
  topTracks: TopTrackEntry[];
  genres: string[];
  caption: string | null;
  createdAt: string;
  reactions: ReactionSummary[];
  comments: CommentDTO[];
}

export interface TasteBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  accent: "green" | "blurple" | "pink" | "amber" | "cyan";
}

export interface MemberProfileDTO extends MemberSummary {
  stats: {
    totalRecaps: number;
    totalMinutes: number;
    totalStreams: number;
    weeklyCount: number;
    monthlyCount: number;
    topGenres: { name: string; count: number }[];
    topArtists: { name: string; count: number }[];
    reactionsReceived: number;
  };
  badges: TasteBadge[];
  recaps: RecapDTO[];
}

export interface LeaderboardEntry {
  rank: number;
  member: MemberSummary;
  totalMinutes: number;
  totalStreams: number;
  recapCount: number;
  topArtist: string;
  topGenre: string;
  favoritePlatform: string;
}

export interface ServerInsightsDTO {
  timeframe: "all" | "weekly" | "monthly";
  monthYear: string;
  totalMinutes: number;
  totalStreams: number;
  recapCount: number;
  activeMembers: number;
  topArtist: { name: string; score: number; mentions: number } | null;
  topTrack: { title: string; artist: string; score: number; mentions: number } | null;
  topArtistsChart: { name: string; score: number; mentions: number }[];
  topTracksChart: { title: string; artist: string; score: number; mentions: number }[];
  dominantGenres: { name: string; count: number; percentage: number }[];
  platformSplit: { tunesimo: number; statsfm: number };
  leaderboard: LeaderboardEntry[];
  availableMonths: string[];
}

export interface MusicTwinResult {
  memberA: MemberSummary;
  memberB: MemberSummary;
  matchPercentage: number;
  verdict: string;
  verdictSubtitle: string;
  sharedArtists: string[];
  sharedTracks: string[];
  sharedGenres: string[];
  memberATopGenres: string[];
  memberBTopGenres: string[];
}
