export interface BannerPreset {
  id: string;
  label: string;
  style: string;
}

export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: "neon-pulse",
    label: "Neon Pulse",
    style:
      "radial-gradient(circle at 18% 25%, rgba(29,185,84,0.55), transparent 52%), radial-gradient(circle at 82% 22%, rgba(88,101,242,0.55), transparent 55%), linear-gradient(135deg, #0d1612 0%, #121324 55%, #18181b 100%)",
  },
  {
    id: "midnight-vinyl",
    label: "Midnight Vinyl",
    style:
      "radial-gradient(circle at 75% 30%, rgba(236,72,153,0.45), transparent 55%), radial-gradient(circle at 20% 70%, rgba(99,102,241,0.42), transparent 55%), linear-gradient(125deg, #16111d 0%, #111320 55%, #18181b 100%)",
  },
  {
    id: "aurora-stage",
    label: "Aurora Stage",
    style:
      "radial-gradient(circle at 30% 20%, rgba(6,182,212,0.5), transparent 50%), radial-gradient(circle at 80% 75%, rgba(29,185,84,0.45), transparent 52%), linear-gradient(135deg, #0b181d 0%, #111b19 60%, #18181b 100%)",
  },
  {
    id: "solar-encore",
    label: "Solar Encore",
    style:
      "radial-gradient(circle at 22% 30%, rgba(245,158,11,0.5), transparent 52%), radial-gradient(circle at 80% 25%, rgba(244,63,94,0.45), transparent 52%), linear-gradient(135deg, #1d140e 0%, #1c1218 55%, #18181b 100%)",
  },
  {
    id: "ultraviolet",
    label: "Ultraviolet",
    style:
      "radial-gradient(circle at 25% 20%, rgba(168,85,247,0.55), transparent 52%), radial-gradient(circle at 78% 70%, rgba(88,101,242,0.5), transparent 52%), linear-gradient(135deg, #171126 0%, #121324 60%, #18181b 100%)",
  },
  {
    id: "obsidian-studio",
    label: "Obsidian Studio",
    style:
      "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.14), transparent 60%), linear-gradient(180deg, #27272a 0%, #141417 65%, #121212 100%)",
  },
];

export const ACCENT_SWATCHES = [
  { hex: "#1DB954", name: "Spotify Green" },
  { hex: "#5865F2", name: "Discord Blurple" },
  { hex: "#F43F5E", name: "Neon Rose" },
  { hex: "#A855F7", name: "Ultraviolet" },
  { hex: "#06B6D4", name: "Electric Cyan" },
  { hex: "#F59E0B", name: "Amber Gold" },
] as const;

export function resolveBannerStyle(
  bannerUrl: string | null | undefined,
  fallbackColor: string
): { isImage: boolean; imageUrl?: string; backgroundStyle?: string } {
  if (bannerUrl) {
    if (bannerUrl.startsWith("preset:")) {
      const id = bannerUrl.slice("preset:".length);
      const preset = BANNER_PRESETS.find((p) => p.id === id);
      if (preset) {
        return { isImage: false, backgroundStyle: preset.style };
      }
    } else if (
      /^https?:\/\//i.test(bannerUrl) ||
      bannerUrl.startsWith("/api/uploads/") ||
      bannerUrl.startsWith("/")
    ) {
      return { isImage: true, imageUrl: bannerUrl };
    }
  }

  return {
    isImage: false,
    backgroundStyle: `linear-gradient(135deg, ${fallbackColor || "#5865F2"}88, #18181b 85%)`,
  };
}
