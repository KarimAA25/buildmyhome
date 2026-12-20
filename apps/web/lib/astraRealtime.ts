import type { DesignSpecification } from "@buildmyhome/shared";

// The one sanctioned exception to "apiClient.ts is the sole fetch surface"
// (apps/web/lib/apiClient.ts) and to "the browser never talks to apps/api
// directly": this module calls `fetch` directly against OpenAI's Realtime
// endpoints only — never with the real OPENAI_API_KEY, only the short-lived
// ephemeral token minted server-side by POST /design/astra/start — and
// separately against the local /api/design/astra/edit Route Handler (which
// itself goes through apiClient.ts server-side, same as everything else).
// The browser is the WebRTC peer talking to OpenAI directly because a live
// voice session can't be tunneled through Vercel's Route Handler proxy
// (hard 300s maxDuration ceiling) the way every other request in this app is.
//
// Session rules enforced HERE (not left to the prompt, which can't guarantee
// timing): Astra speaks first; an edit never starts until Astra has finished
// speaking (and is cancelled if the user interrupts that sentence); edits run
// one at a time; silence → "are you still there?" twice → goodbye → end.

const GREETING = "Hello! How can I help you?";
const SILENCE_PROMPT_AFTER_MS = 10_000;
const MAX_SILENCE_PROMPTS = 2;
// Fallbacks in case an output_audio_buffer.stopped event never arrives.
const SPEECH_FINISH_SAFETY_MS = 30_000;
const GOODBYE_SAFETY_MS = 15_000;

const STILL_THERE_INSTRUCTIONS =
  "The user has been silent for a while. In the same language you have been speaking with them (English if they have not spoken yet), ask briefly and naturally whether they are still there — one short sentence, nothing else.";
const GOODBYE_INSTRUCTIONS =
  "The user has not responded, so the session is ending now. In the same language you have been speaking with them (English if they have not spoken yet), say one short, polite and professional goodbye, thanking them and telling them their design has been saved. Nothing else.";

interface RealtimeFunctionCallOutput {
  [key: string]: unknown;
  type: "function_call";
  name: string;
  call_id: string;
  arguments: string;
}

interface RealtimeResponse {
  id?: string;
  status?: string;
  output?: Array<Record<string, unknown>>;
}

function isFunctionCallOutput(item: Record<string, unknown>): item is RealtimeFunctionCallOutput {
  return item.type === "function_call" && typeof item.call_id === "string" && typeof item.arguments === "string";
}

export interface AstraEditTurnResult {
  designId: string;
  generatedImage: string;
  designSpecification: DesignSpecification;
  acknowledgement: string;
}

export interface ConnectAstraRealtimeOptions {
  token: string;
  designId: string;
  onImageUpdated: (result: AstraEditTurnResult) => void;
  onError: (message: string) => void;
  /** Fired once Astra has said goodbye after the user stayed silent through every prompt. */
  onSilenceTimeout: () => void;
  /** Fired when an edit actually starts (after Astra finished speaking). */
  onEditStarted?: (description: string) => void;
  /** Fired when that edit has succeeded or failed. */
  onEditSettled?: () => void;
}

export interface AstraRealtimeConnection {
  disconnect(): void;
}

type FunctionOutput =
  | { status: "completed"; acknowledgement: string }
  | { status: "failed" | "cancelled"; message: string };

