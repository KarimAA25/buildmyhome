"use client";

import { useEffect, useRef, useState } from "react";
import {
  DesignCreateResponseSchema,
  DesignModifyResponseSchema,
  type DesignSpecification,
  type GenerationStatus,
  type ProgressState,
  type Quote,
  type VideoRenderProgress,
} from "@buildmyhome/shared";
import { VideoUploader } from "@/components/VideoUploader";
import { PromptInput } from "@/components/PromptInput";
import { ResultPanel } from "@/components/ResultPanel";
import { ProgressTracker } from "@/components/ProgressTracker";
import { VersionSelector } from "@/components/VersionSelector";
import { parseSSEStream } from "@/lib/sseClient";
import { VIDEO_CREATE_STEPS, VIDEO_MODIFY_STEPS } from "@/lib/progressPlans";
import { lookupDesignAction } from "@/app/actions";
import { usePromptNumber } from "@/lib/usePromptNumber";

type VideoDesignVersion = {
  versionNumber: number;
  designSpecification: DesignSpecification;
  generationStatus: GenerationStatus;
  generatedVideo: string | null;
  quote: Quote;
  sourceUrls: string[];
  changeRequest: string | null;
};

type ErrorEventData = {
  code?: string;
  message?: string;
  maxVersions?: number;
  currentVersionCount?: number;
};

// Mirrors the backend's own poll interval/timeout defaults
// (RUNWAY_POLL_INTERVAL_MS/RUNWAY_POLL_TIMEOUT_MS) for UX consistency —
// not a shared constant, since apps/web has no access to apps/api's env.
const POLL_INTERVAL_MS = 5_000;
const POLL_TIMEOUT_MS = 600_000;

