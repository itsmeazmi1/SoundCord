"use client";

import React, { useEffect, useRef, useState } from "react";

export function CountUpNumber({
  value,
  durationMs = 700,
  suffix = "",
}: {
  value: number;
  durationMs?: number;
  suffix?: string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + (endVal - startVal) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return (
    <span className="font-telemetry">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

/**
 * Mini 4-bar animated Midnight Purple -> Electric Blue -> Cyan audio equalizer.
 */
export function EqualizerIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-3.5 items-end gap-[2.5px] ${className}`}
    >
      <span className="eq-bar-1 w-[2.5px] rounded-full bg-[#8B5CF6]" />
      <span className="eq-bar-2 w-[2.5px] rounded-full bg-[#A78BFA]" />
      <span className="eq-bar-3 w-[2.5px] rounded-full bg-[#3B82F6]" />
      <span className="eq-bar-4 w-[2.5px] rounded-full bg-[#38BDF8]" />
    </span>
  );
}

/**
 * Subtle rotating vinyl record ring (~18s duration, pauses cleanly on parent group hover).
 */
export function SpinningVinylRing({
  sizeClass = "h-24 w-24",
  className = "",
}: {
  sizeClass?: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={`vinyl-spin pointer-events-none select-none ${sizeClass} ${className}`}
    >
      <defs>
        <linearGradient id="vinylGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.6" />
          <stop offset="50%" stopColor="#111226" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#vinylGrad)" stroke="rgba(165,180,252,0.35)" strokeWidth="1" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="rgba(248,250,252,0.12)" strokeWidth="0.7" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(139,92,246,0.22)" strokeWidth="0.7" />
      <circle cx="50" cy="50" r="27" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="0.7" />
      <path d="M18 32 A38 38 0 0 1 42 14" fill="none" stroke="rgba(248,250,252,0.32)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M82 68 A38 38 0 0 1 58 86" fill="none" stroke="rgba(56,189,248,0.3)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Subtle SVG audio waveform divider to separate major UI sections.
 */
export function SoundwaveDivider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`relative flex items-center py-1 ${className}`}>
      <svg
        viewBox="0 0 1200 28"
        preserveAspectRatio="none"
        className="h-5 w-full overflow-visible"
      >
        <defs>
          <linearGradient id="waveLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(139,92,246,0.04)" />
            <stop offset="25%" stopColor="rgba(139,92,246,0.45)" />
            <stop offset="50%" stopColor="rgba(56,189,248,0.5)" />
            <stop offset="75%" stopColor="rgba(59,130,246,0.45)" />
            <stop offset="100%" stopColor="rgba(59,130,246,0.04)" />
          </linearGradient>
        </defs>
        <path
          d="M0 14 L460 14 L472 9 L482 19 L492 5 L502 23 L512 8 L522 20 L532 11 L542 17 L552 14 L648 14 L658 10 L668 18 L678 4 L688 24 L698 9 L708 19 L718 12 L728 16 L738 14 L1200 14"
          fill="none"
          stroke="url(#waveLineGrad)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/**
 * Faint music-note / soundwave corner watermark tucked cleanly into cards.
 */
export function MusicWatermark({
  variant = "wave",
  className = "",
}: {
  variant?: "wave" | "note";
  className?: string;
}) {
  if (variant === "note") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className={`pointer-events-none select-none opacity-10 ${className}`}
      >
        <path
          d="M44 86V30l48-10v54"
          fill="none"
          stroke="#A5B4FC"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="88" r="12" fill="none" stroke="#8B5CF6" strokeWidth="3" />
        <circle cx="82" cy="76" r="12" fill="none" stroke="#38BDF8" strokeWidth="3" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 90"
      className={`pointer-events-none select-none opacity-10 ${className}`}
    >
      <circle cx="135" cy="45" r="36" fill="none" stroke="#8B5CF6" strokeWidth="1.5" />
      <circle cx="135" cy="45" r="24" fill="none" stroke="#3B82F6" strokeWidth="1.5" />
      <circle cx="135" cy="45" r="11" fill="none" stroke="#38BDF8" strokeWidth="1.5" />
      <path
        d="M8 45 H38 L46 28 L54 62 L62 20 L70 70 L78 34 L86 54 L94 45 H122"
        fill="none"
        stroke="#A5B4FC"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Custom glowing electric-blue to purple circular music emblem for Recappium
 * (stylized soundwave fused with a music note).
 */
export function RecapPiumBrandMark({ className = "h-8 w-8 sm:h-9 sm:w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[0_0_8px_rgba(139,92,246,0.5)] ${className}`}
    >
      <defs>
        <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      {/* Circular Gradient Emblem */}
      <circle cx="18" cy="18" r="17" fill="url(#logo-grad)" />
      <circle
        cx="18"
        cy="18"
        r="16.25"
        stroke="rgba(248, 250, 252, 0.28)"
        strokeWidth="1.2"
      />
      {/* Stylized Soundwave (left) flowing into Music Note (right) */}
      <path
        d="M8.5 19.5V16.5M11.5 22V14M14.5 20.5V15.5"
        stroke="#F8FAFC"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M17.5 18L19 13.5L21 21V11.5L26.5 10V13.5L21 15"
        stroke="#F8FAFC"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="23" r="2.7" fill="#F8FAFC" />
    </svg>
  );
}
