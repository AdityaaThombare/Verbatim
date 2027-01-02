import analyzeHandler, {
  type AnalyzeRequestLike,
  type AnalyzeResponseLike,
} from "../../api/analyze.ts";

/**
 * Netlify Functions adapter wrapping the existing Vercel/Node `api/analyze.ts` handler.
 * Zero extra dependencies — compatible with Netlify's esbuild Node bundler.
 *
 * Configure in Netlify Site Settings → Environment variables:
 *   - GEMINI_API_KEY (server-side only; never prefix with VITE_)
 *   - GEMINI_MODEL (optional; defaults to gemini-3.5-flash-lite)
 */

interface NetlifyEvent {
  httpMethod?: string;
  headers?: Record<string, string | undefined>;
  body?: string | null;
  isBase64Encoded?: boolean;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  const responseHeaders: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
  };
  let statusCode = 200;
  let body = "";

  const normalizedHeaders: Record<string, string | string[] | undefined> = {};
  if (event.headers) {
    for (const [key, value] of Object.entries(event.headers)) {
      normalizedHeaders[key.toLowerCase()] = value;
    }
  }

  let decodedBody: string | undefined;
  if (typeof event.body === "string") {
    decodedBody = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
  }

  const req: AnalyzeRequestLike = {
    method: event.httpMethod ?? "GET",
    headers: normalizedHeaders,
    body: decodedBody,
  };

  const res: AnalyzeResponseLike = {
    setHeader(name: string, value: string | string[]) {
      responseHeaders[name] = Array.isArray(value) ? value.join(", ") : value;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = JSON.stringify(payload);
    },
  };

  await analyzeHandler(req, res);

  return {
    statusCode,
    headers: responseHeaders,
    body,
  };
}