export function GenerateVideo() {
  const [promptNumber, setPromptNumber] = usePromptNumber();
  const [promptNumberNote, setPromptNumberNote] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [designId, setDesignId] = useState<string | null>(null);
  const [video, setVideo] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [changeRequest, setChangeRequest] = useState("");
  const [versions, setVersions] = useState<VideoDesignVersion[]>([]);
  const [viewedVersionIndex, setViewedVersionIndex] = useState(0);
  const [progressState, setProgressState] = useState<ProgressState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versionLimit, setVersionLimit] = useState<{ max: number; current: number } | null>(null);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [flow, setFlow] = useState<"create" | "modify">("create");
  // Runway's live render stage/percentage, from the lookup poll. Null before
  // the first poll lands, or if the API restarted and lost it (in which case
  // `renderPolled` lets the tracker assume the render is under way).
  const [renderProgress, setRenderProgress] = useState<VideoRenderProgress | null>(null);
  const [renderPolled, setRenderPolled] = useState(false);

  const isGenerating = progressState !== null;
  const currentVersion = versions.at(-1) ?? null;
  const viewedVersion = versions[viewedVersionIndex] ?? currentVersion;
  const isViewingLatest = viewedVersion === currentVersion;
  const isProcessing = currentVersion?.generationStatus === "PROCESSING";

  // One tracker for the whole journey: SSE planning steps first, then the
  // Runway render. SSE's COMPLETED means "about to hand off to Runway".
  const trackerKey: string | null = progressState
    ? progressState === "COMPLETED"
      ? "SUBMITTING"
      : progressState
    : isProcessing && !pollTimedOut
      ? (renderProgress?.stage ?? (renderPolled ? "RENDERING" : "SUBMITTING"))
      : null;
  const renderFraction = !progressState && renderProgress?.stage === "RENDERING" ? renderProgress.progress : null;
  const trackerDetail = progressState
    ? null
    : renderFraction != null
      ? `Runway reports ${Math.round(renderFraction * 100)}% rendered. You can leave this page — find the video later in Retrieve Old with your email and prompt number.`
      : trackerKey === "QUEUED"
        ? "Runway has queued the job — rendering starts as soon as a slot frees up. You can leave this page and find it later in Retrieve Old."
        : "You can leave this page — find the video later in Retrieve Old with your email and prompt number.";
  const progressTracker = trackerKey && (
    <ProgressTracker
      accent="video"
      title={flow === "modify" ? "Re-shooting your video" : "Producing your video"}
      steps={flow === "modify" ? VIDEO_MODIFY_STEPS : VIDEO_CREATE_STEPS}
      currentKey={trackerKey}
      stepFraction={renderFraction}
      detail={trackerDetail}
    />
  );
  const canGenerate = Boolean(video) && promptNumber !== "" && prompt.trim().length > 0 && email.trim().includes("@") && !isGenerating;
  const canModify =
    Boolean(currentVersion) &&
    currentVersion?.generationStatus === "COMPLETED" &&
    changeRequest.trim().length > 0 &&
    !isGenerating &&
    !versionLimit;

  // Polls GET /design/lookup (via the server action) until the latest
  // version's generationStatus leaves PROCESSING — this codebase's first
  // polling implementation; no SSE/setInterval precedent to reuse here since
  // the video render outlives the request/response cycle (CLAUDE3 §4).
  const pollingVersionRef = useRef<number | null>(null);
  useEffect(() => {
    if (!currentVersion || currentVersion.generationStatus !== "PROCESSING") return;
    if (pollingVersionRef.current === currentVersion.versionNumber) return;
    pollingVersionRef.current = currentVersion.versionNumber;

    const versionNumber = currentVersion.versionNumber;
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    setPollTimedOut(false);
    setRenderProgress(null);
    setRenderPolled(false);

    const interval = setInterval(async () => {
      if (Date.now() > deadline) {
        clearInterval(interval);
        setPollTimedOut(true);
        return;
      }

      const outcome = await lookupDesignAction({ email, promptNumber, versionNumber });
      // A transient failure here isn't the video being unready — that's
      // PROCESSING, not an error — so just keep polling rather than surface it.
      if (!outcome.ok || outcome.data.mediaType !== "video") return;
      // Captured as a const so the narrowed (video-only) type survives into
      // the setVersions callback below — TS's control-flow narrowing of
      // outcome.data itself doesn't persist across a nested closure now that
      // the lookup response union has a third (astra) member without
      // generationStatus.
      const data = outcome.data;
      if (data.generationStatus === "PROCESSING") {
        setRenderPolled(true);
        setRenderProgress(data.renderProgress ?? null);
        return;
      }

      clearInterval(interval);
      pollingVersionRef.current = null;
      setRenderProgress(null);
      setVersions((prev) =>
        prev.map((v) =>
          v.versionNumber === versionNumber
            ? {
                ...v,
                generationStatus: data.generationStatus,
                generatedVideo:
                  data.generationStatus === "COMPLETED" && "generatedVideo" in data ? (data.generatedVideo ?? null) : null,
              }
            : v
        )
      );
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVersion?.versionNumber, currentVersion?.generationStatus]);

  async function handleGenerate() {
    if (!video) return;
    setError(null);
    setFlow("create");
    setProgressState("ANALYZING");
    try {
      const response = await fetch("/api/design/create-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: "video",
          originalVideo: video,
          userPrompt: prompt,
          endUserEmail: email,
          promptNumber,
        }),
      });

      for await (const evt of parseSSEStream(response)) {
        if (evt.event === "progress") {
          setProgressState((evt.data as { state: ProgressState }).state);
        } else if (evt.event === "complete") {
          const result = DesignCreateResponseSchema.parse(evt.data);
          if (result.mediaType !== "video") return;
          setDesignId(result.designId);
          if (result.promptNumber !== promptNumber) {
            setPromptNumber(result.promptNumber);
            setPromptNumberNote("That prompt number was already in use — yours is now the one shown above.");
          }
          setVersions([
            {
              versionNumber: result.versionNumber,
              designSpecification: result.designSpecification,
              generationStatus: result.generationStatus,
              generatedVideo: "generatedVideo" in result ? (result.generatedVideo ?? null) : null,
              quote: result.quote,
              sourceUrls: result.sourceUrls,
              changeRequest: null,
            },
          ]);
          setViewedVersionIndex(0);
        } else if (evt.event === "error") {
          const data = evt.data as ErrorEventData;
          throw new Error(data.message ?? "Something went wrong generating your design. Please try again.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong generating your design. Please try again.");
    } finally {
      setProgressState(null);
    }
  }

  async function handleModify() {
    if (!currentVersion || !designId) return;
    setError(null);
    setFlow("modify");
    setProgressState("SEARCHING_PRODUCTS");
    try {
      const response = await fetch("/api/design/modify-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ designId, changeRequest }),
      });

      for await (const evt of parseSSEStream(response)) {
        if (evt.event === "progress") {
          setProgressState((evt.data as { state: ProgressState }).state);
        } else if (evt.event === "complete") {
          const result = DesignModifyResponseSchema.parse(evt.data);
          if (result.mediaType !== "video") return;
          setVersions((prev) => [
            ...prev,
            {
              versionNumber: result.versionNumber,
              designSpecification: result.designSpecification,
              generationStatus: result.generationStatus,
              generatedVideo: "generatedVideo" in result ? (result.generatedVideo ?? null) : null,
              quote: result.quote,
              sourceUrls: result.sourceUrls,
              changeRequest,
            },
          ]);
          setViewedVersionIndex(versions.length);
          setChangeRequest("");
        } else if (evt.event === "error") {
          const data = evt.data as ErrorEventData;
          if (data.code === "VERSION_LIMIT_REACHED" && data.maxVersions && data.currentVersionCount) {
            setVersionLimit({ max: data.maxVersions, current: data.currentVersionCount });
          } else if (data.code === "PREVIOUS_VERSION_NOT_READY") {
            setError("The previous version hasn't finished rendering yet — please wait for it to complete.");
          } else {
            throw new Error(data.message ?? "Something went wrong applying that change. Please try again.");
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong applying that change. Please try again.");
    } finally {
      setProgressState(null);
    }
  }

  function handleStartOver() {
    setVideo(null);
    setPrompt("");
    setChangeRequest("");
    setDesignId(null);
    setVersions([]);
    setViewedVersionIndex(0);
    setError(null);
    setVersionLimit(null);
    setPromptNumberNote(null);
    setPollTimedOut(false);
    pollingVersionRef.current = null;
  }

  return (
    <div className="flex flex-col gap-6">
      {!currentVersion || !video ? (
        <>
          <VideoUploader video={video} onVideoCaptured={setVideo} />
          <PromptInput value={prompt} onChange={setPrompt} />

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
            onClick={handleGenerate}
            disabled={!canGenerate}
            className="btn-primary"
          >
            Generate Video
          </button>
          {progressTracker}
        </>
      ) : (
        <>
          <p className="text-xs text-cream/55">
            Prompt number: <span className="font-mono font-semibold text-eden">{promptNumber || "······"}</span>
          </p>
          {promptNumberNote && <p className="text-note">{promptNumberNote}</p>}

          <VersionSelector versions={versions} selectedIndex={viewedVersionIndex} onSelect={setViewedVersionIndex} />

          {viewedVersion && (
            <ResultPanel
              result={{
                versionNumber: viewedVersion.versionNumber,
                designSpecification: viewedVersion.designSpecification,
                mediaType: "video",
                generationStatus: viewedVersion.generationStatus,
                generatedVideo: viewedVersion.generatedVideo,
                quote: viewedVersion.quote,
                sourceUrls: viewedVersion.sourceUrls,
                changeRequest: viewedVersion.changeRequest,
              }}
            />
          )}

          {isProcessing && pollTimedOut && (
            <p className="text-note">
              This is taking longer than expected — refresh or check back later via Retrieve Old.
            </p>
          )}

          {!isViewingLatest && (
            <p className="text-xs text-cream/40">
              Viewing an earlier version — requesting a change applies to the latest one (V{currentVersion.versionNumber}).
            </p>
          )}

          {versionLimit ? (
            <p className="text-xs text-cream/40">
              You&apos;ve reached the maximum of {versionLimit.max} versions for this design.
            </p>
          ) : isProcessing ? (
            <p className="text-xs text-cream/55">Rendering your video — you can request a change once it finishes.</p>
          ) : (
            <PromptInput value={changeRequest} onChange={setChangeRequest} />
          )}
          <div className="flex flex-wrap gap-2">
            {!versionLimit && (
              <button
                type="button"
                onClick={handleModify}
                disabled={!canModify}
                className="btn-primary"
              >
                Request a Change
              </button>
            )}
            <button
              type="button"
              onClick={handleStartOver}
              disabled={isGenerating}
              className="btn-ghost"
            >
              Start Over
            </button>
          </div>
          {progressTracker}
        </>
      )}

      {error && <p className="text-error">{error}</p>}
    </div>
  );
}
