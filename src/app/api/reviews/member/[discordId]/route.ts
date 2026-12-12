import { NextRequest, NextResponse } from "next/server";
import { PUBLIC_MEMBER_SELECT, toMemberSummary, toReviewDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ discordId: string }> }
) {
  const { discordId } = await context.params;
  const decoded = decodeURIComponent(discordId);

  const memberRow = await prisma.member.findFirst({
    where: {
      OR: [{ id: decoded }, { discordId: decoded }],
    },
    select: PUBLIC_MEMBER_SELECT,
  });

  if (!memberRow) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  const rows = await prisma.review.findMany({
    where: { memberId: memberRow.id },
    include: {
      member: { select: PUBLIC_MEMBER_SELECT },
      trackRatings: { orderBy: { trackNumber: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const albums = rows.filter((r) => r.itemType === "album").map(toReviewDTO);
  const albumTrackIds = new Set<string>();
  for (const album of albums) {
    for (const tr of album.trackRatings) {
      albumTrackIds.add(tr.trackId);
    }
  }

  // Keep standalone song reviews that aren't duplicates of album tracklist entries
  const standaloneSongs = rows
    .filter((r) => r.itemType === "song" && !albumTrackIds.has(r.itunesId))
    .map(toReviewDTO);

  const items = [...albums, ...standaloneSongs].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  const averageRating =
    items.length > 0
      ? round1(
          items.reduce((sum, item) => sum + item.overallRating, 0) /
            items.length
        )
      : 0;

  return NextResponse.json({
    member: toMemberSummary(memberRow),
    stats: {
      totalReviews: items.length,
      averageRating,
    },
    items,
  });
}
