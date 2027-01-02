/**
 * Deterministic client-side cleaner for messy WhatsApp exports and email threads.
 * Strips timestamps, sender prefixes, forwarded markers, quoted reply headers,
 * and boilerplate mobile signatures — never alters the actual client words.
 */

export interface CleanThreadResult {
  cleaned: string;
  removedCount: number;
}

const WHATSAPP_BRACKET_PREFIX =
  /^\[\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APMapm]{2})?\]\s*[^:\n]{1,40}:\s*/;

const WHATSAPP_DASH_PREFIX =
  /^\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[APMapm]{2})?\s*[-–—]\s*[^:\n]{1,40}:\s*/;

const FORWARDED_LINE = /^(?:-+\s*Forwarded message\s*-+|Forwarded message:?|\u200e?Forwarded)$/i;
const EMAIL_ON_WROTE = /^On\s+.+\bwrote:\s*$/i;
const EMAIL_HEADER_LINE = /^(?:From|Sent|To|Cc|Subject|Date):\s+.+$/i;
const MOBILE_SIGNATURE = /^Sent from my (?:iPhone|iPad|Android|Samsung|Pixel|mobile).*$/i;
const SIG_DELIMITER = /^--\s*$/;

export function cleanPastedThread(raw: string): CleanThreadResult {
  const normalized = raw.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const output: string[] = [];
  let removedCount = 0;
  let inSignature = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (inSignature) {
      if (trimmed.length > 0) removedCount += 1;
      continue;
    }

    if (SIG_DELIMITER.test(trimmed)) {
      inSignature = true;
      removedCount += 1;
      continue;
    }

    if (
      FORWARDED_LINE.test(trimmed) ||
      EMAIL_ON_WROTE.test(trimmed) ||
      MOBILE_SIGNATURE.test(trimmed) ||
      EMAIL_HEADER_LINE.test(trimmed)
    ) {
      removedCount += 1;
      continue;
    }

    let cleanedLine = line.replace(/^\u200e/, "");
    // Strip single leading email quote marker ">" while keeping content
    if (/^\s*>\s?/.test(cleanedLine)) {
      cleanedLine = cleanedLine.replace(/^\s*>\s?/, "");
      removedCount += 1;
    }

    if (WHATSAPP_BRACKET_PREFIX.test(cleanedLine)) {
      cleanedLine = cleanedLine.replace(WHATSAPP_BRACKET_PREFIX, "");
      removedCount += 1;
    } else if (WHATSAPP_DASH_PREFIX.test(cleanedLine)) {
      cleanedLine = cleanedLine.replace(WHATSAPP_DASH_PREFIX, "");
      removedCount += 1;
    }

    output.push(cleanedLine);
  }

  const collapsed = output
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    cleaned: collapsed,
    removedCount,
  };
}
