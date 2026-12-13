export type NameFontId =
  | "modern"
  | "sakura"
  | "medieval"
  | "8bit"
  | "editorial";

export interface NameFontOption {
  id: NameFontId;
  label: string;
  tagline: string;
  fontClass: string;
  fontFamily: string;
}

export const NAME_FONT_OPTIONS: NameFontOption[] = [
  {
    id: "modern",
    label: "Modern",
    tagline: "Sleek geometric sans",
    fontClass: "font-nameModern font-bold",
    fontFamily: "var(--font-modern), system-ui, sans-serif",
  },
  {
    id: "sakura",
    label: "Sakura",
    tagline: "Bubbly & rounded",
    fontClass: "font-nameSakura font-normal tracking-wide",
    fontFamily: "var(--font-sakura), cursive, sans-serif",
  },
  {
    id: "medieval",
    label: "Medieval",
    tagline: "Gothic blackletter",
    fontClass: "font-nameMedieval font-normal tracking-wider",
    fontFamily: "var(--font-medieval), Georgia, serif",
  },
  {
    id: "8bit",
    label: "8-Bit",
    tagline: "Retro pixel arcade",
    fontClass: "font-name8bit font-normal text-[0.72em] leading-relaxed",
    fontFamily: "var(--font-8bit), ui-monospace, monospace",
  },
  {
    id: "editorial",
    label: "Editorial",
    tagline: "Magazine italic serif",
    fontClass: "font-nameEditorial font-extrabold italic tracking-tight",
    fontFamily: "var(--font-editorial), Georgia, serif",
  },
];

export interface NameGradientPreset {
  id: string;
  label: string;
  start: string;
  end: string;
}

export const NAME_GRADIENT_PRESETS: NameGradientPreset[] = [
  {
    id: "midnight-electric",
    label: "Midnight Electric",
    start: "#8B5CF6",
    end: "#3B82F6",
  },
  {
    id: "sakura-blossom",
    label: "Sakura Blossom",
    start: "#F472B6",
    end: "#C084FC",
  },
  {
    id: "royal-gold",
    label: "Royal Gold",
    start: "#F59E0B",
    end: "#EF4444",
  },
  {
    id: "cyber-mint",
    label: "Cyber Mint",
    start: "#06B6D4",
    end: "#10B981",
  },
];

const VALID_NAME_FONTS = new Set<NameFontId>([
  "modern",
  "sakura",
  "medieval",
  "8bit",
  "editorial",
]);

export function resolveNameFont(raw: unknown): NameFontId {
  if (typeof raw === "string") {
    const trimmed = raw.trim().toLowerCase() as NameFontId;
    if (VALID_NAME_FONTS.has(trimmed)) return trimmed;
  }
  return "modern";
}

export function cleanNameHex(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(trimmed) ? trimmed : null;
}

export function getNameFontMeta(fontId: unknown): NameFontOption {
  const resolved = resolveNameFont(fontId);
  return (
    NAME_FONT_OPTIONS.find((opt) => opt.id === resolved) ?? NAME_FONT_OPTIONS[0]
  );
}
