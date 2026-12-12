import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { PUBLIC_MEMBER_SELECT, toReviewDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type {
  AggregatedReviewItem,
  ListenerAvatar,
  ReviewItemType,
} from "@/lib/types";

const REVIEW_INCLUDE = {
  member: { select: PUBLIC_MEMBER_SELECT },
  trackRatings: { orderBy: { trackNumber: "asc" as const } },
};

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export async function GET(req: NextRequest) {
  const itemTypeParam = req.nextUrl.searchParams.get("itemType");
  const sortParam = req.nextUrl.searchParams.get("sort") || "highest";

  const where: Record<string, unknown> = {};
  if (itemTypeParam === "album" || itemTypeParam === "song") {
    where.itemType = itemTypeParam;
  }

  const rows = await prisma.review.findMany({
    where,
    include: REVIEW_INCLUDE,
    orderBy: { updatedAt: "desc" },
  });

  interface GroupedBucket {
    itemType: ReviewItemType;
    itunesId: string;
    title: string;
    artist: string;
    artworkUrl: string;
    previewUrl: string | null;
    ratingSum: number;
    reviewCount: number;
    latestReviewAt: Date;
    reviewers: ListenerAvatar[];
    trackAgg: Map<
      string,
      { trackTitle: string; sum: number; count: number; trackNumber: number }
    >;
  }

  const grouped = new Map<string, GroupedBucket>();

  for (const r of rows) {
    const key = `${r.itemType}::${r.itunesId}`;
    const existing: GroupedBucket = grouped.get(key) ?? {
      itemType: (r.itemType === "album" ? "album" : "song") as ReviewItemType,
      itunesId: r.itunesId,
      title: r.title,
      artist: r.artist,
      artworkUrl: r.artworkUrl,
      previewUrl: r.previewUrl,
      ratingSum: 0,
      reviewCount: 0,
      latestReviewAt: r.updatedAt,
      reviewers: [] as ListenerAvatar[],
      trackAgg: new Map<
        string,
        { trackTitle: string; sum: number; count: number; trackNumber: number }
      >(),
    };

    existing.ratingSum += r.overallRating;
    existing.reviewCount += 1;
    if (r.updatedAt > existing.latestReviewAt) {
      existing.latestReviewAt = r.updatedAt;
    }
    if (!existing.previewUrl && r.previewUrl) {
      existing.previewUrl = r.previewUrl;
    }
    if (!existing.reviewers.some((rev) => rev.id === r.member.id)) {
      existing.reviewers.push({
        id: r.member.id,
        discordId: r.member.discordId,
        username: r.member.username,
        displayName: r.member.displayName,
        avatarUrl: r.member.avatarUrl,
      });
    }

    for (const tr of r.trackRatings) {
      const tKey = tr.trackId || `${tr.trackNumber}-${tr.trackTitle.toLowerCase()}`;
      const tEntry = existing.trackAgg.get(tKey) ?? {
        trackTitle: tr.trackTitle,
        sum: 0,
        count: 0,
        trackNumber: tr.trackNumber,
      };
      tEntry.sum += tr.rating;
      tEntry.count += 1;
      existing.trackAgg.set(tKey, tEntry);
    }

    grouped.set(key, existing);
  }

  const items: AggregatedReviewItem[] = Array.from(grouped.values()).map((g) => {
    let standoutTrack: { trackTitle: string; averageRating: number } | null = null;
    if (g.itemType === "album" && g.trackAgg.size > 0) {
      const best = Array.from(g.trackAgg.values())
        .map((t) => ({
          trackTitle: t.trackTitle,
          averageRating: round1(t.sum / t.count),
          trackNumber: t.trackNumber,
        }))
        .sort(
          (a, b) =>
            b.averageRating - a.averageRating || a.trackNumber - b.trackNumber
        )[0];
      if (best) {
        standoutTrack = {
          trackTitle: best.trackTitle,
          averageRating: best.averageRating,
        };
      }
    }

    return {
      itemType: g.itemType,
      itunesId: g.itunesId,
      title: g.title,
      artist: g.artist,
      artworkUrl: g.artworkUrl,
      previewUrl: g.previewUrl,
      serverAverage: round1(g.ratingSum / g.reviewCount),
      reviewCount: g.reviewCount,
      latestReviewAt: g.latestReviewAt.toISOString(),
      standoutTrack,
      reviewers: g.reviewers,
    };
  });

  items.sort((a, b) => {
    if (sortParam === "most_reviewed") {
      return (
        b.reviewCount - a.reviewCount ||
        b.serverAverage - a.serverAverage ||
        b.latestReviewAt.localeCompare(a.latestReviewAt)
      );
    }
    if (sortParam === "recent") {
      return b.latestReviewAt.localeCompare(a.latestReviewAt);
    }
    return (
      b.serverAverage - a.serverAverage ||
      b.reviewCount - a.reviewCount ||
      b.latestReviewAt.localeCompare(a.latestReviewAt)
    );
  });

  return NextResponse.json({ items });
}

interface TrackRatingPayload {
  trackNumber: number;
  trackId: string;
  trackTitle: string;
  rating: number;
  note?: string | null;
}

export async function POST(req: NextRequest) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Authentication required. Please log in with Discord." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      itemType?: string;
      itunesId?: string;
      title?: string;
      artist?: string;
      artworkUrl?: string;
      previewUrl?: string | null;
      overallRating?: number;
      comment?: string;
      trackRatings?: TrackRatingPayload[];
    };

    const itemType =
      body.itemType === "album" || body.itemType === "song"
        ? body.itemType
        : null;
    if (!itemType) {
      return NextResponse.json({ error: "Invalid itemType" }, { status: 400 });
    }

    const itunesId = body.itunesId?.trim();
    const title = body.title?.trim();
    const artist = body.artist?.trim();
    const artworkUrl = body.artworkUrl?.trim() || "";
    const overallRating = Number(body.overallRating);

    if (!itunesId || !title || !artist) {
      return NextResponse.json(
        { error: "Missing release details" },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(overallRating) ||
      overallRating < 1 ||
      overallRating > 10
    ) {
      return NextResponse.json(
        { error: "Overall rating must be between 1.0 and 10.0" },
        { status: 400 }
      );
    }

    const cleanOverall = round1(overallRating);
    const comment = (body.comment || "").trim().slice(0, 1200);
    const previewUrl =
      typeof body.previewUrl === "string" && /^https?:\/\//i.test(body.previewUrl)
        ? body.previewUrl.trim()
        : null;

    const validTrackRatings =
      itemType === "album" && Array.isArray(body.trackRatings)
        ? body.trackRatings
            .filter(
              (tr) =>
                tr.trackTitle?.trim() &&
                Number.isFinite(Number(tr.rating)) &&
                Number(tr.rating) >= 1 &&
                Number(tr.rating) <= 10
            )
            .map((tr, idx) => ({
              trackNumber:
                typeof tr.trackNumber === "number" && tr.trackNumber > 0
                  ? Math.round(tr.trackNumber)
                  : idx + 1,
              trackId: String(tr.trackId || `${itunesId}-${idx + 1}`),
              trackTitle: tr.trackTitle.trim().slice(0, 180),
              rating: round1(Number(tr.rating)),
              note:
                typeof tr.note === "string" && tr.note.trim()
                  ? tr.note.trim().slice(0, 140)
                  : null,
            }))
        : [];

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.review.findUnique({
        where: {
          memberId_itemType_itunesId: {
            memberId: sessionMember.id,
            itemType,
            itunesId,
          },
        },
        select: { id: true },
      });

      if (existing) {
        await tx.albumTrackRating.deleteMany({
          where: { reviewId: existing.id },
        });
        return tx.review.update({
          where: { id: existing.id },
          data: {
            title,
            artist,
            artworkUrl,
            previewUrl,
            overallRating: cleanOverall,
            comment,
            trackRatings: {
              create: validTrackRatings,
            },
          },
          include: REVIEW_INCLUDE,
        });
      }

      return tx.review.create({
        data: {
          memberId: sessionMember.id,
          itemType,
          itunesId,
          title,
          artist,
          artworkUrl,
          previewUrl,
          overallRating: cleanOverall,
          comment,
          trackRatings: {
            create: validTrackRatings,
          },
        },
        include: REVIEW_INCLUDE,
      });
    });

    return NextResponse.json({ review: toReviewDTO(saved) }, { status: 201 });
  } catch (err) {
    console.error("[Reviews POST] Error:", err);
    return NextResponse.json(
      { error: "Failed to save review." },
      { status: 400 }
    );
  }
}
