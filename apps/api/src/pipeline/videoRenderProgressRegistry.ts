import type { VideoRenderProgress } from "@buildmyhome/shared";

// In-process, transient render progress for detached video jobs, keyed by
// version id — same "long-running Node process, no queue" philosophy as
// astra/idleTimeoutRegistry.ts. Deliberately NOT persisted: it's a UX hint,
// not state. Lost on restart, in which case lookup simply omits it and the
// client falls back to a time-based estimate.
const progressByVersionId = new Map<string, VideoRenderProgress>();

export function setVideoRenderProgress(versionId: string, progress: VideoRenderProgress): void {
  progressByVersionId.set(versionId, progress);
}

export function getVideoRenderProgress(versionId: string): VideoRenderProgress | undefined {
  return progressByVersionId.get(versionId);
}

export function clearVideoRenderProgress(versionId: string): void {
  progressByVersionId.delete(versionId);
}
