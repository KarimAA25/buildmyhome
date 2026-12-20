"use client";

interface Tab {
  id: string;
  label: string;
  /** Shown instead of `label` on narrow screens. */
  shortLabel?: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onSelect: (id: string) => void;
}

// Always visible from the top of the studio, not surfaced only after
// generating something (CLAUDE2 §2d). A segmented control whose lime
// highlight slides between modes.
export function Tabs({ tabs, activeTab, onSelect }: TabsProps) {
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === activeTab)
  );

  return (
    <div
      role="tablist"
      className="relative grid rounded-2xl border border-cream/[0.08] bg-ink-950/60 p-1.5"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute bottom-1.5 top-1.5 rounded-xl bg-eden shadow-glow transition-transform duration-500 ease-[cubic-bezier(0.3,1.3,0.4,1)]"
        style={{
          left: "0.375rem",
          width: `calc((100% - 0.75rem) / ${tabs.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(tab.id)}
            className={`relative z-10 flex flex-col items-center gap-1 rounded-xl px-2 py-3 text-center transition-colors duration-300 sm:flex-row sm:justify-center sm:gap-2.5 ${
              active ? "text-ink-900" : "text-cream/60 hover:text-cream"
            }`}
          >
            {Icon && <Icon className={`h-5 w-5 shrink-0 transition-transform duration-300 ${active ? "scale-110" : ""}`} />}
            <span className="flex flex-col items-center sm:items-start">
              <span className="text-xs font-semibold sm:text-sm">
                {tab.shortLabel ? (
                  <>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </>
                ) : (
                  tab.label
                )}
              </span>
              {tab.hint && (
                <span className={`hidden text-[11px] sm:block ${active ? "text-ink-900/70" : "text-cream/35"}`}>{tab.hint}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
