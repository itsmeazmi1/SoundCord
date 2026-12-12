import type { TasteBadge } from "./types";

interface BadgeInput {
  joinedAt: Date;
  totalMinutes: number;
  recapCount: number;
  uniqueGenresCount: number;
  tunesimoCount: number;
  statsfmCount: number;
  reactionsReceived: number;
}

export function computeMemberBadges(input: BadgeInput): TasteBadge[] {
  const badges: TasteBadge[] = [];

  if (input.totalMinutes >= 15000) {
    badges.push({
      id: "top-streamer",
      name: "Top Streamer",
      description: "Logged over 15,000+ listening minutes across archived recaps.",
      icon: "crown",
      accent: "green",
    });
  }

  if (input.uniqueGenresCount >= 4) {
    badges.push({
      id: "genre-explorer",
      name: "Genre Explorer",
      description: "Spans 4+ distinct genres across weekly and monthly rotations.",
      icon: "compass",
      accent: "cyan",
    });
  }

  // Early Supporter for members who joined before Dec 2026
  if (input.joinedAt < new Date("2026-11-15T00:00:00Z")) {
    badges.push({
      id: "early-supporter",
      name: "Early Supporter",
      description: "Founding listener in the Discord music archive.",
      icon: "sparkles",
      accent: "blurple",
    });
  }

  if (input.tunesimoCount >= 2 && input.tunesimoCount >= input.statsfmCount) {
    badges.push({
      id: "tunesimo-loyal",
      name: "Tunesimo Loyal",
      description: "Regularly drops curated Tunesimo visual recaps.",
      icon: "disc",
      accent: "pink",
    });
  }

  if (input.statsfmCount >= 2 && input.statsfmCount >= input.tunesimoCount) {
    badges.push({
      id: "statsfm-addict",
      name: "stats.fm Addict",
      description: "Tracks every stream down to the minute with stats.fm.",
      icon: "activity",
      accent: "green",
    });
  }

  if (input.recapCount >= 3) {
    badges.push({
      id: "archive-curator",
      name: "Archive Curator",
      description: "Uploaded 3+ weekly or monthly recaps to the server feed.",
      icon: "layers",
      accent: "amber",
    });
  }

  if (input.reactionsReceived >= 5) {
    badges.push({
      id: "taste-maker",
      name: "Aux Cord Legend",
      description: "Earned 5+ reactions from Discord members on recaps.",
      icon: "flame",
      accent: "pink",
    });
  }

  return badges;
}
