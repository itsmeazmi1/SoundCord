import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getDiscordGuildId,
  getSessionCookieOptions,
  isDiscordOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (!isDiscordOAuthConfigured()) {
    return NextResponse.redirect(new URL("/?auth_error=missing_oauth_config", req.url));
  }

  const clientId = process.env.DISCORD_CLIENT_ID!.trim();
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI?.trim() ||
    `${req.nextUrl.origin}/api/auth/callback/discord`;

  const state = crypto.randomBytes(24).toString("base64url");
  const scopes = getDiscordGuildId() ? "identify guilds" : "identify";

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: scopes,
    state,
    prompt: "consent",
  });

  const res = NextResponse.redirect(
    `https://discord.com/api/oauth2/authorize?${params.toString()}`
  );

  res.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    ...getSessionCookieOptions(600),
  });

  return res;
}
