"use client";

import { useEffect, useState } from "react";
import { EdenFrameMark } from "@/components/brand/EdenFrameLogo";
import { ArrowRightIcon, CalculatorIcon, ImageIcon, MicIcon, UploadIcon, VideoIcon } from "./icons";

const ROTATING_WORDS = ["space", "kitchen", "living room", "bedroom", "bathroom"];

export function Hero({ onStart, onTalkToAstra }: { onStart: () => void; onTalkToAstra: () => void }) {
  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setWordIndex((i) => (i + 1) % ROTATING_WORDS.length), 2600);
    return () => clearInterval(id);
  }, []);

  return (
    <section id="top" className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-12 pt-10 sm:gap-14 sm:pb-20 sm:pt-14 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:pt-24">
      <div className="flex flex-col gap-7">
        <p className="eyebrow rise flex items-center gap-3" style={{ "--d": "0ms" } as React.CSSProperties}>
          Imagine <Dot /> Estimate <Dot /> Connect
        </p>

        <h1
          className="rise font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
          style={{ "--d": "120ms" } as React.CSSProperties}
        >
          Reimagine
          <br />
          your
          {/* Own fixed-height line so longer words never reflow the layout. */}
          <span className="block h-[1.1em] whitespace-nowrap [perspective:600px]">
            <span key={wordIndex} className="word-swap inline-block text-eden">
              {ROTATING_WORDS[wordIndex]}.
            </span>
          </span>
        </h1>

        <p className="rise max-w-md text-base leading-relaxed text-cream/65 sm:text-lg" style={{ "--d": "240ms" } as React.CSSProperties}>
          Visualize your renovation from a photo, a short video or just your voice — and get an itemized cost
          estimate built from real products.
        </p>

        <div className="rise flex flex-wrap items-center gap-3" style={{ "--d": "360ms" } as React.CSSProperties}>
          <button type="button" onClick={onStart} className="btn-primary px-6 py-3 text-base">
            <UploadIcon className="h-5 w-5" />
            Upload your space
          </button>
          <button type="button" onClick={onTalkToAstra} className="btn-ghost group px-6 py-3 text-base">
            <MicIcon className="h-5 w-5" />
            Talk to Astra
            <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-1" />
          </button>
        </div>
      </div>

      <HeroVisual />
    </section>
  );
}

function Dot() {
  return <span className="inline-block h-1.5 w-1.5 rounded-full bg-eden" />;
}

// The logo's open door, scaled up and framed like a blueprint, with the
// product's capabilities floating around it.
function HeroVisual() {
  const chips = [
    { icon: ImageIcon, label: "Photo → new design", className: "left-0 top-2 sm:top-6", d: 0 },
    { icon: VideoIcon, label: "Video walkthroughs", className: "right-0 top-[13%] sm:top-[22%]", d: 900 },
    { icon: MicIcon, label: "Redesign by voice", className: "left-0 bottom-[13%] sm:bottom-[18%] sm:left-4", d: 1800 },
    { icon: CalculatorIcon, label: "Itemized estimate", className: "right-0 bottom-1 sm:right-6 sm:bottom-4", d: 2700 },
  ];

  return (
    <div className="rise relative mx-auto aspect-square w-full max-w-[22rem] sm:max-w-md" style={{ "--d": "300ms" } as React.CSSProperties}>
      {/* concentric frames */}
      <div className="absolute inset-8 rounded-[2rem] border border-cream/[0.07]" />
      <div className="absolute inset-16 rounded-[1.75rem] border border-cream/[0.05]" />
      <div className="absolute inset-[30%] rounded-full bg-eden/20 blur-3xl" />

      <div className="group absolute inset-0 flex items-center justify-center">
        <EdenFrameMark className="h-32 w-32 drop-shadow-[0_20px_40px_rgba(198,243,28,0.25)] sm:h-48 sm:w-48 lg:h-56 lg:w-56" />
      </div>

      {chips.map(({ icon: Icon, label, className, d }) => (
        <div
          key={label}
          className={`float-slow absolute ${className} flex items-center gap-1.5 rounded-full border border-cream/10 bg-ink-800/90 px-2.5 py-1.5 text-[11px] font-medium sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs text-cream/85 shadow-card backdrop-blur`}
          style={{ "--d": `${d}ms` } as React.CSSProperties}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-eden/15 text-eden">
            <Icon className="h-3.5 w-3.5" />
          </span>
          {label}
        </div>
      ))}
    </div>
  );
}
