import { ArrowRight, CheckCircle2, FileText, HelpCircle, ShieldCheck, Sparkles, Terminal, Zap } from "lucide-react";

interface LandingPageProps {
  onLaunch: () => void;
}

export function LandingPage({ onLaunch }: LandingPageProps) {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navigation */}
      <header className="top sticky top-0 z-30">
        <div className="flex items-center gap-4">
          <div className="logo">Verbatim</div>
          <span className="sticker hidden sm:inline-block">v1.0 · LOCAL-FIRST</span>
        </div>
        <div className="flex items-center gap-3">
          <a href="#features" className="btn ghost hidden sm:inline-block" style={{ padding: "6px 12px", fontSize: "12px", textDecoration: "none" }}>
            Features
          </a>
          <a href="#workflow" className="btn ghost hidden sm:inline-block" style={{ padding: "6px 12px", fontSize: "12px", textDecoration: "none" }}>
            Workflow
          </a>
          <button
            type="button"
            onClick={onLaunch}
            className="btn inline-flex items-center gap-2"
            style={{ padding: "7px 16px", fontSize: "13px" }}
          >
            <span>Launch Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Kinetic Marquee */}
      <div className="marquee" aria-hidden="true">
        <span>
          ★ EVIDENCE-GROUNDED BRIEFS ★ ZERO SERVER STORAGE ★ CONFIRMED-ONLY CHECKLISTS ★ EITHER/OR SCOPE QUESTIONS ★ LOCAL-FIRST PRIVACY ★ NO HALLUCINATED REQUIREMENTS ★ EVIDENCE-GROUNDED BRIEFS ★ ZERO SERVER STORAGE ★ CONFIRMED-ONLY CHECKLISTS ★
        </span>
      </div>

      {/* Hero Section */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:py-16">
        <section className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div className="space-y-6 animate-[fadeSlideUp_0.5s_ease-out]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge" style={{ background: "var(--a1)" }}>
                <Sparkles className="h-3.5 w-3.5" />
                Client Request → Grounded Brief
              </span>
              <span className="badge" style={{ background: "var(--ok)" }}>
                <ShieldCheck className="h-3.5 w-3.5" />
                100% Local-First
              </span>
            </div>

            <h1 className="text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl">
              STOP GUESSING.
              <br />
              <span
                className="inline-block px-2 py-1 mt-2 border-3 border-[var(--ink)]"
                style={{
                  background: "var(--a1)",
                  color: "#111",
                  boxShadow: "6px 6px 0 var(--ink)",
                  transform: "rotate(-1deg)",
                }}
              >
                SHIP VERBATIM.
              </span>
            </h1>

            <p className="mono max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: "var(--ink-secondary)" }}>
              Turn messy client emails, voice notes, and Hinglish chats into a{" "}
              <strong style={{ color: "var(--ink)" }}>source-grounded project brief</strong>, a{" "}
              <strong style={{ color: "var(--ink)" }}>Confirmed-only checklist</strong>, and{" "}
              <strong style={{ color: "var(--ink)" }}>concrete either/or scope questions</strong> — without inventing a single requirement.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onLaunch}
                className="btn inline-flex items-center gap-2 text-base"
                style={{ padding: "14px 26px" }}
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-5 w-5" />
              </button>
              <a
                href="#workflow"
                className="btn ghost inline-flex items-center gap-2 text-sm"
                style={{ padding: "14px 20px", textDecoration: "none" }}
              >
                <Terminal className="h-4 w-4" />
                <span>See How It Works</span>
              </a>
            </div>
          </div>

          {/* Animated Floating Preview Card */}
          <div className="relative">
            <div
              className="box float space-y-4"
              style={{
                background: "var(--surface)",
                boxShadow: "10px 10px 0 var(--ink)",
              }}
            >
              <div className="flex items-center justify-between border-b-3 border-[var(--ink)] pb-3">
                <span className="mono text-xs font-bold uppercase">LIVE EVIDENCE AUDIT</span>
                <span className="sticker">ZERO HALLUCINATIONS</span>
              </div>

              <div className="space-y-3">
                <div className="border-2 border-[var(--ink)] p-3" style={{ background: "var(--bg)" }}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold uppercase">DELIVERABLE: LANDING PAGE</span>
                    <span className="badge" style={{ background: "var(--ok)" }}>Confirmed</span>
                  </div>
                  <p className="mono text-xs opacity-80">
                    “Need a modern 5-section landing page with mobile nav.”
                  </p>
                </div>

                <div className="border-2 border-[var(--ink)] p-3" style={{ background: "var(--bg)" }}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold uppercase">TIMELINE & LAUNCH</span>
                    <span className="badge" style={{ background: "var(--warn)" }}>Unclear</span>
                  </div>
                  <p className="mono text-xs opacity-80">
                    “Want it soonish, maybe before the expo?”
                  </p>
                </div>

                <div className="border-2 border-[var(--ink)] p-3" style={{ background: "var(--bg)" }}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold uppercase">CMS / HOSTING</span>
                    <span className="badge" style={{ background: "var(--bad)", color: "#fff" }}>Missing</span>
                  </div>
                  <p className="mono text-xs opacity-80">
                    No hosting or CMS preference stated in source text.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mt-20 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="badge mb-2" style={{ background: "var(--a3)" }}>CORE CAPABILITIES</span>
              <h2 className="text-3xl sm:text-4xl">BUILT FOR REAL CLIENT HANDOFFS</h2>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="box hover space-y-3">
              <div className="inline-flex border-2 border-[var(--ink)] p-2" style={{ background: "var(--a1)" }}>
                <FileText className="h-5 w-5 text-[#111]" />
              </div>
              <h3 className="text-lg">Source-Grounded</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Every extracted requirement links back to the exact verbatim quote in the client’s message.
              </p>
            </div>

            <div className="box hover space-y-3">
              <div className="inline-flex border-2 border-[var(--ink)] p-2" style={{ background: "var(--ok)" }}>
                <CheckCircle2 className="h-5 w-5 text-[#111]" />
              </div>
              <h3 className="text-lg">Confirmed-Only</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Exportable brief and checklist include only Confirmed items — never Unclear guesses.
              </p>
            </div>

            <div className="box hover space-y-3">
              <div className="inline-flex border-2 border-[var(--ink)] p-2" style={{ background: "var(--a2)" }}>
                <HelpCircle className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg">Either/Or Questions</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Automatically turns Missing & Unclear gaps into concrete, clickable either/or client questions.
              </p>
            </div>

            <div className="box hover space-y-3">
              <div className="inline-flex border-2 border-[var(--ink)] p-2" style={{ background: "var(--a3)" }}>
                <Zap className="h-5 w-5 text-[#111]" />
              </div>
              <h3 className="text-lg">24 Live Themes</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Switch between 24 high-contrast light & dark neobrutalist palettes anytime with zero server storage.
              </p>
            </div>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section id="workflow" className="mt-20">
          <div className="box" style={{ background: "var(--a1)", color: "#111" }}>
            <div className="grid gap-6 md:grid-cols-3">
              <div className="space-y-2 border-b-3 border-[#111] pb-4 md:border-b-0 md:border-r-3 md:pb-0 md:pr-6">
                <span className="mono text-xs font-bold">STEP 01</span>
                <h3 className="text-2xl">CAPTURE</h3>
                <p className="mono text-xs">
                  Paste raw client emails, WhatsApp dumps, or load a built-in sample request.
                </p>
              </div>
              <div className="space-y-2 border-b-3 border-[#111] pb-4 md:border-b-0 md:border-r-3 md:pb-0 md:pr-6">
                <span className="mono text-xs font-bold">STEP 02</span>
                <h3 className="text-2xl">VERIFY</h3>
                <p className="mono text-xs">
                  Inspect Confirmed, Unclear, and Missing items side-by-side with highlighted quotes.
                </p>
              </div>
              <div className="space-y-2">
                <span className="mono text-xs font-bold">STEP 03</span>
                <h3 className="text-2xl">HANDOFF</h3>
                <p className="mono text-xs">
                  Copy the Confirmed-only brief or send the interactive either/or scope card.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Why Verbatim Comparison */}
        <section className="mt-20 space-y-6">
          <div>
            <span className="badge mb-2" style={{ background: "var(--a2)", color: "#fff" }}>THE DIFFERENCE</span>
            <h2 className="text-3xl sm:text-4xl">WHY TEAMS SWITCH TO VERBATIM</h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="box space-y-3" style={{ background: "var(--surface)" }}>
              <span className="badge" style={{ background: "var(--bad)", color: "#fff" }}>GENERIC AI CHAT</span>
              <h3 className="text-xl">INVENTS ASSUMPTIONS</h3>
              <ul className="mono space-y-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
                <li>• Fills in missing deadlines and budgets with plausible guesses</li>
                <li>• Mixes confirmed facts with vague wishes in one paragraph</li>
                <li>• Leaves you with open-ended questions clients ignore</li>
              </ul>
            </div>

            <div className="box space-y-3" style={{ background: "var(--surface)" }}>
              <span className="badge" style={{ background: "var(--ok)" }}>VERBATIM ENGINE</span>
              <h3 className="text-xl">EVIDENCE-FIRST DISCIPLINE</h3>
              <ul className="mono space-y-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
                <li>• Every requirement is anchored to an exact verbatim quote</li>
                <li>• Separates Confirmed, Unclear, and Missing into clear buckets</li>
                <li>• Generates clickable either/or scope cards for fast client sign-off</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Who It's For */}
        <section className="mt-20 space-y-6">
          <div>
            <span className="badge mb-2" style={{ background: "var(--a3)" }}>BUILT FOR</span>
            <h2 className="text-3xl sm:text-4xl">WHO USES VERBATIM</h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="box hover space-y-2">
              <h3 className="text-lg">FREELANCERS & STUDIOS</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Stop scope creep before kickoff. Turn messy discovery notes into a signed-off brief in minutes.
              </p>
            </div>
            <div className="box hover space-y-2">
              <h3 className="text-lg">AGENCIES & PMs</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Audit client requests consistently across teams with zero server-side data retention.
              </p>
            </div>
            <div className="box hover space-y-2">
              <h3 className="text-lg">PRODUCT & TECH LEADS</h3>
              <p className="mono text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Surface missing technical constraints (hosting, auth, integrations) before writing a single line of code.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="top mt-12">
        <span className="mono text-xs font-bold">VERBATIM · EVIDENCE-GROUNDED BRIEF REVIEW</span>
        <button type="button" onClick={onLaunch} className="btn alt2" style={{ padding: "6px 14px", fontSize: "12px" }}>
          Launch App →
        </button>
      </footer>
    </div>
  );
}
