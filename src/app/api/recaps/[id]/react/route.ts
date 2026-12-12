import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { buildReactionSummaries } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

const ALLOWED_EMOJIS = new Set(["🔥", "🎧", "💀", "💯"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Connect with Discord to react to recaps." },
      { status: 401 }
    );
  }

  const { id: recapId } = await context.params;
  const body = (await req.json()) as { emoji?: string };
  const emoji = body.emoji || "";

  if (!ALLOWED_EMOJIS.has(emoji)) {
    return NextResponse.json({ error: "Invalid reaction emoji" }, { status: 400 });
  }

  const existing = await prisma.reaction.findUnique({
    where: {
      recapId_memberId_emoji: {
        recapId,
        memberId: sessionMember.id,
        emoji,
      },
    },
  });

  if (existing) {
    await prisma.reaction.delete({ where: { id: existing.id } });
  } else {
    await prisma.reaction.create({
      data: {
        recapId,
        memberId: sessionMember.id,
        emoji,
      },
    });
  }

  const updated = await prisma.reaction.findMany({
    where: { recapId },
    select: { emoji: true, memberId: true },
  });

  return NextResponse.json({
    reactions: buildReactionSummaries(updated, sessionMember.id),
  });
}
