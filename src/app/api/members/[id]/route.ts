import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { computeMemberBadges } from "@/lib/badges";
import { safeParseJson } from "@/lib/insights";
import { toMemberSummary, toRecapDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionMember = await getSessionMember();

  const member = await prisma.member.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      bannerColor: true,
      roleLabel: true,
      favoritePlatform: true,
      bio: true,
      joinedAt: true,
      recaps: {
        orderBy: { createdAt: "desc" },
        include: {
          member: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              bannerColor: true,
              roleLabel: true,
              favoritePlatform: true,
              bio: true,
              joinedAt: true,
            },
          },
          reactions: { select: { emoji: true, memberId: true } },
          comments: {
            orderBy: { createdAt: "asc" },
            include: {
              member: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatarUrl: true,
                  roleLabel: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  let totalMinutes = 0;
  let totalStreams = 0;
  let weeklyCount = 0;
  let monthlyCount = 0;
  let tunesimoCount = 0;
  let statsfmCount = 0;
  let reactionsReceived = 0;

  const genreMap = new Map<string, number>();
  const artistMap = new Map<string, number>();

  for (const r of member.recaps) {
    totalMinutes += r.totalMinutes;
    totalStreams += r.totalStreams;
    if (r.timeframe === "weekly") weeklyCount += 1;
    else monthlyCount += 1;
    if (r.platform === "tunesimo") tunesimoCount += 1;
    else statsfmCount += 1;
    reactionsReceived += r.reactions.length;

    const genres = new Set([
      r.topGenre,
      ...safeParseJson<string[]>(r.genresJson, []),
    ]);
    for (const g of genres) {
      if (g) genreMap.set(g, (genreMap.get(g) ?? 0) + 1);
    }

    if (r.topArtist) {
      artistMap.set(r.topArtist, (artistMap.get(r.topArtist) ?? 0) + 1);
    }
  }

  const badges = computeMemberBadges({
    joinedAt: member.joinedAt,
    totalMinutes,
    recapCount: member.recaps.length,
    uniqueGenresCount: genreMap.size,
    tunesimoCount,
    statsfmCount,
    reactionsReceived,
  });

  return NextResponse.json({
    profile: {
      ...toMemberSummary(member),
      stats: {
        totalRecaps: member.recaps.length,
        totalMinutes,
        totalStreams,
        weeklyCount,
        monthlyCount,
        topGenres: Array.from(genreMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([name, count]) => ({ name, count })),
        topArtists: Array.from(artistMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([name, count]) => ({ name, count })),
        reactionsReceived,
      },
      badges,
      recaps: member.recaps.map((r) => toRecapDTO(r, sessionMember?.id)),
    },
  });
}
