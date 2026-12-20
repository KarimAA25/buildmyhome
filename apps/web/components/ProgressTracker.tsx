"use client";

import { useEffect, useRef, useState } from "react";
import type { ProgressStep } from "@/lib/progressPlans";

export type ProgressAccent = "image" | "video" | "astra";

// Full class names (not built from fragments) so Tailwind's scanner keeps them.
const ACCENTS: Record<
  ProgressAccent,
  { fill: string; texture: string; text: string; stroke: string; solid: string; ring: string }
> = {
  // Construction stripes — "building" the room.
  image: {
    fill: "from-eden-deep via-eden to-eden-soft",
    texture: "progress-stripes",
    text: "text-eden",
    stroke: "stroke-eden",
    solid: "bg-eden",
    ring: "border-eden",
  },
  // Film-strip perforations — it's a video.
  video: {
    fill: "from-eden via-eden-soft to-cream",
    texture: "progress-filmstrip",
    text: "text-eden",
    stroke: "stroke-eden",
    solid: "bg-eden",
    ring: "border-eden",
  },
  // Soft travelling sheen — a voice "breathing".
  astra: {
    fill: "from-emerald-400 via-eden to-eden-soft",
    texture: "progress-sheen",
    text: "text-eden",
    stroke: "stroke-eden",
    solid: "bg-eden",
    ring: "border-eden",
  },
};

// Eases toward (but never reaches) the end of a step while it runs, so the
// bar keeps moving without ever claiming a step finished before it did.
function creep(elapsedRatio: number): number {
  return 0.92 * (1 - Math.exp(-1.6 * Math.max(elapsedRatio, 0)));
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

interface ProgressTrackerProps {
  title: string;
  steps: ProgressStep[];
  /** Key of the step running right now; null/unknown = not started. */
  currentKey: string | null;
  /** Known 0..1 progress within the current step (e.g. Runway's own figure). */
  stepFraction?: number | null;
  done?: boolean;
  /** Extra context under the bar (retry notice, Runway %, "you can leave"…). */
  detail?: string | null;
  /** Optional subtitle override, e.g. the change Astra is applying. */
  subtitle?: string | null;
  accent: ProgressAccent;
}

export function ProgressTracker({
  title,
  steps,
  currentKey,
  stepFraction = null,
  done = false,
  detail = null,
  subtitle = null,
  accent,
}: ProgressTrackerProps) {
  const theme = ACCENTS[accent];
  const [now, setNow] = useState(() => Date.now());
  const startedAtRef = useRef(Date.now());
  const stepStartedAtRef = useRef(Date.now());
  const lastKeyRef = useRef(currentKey);
  const highWaterRef = useRef(0);

  if (lastKeyRef.current !== currentKey) {
    lastKeyRef.current = currentKey;
    stepStartedAtRef.current = Date.now();
  }

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [done]);

  const totalWeight = steps.reduce((sum, s) => sum + s.weight, 0) || 1;
  const index = steps.findIndex((s) => s.key === currentKey);

  let raw = 0;
  if (done) {
    raw = 1;
  } else if (index >= 0) {
    const before = steps.slice(0, index).reduce((sum, s) => sum + s.weight, 0);
    const current = steps[index]!;
    const within =
      stepFraction != null ? stepFraction : creep((now - stepStartedAtRef.current) / current.expectedMs);
    raw = (before + current.weight * Math.min(within, 0.98)) / totalWeight;
  }
  // Never moves backwards (e.g. an image retry re-enters GENERATING_IMAGE).
  highWaterRef.current = Math.max(highWaterRef.current, raw);
  const pct = Math.round(highWaterRef.current * 100);

  const activeLabel = done ? "Done!" : index >= 0 ? steps[index]!.label : "Getting started…";

  // Milestone notches on the track, at each step boundary.
  const boundaries: number[] = [];
  let cumulative = 0;
  for (const s of steps.slice(0, -1)) {
    cumulative += s.weight;
    boundaries.push((cumulative / totalWeight) * 100);
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-cream/10 bg-ink-900/70 p-4 shadow-card">
      <div className="flex items-center gap-3">
        <HouseSketch pct={pct} strokeClass={theme.stroke} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-semibold">{title}</p>
          <p className="truncate text-xs text-cream/55">{subtitle ?? activeLabel}</p>
        </div>
        <div className="text-right">
          <p className={`text-2xl font-bold tabular-nums leading-none ${theme.text}`}>{pct}%</p>
          <p className="mt-1 text-[10px] uppercase tracking-wide text-cream/40 tabular-nums">
            {formatElapsed(now - startedAtRef.current)} elapsed
          </p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${pct}% — ${activeLabel}`}
        className="relative h-3.5 overflow-hidden rounded-full bg-ink-600"
      >
        <div
          className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${theme.fill} transition-[width] duration-500 ease-out`}
          style={{ width: `${pct}%` }}
        >
          <div className={`absolute inset-0 ${theme.texture}`} />
          {!done && pct > 2 && (
            <span className="absolute right-0.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 animate-pulse rounded-full bg-white/90 shadow-[0_0_8px_2px_rgba(255,255,255,0.8)]" />
          )}
        </div>
        {boundaries.map((left) => (
          <span key={left} className="absolute inset-y-0 w-0.5 bg-ink-900/80" style={{ left: `${left}%` }} />
        ))}
      </div>

      {steps.length > 1 && (
        <ol className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
          {steps.map((s, i) => {
            const state = done || (index >= 0 && i < index) ? "done" : i === index ? "active" : "todo";
            return (
              <li key={s.key} className="flex items-center gap-2 text-xs">
                <StepIcon state={state} solidClass={theme.solid} ringClass={theme.ring} />
                <span
                  className={
                    state === "active"
                      ? "font-medium text-cream"
                      : state === "done"
                        ? "text-cream/45 line-through decoration-cream/20"
                        : "text-cream/30"
                  }
                >
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {detail && <p className="text-xs text-cream/55">{detail}</p>}
    </div>
  );
}

function StepIcon({ state, solidClass, ringClass }: { state: "done" | "active" | "todo"; solidClass: string; ringClass: string }) {
  if (state === "done") {
    return (
      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${solidClass}`}>
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 fill-none stroke-ink-900" strokeWidth={2} aria-hidden>
          <path d="M2.5 6.5l2.2 2.2L9.5 3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === "active") {
    return <span className={`h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-t-transparent ${ringClass}`} />;
  }
  return <span className="h-4 w-4 shrink-0 rounded-full border-2 border-cream/15" />;
}

// A blueprint of a house that draws itself in as progress grows.
function HouseSketch({ pct, strokeClass }: { pct: number; strokeClass: string }) {
  const path =
    "M5 23 L24 7 L43 23 M10 19 V41 H38 V19 M20 41 V30 H28 V41 M14 24 H18 V28 H14 Z M30 24 H34 V28 H30 Z M3 41 H45";
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0" aria-hidden>
      <path d={path} className="fill-none stroke-cream/15" strokeWidth={2} strokeDasharray="2 2" />
      <path
        d={path}
        pathLength={100}
        className={`fill-none ${strokeClass} transition-[stroke-dashoffset] duration-500 ease-out`}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="100"
        strokeDashoffset={100 - pct}
      />
    </svg>
  );
}
