import { useEffect, useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { SAMPLE_REQUESTS, type SampleRequest } from "../lib/samples.ts";

const THEME_META = {
  yellow: ["Banana Pop", "#ffd400"],
  pink: ["Hot Pink", "#ff4d94"],
  mint: ["Mint Fresh", "#00d084"],
  dark: ["Night Shift", "#b6ff3c"],
  orange: ["Blaze", "#ff7a1a"],
  sky: ["Clear Sky", "#4cc9f0"],
  lilac: ["Lilac Dream", "#b388ff"],
  red: ["Red Alert", "#ff3b30"],
  concrete: ["Concrete Jungle", "#c8c8c8"],
  retro: ["Retro Diner", "#2a9d8f"],
  cyber: ["Cyberpunk", "#ff2bd6"],
  forest: ["Deep Forest", "#7bd88f"],
  ocean: ["Deep Ocean", "#38bdf8"],
  coffee: ["Coffee Shop", "#a0673a"],
  bubblegum: ["Bubblegum", "#ff9ecb"],
  sunset: ["Sunset Strip", "#ff6b35"],
  toxic: ["Toxic Waste", "#39ff14"],
  ice: ["Ice Cold", "#a5e1ff"],
  cream: ["Warm Cream", "#ffe066"],
  peach: ["Soft Peach", "#ffab76"],
  sage: ["Fresh Sage", "#95d5b2"],
  lavender: ["Soft Lavender", "#c8b6ff"],
  lemonade: ["Lemonade", "#fde047"],
  cloud: ["Cloud Nine", "#93c5fd"],
} as const;

type Theme = keyof typeof THEME_META;
const THEMES = Object.keys(THEME_META) as Theme[];

function loadTheme(): Theme {
  try {
    const stored = localStorage.getItem("verbatim-theme");
    if (stored && stored in THEME_META) return stored as Theme;
  } catch {
    // ignore storage errors
  }
  return "yellow";
}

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
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [showAllThemes, setShowAllThemes] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("verbatim-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const visibleThemes = showAllThemes ? THEMES : THEMES.slice(0, 7);

  return (
    <header className="site-header top shrink-0">
      <div className="flex min-w-0 items-center gap-4">
        <div className="logo">Verbatim</div>
        <p className="mono hidden items-center gap-1.5 text-xs font-bold md:inline-flex">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>LOCAL-FIRST / ZERO SERVER STORAGE</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider">THEME</span>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Color theme">
          {visibleThemes.map((t) => (
            <button
              key={t}
              type="button"
              title={THEME_META[t][0]}
              aria-label={`Theme ${THEME_META[t][0]}`}
              className={`swatch ${t === theme ? "on" : ""}`}
              style={{ background: THEME_META[t][1] }}
              onClick={() => setTheme(t)}
            />
          ))}
        </div>
        <button
          type="button"
          className="btn ghost"
          style={{ padding: "3px 10px", fontSize: "11px" }}
          onClick={() => setShowAllThemes((v) => !v)}
        >
          {showAllThemes ? "Less" : `All ${THEMES.length} →`}
        </button>
      </div>

      <nav aria-label="Sample requests and draft controls" className="flex flex-wrap items-center gap-2">
        <span className="hidden text-xs font-bold uppercase sm:inline">Samples:</span>
        {SAMPLE_REQUESTS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isLoading}
            onClick={() => onSelectSample(sample)}
            className="btn ghost"
            style={{ padding: "5px 10px", fontSize: "12px" }}
          >
            {sample.label}
          </button>
        ))}

        <button
          type="button"
          disabled={!hasContent && !isLoading}
          onClick={onClearDraft}
          className="btn alt inline-flex items-center gap-1.5"
          style={{ padding: "5px 10px", fontSize: "12px" }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear draft</span>
        </button>
      </nav>
    </header>
  );
}
