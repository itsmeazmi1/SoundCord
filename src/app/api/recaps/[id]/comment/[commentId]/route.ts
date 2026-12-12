import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: recapId, commentId } = await context.params;
  const existing = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!existing || existing.recapId !== recapId) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }
  if (existing.memberId !== sessionMember.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only edit your own comments." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as { content?: string };
  const content = body.content?.trim() || "";
  if (!content || content.length > 280) {
    return NextResponse.json(
      { error: "Comment must be between 1 and 280 characters." },
      { status: 400 }
    );
  }

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { content },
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

  return NextResponse.json({
    comment: {
      id: updated.id,
      recapId: updated.recapId,
      memberId: updated.memberId,
      content: updated.content,
      createdAt: updated.createdAt.toISOString(),
      member: updated.member,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: recapId, commentId } = await context.params;
  const existing = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!existing || existing.recapId !== recapId) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }
  if (existing.memberId !== sessionMember.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only delete your own comments." },
      { status: 403 }
    );
  }

  await prisma.comment.delete({ where: { id: commentId } });
  return NextResponse.json({ ok: true });
}
