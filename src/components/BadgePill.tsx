import {
  Activity,
  Compass,
  Crown,
  Disc3,
  Flame,
  Layers,
  Sparkles,
} from "lucide-react";
import type { TasteBadge } from "@/lib/types";

const ACCENT_CLASSES: Record<TasteBadge["accent"], string> = {
  green: "border-spotify/35 bg-spotify/15 text-spotify-bright",
  blurple: "border-blurple/35 bg-blurple/15 text-blurple-bright",
  pink: "border-pink-500/35 bg-pink-500/15 text-pink-300",
  amber: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  cyan: "border-sky-500/35 bg-sky-500/15 text-sky-300",
};

function BadgeIcon({ icon }: { icon: string }) {
  const cls = "h-3.5 w-3.5 shrink-0";
  switch (icon) {
    case "crown":
      return <Crown className={cls} />;
    case "compass":
      return <Compass className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    case "disc":
      return <Disc3 className={cls} />;
    case "activity":
      return <Activity className={cls} />;
    case "layers":
      return <Layers className={cls} />;
    case "flame":
      return <Flame className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

export function BadgePill({
  badge,
  compact = false,
}: {
  badge: TasteBadge;
  compact?: boolean;
}) {
  return (
    <div
      title={badge.description}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:scale-[1.03] ${
        ACCENT_CLASSES[badge.accent]
      }`}
    >
      <BadgeIcon icon={badge.icon} />
      <span>{badge.name}</span>
      {!compact && (
        <span className="hidden text-[10px] font-normal opacity-75 xl:inline">
          • {badge.description.split(".")[0]}
        </span>
      )}
    </div>
  );
}
