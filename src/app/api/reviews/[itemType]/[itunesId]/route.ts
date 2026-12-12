import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { PUBLIC_MEMBER_SELECT, toReviewDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type { AlbumTrackLeaderboardEntry } from "@/lib/types";

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ itemType: string; itunesId: string }> }
) {
  const { itemType, itunesId } = await context.params;
  if (itemType !== "album" && itemType !== "song") {
    return NextResponse.json({ error: "Invalid itemType" }, { status: 400 });
  }

  const sessionMember = await getSessionMember();

  const decodedId = decodeURIComponent(itunesId);
  const rows = await prisma.review.findMany({
    where: {
      itemType,
      itunesId: decodedId,
    },
    include: {
      member: { select: PUBLIC_MEMBER_SELECT },
      trackRatings: { orderBy: { trackNumber: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const existingMemberIds = new Set(rows.map((r) => r.memberId));
  const fallbackTrackRows =
    itemType === "song"
      ? (
          await prisma.albumTrackRating.findMany({
            where: { trackId: decodedId },
            include: {
              review: {
                include: { member: { select: PUBLIC_MEMBER_SELECT } },
              },
            },
            orderBy: { review: { updatedAt: "desc" } },
          })
        ).filter((tr) => !existingMemberIds.has(tr.review.memberId))
      : [];

  if (rows.length === 0 && fallbackTrackRows.length === 0) {
    return NextResponse.json({ error: "No reviews found" }, { status: 404 });
  }

  const allReviews = [
    ...rows.map(toReviewDTO),
    ...fallbackTrackRows.map((tr) =>
      toReviewDTO({
        id: `track-${tr.id}`,
        memberId: tr.review.memberId,
        itemType: "song",
        itunesId: tr.trackId,
        title: tr.trackTitle,
        artist: tr.review.artist,
        artworkUrl: tr.review.artworkUrl,
        previewUrl: null,
        overallRating: tr.rating,
        comment: tr.note || "",
        createdAt: tr.review.createdAt,
        updatedAt: tr.review.updatedAt,
        member: tr.review.member,
        trackRatings: [],
      })
    ),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const first = allReviews[0];
  const ratingSum = allReviews.reduce((s, r) => s + r.overallRating, 0);
  const serverAverage = round1(ratingSum / allReviews.length);

  const trackMap = new Map<
    string,
    { trackNumber: number; trackId: string; trackTitle: string; sum: number; count: number }
  >();

  if (itemType === "album") {
    for (const r of rows) {
      for (const tr of r.trackRatings) {
        const key = tr.trackId || `${tr.trackNumber}-${tr.trackTitle.toLowerCase()}`;
        const entry = trackMap.get(key) ?? {
          trackNumber: tr.trackNumber,
          trackId: tr.trackId,
          trackTitle: tr.trackTitle,
          sum: 0,
          count: 0,
        };
        entry.sum += tr.rating;
        entry.count += 1;
        trackMap.set(key, entry);
      }
    }
  }

  const trackLeaderboard: AlbumTrackLeaderboardEntry[] = Array.from(
    trackMap.values()
  )
    .map((t) => ({
      trackNumber: t.trackNumber,
      trackId: t.trackId,
      trackTitle: t.trackTitle,
      averageRating: round1(t.sum / t.count),
      ratingCount: t.count,
    }))
    .sort((a, b) => a.trackNumber - b.trackNumber);

  const myReview = sessionMember
    ? allReviews.find((r) => r.memberId === sessionMember.id) ?? null
    : null;

  return NextResponse.json({
    item: {
      itemType,
      itunesId: first.itunesId,
      title: first.title,
      artist: first.artist,
      artworkUrl: first.artworkUrl,
      previewUrl: allReviews.find((r) => r.previewUrl)?.previewUrl ?? null,
      serverAverage,
      reviewCount: allReviews.length,
    },
    trackLeaderboard,
    reviews: allReviews,
    myReview,
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ itemType: string; itunesId: string }> }
) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { itemType, itunesId } = await context.params;
  if (itemType !== "album" && itemType !== "song") {
    return NextResponse.json({ error: "Invalid itemType" }, { status: 400 });
  }

  const existing = await prisma.review.findUnique({
    where: {
      memberId_itemType_itunesId: {
        memberId: sessionMember.id,
        itemType,
        itunesId: decodeURIComponent(itunesId),
      },
    },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }

  await prisma.review.delete({ where: { id: existing.id } });
  return NextResponse.json({ deleted: true });
}
