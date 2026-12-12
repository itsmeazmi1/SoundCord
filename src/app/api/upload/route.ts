import crypto from "crypto";
import fs from "fs";
import path from "path";
import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { getSessionMember } from "@/lib/auth";

const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
};

const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const sessionMember = await getSessionMember();
  if (!sessionMember) {
    return NextResponse.json(
      { error: "Authentication required. Please log in with Discord." },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const kind = formData.get("kind") === "banner" ? "banner" : "recap";

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only PNG, JPG, and WebP images are supported." },
        { status: 400 }
      );
    }

    const maxBytes = kind === "banner" ? 4 * 1024 * 1024 : MAX_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error:
            kind === "banner"
              ? "Banner image must be under 4 MB."
              : "Image must be under 8 MB.",
        },
        { status: 400 }
      );
    }

    const prefix = kind === "banner" ? "banner" : "recap";
    const folder = kind === "banner" ? "banners" : "recaps";
    const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    // Production / Vercel Blob path when BLOB_READ_WRITE_TOKEN is configured
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`${folder}/${filename}`, file, {
        access: "public",
        contentType: file.type,
      });
      return NextResponse.json({ imageUrl: blob.url }, { status: 201 });
    }

    // Local development disk fallback
    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);

    return NextResponse.json(
      { imageUrl: `/api/uploads/${filename}` },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Upload] Error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
