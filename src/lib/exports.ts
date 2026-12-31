import {
  SLOT_LABELS,
  TBC_LABEL,
  type EitherOrQuestion,
  type Priority,
  type ReviewItem,
} from "../../shared/schema.ts";

const PRIORITY_ORDER: Record<Priority, number> = {
  Blocker: 0,
  High: 1,
  Clarification: 2,
};

function sortQuestions(questions: readonly EitherOrQuestion[]): EitherOrQuestion[] {
  return [...questions].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

function normalizeDoneTest(item: ReviewItem): string {
  const trimmed = item.done_test.trim();
  return trimmed.length > 0 ? trimmed : TBC_LABEL;
}

/**
 * Neutralizes CSV formula injection per OWASP guidance by prefixing cells
 * beginning with =, +, -, @, tab, or carriage return with a single quote.
 */
export function escapeCsvValue(value: string): string {
  const needsFormulaPrefix = /^[=+\-@\t\r]/.test(value);
  const safe = needsFormulaPrefix ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Plain-text brief containing Confirmed facts strictly.
 * Unclear/Missing items and unverified Done Tests stay locked as "To be confirmed".
 */
export function formatBriefPlainText(
  title: string,
  notes: string,
  items: readonly ReviewItem[],
  questions: readonly EitherOrQuestion[],
): string {
  const confirmed = items.filter((item) => item.status === "Confirmed");
  const open = items.filter((item) => item.status !== "Confirmed");
  const orderedQuestions = sortQuestions(questions);

  const lines: string[] = [];
  lines.push(title.trim() || "Project Brief Draft");
  lines.push("Status: Working draft (Confirmed facts only — unstated details locked as To be confirmed)");
  lines.push("");

  if (notes.trim()) {
    lines.push("Notes");
    lines.push(notes.trim());
    lines.push("");
  }

  lines.push("Confirmed Deliverables & Facts");
  if (confirmed.length === 0) {
    lines.push(`- ${TBC_LABEL} (no items confirmed yet)`);
  } else {
    for (const item of confirmed) {
      const slot = SLOT_LABELS[item.slot];
      const quote = item.source_quote ? ` [source: "${item.source_quote}"]` : "";
      const doneTest = normalizeDoneTest(item);
      lines.push(`- [${slot}] ${item.summary}${quote}`);
      lines.push(`  Done test: ${doneTest}`);
    }
  }
  lines.push("");

  lines.push(`Open Decisions — ${TBC_LABEL}`);
  if (open.length === 0) {
    lines.push("- None flagged.");
  } else {
    for (const item of open) {
      const slot = SLOT_LABELS[item.slot];
      lines.push(`- [${slot} · ${item.status}] ${item.summary} — ${TBC_LABEL}`);
    }
  }

  if (orderedQuestions.length > 0) {
    lines.push("");
    lines.push("Clarification Questions");
    for (const q of orderedQuestions) {
      lines.push(`- (${q.priority}) ${q.prompt}`);
      lines.push(`  Option A: ${q.option_a}`);
      lines.push(`  Option B: ${q.option_b}`);
    }
  }

  return lines.join("\n");
}

/** GitHub-flavored Markdown brief strictly separating Confirmed facts from open TBC decisions. */
export function formatBriefMarkdown(
  title: string,
  notes: string,
  items: readonly ReviewItem[],
  questions: readonly EitherOrQuestion[],
): string {
  const confirmed = items.filter((item) => item.status === "Confirmed");
  const open = items.filter((item) => item.status !== "Confirmed");
  const orderedQuestions = sortQuestions(questions);

  const lines: string[] = [];
  lines.push(`# ${title.trim() || "Project Brief Draft"}`);
  lines.push("");
  lines.push(
    `> Working draft grounded strictly in confirmed client statements. Unresolved items and missing acceptance checks remain locked as **${TBC_LABEL}**.`,
  );
  lines.push("");

  if (notes.trim()) {
    lines.push("## Notes");
    lines.push("");
    lines.push(notes.trim());
    lines.push("");
  }

  lines.push("## Confirmed Deliverables & Checklist");
  lines.push("");
  if (confirmed.length === 0) {
    lines.push(`- [ ] **${TBC_LABEL}** — no requirements confirmed yet.`);
  } else {
    for (const item of confirmed) {
      const slot = SLOT_LABELS[item.slot];
      const quote = item.source_quote ? ` _(Source: "${item.source_quote}")_` : "";
      const doneTest = normalizeDoneTest(item);
      lines.push(`- [ ] **${slot}:** ${item.summary}${quote}`);
      lines.push(`  - Done test: ${doneTest === TBC_LABEL ? `**${TBC_LABEL}**` : doneTest}`);
    }
  }
  lines.push("");

  lines.push(`## Open Decisions (${TBC_LABEL})`);
  lines.push("");
  if (open.length === 0) {
    lines.push("None flagged.");
  } else {
    for (const item of open) {
      const slot = SLOT_LABELS[item.slot];
      lines.push(`- **${slot}** _(${item.status})_: ${item.summary} — **${TBC_LABEL}**`);
    }
  }

  if (orderedQuestions.length > 0) {
    lines.push("");
    lines.push("## Either/Or Scope Questions");
    lines.push("");
    for (let i = 0; i < orderedQuestions.length; i++) {
      const q = orderedQuestions[i];
      if (!q) continue;
      lines.push(`${i + 1}. **[${q.priority}]** ${q.prompt}`);
      lines.push(`   - **Option A:** ${q.option_a}`);
      lines.push(`   - **Option B:** ${q.option_b}`);
    }
  }

  return lines.join("\n");
}

/** Polite copy-ready WhatsApp / Slack / email message with prioritised Option A / Option B choices. */
export function formatQuestionsMessage(questions: readonly EitherOrQuestion[]): string {
  const ordered = sortQuestions(questions);
  if (ordered.length === 0) {
    return "Hi — I reviewed your request and don't have any open scope questions right now. Ready to confirm next steps whenever you are.";
  }

  const lines: string[] = [
    "Hi! Thanks for sharing the project details. Before I lock scope and share a quote, could you quickly confirm these choices (just reply with A or B for each)?",
    "",
  ];

  for (let i = 0; i < ordered.length; i++) {
    const q = ordered[i];
    if (!q) continue;
    lines.push(`${i + 1}. [${q.priority}] ${q.prompt}`);
    lines.push(`   - Option A: ${q.option_a}`);
    lines.push(`   - Option B: ${q.option_b}`);
    lines.push("");
  }

  lines.push("Once these are confirmed, I'll send back a finalized brief and timeline.");
  return lines.join("\n");
}

/** CSV checklist export with OWASP formula-injection neutralization. */
export function formatChecklistCsv(items: readonly ReviewItem[]): string {
  const header = ["Status", "Slot", "Requirement", "Source Quote", "Done Test", "Brief State"];
  const rows: string[] = [header.map(escapeCsvValue).join(",")];

  for (const item of items) {
    const briefState = item.status === "Confirmed" ? "Included" : TBC_LABEL;
    const row = [
      item.status,
      SLOT_LABELS[item.slot],
      item.summary,
      item.source_quote ?? "",
      normalizeDoneTest(item),
      briefState,
    ];
    rows.push(row.map(escapeCsvValue).join(","));
  }

  return rows.join("\r\n");
}

/** Triggers a safe client-side file download using Blob + objectURL. */
export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
