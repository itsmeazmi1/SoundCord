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
  const directSongs = rows.filter((r) => r.itemType === "song").map(toReviewDTO);

  const existingSongIds = new Set(directSongs.map((s) => s.itunesId));
  const fallbackSongs = [];

  for (const album of rows.filter((r) => r.itemType === "album")) {
    for (const tr of album.trackRatings) {
      if (existingSongIds.has(tr.trackId)) continue;
      existingSongIds.add(tr.trackId);
      fallbackSongs.push(
        toReviewDTO({
          id: `track-${tr.id}`,
          memberId: album.memberId,
          itemType: "song",
          itunesId: tr.trackId,
          title: tr.trackTitle,
          artist: album.artist,
          artworkUrl: album.artworkUrl,
          previewUrl: null,
          overallRating: tr.rating,
          comment: tr.note || "",
          createdAt: album.createdAt,
          updatedAt: album.updatedAt,
          member: album.member,
          trackRatings: [],
        })
      );
    }
  }

  const songs = [...directSongs, ...fallbackSongs].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  const allScores = [...albums, ...songs].map((r) => r.overallRating);
  const averageRating =
    allScores.length > 0
      ? round1(allScores.reduce((sum, s) => sum + s, 0) / allScores.length)
      : 0;

  return NextResponse.json({
    member: toMemberSummary(memberRow),
    stats: {
      albumCount: albums.length,
      songCount: songs.length,
      totalReviews: albums.length + songs.length,
      averageRating,
    },
    albums,
    songs,
  });
}
