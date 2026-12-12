import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getDiscordGuildId,
  getSessionCookieOptions,
  isDiscordOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface DiscordUserResponse {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  accent_color?: number | null;
}

interface DiscordGuild {
  id: string;
  name: string;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const returnedState = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  const clearStateAndRedirect = (url: string) => {
    const res = NextResponse.redirect(new URL(url, req.url));
    res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return res;
  };

  if (!isDiscordOAuthConfigured()) {
    return clearStateAndRedirect("/?auth_error=missing_oauth_config");
  }

  if (!code || !returnedState || !expectedState || returnedState !== expectedState) {
    return clearStateAndRedirect("/?auth_error=oauth_state_invalid");
  }

  const clientId = process.env.DISCORD_CLIENT_ID!.trim();
  const clientSecret = process.env.DISCORD_CLIENT_SECRET!.trim();
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI?.trim() ||
    `${req.nextUrl.origin}/api/auth/callback/discord`;

  const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    return clearStateAndRedirect("/?auth_error=token_exchange_failed");
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return clearStateAndRedirect("/?auth_error=token_exchange_failed");
  }

  const userRes = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    return clearStateAndRedirect("/?auth_error=discord_user_failed");
  }

  const discordUser = (await userRes.json()) as DiscordUserResponse;

  // Optional Discord Server Gate (DISCORD_GUILD_ID)
  const requiredGuildId = getDiscordGuildId();
  if (requiredGuildId) {
    const guildsRes = await fetch("https://discord.com/api/users/@me/guilds", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!guildsRes.ok) {
      return clearStateAndRedirect("/?auth_error=guild_check_failed");
    }
    const guilds = (await guildsRes.json()) as DiscordGuild[];
    const isMemberOfServer = guilds.some((g) => g.id === requiredGuildId);
    if (!isMemberOfServer) {
      return clearStateAndRedirect("/?auth_error=guild_required");
    }
  }

  const avatarUrl = discordUser.avatar
    ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png?size=256`
    : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(discordUser.id) % 5n)}.png`;

  const bannerColor = discordUser.accent_color
    ? `#${discordUser.accent_color.toString(16).padStart(6, "0")}`
    : "#5865F2";

  const member = await prisma.member.upsert({
    where: { discordId: discordUser.id },
    update: {
      username: discordUser.username,
      displayName: discordUser.global_name || discordUser.username,
      avatarUrl,
      bannerColor,
    },
    create: {
      discordId: discordUser.id,
      username: discordUser.username,
      displayName: discordUser.global_name || discordUser.username,
      avatarUrl,
      bannerColor,
      roleLabel: "Member",
      favoritePlatform: "stats.fm",
      bio: "Verified Discord community member.",
    },
  });

  const token = createSessionToken(member.id);
  const res = NextResponse.redirect(new URL("/", req.url));
  res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
