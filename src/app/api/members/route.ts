import { NextResponse } from "next/server";
import { computeMemberBadges } from "@/lib/badges";
import { safeParseJson } from "@/lib/insights";
import { toMemberSummary } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const members = await prisma.member.findMany({
    orderBy: { joinedAt: "asc" },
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
        include: {
          reactions: { select: { id: true } },
        },
      },
    },
  });

  const result = members.map((m) => {
    const totalMinutes = m.recaps.reduce((s, r) => s + r.totalMinutes, 0);
    const totalStreams = m.recaps.reduce((s, r) => s + r.totalStreams, 0);
    const genres = new Set<string>();
    let tunesimoCount = 0;
    let statsfmCount = 0;
    let reactionsReceived = 0;

    for (const r of m.recaps) {
      genres.add(r.topGenre);
      for (const g of safeParseJson<string[]>(r.genresJson, [])) genres.add(g);
      if (r.platform === "tunesimo") tunesimoCount += 1;
      else statsfmCount += 1;
      reactionsReceived += r.reactions.length;
    }

    const badges = computeMemberBadges({
      joinedAt: m.joinedAt,
      totalMinutes,
      recapCount: m.recaps.length,
      uniqueGenresCount: genres.size,
      tunesimoCount,
      statsfmCount,
      reactionsReceived,
    });

    return {
      ...toMemberSummary(m),
      recapCount: m.recaps.length,
      totalMinutes,
      totalStreams,
      badges,
    };
  });

  return NextResponse.json({ members: result });
}
