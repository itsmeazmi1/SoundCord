import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "recappium_session";
export const OAUTH_STATE_COOKIE_NAME = "recappium_oauth_state";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function getEncryptionKey(): Buffer {
  const secret = process.env.AUTH_SECRET || "soundcord-local-dev-secret-change-me-32bytes";
  return crypto.createHash("sha256").update(secret).digest();
}

export function isDiscordOAuthConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID?.trim() &&
      process.env.DISCORD_CLIENT_SECRET?.trim()
  );
}

export function getDiscordGuildId(): string | null {
  const id = process.env.DISCORD_GUILD_ID?.trim();
  return id || null;
}

export function getSessionCookieOptions(maxAgeSeconds = 60 * 60 * 24 * 14) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function createSessionToken(memberId: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const payload = JSON.stringify({
    memberId,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  });

  const encrypted = Buffer.concat([
    cipher.update(payload, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const authTag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");

    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      iv
    );
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as {
      memberId?: unknown;
      exp?: unknown;
    };

    if (typeof parsed.memberId !== "string") return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;

    return parsed.memberId;
  } catch {
    return null;
  }
}

export async function getSessionMember() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const memberId = verifySessionToken(token);
  if (!memberId) return null;

  return prisma.member.findUnique({
    where: { id: memberId },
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
  });
}
