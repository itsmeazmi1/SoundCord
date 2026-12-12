import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { PUBLIC_MEMBER_SELECT, toReviewDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type {
  AggregatedReviewItem,
  ListenerAvatar,
  ReviewDTO,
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
  const queryParam = (req.nextUrl.searchParams.get("q") || "")
    .trim()
    .toLowerCase();
  const includeReviews =
    req.nextUrl.searchParams.get("includeReviews") === "true";

  const where: Record<string, unknown> = {};
  if (itemTypeParam === "album" || itemTypeParam === "song") {
    where.itemType = itemTypeParam;
  }

  const rows = await prisma.review.findMany({
    where,
    include: REVIEW_INCLUDE,
    orderBy: { updatedAt: "desc" },
  });

  const existingSongKeys = new Set(
    rows
      .filter((r) => r.itemType === "song")
      .map((r) => `${r.memberId}::${r.itunesId}`)
  );

  // Backfill compatibility: include album track ratings in Songs when a member
  // hasn't created/synced a dedicated "song" Review row yet.
  const fallbackTrackRows =
    !itemTypeParam || itemTypeParam === "all" || itemTypeParam === "song"
      ? await prisma.albumTrackRating.findMany({
          include: {
            review: {
              include: { member: { select: PUBLIC_MEMBER_SELECT } },
            },
          },
          orderBy: { review: { updatedAt: "desc" } },
        })
      : [];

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
    reviews: ReviewDTO[];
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
      reviews: [] as ReviewDTO[],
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
    if (includeReviews) {
      existing.reviews.push(toReviewDTO(r));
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

  for (const tr of fallbackTrackRows) {
    const memberSongKey = `${tr.review.memberId}::${tr.trackId}`;
    if (existingSongKeys.has(memberSongKey)) continue;
    existingSongKeys.add(memberSongKey);

    const key = `song::${tr.trackId}`;
    const existing: GroupedBucket = grouped.get(key) ?? {
      itemType: "song",
      itunesId: tr.trackId,
      title: tr.trackTitle,
      artist: tr.review.artist,
      artworkUrl: tr.review.artworkUrl,
      previewUrl: null,
      ratingSum: 0,
      reviewCount: 0,
      latestReviewAt: tr.review.updatedAt,
      reviewers: [] as ListenerAvatar[],
      reviews: [] as ReviewDTO[],
      trackAgg: new Map(),
    };

    existing.ratingSum += tr.rating;
    existing.reviewCount += 1;
    if (tr.review.updatedAt > existing.latestReviewAt) {
      existing.latestReviewAt = tr.review.updatedAt;
    }
    if (includeReviews) {
      existing.reviews.push(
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
      );
    }
    if (!existing.reviewers.some((rev) => rev.id === tr.review.member.id)) {
      existing.reviewers.push({
        id: tr.review.member.id,
        discordId: tr.review.member.discordId,
        username: tr.review.member.username,
        displayName: tr.review.member.displayName,
        avatarUrl: tr.review.member.avatarUrl,
      });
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
      ...(includeReviews
        ? {
            reviews: [...g.reviews].sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt)
            ),
          }
        : {}),
    };
  });

  const filteredItems = queryParam
    ? items.filter(
        (it) =>
          it.title.toLowerCase().includes(queryParam) ||
          it.artist.toLowerCase().includes(queryParam)
      )
    : items;

  filteredItems.sort((a, b) => {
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

  return NextResponse.json({ items: filteredItems });
}

interface TrackRatingPayload {
  trackNumber: number;
  trackId: string;
  trackTitle: string;
  rating: number;
  note?: string | null;
  previewUrl?: string | null;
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
              previewUrl:
                typeof tr.previewUrl === "string" && /^https?:\/\//i.test(tr.previewUrl)
                  ? tr.previewUrl.trim()
                  : null,
            }))
        : [];

    const existing = await prisma.review.findUnique({
      where: {
        memberId_itemType_itunesId: {
          memberId: sessionMember.id,
          itemType,
          itunesId,
        },
      },
      select: { id: true },
    });

    const dbTrackRows = validTrackRatings.map((tr) => ({
      trackNumber: tr.trackNumber,
      trackId: tr.trackId,
      trackTitle: tr.trackTitle,
      rating: tr.rating,
      note: tr.note,
    }));

    const saved = await prisma.$transaction(
      async (tx) => {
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
                create: dbTrackRows,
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
              create: dbTrackRows,
            },
          },
          include: REVIEW_INCLUDE,
        });
      },
      { maxWait: 10000, timeout: 25000 }
    );

    // Sync scored album tracks into Song reviews in bulk so search & individual song pages stay up to date
    if (itemType === "album" && validTrackRatings.length > 0) {
      const trackIds = Array.from(
        new Set(validTrackRatings.map((tr) => tr.trackId))
      );
      const existingSongs = await prisma.review.findMany({
        where: {
          memberId: sessionMember.id,
          itemType: "song",
          itunesId: { in: trackIds },
        },
        select: { id: true, itunesId: true, comment: true, previewUrl: true },
      });

      const existingMap = new Map(existingSongs.map((s) => [s.itunesId, s]));
      const toCreate: {
        memberId: string;
        itemType: string;
        itunesId: string;
        title: string;
        artist: string;
        artworkUrl: string;
        previewUrl: string | null;
        overallRating: number;
        comment: string;
      }[] = [];
      const toUpdate: Promise<unknown>[] = [];

      for (const tr of validTrackRatings) {
        const match = existingMap.get(tr.trackId);
        if (match) {
          toUpdate.push(
            prisma.review.update({
              where: { id: match.id },
              data: {
                title: tr.trackTitle,
                artist,
                artworkUrl,
                previewUrl: tr.previewUrl || match.previewUrl,
                overallRating: tr.rating,
                comment: tr.note ?? match.comment,
              },
            })
          );
        } else {
          toCreate.push({
            memberId: sessionMember.id,
            itemType: "song",
            itunesId: tr.trackId,
            title: tr.trackTitle,
            artist,
            artworkUrl,
            previewUrl: tr.previewUrl,
            overallRating: tr.rating,
            comment: tr.note || "",
          });
        }
      }

      await Promise.all([
        toCreate.length > 0
          ? prisma.review.createMany({ data: toCreate, skipDuplicates: true })
          : Promise.resolve(),
        ...toUpdate,
      ]);
    }

    // Sync standalone song updates back to any matching AlbumTrackRating rows for this member
    if (itemType === "song") {
      await prisma.albumTrackRating.updateMany({
        where: {
          trackId: itunesId,
          review: {
            memberId: sessionMember.id,
            itemType: "album",
          },
        },
        data: {
          rating: cleanOverall,
          ...(comment ? { note: comment.slice(0, 140) } : {}),
        },
      });
    }

    return NextResponse.json({ review: toReviewDTO(saved) }, { status: 201 });
  } catch (err) {
    console.error("[Reviews POST] Error:", err);
    return NextResponse.json(
      { error: "Failed to save review." },
      { status: 400 }
    );
  }
}
