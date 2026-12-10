import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const BASE_URL = "https://pro-api.coingecko.com/api/v3";
const MAX_REQUESTS_PER_MINUTE = 300;
const WINDOW_MS = 60_000;
const MAX_IN_FLIGHT = 6;
const MAX_TRIES = 3;
const REQUEST_TIMEOUT_MS = 30_000;

export interface RequestLogEntry {
  ts: string;
  url: string;
  status: number;
  ms: number;
  error?: string;
}

export interface CgResponse<T> {
  status: number;
  body: T | null;
  url: string;
  ms: number;
  error?: string;
}

const requestLogs: RequestLogEntry[] = [];
const windowTimestamps: number[] = [];
let inFlight = 0;
const concurrencyQueue: Array<() => void> = [];
let rateGateChain: Promise<void> = Promise.resolve();
let envLoaded = false;

export function loadEnvIfNeeded(): void {
  if (envLoaded) return;
  envLoaded = true;
  if (!process.env.COINGECKO_API_KEY) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // .env may already be loaded via --env-file or env vars supplied directly
    }
  }
}

function getApiKey(): string {
  loadEnvIfNeeded();
  const key = process.env.COINGECKO_API_KEY?.trim();
  if (!key) {
    throw new Error("COINGECKO_API_KEY is not set in environment or .env");
  }
  return key;
}

function sanitizeMessage(msg: string): string {
  const key = process.env.COINGECKO_API_KEY?.trim();
  if (key && msg.includes(key)) {
    return msg.replaceAll(key, "[REDACTED]");
  }
  return msg;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function acquireConcurrency(): Promise<void> {
  if (inFlight < MAX_IN_FLIGHT) {
    inFlight++;
    return;
  }
  await new Promise<void>((resolve) => {
    concurrencyQueue.push(() => {
      inFlight++;
      resolve();
    });
  });
}

function releaseConcurrency(): void {
  inFlight--;
  const next = concurrencyQueue.shift();
  if (next) next();
}

function acquireRateSlot(): Promise<void> {
  const next = rateGateChain.then(async () => {
    while (true) {
      const now = Date.now();
      while (windowTimestamps.length > 0 && now - windowTimestamps[0] >= WINDOW_MS) {
        windowTimestamps.shift();
      }
      if (windowTimestamps.length < MAX_REQUESTS_PER_MINUTE) {
        windowTimestamps.push(now);
        return;
      }
      const waitMs = Math.max(50, windowTimestamps[0] + WINDOW_MS - now + 50);
      await sleep(waitMs);
    }
  });
  rateGateChain = next.catch(() => {});
  return next;
}

export function recordRequest(entry: RequestLogEntry): void {
  const clean: RequestLogEntry = {
    ts: entry.ts,
    url: sanitizeMessage(entry.url),
    status: entry.status,
    ms: entry.ms,
  };
  if (entry.error !== undefined) {
    clean.error = sanitizeMessage(entry.error);
  }
  requestLogs.push(clean);
}

export function getRequestLogs(): readonly RequestLogEntry[] {
  return requestLogs;
}

export async function writeRequestLogs(filePath: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const content = requestLogs.map((entry) => JSON.stringify(entry)).join("\n") + (requestLogs.length > 0 ? "\n" : "");
  await writeFile(filePath, content, "utf8");
}

function extractErrorMessage(text: string, status: number): string {
  if (!text) return `HTTP ${status}`;
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
      const first = parsed.errors[0] as Record<string, unknown>;
      const title = typeof first?.title === "string" ? first.title : typeof first?.detail === "string" ? first.detail : null;
      if (title) return title;
    }
    if (parsed.status && typeof parsed.status === "object") {
      const st = parsed.status as Record<string, unknown>;
      if (typeof st.error_message === "string") return st.error_message;
    }
    if (typeof parsed.error === "string") return parsed.error;
  } catch {
    // Non-JSON error body
  }
  const snippet = text.replace(/\s+/g, " ").trim().slice(0, 160);
  return snippet || `HTTP ${status}`;
}

function computeBackoffMs(attempt: number, status: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const sec = Number(retryAfterHeader);
    if (Number.isFinite(sec) && sec > 0) {
      return Math.min(Math.ceil(sec * 1000), 60_000);
    }
  }
  if (status === 429) {
    return 4_000 * attempt;
  }
  return 1_500 * Math.pow(2, attempt - 1);
}

export async function cgGet<T>(path: string): Promise<CgResponse<T>> {
  const apiKey = getApiKey();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${BASE_URL}${normalizedPath}`;

  let lastResult: CgResponse<T> = {
    status: 0,
    body: null,
    url: normalizedPath,
    ms: 0,
    error: "No attempt made",
  };

  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    await acquireConcurrency();
    let status = 0;
    let ms = 0;
    let retryAfter: string | null = null;
    let shouldRetry = false;
    let startedAt = Date.now();
    let ts = new Date(startedAt).toISOString();

    try {
      await acquireRateSlot();
      startedAt = Date.now();
      ts = new Date(startedAt).toISOString();
      const res = await fetch(fullUrl, {
        method: "GET",
        headers: {
          "x-cg-pro-api-key": apiKey,
          accept: "application/json",
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      status = res.status;
      retryAfter = res.headers.get("retry-after");
      const rawText = await res.text();
      ms = Date.now() - startedAt;

      if (status >= 200 && status < 300) {
        try {
          const body = JSON.parse(rawText) as T;
          recordRequest({ ts, url: normalizedPath, status, ms });
          return { status, body, url: normalizedPath, ms };
        } catch (parseErr) {
          const errMsg = parseErr instanceof Error ? `JSON parse error: ${parseErr.message}` : "JSON parse error";
          recordRequest({ ts, url: normalizedPath, status, ms, error: errMsg });
          return { status, body: null, url: normalizedPath, ms, error: errMsg };
        }
      }

      const errMsg = sanitizeMessage(extractErrorMessage(rawText, status));
      recordRequest({ ts, url: normalizedPath, status, ms, error: errMsg });
      lastResult = { status, body: null, url: normalizedPath, ms, error: errMsg };

      if (status === 429 || status >= 500) {
        shouldRetry = attempt < MAX_TRIES;
      } else {
        return lastResult;
      }
    } catch (err) {
      ms = Date.now() - startedAt;
      const errMsg = sanitizeMessage(err instanceof Error ? err.message : String(err));
      recordRequest({ ts, url: normalizedPath, status: 0, ms, error: errMsg });
      lastResult = { status: 0, body: null, url: normalizedPath, ms, error: errMsg };
      shouldRetry = attempt < MAX_TRIES;
    } finally {
      releaseConcurrency();
    }

    if (shouldRetry) {
      const delayMs = computeBackoffMs(attempt, status, retryAfter);
      await sleep(delayMs);
    }
  }

  return lastResult;
}