export async function connectAstraRealtime({
  token,
  designId,
  onImageUpdated,
  onError,
  onSilenceTimeout,
  onEditStarted,
  onEditSettled,
}: ConnectAstraRealtimeOptions): Promise<AstraRealtimeConnection> {
  const pc = new RTCPeerConnection();
  const dc = pc.createDataChannel("oai-events");

  const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  micStream.getTracks().forEach((track) => pc.addTrack(track, micStream));

  const remoteAudio = new Audio();
  remoteAudio.autoplay = true;
  pc.ontrack = (evt) => {
    remoteAudio.srcObject = evt.streams[0] ?? null;
  };

  // ---- connection-wide state -------------------------------------------
  let closed = false;
  let userSpeaking = false;
  let assistantSpeaking = false;
  let pendingEditCount = 0; // waiting for speech to finish + queued + in flight

  function send(event: Record<string, unknown>) {
    if (dc.readyState === "open") dc.send(JSON.stringify(event));
  }

  // ---- response.create, never while another response is active ----------
  let responseActive = false;
  let awaitingCreated = false;
  let lastRequested: Record<string, unknown> | undefined;
  const deferredResponses: Array<Record<string, unknown> | undefined> = [];

  function requestResponse(response?: Record<string, unknown>) {
    if (closed) return;
    if (responseActive) {
      deferredResponses.push(response);
      return;
    }
    responseActive = true;
    awaitingCreated = true;
    lastRequested = response;
    send({ type: "response.create", ...(response ? { response } : {}) });
  }

  function flushDeferredResponse() {
    if (!responseActive && deferredResponses.length > 0) requestResponse(deferredResponses.shift());
  }

  function sendFunctionCallOutput(callId: string, output: FunctionOutput, speak: boolean) {
    send({
      type: "conversation.item.create",
      item: { type: "function_call_output", call_id: callId, output: JSON.stringify(output) },
    });
    // The function result alone doesn't make the model speak.
    if (speak) requestResponse();
  }

  // ---- silence handling ------------------------------------------------
  let silenceTimer: ReturnType<typeof setTimeout> | null = null;
  let silencePromptsSent = 0;
  let endingSession = false;
  let endSafetyTimer: ReturnType<typeof setTimeout> | null = null;

  function clearSilenceTimer() {
    if (silenceTimer) clearTimeout(silenceTimer);
    silenceTimer = null;
  }

  function maybeArmSilenceTimer() {
    clearSilenceTimer();
    if (closed || endingSession || userSpeaking || assistantSpeaking || responseActive || pendingEditCount > 0) return;
    silenceTimer = setTimeout(handleSilence, SILENCE_PROMPT_AFTER_MS);
  }

  function handleSilence() {
    silenceTimer = null;
    if (silencePromptsSent < MAX_SILENCE_PROMPTS) {
      silencePromptsSent += 1;
      requestResponse({ instructions: STILL_THERE_INSTRUCTIONS, tool_choice: "none" });
      return;
    }
    endingSession = true;
    requestResponse({ instructions: GOODBYE_INSTRUCTIONS, tool_choice: "none" });
    endSafetyTimer = setTimeout(endAfterGoodbye, GOODBYE_SAFETY_MS);
  }

  function endAfterGoodbye() {
    if (closed) return;
    if (endSafetyTimer) clearTimeout(endSafetyTimer);
    endSafetyTimer = null;
    onSilenceTimeout();
  }

  // ---- edits: start only after Astra finishes speaking, one at a time -----
  const finishedAudioResponses = new Set<string>();
  const clearedAudioResponses = new Set<string>();
  const editsAwaitingSpeechEnd = new Map<
    string,
    { calls: RealtimeFunctionCallOutput[]; safety: ReturnType<typeof setTimeout> }
  >();
  let editChain: Promise<void> = Promise.resolve();

  function startEdits(calls: RealtimeFunctionCallOutput[]) {
    for (const call of calls) {
      editChain = editChain.then(() => runEdit(call));
    }
  }

  function cancelEdits(calls: RealtimeFunctionCallOutput[]) {
    for (const call of calls) {
      pendingEditCount -= 1;
      // No response.create: the user is speaking, and their turn will produce
      // the next response on its own.
      sendFunctionCallOutput(
        call.call_id,
        {
          status: "cancelled",
          message:
            "The user interrupted before this change started, so it was NOT made. Listen to what they said and only request it again if they still want it.",
        },
        false
      );
    }
  }

  async function runEdit(call: RealtimeFunctionCallOutput) {
    let started = false;
    try {
      if (closed) return;
      let description = "";
      try {
        description = (JSON.parse(call.arguments) as { description?: string }).description ?? "";
      } catch {
        // Malformed arguments — fall through with an empty description so the
        // backend's own validation (min length 1) rejects it cleanly below.
      }

      started = true;
      onEditStarted?.(description);

      try {
        const response = await fetch("/api/design/astra/edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ designId, userUtterance: description }),
        });
        if (!response.ok) throw new Error("edit request failed");
        const result = (await response.json()) as AstraEditTurnResult;
        if (closed) return;

        onImageUpdated(result);
        sendFunctionCallOutput(call.call_id, { status: "completed", acknowledgement: result.acknowledgement }, true);
      } catch {
        if (closed) return;
        onError("That edit didn't go through — try describing it again.");
        sendFunctionCallOutput(
          call.call_id,
          { status: "failed", message: "The change could not be made. Nothing in the photo changed." },
          true
        );
      }
    } finally {
      pendingEditCount -= 1;
      if (started && !closed) onEditSettled?.();
    }
  }

  function handleResponseDone(response: RealtimeResponse) {
    responseActive = false;
    awaitingCreated = false;

    const output = response.output ?? [];
    const spoke = output.some((item) => item.type === "message");
    const calls = output.filter(
      (item): item is RealtimeFunctionCallOutput => isFunctionCallOutput(item) && item.name === "propose_edit"
    );
    const responseId = response.id ?? "";

    if (calls.length > 0) {
      pendingEditCount += calls.length;
      clearSilenceTimer();

      if (response.status === "cancelled" || clearedAudioResponses.has(responseId)) {
        // User interrupted Astra's "I'll do X" sentence.
        cancelEdits(calls);
      } else if (!spoke || finishedAudioResponses.has(responseId)) {
        startEdits(calls);
      } else {
        // Generation is done but the audio is still playing — hold the edit
        // until output_audio_buffer.stopped for this response.
        const safety = setTimeout(() => {
          if (editsAwaitingSpeechEnd.delete(responseId)) startEdits(calls);
        }, SPEECH_FINISH_SAFETY_MS);
        editsAwaitingSpeechEnd.set(responseId, { calls, safety });
      }
    }

    if (endingSession && !spoke) endAfterGoodbye();

    flushDeferredResponse();
    // Audio responses arm the timer when playback stops; silent ones never
    // produce that event, so arm here.
    if (!spoke) maybeArmSilenceTimer();
  }

  function handleAudioBufferEnd(responseId: string, interrupted: boolean) {
    assistantSpeaking = false;
    (interrupted ? clearedAudioResponses : finishedAudioResponses).add(responseId);

    const waiting = editsAwaitingSpeechEnd.get(responseId);
    if (waiting) {
      editsAwaitingSpeechEnd.delete(responseId);
      clearTimeout(waiting.safety);
      if (interrupted) cancelEdits(waiting.calls);
      else startEdits(waiting.calls);
    }

    if (endingSession) {
      endAfterGoodbye();
      return;
    }
    maybeArmSilenceTimer();
  }

  dc.onopen = () => {
    // Astra always speaks first, with a fixed English greeting.
    requestResponse({
      instructions: `Say exactly this, in English, and nothing else: "${GREETING}"`,
      tool_choice: "none",
    });
  };

  dc.onmessage = (evt) => {
    let serverEvent: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(evt.data);
      if (!parsed || typeof parsed !== "object") return;
      serverEvent = parsed as Record<string, unknown>;
    } catch {
      return;
    }
    const responseId = typeof serverEvent.response_id === "string" ? serverEvent.response_id : "";

    switch (serverEvent.type) {
      case "input_audio_buffer.speech_started":
        userSpeaking = true;
        silencePromptsSent = 0;
        clearSilenceTimer();
        break;
      case "input_audio_buffer.speech_stopped":
        userSpeaking = false;
        break;
      case "response.created":
        responseActive = true;
        awaitingCreated = false;
        clearSilenceTimer();
        break;
      case "response.done":
        handleResponseDone((serverEvent.response ?? {}) as RealtimeResponse);
        break;
      case "output_audio_buffer.started":
        assistantSpeaking = true;
        clearSilenceTimer();
        break;
      case "output_audio_buffer.stopped":
        handleAudioBufferEnd(responseId, false);
        break;
      case "output_audio_buffer.cleared":
        handleAudioBufferEnd(responseId, true);
        break;
      case "error": {
        const code = (serverEvent.error as { code?: string } | undefined)?.code;
        if (awaitingCreated) {
          awaitingCreated = false;
          if (code === "conversation_already_has_active_response") {
            // Server VAD started a response between our check and our send —
            // retry ours after that one finishes.
            responseActive = true;
            deferredResponses.unshift(lastRequested);
          } else {
            responseActive = false;
            flushDeferredResponse();
          }
        }
        console.error("[astraRealtime] server error", serverEvent.error);
        break;
      }
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const sdpResponse = await fetch("https://api.openai.com/v1/realtime/calls", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/sdp" },
    body: offer.sdp,
  });
  if (!sdpResponse.ok) {
    throw new Error(`Failed to connect to the voice session (${sdpResponse.status})`);
  }
  const answerSdp = await sdpResponse.text();
  await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

  return {
    disconnect() {
      closed = true;
      clearSilenceTimer();
      if (endSafetyTimer) clearTimeout(endSafetyTimer);
      editsAwaitingSpeechEnd.forEach(({ safety }) => clearTimeout(safety));
      editsAwaitingSpeechEnd.clear();
      micStream.getTracks().forEach((track) => track.stop());
      dc.close();
      pc.close();
    },
  };
}
