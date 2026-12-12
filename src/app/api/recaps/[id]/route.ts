import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { toRecapDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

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

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionMember = await getSessionMember();

  const recap = await prisma.recap.findUnique({
    where: { id },
    include: RECAP_INCLUDE,
  });

  if (!recap) {
    return NextResponse.json({ error: "Recap not found" }, { status: 404 });
  }

  return NextResponse.json({ recap: toRecapDTO(recap, sessionMember?.id) });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.recap.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Recap not found" }, { status: 404 });
  }
  if (existing.memberId !== sessionMember.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only edit your own recaps." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as {
      platform?: string;
      timeframe?: string;
      periodLabel?: string;
      monthYear?: string;
      topArtist?: string;
      topTrack?: string;
      topGenre?: string;
      totalMinutes?: number;
      totalStreams?: number;
      caption?: string | null;
    };

    const updated = await prisma.recap.update({
      where: { id },
      data: {
        platform:
          body.platform === "tunesimo"
            ? "tunesimo"
            : body.platform === "stats.fm"
              ? "stats.fm"
              : existing.platform,
        timeframe:
          body.timeframe === "weekly"
            ? "weekly"
            : body.timeframe === "monthly"
              ? "monthly"
              : existing.timeframe,
        periodLabel: body.periodLabel?.trim() || existing.periodLabel,
        monthYear: body.monthYear?.trim() || existing.monthYear,
        topArtist: body.topArtist?.trim() || existing.topArtist,
        topTrack: body.topTrack?.trim() || existing.topTrack,
        topGenre: body.topGenre?.trim() || existing.topGenre,
        totalMinutes:
          body.totalMinutes !== undefined
            ? Math.max(0, Math.round(Number(body.totalMinutes) || 0))
            : existing.totalMinutes,
        totalStreams:
          body.totalStreams !== undefined
            ? Math.max(0, Math.round(Number(body.totalStreams) || 0))
            : existing.totalStreams,
        caption:
          body.caption !== undefined
            ? body.caption?.trim() || null
            : existing.caption,
      },
      include: RECAP_INCLUDE,
    });

    return NextResponse.json({ recap: toRecapDTO(updated, sessionMember.id) });
  } catch {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const recap = await prisma.recap.findUnique({ where: { id } });
  if (!recap) {
    return NextResponse.json({ error: "Recap not found" }, { status: 404 });
  }
  if (recap.memberId !== sessionMember.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only delete your own recaps." },
      { status: 403 }
    );
  }

  await prisma.recap.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
