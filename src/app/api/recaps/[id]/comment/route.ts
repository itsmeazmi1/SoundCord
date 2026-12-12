import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Connect with Discord to comment on recaps." },
      { status: 401 }
    );
  }

  const { id: recapId } = await context.params;
  const body = (await req.json()) as { content?: string };
  const content = body.content?.trim() || "";

  if (!content || content.length > 280) {
    return NextResponse.json(
      { error: "Comment must be between 1 and 280 characters." },
      { status: 400 }
    );
  }

  const comment = await prisma.comment.create({
    data: {
      recapId,
      memberId: sessionMember.id,
      content,
    },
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
  });

  return NextResponse.json(
    {
      comment: {
        id: comment.id,
        recapId: comment.recapId,
        memberId: comment.memberId,
        content: comment.content,
        createdAt: comment.createdAt.toISOString(),
        member: comment.member,
      },
    },
    { status: 201 }
  );
}
