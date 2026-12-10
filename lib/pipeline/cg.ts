const BASE_URL = "https://pro-api.coingecko.com/api/v3";
const MAX_REQUESTS_PER_MINUTE = 300;
const WINDOW_MS = 60_000;
const MAX_IN_FLIGHT = 6;
const MAX_TRIES = 3;
const REQUEST_TIMEOUT_MS = 30_000;

export interface CgRequestLog {
  ts: string;
  provider: "coingecko";
  path: string;
  status: number;
  ms: number;
  error?: string;
}

export interface CgResponse<T> {
  status: number;
  body: T | null;
  path: string;
  fetchedAt: string;
  ms: number;
  error?: string;
}

export interface CgClientOptions {
  apiKey?: string;
  maxRequestsPerMinute?: number;
  maxInFlight?: number;
  maxTries?: number;
  timeoutMs?: number;
  onLog?: (entry: CgRequestLog) => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorMessage(text: string, status: number): string {
  if (!text) return `HTTP ${status}`;
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
      const first = parsed.errors[0] as Record<string, unknown>;
      const title =
        typeof first?.title === "string"
          ? first.title
          : typeof first?.detail === "string"
            ? first.detail
            : null;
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

function computeBackoffMs(
  attempt: number,
  status: number,
  retryAfterHeader: string | null,
): number {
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

export class CoingeckoClient {
  private readonly apiKeyOverride?: string;
  private readonly maxRequestsPerMinute: number;
  private readonly maxInFlight: number;
  private readonly maxTries: number;
  private readonly timeoutMs: number;
  private readonly onLog?: (entry: CgRequestLog) => void;

  private readonly windowTimestamps: number[] = [];
  private inFlight = 0;
  private readonly concurrencyQueue: Array<() => void> = [];
  private rateGateChain: Promise<void> = Promise.resolve();

  constructor(options: CgClientOptions = {}) {
    this.apiKeyOverride = options.apiKey;
    this.maxRequestsPerMinute =
      options.maxRequestsPerMinute ?? MAX_REQUESTS_PER_MINUTE;
    this.maxInFlight = options.maxInFlight ?? MAX_IN_FLIGHT;
    this.maxTries = options.maxTries ?? MAX_TRIES;
    this.timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
    this.onLog = options.onLog;
  }

  private getApiKey(): string {
    const key = (this.apiKeyOverride ?? process.env.COINGECKO_API_KEY)?.trim();
    if (!key) {
      throw new Error("COINGECKO_API_KEY is not set in environment");
    }
    return key;
  }

  private sanitize(msg: string): string {
    const key = (this.apiKeyOverride ?? process.env.COINGECKO_API_KEY)?.trim();
    if (key && msg.includes(key)) {
      return msg.replaceAll(key, "[REDACTED]");
    }
    return msg;
  }

  private async acquireConcurrency(): Promise<void> {
    if (this.inFlight < this.maxInFlight) {
      this.inFlight++;
      return;
    }
    await new Promise<void>((resolve) => {
      this.concurrencyQueue.push(() => {
        this.inFlight++;
        resolve();
      });
    });
  }

  private releaseConcurrency(): void {
    this.inFlight--;
    const next = this.concurrencyQueue.shift();
    if (next) next();
  }

  private acquireRateSlot(): Promise<void> {
    const next = this.rateGateChain.then(async () => {
      while (true) {
        const now = Date.now();
        while (
          this.windowTimestamps.length > 0 &&
          now - this.windowTimestamps[0] >= WINDOW_MS
        ) {
          this.windowTimestamps.shift();
        }
        if (this.windowTimestamps.length < this.maxRequestsPerMinute) {
          this.windowTimestamps.push(now);
          return;
        }
        const waitMs = Math.max(
          50,
          this.windowTimestamps[0] + WINDOW_MS - now + 50,
        );
        await sleep(waitMs);
      }
    });
    this.rateGateChain = next.catch(() => {});
    return next;
  }

  private emitLog(entry: CgRequestLog): void {
    if (!this.onLog) return;
    const clean: CgRequestLog = {
      ts: entry.ts,
      provider: "coingecko",
      path: this.sanitize(entry.path),
      status: entry.status,
      ms: entry.ms,
    };
    if (entry.error !== undefined) {
      clean.error = this.sanitize(entry.error);
    }
    this.onLog(clean);
  }

  async get<T>(path: string): Promise<CgResponse<T>> {
    const apiKey = this.getApiKey();
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const fullUrl = `${BASE_URL}${normalizedPath}`;

    let lastResult: CgResponse<T> = {
      status: 0,
      body: null,
      path: normalizedPath,
      fetchedAt: new Date().toISOString(),
      ms: 0,
      error: "No attempt made",
    };

    for (let attempt = 1; attempt <= this.maxTries; attempt++) {
      await this.acquireConcurrency();
      let status = 0;
      let ms = 0;
      let retryAfter: string | null = null;
      let shouldRetry = false;
      let startedAt = Date.now();
      let ts = new Date(startedAt).toISOString();

      try {
        await this.acquireRateSlot();
        startedAt = Date.now();
        ts = new Date(startedAt).toISOString();

        const res = await fetch(fullUrl, {
          method: "GET",
          headers: {
            "x-cg-pro-api-key": apiKey,
            accept: "application/json",
          },
          signal: AbortSignal.timeout(this.timeoutMs),
        });

        status = res.status;
        retryAfter = res.headers.get("retry-after");
        const rawText = await res.text();
        ms = Date.now() - startedAt;

        if (status >= 200 && status < 300) {
          try {
            const body = JSON.parse(rawText) as T;
            this.emitLog({
              ts,
              provider: "coingecko",
              path: normalizedPath,
              status,
              ms,
            });
            return { status, body, path: normalizedPath, fetchedAt: ts, ms };
          } catch (parseErr) {
            const errMsg = this.sanitize(
              parseErr instanceof Error
                ? `JSON parse error: ${parseErr.message}`
                : "JSON parse error",
            );
            this.emitLog({
              ts,
              provider: "coingecko",
              path: normalizedPath,
              status,
              ms,
              error: errMsg,
            });
            return {
              status,
              body: null,
              path: normalizedPath,
              fetchedAt: ts,
              ms,
              error: errMsg,
            };
          }
        }

        const errMsg = this.sanitize(extractErrorMessage(rawText, status));
        this.emitLog({
          ts,
          provider: "coingecko",
          path: normalizedPath,
          status,
          ms,
          error: errMsg,
        });
        lastResult = {
          status,
          body: null,
          path: normalizedPath,
          fetchedAt: ts,
          ms,
          error: errMsg,
        };

        if (status === 429 || status >= 500) {
          shouldRetry = attempt < this.maxTries;
        } else {
          return lastResult;
        }
      } catch (err) {
        ms = Date.now() - startedAt;
        const errMsg = this.sanitize(
          err instanceof Error ? err.message : String(err),
        );
        this.emitLog({
          ts,
          provider: "coingecko",
          path: normalizedPath,
          status: 0,
          ms,
          error: errMsg,
        });
        lastResult = {
          status: 0,
          body: null,
          path: normalizedPath,
          fetchedAt: ts,
          ms,
          error: errMsg,
        };
        shouldRetry = attempt < this.maxTries;
      } finally {
        this.releaseConcurrency();
      }

      if (shouldRetry) {
        const delayMs = computeBackoffMs(attempt, status, retryAfter);
        await sleep(delayMs);
      }
    }

    return lastResult;
  }
}
