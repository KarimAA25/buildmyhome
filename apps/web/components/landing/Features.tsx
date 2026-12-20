import { Reveal } from "./Reveal";
import { SpotlightCard } from "./SpotlightCard";
import { CalculatorIcon, LinkIcon, SparkIcon } from "./icons";

// Imagine · Estimate · Connect — the three pillars from the brand board,
// described in terms of what this product actually does today.
const FEATURES = [
  {
    icon: SparkIcon,
    title: "Imagine",
    tag: "AI design ideas",
    body: "Upload a photo or a short clip of your room, describe the look you want, and see it redesigned — or just talk it through with Astra.",
  },
  {
    icon: CalculatorIcon,
    title: "Estimate",
    tag: "Itemized cost range",
    body: "Every design comes with a line-by-line estimate, priced from the furniture and materials actually visible in the result.",
  },
  {
    icon: LinkIcon,
    title: "Connect",
    tag: "Real, sourced products",
    body: "Products are drawn from your contractor's own catalog, with a link back to every source — so the plan is ready to build.",
  },
];

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 sm:px-8">
      <div className="grid gap-5 md:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, tag, body }, i) => (
          <Reveal key={title} delay={i * 120}>
            <SpotlightCard className="h-full p-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-eden/10 text-eden ring-1 ring-eden/20 transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-110 group-hover:bg-eden group-hover:text-ink-900">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-6 font-display text-2xl font-bold">{title}</h3>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-eden/80">{tag}</p>
              <p className="mt-4 text-sm leading-relaxed text-cream/60">{body}</p>
            </SpotlightCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
