import { NextRequest, NextResponse } from "next/server";
import {
  enrichArtistChartImages,
  enrichTrackChartArtwork,
} from "@/lib/catalogLookup";
import { computeMusicTwin, computeServerInsights } from "@/lib/insights";
import { PUBLIC_MEMBER_SELECT, toMemberSummary } from "@/lib/mappers";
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
          select: PUBLIC_MEMBER_SELECT,
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.member.findMany({
      orderBy: { joinedAt: "asc" },
      select: PUBLIC_MEMBER_SELECT,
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

  await Promise.all([
    insights.topTracksChart.length > 0
      ? enrichTrackChartArtwork(insights.topTracksChart).then((tracks) => {
          insights.topTracksChart = tracks;
          insights.topTrack = tracks[0] ?? null;
        })
      : Promise.resolve(),
    insights.topArtistsChart.length > 0
      ? enrichArtistChartImages(insights.topArtistsChart).then((artists) => {
          insights.topArtistsChart = artists;
          insights.topArtist = artists[0] ?? null;
        })
      : Promise.resolve(),
  ]);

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
