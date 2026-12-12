"use client";

import React, { useRef, useState } from "react";

function getVerdictLabel(score: number): { label: string; tone: string } {
  if (score >= 9.5) return { label: "Certified Classic", tone: "text-[#38BDF8] border-sky-400/40 bg-sky-400/15" };
  if (score >= 8.0) return { label: "Heavy Rotation", tone: "text-[#A78BFA] border-violet-400/40 bg-violet-500/15" };
  if (score >= 6.5) return { label: "Solid Spin", tone: "text-[#A5B4FC] border-indigo-400/35 bg-indigo-500/15" };
  if (score >= 4.5) return { label: "Mixed Signal", tone: "text-[#CBD5E1] border-slate-400/30 bg-slate-500/10" };
  return { label: "Skip", tone: "text-rose-300 border-rose-400/35 bg-rose-500/10" };
}

function barColor(step: number, active: boolean, isHovered: boolean): string {
  if (!active && !isHovered) return "rgba(139, 92, 246, 0.16)";
  if (step <= 4) return active ? "#8B5CF6" : "rgba(139, 92, 246, 0.45)";
  if (step <= 7) return active ? "#3B82F6" : "rgba(59, 130, 246, 0.5)";
  return active ? "#38BDF8" : "rgba(56, 189, 248, 0.55)";
}

/**
 * Interactive 10-Bar Studio Equalizer Rating Selector (supports click, pointer drag/scrubbing, and +0.5 half-steps).
 */
export function StudioEqRating({
  value,
  onChange,
  onClear,
  size = "md",
  ariaLabel = "Rating",
}: {
  value: number | null;
  onChange: (next: number) => void;
  onClear?: () => void;
  size?: "md" | "lg";
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hoverStep, setHoverStep] = useState<number | null>(null);

  const isHalf = value !== null && Math.round(value * 2) % 2 === 1;
  const wholeLevel = value !== null ? Math.floor(value) : 0;

  const pickStepFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const step = Math.min(10, Math.max(1, Math.ceil(ratio * 10)));
    const next = isHalf && step < 10 ? step + 0.5 : step;
    onChange(next);
  };

  const toggleHalfStep = () => {
    if (value === null) {
      onChange(7.5);
      return;
    }
    if (isHalf) {
      onChange(Math.floor(value));
    } else if (value < 10) {
      onChange(value + 0.5);
    }
  };

  const verdict = value !== null ? getVerdictLabel(value) : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Studio EQ Bars */}
      <div
        ref={containerRef}
        role="slider"
        aria-label={ariaLabel}
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={value ?? 0}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          pickStepFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          const el = containerRef.current;
          if (el) {
            const rect = el.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
            setHoverStep(Math.min(10, Math.max(1, Math.ceil(ratio * 10))));
          }
          if (dragging) {
            pickStepFromClientX(e.clientX);
          }
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onPointerLeave={() => {
          setHoverStep(null);
          setDragging(false);
        }}
        onKeyDown={(e) => {
          const cur = value ?? 7;
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(Math.min(10, cur + 0.5));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(Math.max(1, cur - 0.5));
          }
        }}
        className={`flex cursor-ew-resize touch-none select-none items-end rounded-xl border border-violet-500/20 bg-[#090914] outline-none focus:border-[#8B5CF6] ${
          size === "lg" ? "h-12 gap-1.5 px-3 py-2" : "h-8 gap-1 px-2 py-1.5"
        }`}
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((step) => {
          const active = value !== null && step <= wholeLevel;
          const isHalfPeak = value !== null && isHalf && step === wholeLevel + 1;
          const hovered = hoverStep !== null && step <= hoverStep;
          const heightPct = 28 + step * 7.2;

          return (
            <div
              key={step}
              style={{
                height: `${heightPct}%`,
                backgroundColor: isHalfPeak
                  ? "rgba(56, 189, 248, 0.5)"
                  : barColor(step, active, hovered),
                boxShadow: active
                  ? step >= 8
                    ? "0 0 10px rgba(56, 189, 248, 0.45)"
                    : "0 0 8px rgba(139, 92, 246, 0.4)"
                  : undefined,
              }}
              className={`rounded-full transition-all duration-150 ${
                size === "lg" ? "w-2.5 sm:w-3" : "w-1.5 sm:w-2"
              } ${hovered && !active ? "scale-y-105" : ""}`}
            />
          );
        })}
      </div>

      {/* Half-Step +0.5 Fine-Tune Toggle */}
      <button
        type="button"
        onClick={toggleHalfStep}
        disabled={value === 10}
        title="Toggle +0.5 half-point"
        className={`font-telemetry rounded-lg border px-2 py-1 text-[11px] font-bold transition disabled:opacity-35 ${
          isHalf
            ? "border-sky-400/50 bg-sky-400/20 text-[#38BDF8]"
            : "border-violet-500/20 bg-[#090914] text-[#A5B4FC] hover:border-violet-400/45"
        }`}
      >
        +.5
      </button>

      {/* Score Pill */}
      <span
        className={`font-telemetry text-center font-black ${
          size === "lg"
            ? "btn-primary-gradient rounded-xl px-3.5 py-1.5 text-sm"
            : value !== null
              ? "w-14 rounded-lg border border-violet-400/40 bg-violet-500/20 px-2 py-1 text-xs text-[#38BDF8]"
              : "w-14 rounded-lg border border-violet-500/15 bg-[#090914] px-2 py-1 text-xs text-slate-500"
        }`}
      >
        {value !== null
          ? size === "lg"
            ? `${value.toFixed(1)} / 10`
            : value.toFixed(1)
          : "—"}
      </span>

      {size === "lg" && verdict && (
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${verdict.tone}`}
        >
          {verdict.label}
        </span>
      )}

      {onClear && value !== null && (
        <button
          type="button"
          onClick={onClear}
          className="text-[10px] font-medium text-slate-400 hover:text-rose-300"
        >
          Clear
        </button>
      )}
    </div>
  );
}
