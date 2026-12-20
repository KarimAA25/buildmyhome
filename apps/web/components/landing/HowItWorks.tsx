import { Reveal } from "./Reveal";

const STEPS = [
  {
    title: "Upload your space",
    body: "Snap or upload a photo, record a short clip, or start a voice session.",
  },
  {
    title: "Describe your dream",
    body: "Type what you want — or say it to Astra — and keep refining, version after version.",
  },
  {
    title: "Get design + estimate",
    body: "See the redesign with an itemized cost range. Save your prompt number to come back any time.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 sm:px-8">
      <Reveal className="mb-12 flex flex-col gap-3">
        <p className="eyebrow">How it works</p>
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">From photo to plan in three steps.</h2>
      </Reveal>

      <ol className="relative grid gap-10 md:grid-cols-3 md:gap-6">
        {/* connecting line */}
        <span className="absolute left-0 right-0 top-6 hidden h-px bg-gradient-to-r from-eden/0 via-eden/40 to-eden/0 md:block" />
        {STEPS.map((step, i) => (
          <Reveal as="li" key={step.title} delay={i * 150} className="relative flex flex-col gap-4">
            <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-eden/40 bg-ink-900 font-display text-lg font-bold text-eden shadow-[0_0_0_6px_#0F0F12]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <h3 className="font-display text-xl font-semibold">{step.title}</h3>
            <p className="max-w-xs text-sm leading-relaxed text-cream/60">{step.body}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}
