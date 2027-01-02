import { useState } from "react";
import { ArrowLeft, Check, Copy, FileCheck2, ShieldCheck } from "lucide-react";
import type { Priority } from "../../shared/schema.ts";
import {
  formatClientChoiceReply,
  type ClientChoiceAnswer,
  type SharePayload,
} from "../lib/shareLink.ts";

interface ClientChoiceCardProps {
  payload: SharePayload | null;
  onExitToWorkspace: () => void;
}

const PRIORITY_STYLES: Record<Priority, string> = {
  Blocker: "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]",
  High: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  Clarification: "border-[#E4E2DC] bg-[#F4F3EF] text-[#52525B]",
};

export function ClientChoiceCard({ payload, onExitToWorkspace }: ClientChoiceCardProps) {
  const [answers, setAnswers] = useState<Record<string, ClientChoiceAnswer>>({});
  const [copied, setCopied] = useState(false);

  if (!payload) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] p-6 text-[#18181B]">
        <div className="w-full max-w-md rounded-xl border border-[#E4E2DC] bg-white p-6 text-center">
          <h1 className="text-base font-semibold">Invalid or expired choice link</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#52525B]">
            This shareable link could not be decoded. Ask the sender to copy a fresh link from Verbatim.
          </p>
          <button
            type="button"
            onClick={onExitToWorkspace}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3.5 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Verbatim workspace</span>
          </button>
        </div>
      </div>
    );
  }

  const answeredCount = payload.questions.filter((q) => {
    const a = answers[q.id];
    if (!a) return false;
    return a.choice !== "custom" || Boolean(a.customText?.trim());
  }).length;

  const setChoice = (qId: string, choice: "A" | "B" | "custom"): void => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        choice,
        customText: choice === "custom" ? prev[qId]?.customText ?? "" : "",
      },
    }));
  };

  const setCustomText = (qId: string, customText: string): void => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: { choice: "custom", customText },
    }));
  };

  const handleCopyAnswers = async (): Promise<void> => {
    const reply = formatClientChoiceReply(payload.title, payload.questions, answers);
    try {
      await navigator.clipboard.writeText(reply);
    } catch {
      const area = document.createElement("textarea");
      area.value = reply;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18181B]">
      <header className="border-b border-[#E4E2DC] bg-white">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#18181B] text-[#FAF9F6]">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">Verbatim</span>
          </div>

          <button
            type="button"
            onClick={onExitToWorkspace}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#EEECE6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open full workspace</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        <div className="mb-5 space-y-2">
          <h1 className="text-xl font-semibold tracking-tight text-[#18181B]">
            {payload.title || "Quick scope clarifications"}
          </h1>
          <p className="text-sm leading-relaxed text-[#52525B]">
            Pick the option that fits best for each question, then copy your answers and reply on WhatsApp, Slack, or email.
          </p>
          <p className="inline-flex items-center gap-1.5 text-xs text-[#52525B]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Zero login · nothing is sent to a server — link holds only these questions.</span>
          </p>
        </div>

        <ol className="space-y-4">
          {payload.questions.map((q, index) => {
            const current = answers[q.id];
            return (
              <li
                key={q.id}
                className="rounded-lg border border-[#E4E2DC] bg-white p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#52525B]">Q{index + 1}</span>
                  <span
                    className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${PRIORITY_STYLES[q.priority]}`}
                  >
                    {q.priority}
                  </span>
                </div>

                <p className="text-sm font-medium leading-snug text-[#18181B]">{q.prompt}</p>

                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={current?.choice === "A"}
                    onClick={() => setChoice(q.id, "A")}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      current?.choice === "A"
                        ? "border-[#18181B] bg-[#F4F3EF] ring-1 ring-[#18181B]"
                        : "border-[#E4E2DC] bg-[#FAF9F6] hover:border-[#C9C6BE]"
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-[#52525B]">Option A</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#18181B]">{q.option_a}</p>
                  </button>

                  <button
                    type="button"
                    aria-pressed={current?.choice === "B"}
                    onClick={() => setChoice(q.id, "B")}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      current?.choice === "B"
                        ? "border-[#18181B] bg-[#F4F3EF] ring-1 ring-[#18181B]"
                        : "border-[#E4E2DC] bg-[#FAF9F6] hover:border-[#C9C6BE]"
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-[#52525B]">Option B</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#18181B]">{q.option_b}</p>
                  </button>
                </div>

                <div>
                  <button
                    type="button"
                    aria-pressed={current?.choice === "custom"}
                    onClick={() => setChoice(q.id, "custom")}
                    className="text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#18181B]"
                  >
                    Or write a different answer
                  </button>
                  {current?.choice === "custom" && (
                    <input
                      type="text"
                      aria-label={`Custom answer for Q${index + 1}`}
                      value={current.customText ?? ""}
                      onChange={(e) => setCustomText(q.id, e.target.value)}
                      placeholder="Type your preferred option or constraint…"
                      className="mt-2 w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:outline-none"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="sticky bottom-4 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E2DC] bg-white p-3.5 shadow-sm">
          <span className="text-xs text-[#52525B]">
            {answeredCount} of {payload.questions.length} answered
          </span>
          <button
            type="button"
            disabled={answeredCount === 0}
            onClick={() => void handleCopyAnswers()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied — paste in chat</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy my answers</span>
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}
