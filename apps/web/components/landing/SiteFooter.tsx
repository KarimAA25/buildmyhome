import { EdenFrameLogo, EdenFrameMark } from "@/components/brand/EdenFrameLogo";
import { Reveal } from "./Reveal";

export function BuildBanner({ onStart }: { onStart: () => void }) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl border border-eden/20 bg-gradient-to-br from-ink-700 via-ink-800 to-ink-900 px-6 py-10 sm:px-14 sm:py-12">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-eden/20 blur-3xl" />
          <div className="group absolute -bottom-10 right-6 opacity-20 transition duration-500 hover:opacity-40 sm:right-14">
            <EdenFrameMark className="h-32 w-32 sm:h-48 sm:w-48" animate={false} />
          </div>
          <div className="relative flex flex-col gap-6 sm:max-w-lg">
            <p className="eyebrow">Design to build</p>
            <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
              Walk in with a picture of the finished room — and what it costs.
            </h2>
            <button type="button" onClick={onStart} className="btn-primary px-6 py-3">
              Start designing
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-cream/[0.06]">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-10 text-sm text-cream/45 sm:flex-row sm:items-center sm:px-8">
        <div className="flex flex-col gap-2">
          <EdenFrameLogo markClassName="h-6 w-6" textClassName="text-base" animate={false} />
          <p className="text-xs tracking-[0.3em] uppercase">Imagine · Estimate · Connect</p>
        </div>
        <div className="flex items-center gap-6">
          <a href="/status" className="transition hover:text-eden">
            System status
          </a>
          <span>© {new Date().getFullYear()} EdenFrame</span>
        </div>
      </div>
    </footer>
  );
}
