"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from "lucide-react";

interface TourStep {
  targetStep: number;
  title: string;
  description: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    targetStep: 1,
    title: "Upload Your Weekly Recap",
    description:
      "Drop a screenshot from Tunesimo, stats.fm, or Spotify on Sunday to scan and post your Monday–Sunday stats.",
  },
  {
    targetStep: 2,
    title: "Weekly Server Charts",
    description:
      "Check Overall, Top Tracks, Top Minutes, and Top Artist rankings, and switch weeks anytime.",
  },
  {
    targetStep: 3,
    title: "Rate Songs & Albums (1–10)",
    description:
      "Score individual songs or full albums track-by-track, see existing server reviews while searching, and shape the live Server Average.",
  },
  {
    targetStep: 4,
    title: "Customize Your Profile",
    description:
      "Open your profile and hit Edit Profile to add a custom banner, theme color, bio, and pinned favorite song, artist, or album.",
  },
  {
    targetStep: 5,
    title: "React & Comment on Recaps",
    description:
      "Tap 🔥 🎧 💀 💯 reactions or open the comment thread on any member's recap card to hype or roast their weekly rotation.",
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(stepNumber: number): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(`[data-tour-step="${stepNumber}"]`)
  );
  return (
    candidates.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }) ?? null
  );
}

export function OnboardingTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1024, height: 768 });

  const currentStep = TOUR_STEPS[stepIdx];

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el = findVisibleTarget(currentStep.targetStep);
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const padding = 6;
    setRect({
      top: Math.max(4, r.top - padding),
      left: Math.max(4, r.left - padding),
      width: r.width + padding * 2,
      height: r.height + padding * 2,
    });
  }, [open, currentStep]);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setRect(null);
      return;
    }

    const el = findVisibleTarget(TOUR_STEPS[stepIdx].targetStep);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }

    const timer1 = setTimeout(measureTarget, 160);
    const timer2 = setTimeout(measureTarget, 420);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, stepIdx, measureTarget]);

  if (!open || !currentStep) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Compute safe tooltip card placement that always stays inside viewport bounds
  const cardWidth = Math.min(360, viewport.width - 24);
  let cardTop: number | undefined;
  let cardLeft: number | undefined;

  if (rect) {
    const spaceBelow = viewport.height - (rect.top + rect.height);
    const showBelow = spaceBelow >= 230 || rect.top < 220;
    const rawTop = showBelow
      ? rect.top + rect.height + 14
      : Math.max(16, rect.top - 225);
    cardTop = Math.min(Math.max(16, rawTop), Math.max(16, viewport.height - 245));

    const idealLeft = rect.left + rect.width / 2 - cardWidth / 2;
    cardLeft = Math.min(
      Math.max(12, idealLeft),
      Math.max(12, viewport.width - cardWidth - 12)
    );
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive RecapPium Walkthrough"
    >
      {/* Clickable dim scrim — transparent when spotlight cutout handles the dim without blurring the target */}
      <div
        className={`fixed inset-0 transition-opacity ${
          rect ? "bg-transparent" : "bg-black/55"
        }`}
        onClick={onClose}
      />

      {/* Glowing Spotlight Frame (un-blurred cutout so highlighted target stays sharp & bright) */}
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded-2xl border-2 border-[#8B5CF6] ring-4 ring-[#38BDF8]/35 transition-all duration-300"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow:
              "0 0 0 9999px rgba(4, 5, 16, 0.58), 0 0 28px rgba(139, 92, 246, 0.8)",
          }}
        />
      )}

      {/* Responsive Tooltip Card */}
      <div
        className={`fixed z-[60] rounded-2xl border border-violet-400/40 bg-[#111226] p-5 shadow-2xl transition-all duration-300 ${
          rect ? "" : "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        }`}
        style={{
          width: cardWidth,
          ...(rect && cardTop !== undefined && cardLeft !== undefined
            ? { top: cardTop, left: cardLeft }
            : {}),
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-400/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
            <Sparkles className="h-3 w-3" />
            <span className="font-telemetry">
              {stepIdx + 1} of {TOUR_STEPS.length}
            </span>
          </span>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#A5B4FC]/80 transition hover:bg-violet-500/15 hover:text-white"
          >
            Skip
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="font-headline text-lg uppercase text-[#F8FAFC]">
          {currentStep.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
          {currentStep.description}
        </p>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-violet-500/[0.14] pt-3.5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-violet-500/25 px-3 py-1.5 text-xs font-bold text-[#CBD5E1] transition hover:bg-violet-500/15 hover:text-white disabled:opacity-35"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="btn-primary-gradient inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-extrabold uppercase"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              Finish
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))
              }
              className="btn-primary-gradient inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-extrabold uppercase"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
