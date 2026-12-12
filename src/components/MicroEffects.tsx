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

export function EqualizerIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-3.5 items-end gap-[2px] ${className}`}
    >
      <span className="eq-bar-1 w-[3px] rounded-full bg-spotify" />
      <span className="eq-bar-2 w-[3px] rounded-full bg-spotify-bright" />
      <span className="eq-bar-3 w-[3px] rounded-full bg-blurple-bright" />
    </span>
  );
}
