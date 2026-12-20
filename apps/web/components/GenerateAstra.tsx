"use client";

import { useRef, useState } from "react";
import type { DesignSpecification } from "@buildmyhome/shared";
import { ImageUploader } from "@/components/ImageUploader";
import { ResultPanel } from "@/components/ResultPanel";
import { startAstraSessionAction, finishAstraSessionAction } from "@/app/actions";
import { connectAstraRealtime, type AstraRealtimeConnection } from "@/lib/astraRealtime";
import { ProgressTracker } from "@/components/ProgressTracker";
import { ASTRA_CONNECT_STEPS, ASTRA_EDIT_STEPS, ASTRA_FINISH_STEPS } from "@/lib/progressPlans";
import { usePromptNumber } from "@/lib/usePromptNumber";

type SessionState = "idle" | "connecting" | "live" | "finishing" | "finished";

export function GenerateAstra() {
  const [promptNumber, setPromptNumber] = usePromptNumber();
  const [promptNumberNote, setPromptNumberNote] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [designId, setDesignId] = useState<string | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>("idle");
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [currentSpec, setCurrentSpec] = useState<DesignSpecification | null>(null);
  const [lastAcknowledgement, setLastAcknowledgement] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [endNote, setEndNote] = useState<string | null>(null);
  const [connectStep, setConnectStep] = useState<"PREPARING" | "CONNECTING">("PREPARING");
  // The edit Astra is applying right now; `id` remounts the tracker per edit.
  const [activeEdit, setActiveEdit] = useState<{ id: number; description: string } | null>(null);
  const editCounterRef = useRef(0);
  // Refs, not state: the realtime callbacks are created once in handleStart
  // and would otherwise close over stale designId/connection values.
  const connectionRef = useRef<AstraRealtimeConnection | null>(null);
  const finishingRef = useRef(false);
  const [finalResult, setFinalResult] = useState<{
    designSpecification: DesignSpecification;
    quote: import("@buildmyhome/shared").Quote;
    sourceUrls: string[];
  } | null>(null);

  const canStart = Boolean(image) && promptNumber !== "" && email.trim().includes("@") && sessionState === "idle";
  const isLive = sessionState === "live";

  async function handleStart() {
    if (!image) return;
    setError(null);
    setConnectStep("PREPARING");
    setSessionState("connecting");
    try {
      const result = await startAstraSessionAction({
        endUserEmail: email,
        promptNumber,
        originalImage: image,
      });

      if (result.promptNumber !== promptNumber) {
        setPromptNumber(result.promptNumber);
        setPromptNumberNote("That prompt number was already in use — yours is now the one shown above.");
      }
      setDesignId(result.designId);
      setCurrentImage(image);
      setConnectStep("CONNECTING");

      const conn = await connectAstraRealtime({
        token: result.realtimeSession.token,
        designId: result.designId,
        onImageUpdated: (editResult) => {
          setCurrentImage(editResult.generatedImage);
          setCurrentSpec(editResult.designSpecification);
          setLastAcknowledgement(editResult.acknowledgement);
        },
        onError: (message) => setError(message),
        onEditStarted: (description) => {
          editCounterRef.current += 1;
          setActiveEdit({ id: editCounterRef.current, description });
        },
        onEditSettled: () => setActiveEdit(null),
        onSilenceTimeout: () => {
          setEndNote("The session ended because no one responded.");
          void finishSession(result.designId);
        },
      });

      connectionRef.current = conn;
      setSessionState("live");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the voice session. Please try again.");
      setSessionState("idle");
    }
  }

  function handleEndSession() {
    if (designId) void finishSession(designId);
  }

  async function finishSession(id: string) {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setSessionState("finishing");
    connectionRef.current?.disconnect();
    connectionRef.current = null;
    setActiveEdit(null);
    try {
      const result = await finishAstraSessionAction({ designId: id });
      setFinalResult({
        designSpecification: result.designSpecification,
        quote: result.quote,
        sourceUrls: result.sourceUrls,
      });
      setSessionState("finished");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finish the session. Please try again.");
      setSessionState("live");
    } finally {
      finishingRef.current = false;
    }
  }

  function handleStartOver() {
    connectionRef.current?.disconnect();
    connectionRef.current = null;
    setEndNote(null);
    setActiveEdit(null);
    setImage(null);
    setDesignId(null);
    setSessionState("idle");
    setCurrentImage(null);
    setCurrentSpec(null);
    setLastAcknowledgement(null);
    setFinalResult(null);
    setError(null);
    setPromptNumberNote(null);
  }

  return (
    <div className="flex flex-col gap-6">
      {sessionState === "idle" ? (
        <>
          <ImageUploader image={image} onImageCaptured={setImage} />

          <div className="flex flex-col gap-1">
            <label className="field-label">Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field"
            />
          </div>

          <p className="text-xs text-cream/55">
            Your prompt number: <span className="font-mono font-semibold text-eden">{promptNumber || "······"}</span>
            <br />
            Save this — you&apos;ll need it with your email to find this design again.
          </p>

          <button
            type="button"
            onClick={handleStart}
            disabled={!canStart}
            className="btn-primary"
          >
            Start Voice Session
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-cream/55">
            Prompt number: <span className="font-mono font-semibold text-eden">{promptNumber || "······"}</span>
          </p>
          {promptNumberNote && <p className="text-note">{promptNumberNote}</p>}

          {sessionState === "connecting" && (
            <ProgressTracker
              accent="astra"
              title="Waking up Astra"
              steps={ASTRA_CONNECT_STEPS}
              currentKey={connectStep}
              detail={connectStep === "CONNECTING" ? "Allow microphone access if your browser asks." : null}
            />
          )}

          {(isLive || sessionState === "finishing") && currentImage && (
            <div className="flex flex-col gap-4 rounded-2xl border border-cream/10 bg-ink-900/60 p-4">
              {/* No version gallery, no version picker — a continuous session,
                  not a discrete, addressable set of versions (Stage 3.5 §3). */}
              <div className="relative">
                <img
                  src={currentImage}
                  alt="Current room design"
                  className={`w-full media-frame transition ${activeEdit ? "opacity-70 saturate-50" : ""}`}
                />
                {activeEdit && (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden rounded">
                    <div className="progress-sheen absolute inset-0 opacity-60" />
                  </div>
                )}
              </div>
              {activeEdit && (
                <ProgressTracker
                  key={activeEdit.id}
                  accent="astra"
                  title="Astra is redesigning"
                  subtitle={activeEdit.description ? `“${activeEdit.description}”` : null}
                  steps={ASTRA_EDIT_STEPS}
                  currentKey="APPLYING"
                  detail="Keep talking if you like — your next change will start as soon as this one lands."
                />
              )}
              {sessionState === "finishing" && (
                <ProgressTracker
                  accent="astra"
                  title="Wrapping up your session"
                  steps={ASTRA_FINISH_STEPS}
                  currentKey="FINISHING"
                />
              )}
              {currentSpec && <p className="text-sm">{currentSpec.summary}</p>}
              {isLive && (
                <p className="flex items-center gap-2 text-sm text-cream/55">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-eden shadow-[0_0_10px_2px_rgba(198,243,28,0.6)]" />
                  Listening — describe what you&apos;d like to change.
                </p>
              )}
              {lastAcknowledgement && <p className="text-xs text-cream/40">&quot;{lastAcknowledgement}&quot;</p>}
            </div>
          )}

          {isLive && (
            <button
              type="button"
              onClick={handleEndSession}
              className="btn-primary"
            >
              End Session
            </button>
          )}

          {sessionState === "finished" && finalResult && (
            <>
              {endNote && <p className="text-xs text-cream/55">{endNote}</p>}
              <ResultPanel
                result={{
                  versionNumber: 0,
                  designSpecification: finalResult.designSpecification,
                  mediaType: "astra",
                  sessionFinished: true,
                  generatedImage: currentImage ?? "",
                  quote: finalResult.quote,
                  sourceUrls: finalResult.sourceUrls,
                  changeRequest: null,
                }}
              />
              <button
                type="button"
                onClick={handleStartOver}
                className="btn-ghost"
              >
                Start Over
              </button>
            </>
          )}
        </>
      )}

      {error && <p className="text-error">{error}</p>}
    </div>
  );
}
