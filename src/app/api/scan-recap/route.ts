import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";
import type { ScannedTrackInput } from "@/lib/catalogLookup";
import {
  normalizeAndResolveScan,
  runGeminiRecapScan,
  scanRecapFromImageUrl,
} from "@/lib/geminiScan";
import type { ExtractedRecapFields } from "@/lib/recapOcr";

const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const contentType = req.headers.get("content-type") || "";

  // Mode A: Client-side Tesseract.js OCR fallback OR imageUrl re-scan
  if (contentType.includes("application/json")) {
    try {
      const body = (await req.json()) as {
        ocrExtracted?: ExtractedRecapFields;
        imageUrl?: string;
      };

      if (body.imageUrl && apiKey) {
        const scanResult = await scanRecapFromImageUrl(
          body.imageUrl,
          apiKey,
          req.nextUrl.origin
        );
        if (scanResult) {
          return NextResponse.json({
            mode: "gemini_vision",
            configured: true,
            scanResult,
          });
        }
        return NextResponse.json(
          { error: "Could not scan this recap image right now." },
          { status: 502 }
        );
      }

      const ocr = body.ocrExtracted;
      if (!ocr) {
        return NextResponse.json({ error: "Missing ocrExtracted" }, { status: 400 });
      }

      const topArtists = (
        ocr.topArtists && ocr.topArtists.length > 0
          ? ocr.topArtists
          : ocr.topArtist
            ? [ocr.topArtist]
            : []
      ).map((name, idx) => ({ rank: idx + 1, name }));

      const topTracks: ScannedTrackInput[] =
        ocr.topTracks && ocr.topTracks.length > 0
          ? ocr.topTracks
          : ocr.topTrack
            ? [{ rawTitle: ocr.topTrack, rawArtist: ocr.topArtist || "" }]
            : [];

      const scanResult = await normalizeAndResolveScan({
        platform: ocr.platform,
        timeframe: ocr.timeframe,
        dateLabel: ocr.periodLabel,
        monthYear: ocr.monthYear,
        topArtists,
        topTracks,
        topGenre: ocr.topGenre,
        minutesPlayed: ocr.totalMinutes,
        artistsPlayed: ocr.artistsPlayed,
        tracksPlayed: ocr.totalStreams,
      });

      return NextResponse.json({
        mode: "client_ocr",
        configured: Boolean(apiKey),
        scanResult,
      });
    } catch {
      return NextResponse.json(
        { error: "Failed to resolve OCR fields" },
        { status: 400 }
      );
    }
  }

  // Mode B: Multipart image scan via Gemini Vision (falls back to client_ocr if GEMINI_API_KEY unset)
  if (!apiKey) {
    return NextResponse.json({
      mode: "client_ocr",
      configured: false,
    });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image format" },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be under 8 MB" },
        { status: 400 }
      );
    }

    const base64Data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const mimeType = file.type === "image/jpg" ? "image/jpeg" : file.type;

    const scanResult = await runGeminiRecapScan(base64Data, mimeType, apiKey);
    if (!scanResult) {
      return NextResponse.json({
        mode: "client_ocr",
        configured: true,
        fallback: true,
      });
    }

    return NextResponse.json({
      mode: "gemini_vision",
      configured: true,
      scanResult,
    });
  } catch {
    return NextResponse.json({
      mode: "client_ocr",
      configured: true,
      fallback: true,
    });
  }
}
