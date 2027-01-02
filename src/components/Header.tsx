import { FileCheck2, ShieldCheck, Trash2, Terminal } from "lucide-react";
import { SAMPLE_REQUESTS, type SampleRequest } from "../lib/samples.ts";

interface HeaderProps {
  onSelectSample: (sample: SampleRequest) => void;
  onClearDraft: () => void;
  hasContent: boolean;
  isLoading: boolean;
}

export function Header({
  onSelectSample,
  onClearDraft,
  hasContent,
  isLoading,
}: HeaderProps) {
  return (
    <header className="site-header shrink-0 border-b border-[#E4E2DC] bg-white">
      <div className="mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="brand-mark inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#18181B] text-[#FAF9F6]">
              <Terminal className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-[#18181B]">
              Verbatim
            </span>
          </div>
          <span className="hidden h-4 w-px bg-[#E4E2DC] md:inline-block" aria-hidden="true" />
          <p className="hidden items-center gap-1.5 text-xs text-[#52525B] md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#52525B]" aria-hidden="true" />
            <span>local-first / zero server storage</span>
          </p>
        </div>

        <div className="header-route hidden items-center gap-2 font-excerpt text-[10px] uppercase tracking-[0.16em] text-[#71717A] lg:flex">
          <span className="route-active">01 capture</span><span>→</span><span>02 verify</span><span>→</span><span>03 handoff</span>
        </div>

        <nav aria-label="Sample requests and draft controls" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 hidden text-xs text-[#71717A] sm:inline">Samples:</span>
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectSample(sample)}
              className="rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#18181B] transition-colors hover:border-[#C9C6BE] hover:bg-[#EEECE6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}

          <span className="mx-1 hidden h-4 w-px bg-[#E4E2DC] sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            disabled={!hasContent && !isLoading}
            onClick={onClearDraft}
            className="inline-flex items-center gap-1.5 rounded-md border border-transparent px-2.5 py-1 text-xs font-medium text-[#52525B] transition-colors hover:border-[#E4E2DC] hover:bg-[#F4F3EF] hover:text-[#18181B] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear draft</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
