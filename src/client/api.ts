/** Error carrying the server's own message, so the UI can show it as written. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
}

const OFFLINE = "Couldn't reach FitCheck. Check your connection and try again.";

async function send(url: string, opts: RequestOptions): Promise<Response> {
  const init: RequestInit = { method: opts.method ?? (opts.json || opts.form ? "POST" : "GET"), signal: opts.signal };
  if (opts.form) init.body = opts.form;
  else if (opts.json !== undefined) {
    init.body = JSON.stringify(opts.json);
    init.headers = { "content-type": "application/json" };
  }
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(OFFLINE, 0);
  }
  if (res.ok) return res;
  const body = (await res.json().catch(() => null)) as { error?: unknown; details?: unknown } | null;
  const message = typeof body?.error === "string" ? body.error : res.status === 401 ? "Your session ended. Sign in again." : `Something went wrong (${res.status}). Try again.`;
  throw new ApiError(message, res.status, body?.details);
}

/** JSON request helper. Throws ApiError with the JSON `error` message on any non-2xx answer. */
export async function api<T>(url: string, opts: RequestOptions = {}): Promise<T> {
  const res = await send(url, opts);
  return (await res.json()) as T;
}

/** Same as api() but for file downloads. */
export async function apiBlob(url: string, opts: RequestOptions = {}): Promise<{ blob: Blob; filename: string | null }> {
  const res = await send(url, opts);
  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? null;
  return { blob: await res.blob(), filename };
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}

export const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";
