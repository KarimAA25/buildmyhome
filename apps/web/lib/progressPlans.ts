// Step plans for ProgressTracker. Every key below is a REAL signal the UI
// receives — an SSE progress state from apps/api, a Runway render stage from
// GET /design/lookup, or a client-side phase in the Astra flow. Weights and
// expected durations are rough estimates only: they shape how far the bar
// creeps while a step is running, never which step is shown. The bar jumps
// to the true position the moment the next real step arrives.

export interface ProgressStep {
  key: string;
  label: string;
  /** Share of the whole bar this step occupies (relative to the other steps). */
  weight: number;
  /** Rough typical duration — only used to pace the creep within the step. */
  expectedMs: number;
}

function step(key: string, label: string, weight: number, expectedSeconds: number): ProgressStep {
  return { key, label, weight, expectedMs: expectedSeconds * 1000 };
}

// ---- Image (SSE: createDesign / modifyDesign + generateValidatedImage) ----
export const IMAGE_CREATE_STEPS: ProgressStep[] = [
  step("ANALYZING", "Reading your room", 10, 8),
  step("SEARCHING_PRODUCTS", "Finding matching products", 6, 4),
  step("CREATING_DESIGN", "Sketching the design", 12, 12),
  step("GENERATING_IMAGE", "Rendering the new look", 40, 40),
  step("VALIDATING", "Quality-checking the render", 10, 8),
  step("REVIEWING_RESULT", "Spotting what's in the render", 12, 10),
  step("CALCULATING_QUOTE", "Pricing it out", 10, 8),
];
// modifyDesign starts at SEARCHING_PRODUCTS (no room analysis).
export const IMAGE_MODIFY_STEPS: ProgressStep[] = IMAGE_CREATE_STEPS.slice(1);

// ---- Video (SSE planning, then the detached Runway render) ---------------
const VIDEO_PLAN_STEPS: ProgressStep[] = [
  step("ANALYZING", "Reading your room", 6, 10),
  step("SEARCHING_PRODUCTS", "Finding matching products", 4, 4),
  step("CREATING_DESIGN", "Sketching the design", 8, 12),
  step("CALCULATING_QUOTE", "Pricing it out", 5, 6),
];
// Keys match VideoRenderStage in packages/shared.
const VIDEO_RENDER_STEPS: ProgressStep[] = [
  step("SUBMITTING", "Handing off to Runway", 4, 6),
  step("QUEUED", "Waiting for a Runway render slot", 8, 30),
  step("RENDERING", "Runway is rendering your video", 57, 180),
  step("SAVING", "Saving your video", 8, 15),
];
export const VIDEO_CREATE_STEPS: ProgressStep[] = [...VIDEO_PLAN_STEPS, ...VIDEO_RENDER_STEPS];
// modifyVideoDesign starts at SEARCHING_PRODUCTS.
export const VIDEO_MODIFY_STEPS: ProgressStep[] = [...VIDEO_PLAN_STEPS.slice(1), ...VIDEO_RENDER_STEPS];

// ---- Astra (client-side phases) ------------------------------------------
export const ASTRA_CONNECT_STEPS: ProgressStep[] = [
  step("PREPARING", "Saving your photo & preparing Astra", 60, 5),
  step("CONNECTING", "Connecting your microphone & voice", 40, 4),
];
export const ASTRA_EDIT_STEPS: ProgressStep[] = [step("APPLYING", "Astra is applying your change", 1, 30)];
export const ASTRA_FINISH_STEPS: ProgressStep[] = [step("FINISHING", "Pricing your design & wrapping up", 1, 15)];
