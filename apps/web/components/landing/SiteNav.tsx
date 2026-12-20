"use client";

import { useEffect, useState } from "react";
import { EdenFrameLogo } from "@/components/brand/EdenFrameLogo";
import { UploadIcon } from "./icons";

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#studio", label: "Studio" },
];

export function SiteNav({ onOpenRetrieve, onStart }: { onOpenRetrieve: () => void; onStart: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the phone menu with Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const solid = scrolled || menuOpen;

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        solid ? "border-b border-cream/[0.06] bg-ink-900/85 backdrop-blur-xl" : "border-b border-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <a href="#top" aria-label="EdenFrame home" onClick={() => setMenuOpen(false)}>
          <EdenFrameLogo markClassName="h-7 w-7" textClassName="text-lg" />
        </a>

        <div className="hidden items-center gap-8 text-sm text-cream/60 md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition hover:text-cream">
              {link.label}
            </a>
          ))}
          <button type="button" onClick={onOpenRetrieve} className="transition hover:text-cream">
            My designs
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onStart} className="btn-primary btn-sm">
            <UploadIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Upload your space</span>
            <span className="sm:hidden">Start</span>
          </button>

          {/* Phone menu toggle — two bars that morph into an X. */}
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-cream/15 transition hover:border-eden/60 md:hidden"
          >
            <span
              className={`absolute h-0.5 w-4 rounded-full bg-cream transition duration-300 ${menuOpen ? "rotate-45" : "-translate-y-1"}`}
            />
            <span
              className={`absolute h-0.5 w-4 rounded-full bg-cream transition duration-300 ${menuOpen ? "-rotate-45" : "translate-y-1"}`}
            />
          </button>
        </div>
      </nav>

      <div
        id="mobile-menu"
        className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out md:hidden ${
          menuOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="min-h-0">
          <div className="flex flex-col gap-1 px-5 pb-5 pt-1">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                tabIndex={menuOpen ? 0 : -1}
                className="rounded-xl px-3 py-3 text-base font-medium text-cream/80 transition hover:bg-cream/5 hover:text-eden"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => {
                setMenuOpen(false);
                onOpenRetrieve();
              }}
              className="rounded-xl px-3 py-3 text-left text-base font-medium text-cream/80 transition hover:bg-cream/5 hover:text-eden"
            >
              My designs
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
