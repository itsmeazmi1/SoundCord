import { NextResponse } from "next/server";
import {
  getDiscordGuildId,
  getSessionMember,
  isDiscordOAuthConfigured,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { toMemberSummary } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const sessionMember = await getSessionMember();
  const recapCount = sessionMember
    ? await prisma.recap.count({ where: { memberId: sessionMember.id } })
    : 0;

  return NextResponse.json({
    member: sessionMember ? toMemberSummary(sessionMember) : null,
    recapCount,
    discordOAuthConfigured: isDiscordOAuthConfigured(),
    guildGateEnabled: Boolean(getDiscordGuildId()),
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
