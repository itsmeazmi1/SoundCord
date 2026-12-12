import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { sendRecapDiscordWebhook } from "@/lib/discordWebhook";
import { toRecapDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  checkWeekUnlockStatus,
  getCalendarWeeksForMonth,
  getCurrentCalendarWeek,
  parseMonthYear,
  recapMatchesCalendarWeek,
} from "@/lib/weeks";

const RECAP_INCLUDE = {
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
    orderBy: { createdAt: "asc" as const },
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
};

export async function GET(req: NextRequest) {
  const sessionMember = await getSessionMember();
  const { searchParams } = req.nextUrl;

  const timeframe = searchParams.get("timeframe");
  const platform = searchParams.get("platform");
  const memberId = searchParams.get("memberId");
  const monthYear = searchParams.get("monthYear");
  const weekNumberParam = searchParams.get("weekNumber");
  const q = searchParams.get("q")?.trim().toLowerCase() || "";

  const where: Record<string, unknown> = {};
  if (timeframe && timeframe !== "all") where.timeframe = timeframe;
  if (platform && platform !== "all") where.platform = platform;
  if (memberId && memberId !== "all") where.memberId = memberId;
  if (monthYear && monthYear !== "all") where.monthYear = monthYear;

  const [rows, allMonthsRows] = await Promise.all([
    prisma.recap.findMany({
      where,
      include: RECAP_INCLUDE,
      orderBy: { createdAt: "desc" },
    }),
    prisma.recap.findMany({
      select: { monthYear: true },
      distinct: ["monthYear"],
      orderBy: { monthYear: "desc" },
    }),
  ]);

  let recaps = rows.map((r) => toRecapDTO(r, sessionMember?.id));

  if (weekNumberParam && weekNumberParam !== "all") {
    const targetWeekNum = Number(weekNumberParam);
    const activeYm =
      monthYear && monthYear !== "all"
        ? monthYear
        : getCurrentCalendarWeek().monthYear;
    const parsedYm = parseMonthYear(activeYm);
    if (parsedYm && Number.isFinite(targetWeekNum)) {
      const targetWeek = getCalendarWeeksForMonth(
        parsedYm.year,
        parsedYm.monthIndex
      ).find((w) => w.weekNumber === targetWeekNum);
      if (targetWeek) {
        recaps = recaps.filter((r) => recapMatchesCalendarWeek(r, targetWeek));
      }
    }
  }

  if (q) {
    recaps = recaps.filter(
      (r) =>
        r.topArtist.toLowerCase().includes(q) ||
        r.topTrack.toLowerCase().includes(q) ||
        r.topGenre.toLowerCase().includes(q) ||
        r.member.displayName.toLowerCase().includes(q) ||
        r.member.username.toLowerCase().includes(q) ||
        (r.caption?.toLowerCase().includes(q) ?? false)
    );
  }

  return NextResponse.json({
    recaps,
    availableMonths: allMonthsRows.map((m) => m.monthYear),
  });
}

export async function POST(req: NextRequest) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Please connect with Discord before uploading a recap." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      platform?: string;
      timeframe?: string;
      periodLabel?: string;
      monthYear?: string;
      imageUrl?: string | null;
      topArtist?: string;
      topTrack?: string;
      topGenre?: string;
      totalMinutes?: number;
      totalStreams?: number;
      topArtists?: { name: string; minutes?: number; streams?: number }[];
      topTracks?: { title: string; artist: string; streams?: number }[];
      genres?: string[];
      caption?: string;
      rawJson?: string;
    };

    const platform = body.platform === "tunesimo" ? "tunesimo" : "stats.fm";
    const timeframe = body.timeframe === "monthly" ? "monthly" : "weekly";
    const periodLabel = body.periodLabel?.trim() || "Dec 2026";
    const monthYear = body.monthYear?.trim() || "2026-12";
    const topArtist = body.topArtist?.trim();
    const topTrack = body.topTrack?.trim();
    const topGenre = body.topGenre?.trim() || "Electronic";
    const totalMinutes = Math.max(0, Math.round(Number(body.totalMinutes) || 0));
    const totalStreams = Math.max(0, Math.round(Number(body.totalStreams) || 0));

    if (!topArtist || !topTrack) {
      return NextResponse.json(
        { error: "Top Artist and Top Track are required." },
        { status: 400 }
      );
    }

    const unlockCheck = checkWeekUnlockStatus(timeframe, periodLabel, monthYear);
    if (unlockCheck.locked) {
      return NextResponse.json(
        {
          error: `${unlockCheck.weekLabel || "This week"} is locked and unlocks on ${unlockCheck.unlocksOnLabel}.`,
        },
        { status: 403 }
      );
    }

    const topArtists = Array.isArray(body.topArtists) && body.topArtists.length > 0
      ? body.topArtists
      : [{ name: topArtist, minutes: Math.round(totalMinutes * 0.35) }];

    const topTracks = Array.isArray(body.topTracks) && body.topTracks.length > 0
      ? body.topTracks
      : [{ title: topTrack, artist: topArtist }];

    const genres = Array.isArray(body.genres) && body.genres.length > 0
      ? body.genres
      : [topGenre];

    const created = await prisma.recap.create({
      data: {
        memberId: sessionMember.id,
        platform,
        timeframe,
        periodLabel,
        monthYear,
        imageUrl: body.imageUrl || null,
        topArtist,
        topTrack,
        topGenre,
        totalMinutes,
        totalStreams,
        topArtistsJson: JSON.stringify(topArtists),
        topTracksJson: JSON.stringify(topTracks),
        genresJson: JSON.stringify(genres),
        caption: body.caption?.trim() || null,
        rawJson: body.rawJson || null,
      },
      include: RECAP_INCLUDE,
    });

    // Fire-and-forget Discord webhook notification (never blocks or fails recap save)
    void (async () => {
      try {
        const uploaderRow = await prisma.member.findUnique({
          where: { id: sessionMember.id },
          select: { discordId: true },
        });
        await sendRecapDiscordWebhook({
          id: created.id,
          platform: created.platform === "tunesimo" ? "tunesimo" : "stats.fm",
          timeframe: created.timeframe === "monthly" ? "monthly" : "weekly",
          periodLabel: created.periodLabel,
          monthYear: created.monthYear,
          imageUrl: created.imageUrl,
          topArtist: created.topArtist,
          topTrack: created.topTrack,
          topGenre: created.topGenre,
          totalMinutes: created.totalMinutes,
          totalStreams: created.totalStreams,
          caption: created.caption,
          createdAt: created.createdAt,
          uploader: {
            discordId: uploaderRow?.discordId || "",
            username: sessionMember.username,
            displayName: sessionMember.displayName,
            avatarUrl: sessionMember.avatarUrl,
          },
        });
      } catch (err) {
        console.error("[Discord Webhook] Dispatch error:", err);
      }
    })();

    return NextResponse.json(
      { recap: toRecapDTO(created, sessionMember.id) },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to save recap" }, { status: 400 });
  }
}
