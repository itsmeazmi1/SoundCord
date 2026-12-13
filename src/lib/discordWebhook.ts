import fs from "fs";
import path from "path";
import { formatWebhookTimeframeValue } from "./weeks";

export interface WebhookRecapPayload {
  id: string;
  platform: "tunesimo" | "stats.fm" | "spotify_listening_stats";
  timeframe: "weekly" | "monthly";
  periodLabel: string;
  monthYear?: string;
  imageUrl: string | null;
  topArtist: string;
  topTrack: string;
  topGenre: string;
  totalMinutes: number;
  totalStreams: number;
  caption: string | null;
  createdAt: Date;
  uploader: {
    discordId: string;
    username: string;
    displayName: string;
    avatarUrl: string;
  };
}

function getLocalUploadFile(
  imageUrl: string | null
): { filename: string; buffer: Buffer; mimeType: string } | null {
  if (!imageUrl) return null;

  let safeName: string | null = null;
  if (imageUrl.startsWith("/api/uploads/")) {
    safeName = path.basename(imageUrl.slice("/api/uploads/".length));
  } else if (imageUrl.startsWith("/uploads/")) {
    safeName = path.basename(imageUrl.slice("/uploads/".length));
  }

  if (!safeName) return null;

  const filePath = path.join(process.cwd(), "public", "uploads", safeName);
  if (!fs.existsSync(filePath)) return null;

  const ext = path.extname(safeName).toLowerCase();
  const mimeType =
    ext === ".png"
      ? "image/png"
      : ext === ".webp"
        ? "image/webp"
        : "image/jpeg";

  return {
    filename: safeName,
    buffer: fs.readFileSync(filePath),
    mimeType,
  };
}

export async function sendRecapDiscordWebhook(
  recap: WebhookRecapPayload
): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  try {
    const siteBase = (
      process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
    ).replace(/\/+$/, "");
    const recapLink = `${siteBase}/?recap=${encodeURIComponent(recap.id)}`;

    const isTunesimo = recap.platform === "tunesimo";
    const isSpotifyWeekly = recap.platform === "spotify_listening_stats";
    const platformLabel = isTunesimo
      ? "Tunesimo"
      : isSpotifyWeekly
        ? "Spotify Listening Stats"
        : "stats.fm";
    const timeframeLabel = recap.timeframe === "monthly" ? "Monthly" : "Weekly";
    const embedColor = isTunesimo ? 0x8b5cf6 : isSpotifyWeekly ? 0x1db954 : 0x3b82f6;

    const isSnowflake = /^\d{15,22}$/.test(recap.uploader.discordId);
    const content = isSnowflake
      ? `🎧 <@${recap.uploader.discordId}> just archived a new **${timeframeLabel}** ${platformLabel} recap!`
      : `🎧 **@${recap.uploader.username}** just archived a new **${timeframeLabel}** ${platformLabel} recap!`;

    const author: { name: string; url: string; icon_url?: string } = {
      name: `@${recap.uploader.username} shared a new ${timeframeLabel} recap!`,
      url: recapLink,
    };
    if (/^https?:\/\//i.test(recap.uploader.avatarUrl)) {
      author.icon_url = recap.uploader.avatarUrl;
    }

    const localAttachment = getLocalUploadFile(recap.imageUrl);
    const externalImageUrl =
      !localAttachment &&
      recap.imageUrl &&
      /^https?:\/\//i.test(recap.imageUrl) &&
      !recap.imageUrl.includes("localhost")
        ? recap.imageUrl
        : null;

    const descriptionParts: string[] = [];
    if (recap.caption) {
      descriptionParts.push(`> "${recap.caption}"`);
    }
    descriptionParts.push(
      `🔗 [Open recap on RecapPium to react & comment](${recapLink})`
    );

    const embed: Record<string, unknown> = {
      color: embedColor,
      author,
      title: `${recap.topArtist} — ${recap.topTrack}`,
      url: recapLink,
      description: descriptionParts.join("\n\n"),
      fields: [
        { name: "Platform", value: platformLabel, inline: true },
        {
          name: "Timeframe / Date",
          value: formatWebhookTimeframeValue(
            recap.timeframe,
            recap.periodLabel,
            recap.monthYear
          ),
          inline: true,
        },
        { name: "Top Genre", value: recap.topGenre, inline: true },
        { name: "Top Artist", value: recap.topArtist, inline: true },
        { name: "Top Track", value: recap.topTrack, inline: true },
        {
          name: "Listening Stats",
          value: isSpotifyWeekly
            ? `${recap.totalMinutes.toLocaleString()} mins`
            : `${recap.totalMinutes.toLocaleString()} mins • ${recap.totalStreams.toLocaleString()} streams`,
          inline: true,
        },
      ],
      timestamp: recap.createdAt.toISOString(),
      footer: {
        text: "RecapPium • #music-recaps",
      },
    };

    if (localAttachment) {
      embed.image = { url: `attachment://${localAttachment.filename}` };
    } else if (externalImageUrl) {
      embed.image = { url: externalImageUrl };
    }

    const payloadJson = {
      content,
      allowed_mentions: isSnowflake
        ? { users: [recap.uploader.discordId] }
        : { parse: [] },
      embeds: [embed],
    };

    if (localAttachment) {
      const form = new FormData();
      form.append("payload_json", JSON.stringify(payloadJson));
      const blob = new Blob([new Uint8Array(localAttachment.buffer)], {
        type: localAttachment.mimeType,
      });
      form.append("files[0]", blob, localAttachment.filename);

      const res = await fetch(webhookUrl, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        console.error(
          `[Discord Webhook] Multipart send failed (${res.status}):`,
          await res.text().catch(() => "")
        );
      }
      return;
    }

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payloadJson),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(
        `[Discord Webhook] JSON send failed (${res.status}):`,
        await res.text().catch(() => "")
      );
    }
  } catch (err) {
    console.error("[Discord Webhook] Error sending recap notification:", err);
  }
}
