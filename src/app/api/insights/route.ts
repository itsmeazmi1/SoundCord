import { NextRequest, NextResponse } from "next/server";
import { computeMusicTwin, computeServerInsights } from "@/lib/insights";
import { toMemberSummary } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const timeframeParam = searchParams.get("timeframe");
  const timeframe: "all" | "weekly" | "monthly" =
    timeframeParam === "weekly" || timeframeParam === "monthly"
      ? timeframeParam
      : "all";
  const monthYear = searchParams.get("monthYear") || "all";
  const weekNumber = searchParams.get("weekNumber") || "all";
  const twinAId = searchParams.get("twinA");
  const twinBId = searchParams.get("twinB");

  const [allRecaps, members] = await Promise.all([
    prisma.recap.findMany({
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
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.member.findMany({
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
      },
    }),
  ]);

  const mappedRecaps = allRecaps.map((r) => ({
    ...r,
    member: toMemberSummary(r.member),
  }));

  const insights = computeServerInsights(
    mappedRecaps,
    timeframe,
    monthYear,
    weekNumber
  );

  let twin = null;
  const memberA =
    members.find((m) => m.id === twinAId) || members[0] || null;
  const memberB =
    members.find((m) => m.id === twinBId) || members[1] || members[0] || null;

  if (memberA && memberB) {
    twin = computeMusicTwin(
      toMemberSummary(memberA),
      mappedRecaps.filter((r) => r.memberId === memberA.id),
      toMemberSummary(memberB),
      mappedRecaps.filter((r) => r.memberId === memberB.id)
    );
  }

  return NextResponse.json({
    insights,
    twin,
    members: members.map(toMemberSummary),
  });
}
