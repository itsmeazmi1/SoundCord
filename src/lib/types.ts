import type { NameFontId } from "./nameStyle";

export type Platform = "tunesimo" | "stats.fm" | "spotify_listening_stats";
export type Timeframe = "weekly" | "monthly";

export interface TopArtistEntry {
  name: string;
  minutes?: number;
  streams?: number;
  imageUrl?: string;
}

export interface TopTrackEntry {
  title: string;
  artist: string;
  streams?: number;
  artworkUrl?: string;
}

export interface FavSong {
  title: string;
  artist: string;
  artworkUrl?: string;
  previewUrl?: string;
  youtubeId?: string | null;
  durationSec?: number;
  clipStart?: number;
  clipLength?: number;
}

export interface FavArtist {
  name: string;
  imageUrl?: string;
}

export interface FavAlbum {
  title: string;
  artist: string;
  artworkUrl?: string;
}

export interface SocialLinks {
  spotify?: string;
  statsfm?: string;
  lastfm?: string;
}

export interface MemberSummary {
  id: string;
  discordId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bannerColor: string;
  bannerUrl: string | null;
  accentColor: string;
  vibeTag: string | null;
  roleLabel: string;
  favoritePlatform: string;
  bio: string;
  nameFont: NameFontId;
  nameGradientStart: string | null;
  nameGradientEnd: string | null;
  favSong: FavSong | null;
  favoriteSongYoutubeId: string | null;
  favoriteSongDurationSec: number;
  favoriteSongClipStart: number;
  favoriteSongClipLength: number;
  favArtist: FavArtist | null;
  favAlbum: FavAlbum | null;
  socialLinks: SocialLinks | null;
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
  uniqueArtistsCount: number;
  recapCount: number;
  topArtist: string;
  topGenre: string;
  favoritePlatform: string;
}

export interface ListenerAvatar {
  id: string;
  discordId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
}

export interface ServerArtistRank {
  name: string;
  score: number;
  mentions: number;
  trackPlays: number;
  imageUrl?: string;
  listeners: ListenerAvatar[];
}

export interface ServerTrackRank {
  title: string;
  artist: string;
  score: number;
  mentions: number;
  artworkUrl?: string;
  listeners: ListenerAvatar[];
}

export interface ServerInsightsDTO {
  timeframe: "all" | "weekly" | "monthly";
  monthYear: string;
  totalMinutes: number;
  totalStreams: number;
  recapCount: number;
  activeMembers: number;
  topArtist: ServerArtistRank | null;
  topTrack: ServerTrackRank | null;
  topArtistsChart: ServerArtistRank[];
  topTracksChart: ServerTrackRank[];
  dominantGenres: { name: string; count: number; percentage: number }[];
  platformSplit: {
    tunesimo: number;
    statsfm: number;
    spotifyListeningStats: number;
  };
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

export type ReviewItemType = "album" | "song";

export interface TrackRatingDTO {
  id: string;
  trackNumber: number;
  trackId: string;
  trackTitle: string;
  rating: number;
  note: string | null;
}

export interface ReviewDTO {
  id: string;
  memberId: string;
  member: MemberSummary;
  itemType: ReviewItemType;
  itunesId: string;
  title: string;
  artist: string;
  artworkUrl: string;
  previewUrl: string | null;
  overallRating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  trackRatings: TrackRatingDTO[];
}

export interface AggregatedReviewItem {
  itemType: ReviewItemType;
  itunesId: string;
  title: string;
  artist: string;
  artworkUrl: string;
  previewUrl: string | null;
  serverAverage: number;
  reviewCount: number;
  latestReviewAt: string;
  standoutTrack?: { trackTitle: string; averageRating: number } | null;
  reviewers: ListenerAvatar[];
  reviews?: ReviewDTO[];
}

export interface AlbumTrackLeaderboardEntry {
  trackNumber: number;
  trackId: string;
  trackTitle: string;
  averageRating: number;
  ratingCount: number;
}

export interface ReviewerAccountSummary {
  member: MemberSummary;
  albumCount: number;
  songCount: number;
  totalReviews: number;
  averageRating: number;
  latestReviewAt: string;
  recentArtworks: {
    title: string;
    artworkUrl: string;
    itemType: ReviewItemType;
  }[];
}
