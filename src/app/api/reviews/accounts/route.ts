import { NextResponse } from "next/server";
import { PUBLIC_MEMBER_SELECT, toMemberSummary } from "@/lib/mappers";
import type { MemberRowForSummary } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type { ReviewItemType, ReviewerAccountSummary } from "@/lib/types";

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export async function GET() {
  const rows = await prisma.review.findMany({
    include: {
      member: { select: PUBLIC_MEMBER_SELECT },
      trackRatings: { orderBy: { trackNumber: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const existingSongKeys = new Set(
    rows
      .filter((r) => r.itemType === "song")
      .map((r) => `${r.memberId}::${r.itunesId}`)
  );

  interface AccountBucket {
    member: MemberRowForSummary;
    albumCount: number;
    songCount: number;
    ratingSum: number;
    ratingCount: number;
    latestReviewAt: Date;
    seenArtworkUrls: Set<string>;
    recentArtworks: {
      title: string;
      artworkUrl: string;
      itemType: ReviewItemType;
    }[];
  }

  const buckets = new Map<string, AccountBucket>();

  const ensureBucket = (member: MemberRowForSummary, updatedAt: Date): AccountBucket => {
    const existing = buckets.get(member.id);
    if (existing) return existing;
    const created: AccountBucket = {
      member,
      albumCount: 0,
      songCount: 0,
      ratingSum: 0,
      ratingCount: 0,
      latestReviewAt: updatedAt,
      seenArtworkUrls: new Set<string>(),
      recentArtworks: [],
    };
    buckets.set(member.id, created);
    return created;
  };

  const pushArtwork = (
    bucket: AccountBucket,
    artworkUrl: string,
    title: string,
    itemType: ReviewItemType
  ) => {
    if (!artworkUrl || bucket.recentArtworks.length >= 4) return;
    if (bucket.seenArtworkUrls.has(artworkUrl)) return;
    bucket.seenArtworkUrls.add(artworkUrl);
    bucket.recentArtworks.push({ title, artworkUrl, itemType });
  };

  for (const r of rows) {
    const bucket = ensureBucket(r.member, r.updatedAt);
    const type: ReviewItemType = r.itemType === "album" ? "album" : "song";

    if (type === "album") {
      bucket.albumCount += 1;
    } else {
      bucket.songCount += 1;
    }

    bucket.ratingSum += r.overallRating;
    bucket.ratingCount += 1;
    if (r.updatedAt > bucket.latestReviewAt) {
      bucket.latestReviewAt = r.updatedAt;
    }
    pushArtwork(bucket, r.artworkUrl, r.title, type);

    // Count un-synced album track ratings under songCount for backwards compatibility
    if (type === "album") {
      for (const tr of r.trackRatings) {
        const key = `${r.memberId}::${tr.trackId}`;
        if (!existingSongKeys.has(key)) {
          existingSongKeys.add(key);
          bucket.songCount += 1;
          bucket.ratingSum += tr.rating;
          bucket.ratingCount += 1;
        }
      }
    }
  }

  const accounts: ReviewerAccountSummary[] = Array.from(buckets.values())
    .map((b) => ({
      member: toMemberSummary(b.member),
      albumCount: b.albumCount,
      songCount: b.songCount,
      totalReviews: b.albumCount + b.songCount,
      averageRating:
        b.ratingCount > 0 ? round1(b.ratingSum / b.ratingCount) : 0,
      latestReviewAt: b.latestReviewAt.toISOString(),
      recentArtworks: b.recentArtworks,
    }))
    .sort((a, b) => b.latestReviewAt.localeCompare(a.latestReviewAt));

  return NextResponse.json({ accounts });
}
