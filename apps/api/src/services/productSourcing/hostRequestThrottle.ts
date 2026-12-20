// Polite outbound fetching for contractor websites.
//
// Every design request reads all of a contractor's reference pages, and each
// page pulls up to MAX_IMAGES images from the same host. Fired all at once,
// that is ~100 simultaneous requests to one small site, which is exactly what
// got us HTTP 429 from mac.archi. This module caps concurrency per host, spaces
// out request starts, and — once a host says 429 — stops contacting it at all
// until its Retry-After window has passed, instead of hammering it again on
// the next design request.

const MAX_CONCURRENT_PER_HOST = 3;
const MIN_START_GAP_MS = 150;
const DEFAULT_COOLDOWN_MS = 5 * 60_000;
const MAX_COOLDOWN_MS = 60 * 60_000;

interface HostState {
  active: number;
  waiting: Array<() => void>;
  nextStartAt: number;
  blockedUntil: number;
}

const hosts = new Map<string, HostState>();

export class HostRateLimitedError extends Error {
  constructor(host: string, blockedUntil: number) {
    const seconds = Math.ceil((blockedUntil - Date.now()) / 1000);
    super(`${host} is rate-limiting us (HTTP 429); skipping it for another ${seconds}s`);
    this.name = "HostRateLimitedError";
  }
}

function stateFor(host: string): HostState {
  let state = hosts.get(host);
  if (!state) {
    state = { active: 0, waiting: [], nextStartAt: 0, blockedUntil: 0 };
    hosts.set(host, state);
  }
  return state;
}

export function isHostRateLimited(host: string): boolean {
  return stateFor(host).blockedUntil > Date.now();
}

function assertNotBlocked(host: string, state: HostState): void {
  if (state.blockedUntil > Date.now()) throw new HostRateLimitedError(host, state.blockedUntil);
}

function parseRetryAfterMs(header: string | null): number {
  if (!header) return DEFAULT_COOLDOWN_MS;
  const seconds = Number(header);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return DEFAULT_COOLDOWN_MS;
  return Math.min(ms, MAX_COOLDOWN_MS);
}

async function acquireSlot(state: HostState): Promise<void> {
  if (state.active < MAX_CONCURRENT_PER_HOST && state.waiting.length === 0) {
    state.active++;
  } else {
    // releaseSlot hands its slot directly to us, so `active` is unchanged.
    await new Promise<void>((resolve) => state.waiting.push(resolve));
  }

  const now = Date.now();
  const startAt = Math.max(now, state.nextStartAt);
  state.nextStartAt = startAt + MIN_START_GAP_MS;
  if (startAt > now) await new Promise((resolve) => setTimeout(resolve, startAt - now));
}

function releaseSlot(state: HostState): void {
  const next = state.waiting.shift();
  if (next) next();
  else state.active--;
}

// Same as fetch(), but throttled per host. The timeout starts only once the
// request actually leaves the queue, so waiting in line never counts against it.
export async function throttledFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const host = new URL(url).host;
  const state = stateFor(host);
  assertNotBlocked(host, state);

  await acquireSlot(state);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // The host may have started 429-ing while we were queued.
    assertNotBlocked(host, state);
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (response.status === 429) {
      state.blockedUntil = Date.now() + parseRetryAfterMs(response.headers.get("retry-after"));
      console.warn(`[hostRequestThrottle] ${host} returned 429; pausing requests to it until ${new Date(state.blockedUntil).toISOString()}`);
    }
    // Read the body while still holding the timeout, so a stalled body is aborted too.
    const body = await response.arrayBuffer();
    const nullBodyStatus = response.status === 204 || response.status === 205 || response.status === 304;
    return new Response(nullBodyStatus ? null : body, { status: response.status, statusText: response.statusText, headers: response.headers });
  } finally {
    clearTimeout(timeout);
    releaseSlot(state);
  }
}
