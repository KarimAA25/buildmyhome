"use client";

interface VersionSelectorProps {
  versions: { versionNumber: number }[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

export function VersionSelector({ versions, selectedIndex, onSelect }: VersionSelectorProps) {
  if (versions.length < 2) return null;

  return (
    <div className="flex gap-2">
      {versions.map((v, i) => (
        <button
          key={v.versionNumber}
          type="button"
          onClick={() => onSelect(i)}
          className={
            i === selectedIndex
              ? "rounded-full bg-eden px-3.5 py-1 text-sm font-semibold text-ink-900 shadow-glow transition"
              : "rounded-full border border-cream/15 px-3.5 py-1 text-sm text-cream/60 transition hover:-translate-y-0.5 hover:border-eden/60 hover:text-eden"
          }
        >
          V{v.versionNumber}
        </button>
      ))}
    </div>
  );
}
