"use client";

import { useRef } from "react";

// A card whose lime spotlight follows the cursor, with a lift on hover.
export function SpotlightCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    node.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      className={`card spotlight group relative overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-eden/40 ${className}`}
    >
      {children}
    </div>
  );
}
