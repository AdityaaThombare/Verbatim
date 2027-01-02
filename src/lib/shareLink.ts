import { z } from "zod";
import { PrioritySchema, type EitherOrQuestion } from "../../shared/schema.ts";

/**
 * Privacy-first shareable URL-hash encoder/decoder for Client Choice Cards.
 *
 * Strictly encodes ONLY the brief title and prioritised Either/Or questions + options.
 * Never encodes raw client messages, working notes, or localStorage drafts.
 * Zero server storage, zero database, zero backend calls.
 */

export const ShareQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  priority: PrioritySchema,
  prompt: z.string().min(1).max(320),
  option_a: z.string().min(1).max(240),
  option_b: z.string().min(1).max(240),
});

export const SharePayloadSchema = z.object({
  v: z.literal(1),
  title: z.string().max(160),
  questions: z.array(ShareQuestionSchema).min(1).max(30),
});

export type SharePayload = z.infer<typeof SharePayloadSchema>;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(b64url.length / 4) * 4,
    "=",
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeSharePayload(
  title: string,
  questions: readonly EitherOrQuestion[],
): string {
  const payload: SharePayload = {
    v: 1,
    title: title.trim().slice(0, 160),
    questions: questions.slice(0, 30).map((q) => ({
      id: q.id.slice(0, 64),
      priority: q.priority,
      prompt: q.prompt.slice(0, 320),
      option_a: q.option_a.slice(0, 240),
      option_b: q.option_b.slice(0, 240),
    })),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function buildShareUrl(
  baseUrl: string,
  title: string,
  questions: readonly EitherOrQuestion[],
): string {
  const cleanBase = baseUrl.split("#")[0] ?? baseUrl;
  const token = encodeSharePayload(title, questions);
  return `${cleanBase}#q=${token}`;
}

export function decodeShareHash(hash: string): SharePayload | null {
  if (!hash.startsWith("#q=")) return null;
  const token = hash.slice(3).trim();
  if (!token) return null;

  try {
    const bytes = base64UrlToBytes(token);
    const json = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const parsedJson: unknown = JSON.parse(json);
    const result = SharePayloadSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export interface ClientChoiceAnswer {
  choice: "A" | "B" | "custom";
  customText?: string;
}

/**
 * Formats client selections into crisp structured lines that resolveClientReply()
 * matches deterministically with 100% verbatim accuracy.
 */
export function formatClientChoiceReply(
  title: string,
  questions: readonly SharePayload["questions"][number][],
  answers: Record<string, ClientChoiceAnswer>,
): string {
  const lines: string[] = [];
  if (title.trim()) {
    lines.push(`Here are my choices for ${title.trim()}:`);
  } else {
    lines.push("Here are my choices:");
  }

  questions.forEach((q, index) => {
    const answer = answers[q.id];
    if (!answer) return;
    if (answer.choice === "A") {
      lines.push(`Q${index + 1}: Option A — ${q.option_a}`);
    } else if (answer.choice === "B") {
      lines.push(`Q${index + 1}: Option B — ${q.option_b}`);
    } else if (answer.customText?.trim()) {
      lines.push(`Q${index + 1}: Custom: ${answer.customText.trim()}`);
    }
  });

  return lines.join("\n");
}
