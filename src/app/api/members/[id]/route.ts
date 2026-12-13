import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { computeMemberBadges } from "@/lib/badges";
import { computeDeduplicatedMemberMinutes, safeParseJson } from "@/lib/insights";
import { PUBLIC_MEMBER_SELECT, toMemberSummary, toRecapDTO } from "@/lib/mappers";
import { cleanNameHex, resolveNameFont } from "@/lib/nameStyle";
import { prisma } from "@/lib/prisma";
import { enrichRecapsWithCatalog } from "@/lib/recapEnricher";
import type { FavAlbum, FavArtist, FavSong, SocialLinks } from "@/lib/types";

function cleanUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 500);
  return undefined;
}

function cleanYoutubeId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return null;
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function clampHalf(raw: unknown, min: number, max: number, fallback: number): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.min(max, Math.max(min, num));
  return Math.round(clamped * 2) / 2;
}

function cleanBannerUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("preset:") && /^preset:[a-z0-9-]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/api/uploads/")) {
    return trimmed.slice(0, 500);
  }
  return null;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionMember = await getSessionMember();

  const member = await prisma.member.findFirst({
    where: {
      OR: [{ id }, { discordId: id }],
    },
    select: {
      ...PUBLIC_MEMBER_SELECT,
      recaps: {
        orderBy: { createdAt: "desc" },
        include: {
          member: {
            select: PUBLIC_MEMBER_SELECT,
          },
          reactions: { select: { emoji: true, memberId: true } },
          comments: {
            orderBy: { createdAt: "asc" },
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
        },
      },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  let totalStreams = 0;
  let weeklyCount = 0;
  let monthlyCount = 0;
  let tunesimoCount = 0;
  let statsfmCount = 0;
  let reactionsReceived = 0;

  const genreMap = new Map<string, number>();
  const artistMap = new Map<string, number>();

  for (const r of member.recaps) {
    totalStreams += r.totalStreams;
    if (r.timeframe === "weekly") weeklyCount += 1;
    else monthlyCount += 1;
    if (r.platform === "tunesimo") tunesimoCount += 1;
    else if (r.platform === "stats.fm") statsfmCount += 1;
    reactionsReceived += r.reactions.length;

    const genres = new Set([
      r.topGenre,
      ...safeParseJson<string[]>(r.genresJson, []),
    ]);
    for (const g of genres) {
      if (g) genreMap.set(g, (genreMap.get(g) ?? 0) + 1);
    }

    if (r.topArtist) {
      artistMap.set(r.topArtist, (artistMap.get(r.topArtist) ?? 0) + 1);
    }
  }

  const totalMinutes = computeDeduplicatedMemberMinutes(member.recaps);

  const badges = computeMemberBadges({
    joinedAt: member.joinedAt,
    totalMinutes,
    recapCount: member.recaps.length,
    uniqueGenresCount: genreMap.size,
    tunesimoCount,
    statsfmCount,
    reactionsReceived,
  });

  return NextResponse.json({
    profile: {
      ...toMemberSummary(member),
      stats: {
        totalRecaps: member.recaps.length,
        totalMinutes,
        totalStreams,
        weeklyCount,
        monthlyCount,
        topGenres: Array.from(genreMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([name, count]) => ({ name, count })),
        topArtists: Array.from(artistMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([name, count]) => ({ name, count })),
        reactionsReceived,
      },
      badges,
      recaps: await enrichRecapsWithCatalog(
        member.recaps.map((r) => toRecapDTO(r, sessionMember?.id))
      ),
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const targetMember = await prisma.member.findFirst({
    where: {
      OR: [{ id }, { discordId: id }],
    },
    select: { id: true },
  });

  if (!targetMember) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (targetMember.id !== sessionMember.id) {
    return NextResponse.json(
      { error: "You can only edit your own profile." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as {
      bannerUrl?: string | null;
      accentColor?: string;
      bio?: string;
      vibeTag?: string | null;
      nameFont?: string;
      nameGradientStart?: string | null;
      nameGradientEnd?: string | null;
      favSong?: FavSong | null;
      favArtist?: FavArtist | null;
      favAlbum?: FavAlbum | null;
      socialLinks?: SocialLinks | null;
    };

    const accentColor =
      typeof body.accentColor === "string" &&
      /^#[0-9a-f]{6}$/i.test(body.accentColor.trim())
        ? body.accentColor.trim()
        : "#1DB954";

    const bio =
      typeof body.bio === "string" ? body.bio.trim().slice(0, 160) : "";

    const vibeTag =
      typeof body.vibeTag === "string" && body.vibeTag.trim()
        ? body.vibeTag.trim().slice(0, 32)
        : null;

    const nameFont = resolveNameFont(body.nameFont);
    const rawGradStart = cleanNameHex(body.nameGradientStart);
    const rawGradEnd = cleanNameHex(body.nameGradientEnd);
    const nameGradientStart = rawGradStart && rawGradEnd ? rawGradStart : null;
    const nameGradientEnd = rawGradStart && rawGradEnd ? rawGradEnd : null;

    const favSongYoutubeId = body.favSong
      ? cleanYoutubeId(body.favSong.youtubeId)
      : null;
    const favoriteSongDurationSec = body.favSong
      ? clampInt(body.favSong.durationSec, 30, 3600, 240)
      : 240;
    const preciseClipLength = body.favSong
      ? clampHalf(body.favSong.clipLength, 5, 30, 30)
      : 30;
    const maxClipStart = Math.max(0, favoriteSongDurationSec - preciseClipLength);
    const preciseClipStart = body.favSong
      ? clampHalf(body.favSong.clipStart, 0, maxClipStart, 0)
      : 0;
    const favoriteSongClipLength = Math.round(preciseClipLength);
    const favoriteSongClipStart = Math.round(preciseClipStart);

    const favSong: FavSong | null =
      body.favSong && body.favSong.title?.trim() && body.favSong.artist?.trim()
        ? {
            title: body.favSong.title.trim().slice(0, 140),
            artist: body.favSong.artist.trim().slice(0, 140),
            artworkUrl: cleanUrl(body.favSong.artworkUrl),
            previewUrl: cleanUrl(body.favSong.previewUrl),
            youtubeId: favSongYoutubeId,
            durationSec: favoriteSongDurationSec,
            clipStart: preciseClipStart,
            clipLength: preciseClipLength,
          }
        : null;

    const favArtist: FavArtist | null =
      body.favArtist && body.favArtist.name?.trim()
        ? {
            name: body.favArtist.name.trim().slice(0, 120),
            imageUrl: cleanUrl(body.favArtist.imageUrl),
          }
        : null;

    const favAlbum: FavAlbum | null =
      body.favAlbum && body.favAlbum.title?.trim() && body.favAlbum.artist?.trim()
        ? {
            title: body.favAlbum.title.trim().slice(0, 140),
            artist: body.favAlbum.artist.trim().slice(0, 140),
            artworkUrl: cleanUrl(body.favAlbum.artworkUrl),
          }
        : null;

    const socialLinks: SocialLinks | null = body.socialLinks
      ? {
          spotify: cleanUrl(body.socialLinks.spotify),
          statsfm: cleanUrl(body.socialLinks.statsfm),
          lastfm: cleanUrl(body.socialLinks.lastfm),
        }
      : null;

    const hasAnySocial = Boolean(
      socialLinks?.spotify || socialLinks?.statsfm || socialLinks?.lastfm
    );

    const updated = await prisma.member.update({
      where: { id: targetMember.id },
      data: {
        bannerUrl: cleanBannerUrl(body.bannerUrl),
        accentColor,
        bio,
        vibeTag,
        nameFont,
        nameGradientStart,
        nameGradientEnd,
        favSongJson: favSong ? JSON.stringify(favSong) : null,
        favoriteSongYoutubeId: favSong ? favSongYoutubeId : null,
        favoriteSongDurationSec,
        favoriteSongClipStart,
        favoriteSongClipLength,
        favArtistJson: favArtist ? JSON.stringify(favArtist) : null,
        favAlbumJson: favAlbum ? JSON.stringify(favAlbum) : null,
        socialLinksJson: hasAnySocial ? JSON.stringify(socialLinks) : null,
      },
      select: PUBLIC_MEMBER_SELECT,
    });

    return NextResponse.json({ member: toMemberSummary(updated) });
  } catch (err) {
    console.error("[Profile PATCH] Error:", err);
    return NextResponse.json(
      { error: "Could not save profile changes." },
      { status: 400 }
    );
  }
}
