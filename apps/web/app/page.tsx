"use client";

import { useState } from "react";
import { Tabs } from "@/components/Tabs";
import { GenerateNew } from "@/components/GenerateNew";
import { GenerateVideo } from "@/components/GenerateVideo";
import { GenerateAstra } from "@/components/GenerateAstra";
import { RetrieveOld } from "@/components/RetrieveOld";
import { SiteNav } from "@/components/landing/SiteNav";
import { Hero } from "@/components/landing/Hero";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { BuildBanner, SiteFooter } from "@/components/landing/SiteFooter";
import { Reveal } from "@/components/landing/Reveal";
import { ArchiveIcon, ImageIcon, MicIcon, VideoIcon } from "@/components/landing/icons";

// Tab ids are unchanged — "Generate New" → "Generate Image" was a label-only
// rename (CLAUDE3.md §1 rule 1); the EdenFrame rebrand is likewise
// presentation only. No behavior/endpoint/logic change.
const TABS = [
  { id: "generate-image", label: "Image", hint: "From a photo", icon: ImageIcon },
  { id: "generate-video", label: "Video", hint: "From a short clip", icon: VideoIcon },
  { id: "generate-astra", label: "Astra", hint: "Talk it through", icon: MicIcon },
  { id: "retrieve", label: "My designs", shortLabel: "Saved", hint: "Find a saved one", icon: ArchiveIcon },
];

const STUDIO_COPY: Record<string, { title: string; body: string }> = {
  "generate-image": {
    title: "Redesign from a photo",
    body: "Upload or snap your room, describe the look, and refine it version by version.",
  },
  "generate-video": {
    title: "Redesign a video walkthrough",
    body: "Record or upload a short clip — we restyle the room and render it as video.",
  },
  "generate-astra": {
    title: "Redesign by voice with Astra",
    body: "Start a live conversation and watch the room change as you talk.",
  },
  retrieve: {
    title: "Find a saved design",
    body: "Use your email and prompt number to bring back any design.",
  },
};

export default function WorkspacePage() {
  const [activeTab, setActiveTab] = useState("generate-image");

  function openStudio(tabId: string) {
    setActiveTab(tabId);
    document.getElementById("studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const copy = STUDIO_COPY[activeTab]!;

  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* Ambient background: blueprint grid + drifting lime aurora. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="blueprint absolute inset-0" />
        <div className="aurora absolute -left-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-eden/[0.09] blur-[120px]" />
        <div className="aurora absolute -right-40 top-1/2 h-[28rem] w-[28rem] rounded-full bg-eden/[0.05] blur-[120px] [animation-delay:-9s]" />
      </div>

      <SiteNav onOpenRetrieve={() => openStudio("retrieve")} onStart={() => openStudio("generate-image")} />

      <main>
        <Hero onStart={() => openStudio("generate-image")} onTalkToAstra={() => openStudio("generate-astra")} />
        <Features />
        <HowItWorks />

        <section id="studio" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-16 sm:px-8">
          <Reveal className="mb-8 flex flex-col gap-3 text-center">
            <p className="eyebrow">The studio</p>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Start your design.</h2>
          </Reveal>

          <Reveal delay={100}>
            <Tabs tabs={TABS} activeTab={activeTab} onSelect={setActiveTab} />
          </Reveal>

          <div key={activeTab} className="card panel-in mt-5 p-5 sm:p-8">
            <div className="mb-6 border-b border-cream/[0.06] pb-5">
              <h3 className="font-display text-xl font-semibold">{copy.title}</h3>
              <p className="mt-1 text-sm text-cream/55">{copy.body}</p>
            </div>

            {activeTab === "generate-image" && <GenerateNew />}
            {activeTab === "generate-video" && <GenerateVideo />}
            {activeTab === "generate-astra" && <GenerateAstra />}
            {activeTab === "retrieve" && <RetrieveOld />}
          </div>
        </section>

        <BuildBanner onStart={() => openStudio("generate-image")} />
      </main>

      <SiteFooter />
    </div>
  );
}
