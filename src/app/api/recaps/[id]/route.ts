import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import { PUBLIC_MEMBER_SELECT, toRecapDTO } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  enrichRecapsWithCatalog,
  enrichTopTracksList,
} from "@/lib/recapEnricher";

const RECAP_INCLUDE = {
  member: {
    select: PUBLIC_MEMBER_SELECT,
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

  const [enriched] = await enrichRecapsWithCatalog([
    toRecapDTO(recap, sessionMember?.id),
  ]);

  return NextResponse.json({ recap: enriched });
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
      topArtists?: { name: string; minutes?: number; imageUrl?: string }[];
      topTracks?: { title: string; artist: string; streams?: number; artworkUrl?: string }[];
      genres?: string[];
      caption?: string | null;
    };

    const nextPlatform =
      body.platform === "tunesimo"
        ? "tunesimo"
        : body.platform === "spotify_listening_stats"
          ? "spotify_listening_stats"
          : body.platform === "stats.fm"
            ? "stats.fm"
            : existing.platform;
    const isSpotifyWeekly = nextPlatform === "spotify_listening_stats";
    const nextTopArtist = body.topArtist?.trim() || existing.topArtist;
    const nextTopTrack = body.topTrack?.trim() || existing.topTrack;
    const nextTopGenre = body.topGenre?.trim() || existing.topGenre;
    const nextMinutes =
      body.totalMinutes !== undefined
        ? Math.max(0, Math.round(Number(body.totalMinutes) || 0))
        : existing.totalMinutes;
    const nextStreams = isSpotifyWeekly
      ? 0
      : body.totalStreams !== undefined
        ? Math.max(0, Math.round(Number(body.totalStreams) || 0))
        : existing.totalStreams;

    let topArtistsJsonUpdate: string | undefined;
    let candidateArtistsForTracks: string[] = [];
    if (Array.isArray(body.topArtists)) {
      const cleanedArtists = body.topArtists
        .filter((a) => a.name?.trim())
        .slice(0, 5)
        .map((a, idx) => ({
          name: a.name.trim(),
          ...(isSpotifyWeekly
            ? {}
            : {
                minutes:
                  typeof a.minutes === "number" && a.minutes > 0
                    ? Math.round(a.minutes)
                    : Math.max(
                        60,
                        Math.round((nextMinutes || 1000) * Math.max(0.08, 0.35 - idx * 0.06))
                      ),
              }),
          ...(a.imageUrl?.trim() ? { imageUrl: a.imageUrl.trim() } : {}),
        }));
      if (cleanedArtists.length > 0) {
        topArtistsJsonUpdate = JSON.stringify(cleanedArtists);
        candidateArtistsForTracks = cleanedArtists.map((a) => a.name);
      }
    }

    let topTracksJsonUpdate: string | undefined;
    if (Array.isArray(body.topTracks)) {
      const cleanedTracks = body.topTracks
        .filter((t) => t.title?.trim())
        .slice(0, 5)
        .map((t) => ({
          title: t.title.trim(),
          artist: isSpotifyWeekly
            ? t.artist?.trim() || ""
            : t.artist?.trim() || nextTopArtist,
          ...(!isSpotifyWeekly &&
          typeof t.streams === "number" &&
          t.streams > 0
            ? { streams: Math.round(t.streams) }
            : {}),
          ...(t.artworkUrl?.trim() ? { artworkUrl: t.artworkUrl.trim() } : {}),
        }));
      if (cleanedTracks.length > 0) {
        const { tracks: enrichedTracks } = await enrichTopTracksList(
          cleanedTracks,
          nextTopArtist,
          {
            platform: nextPlatform,
            candidateArtists: candidateArtistsForTracks,
          }
        );
        topTracksJsonUpdate = JSON.stringify(enrichedTracks);
      }
    }

    const updated = await prisma.recap.update({
      where: { id },
      data: {
        platform: nextPlatform,
        timeframe:
          body.timeframe === "weekly"
            ? "weekly"
            : body.timeframe === "monthly"
              ? "monthly"
              : existing.timeframe,
        periodLabel: body.periodLabel?.trim() || existing.periodLabel,
        monthYear: body.monthYear?.trim() || existing.monthYear,
        topArtist: nextTopArtist,
        topTrack: nextTopTrack,
        topGenre: nextTopGenre,
        totalMinutes: nextMinutes,
        totalStreams: nextStreams,
        ...(topArtistsJsonUpdate ? { topArtistsJson: topArtistsJsonUpdate } : {}),
        ...(topTracksJsonUpdate ? { topTracksJson: topTracksJsonUpdate } : {}),
        ...(Array.isArray(body.genres) && body.genres.length > 0
          ? { genresJson: JSON.stringify(body.genres) }
          : {}),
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
