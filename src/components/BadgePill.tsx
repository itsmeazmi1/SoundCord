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
  green: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  blurple: "border-blue-400/35 bg-blue-500/15 text-blue-200",
  pink: "border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-200",
  amber: "border-indigo-400/35 bg-indigo-500/15 text-[#A5B4FC]",
  cyan: "border-sky-400/35 bg-sky-500/15 text-[#38BDF8]",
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
