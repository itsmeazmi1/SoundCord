import fs from "fs";
import path from "path";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function writeAvatarSvg(
  filename: string,
  initials: string,
  bgFrom: string,
  bgTo: string,
  accent: string
): string {
  const dir = path.join(process.cwd(), "public", "avatars");
  fs.mkdirSync(dir, { recursive: true });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgFrom}" />
      <stop offset="100%" stop-color="${bgTo}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="25%" r="60%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="256" height="256" rx="128" fill="url(#bg)" />
  <rect width="256" height="256" rx="128" fill="url(#glow)" />
  <circle cx="128" cy="128" r="118" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="3" />
  <path d="M44 196 Q128 156 212 196" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" opacity="0.55" />
  <text x="128" y="144" text-anchor="middle" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="86" font-weight="800" fill="#ffffff" letter-spacing="-2">${escapeXml(initials)}</text>
</svg>`;

  fs.writeFileSync(path.join(dir, filename), svg, "utf8");
  return `/avatars/${filename}`;
}

export interface RecapSvgSpec {
  filename: string;
  platform: "tunesimo" | "stats.fm";
  timeframe: "weekly" | "monthly";
  periodLabel: string;
  username: string;
  topArtist: string;
  topTrack: string;
  topGenre: string;
  totalMinutes: number;
  totalStreams: number;
  topArtists: { name: string; minutes?: number }[];
  topTracks: { title: string; artist: string }[];
}

export function writeRecapGraphicSvg(spec: RecapSvgSpec): string {
  const dir = path.join(process.cwd(), "public", "recaps");
  fs.mkdirSync(dir, { recursive: true });

  const isTunesimo = spec.platform === "tunesimo";
  const accent = isTunesimo ? "#EC4899" : "#1DB954";
  const secondary = isTunesimo ? "#8B5CF6" : "#5865F2";
  const badgeText = isTunesimo ? "TUNESIMO RECAP" : "STATS.FM WRAPPED";
  const timeframeLabel = spec.timeframe === "weekly" ? "WEEKLY REPORT" : "MONTHLY ARCHIVE";

  const artistRows = spec.topArtists
    .slice(0, 5)
    .map((a, i) => {
      const y = 308 + i * 36;
      const barWidth = Math.max(48, 195 - i * 34);
      const mins = a.minutes ? `${a.minutes.toLocaleString()}m` : `#${i + 1}`;
      return `
    <text x="48" y="${y}" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="700" fill="${i === 0 ? accent : "#9CA3AF"}">0${i + 1}</text>
    <text x="82" y="${y}" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="600" fill="#F4F4F5">${escapeXml(a.name.slice(0, 22))}</text>
    <rect x="275" y="${y - 11}" width="${barWidth}" height="10" rx="5" fill="${i === 0 ? accent : secondary}" opacity="${0.9 - i * 0.14}" />
    <text x="530" y="${y}" text-anchor="end" font-family="ui-monospace, monospace" font-size="13" fill="#A1A1AA">${escapeXml(mins)}</text>`;
    })
    .join("\n");

  const trackPills = spec.topTracks
    .slice(0, 3)
    .map((t, i) => {
      const y = 528 + i * 32;
      return `
    <rect x="44" y="${y - 20}" width="492" height="26" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.07)" />
    <text x="58" y="${y - 2}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600" fill="#E4E4E7">${i + 1}. ${escapeXml(t.title.slice(0, 28))}</text>
    <text x="522" y="${y - 2}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-size="12" fill="#A1A1AA">${escapeXml(t.artist.slice(0, 20))}</text>`;
    })
    .join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="660" viewBox="0 0 580 660">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f1015" />
      <stop offset="55%" stop-color="#16171d" />
      <stop offset="100%" stop-color="#101218" />
    </linearGradient>
    <radialGradient id="topGlow" cx="18%" cy="12%" r="65%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.34" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="bottomGlow" cx="85%" cy="88%" r="55%">
      <stop offset="0%" stop-color="${secondary}" stop-opacity="0.26" />
      <stop offset="100%" stop-color="${secondary}" stop-opacity="0" />
    </radialGradient>
  </defs>

  <rect width="580" height="660" rx="24" fill="url(#cardBg)" />
  <rect width="580" height="660" rx="24" fill="url(#topGlow)" />
  <rect width="580" height="660" rx="24" fill="url(#bottomGlow)" />
  <rect x="1" y="1" width="578" height="658" rx="23" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="2" />

  <!-- Header pills -->
  <rect x="44" y="36" width="166" height="30" rx="15" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-opacity="0.55" />
  <text x="127" y="56" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" letter-spacing="1.2" fill="${accent}">${badgeText}</text>

  <rect x="220" y="36" width="144" height="30" rx="15" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" />
  <text x="292" y="56" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.9" fill="#D4D4D8">${timeframeLabel}</text>

  <text x="536" y="56" text-anchor="end" font-family="ui-monospace, monospace" font-size="13" fill="#A1A1AA">@${escapeXml(spec.username)}</text>

  <!-- Period Title -->
  <text x="44" y="102" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="500" fill="#A1A1AA">${escapeXml(spec.periodLabel)}</text>
  <text x="44" y="142" font-family="Inter, system-ui, sans-serif" font-size="34" font-weight="800" letter-spacing="-0.8" fill="#FFFFFF">${escapeXml(spec.topArtist.slice(0, 22))}</text>
  <text x="44" y="168" font-family="Inter, system-ui, sans-serif" font-size="15" fill="#D4D4D8">Top Track: <tspan fill="#FFFFFF" font-weight="600">${escapeXml(spec.topTrack.slice(0, 32))}</tspan></text>

  <!-- KPI Row -->
  <rect x="44" y="190" width="156" height="68" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
  <text x="60" y="214" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.8" fill="#9CA3AF">MINUTES</text>
  <text x="60" y="244" font-family="Inter, system-ui, sans-serif" font-size="24" font-weight="800" fill="#FFFFFF">${spec.totalMinutes.toLocaleString()}</text>

  <rect x="212" y="190" width="156" height="68" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
  <text x="228" y="214" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.8" fill="#9CA3AF">STREAMS</text>
  <text x="228" y="244" font-family="Inter, system-ui, sans-serif" font-size="24" font-weight="800" fill="${accent}">${spec.totalStreams.toLocaleString()}</text>

  <rect x="380" y="190" width="156" height="68" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
  <text x="396" y="214" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.8" fill="#9CA3AF">TOP GENRE</text>
  <text x="396" y="242" font-family="Inter, system-ui, sans-serif" font-size="17" font-weight="700" fill="#FFFFFF">${escapeXml(spec.topGenre.slice(0, 14))}</text>

  <!-- Top Artists Section -->
  <text x="44" y="282" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="700" letter-spacing="1" fill="#71717A">TOP ARTISTS</text>
  ${artistRows}

  <!-- Top Tracks Section -->
  <text x="44" y="496" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="700" letter-spacing="1" fill="#71717A">ON HEAVY ROTATION</text>
  ${trackPills}

  <!-- Footer -->
  <text x="44" y="636" font-family="ui-monospace, monospace" font-size="11" fill="#71717A">ARCHIVED ON SOUNDCORD • DISCORD COMMUNITY</text>
  <circle cx="526" cy="632" r="5" fill="${accent}" />
</svg>`;

  fs.writeFileSync(path.join(dir, spec.filename), svg, "utf8");
  return `/recaps/${spec.filename}`;
}
