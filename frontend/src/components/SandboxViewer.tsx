import { useEffect, useId, useRef, useState } from "react";
import { Check, Code2, Copy, Maximize2, Play, Terminal, X } from "lucide-react";
import type { PipelinePhase, SandboxPayload } from "../types";

interface SandboxViewerProps {
  sandbox: SandboxPayload | null;
  sandboxKey: number;
  phase: PipelinePhase;
}

const PIPELINE_STEPS: { key: PipelinePhase; label: string }[] = [
  { key: "reading", label: "Reading whiteboard" },
  { key: "identifying", label: "Identifying concept" },
  { key: "compiling", label: "Compiling interactive sandbox" },
];

export function SandboxViewer({
  sandbox,
  sandboxKey,
  phase,
}: SandboxViewerProps) {
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [dotCount, setDotCount] = useState(3);
  const [compilingSeconds, setCompilingSeconds] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const flaskClipId = useId();

  const isLoading = phase !== "idle";
  const htmlCode = sandbox?.html_code ?? "";

  useEffect(() => {
    if (!isLoading) {
      setDotCount(3);
      return;
    }
    const id = window.setInterval(() => {
      setDotCount((prev) => (prev % 3) + 1);
    }, 450);
    return () => window.clearInterval(id);
  }, [isLoading]);

  useEffect(() => {
    if (phase !== "compiling" && phase !== "tweaking") {
      setCompilingSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setCompilingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const loadingDots = ".".repeat(dotCount);
  const isTakingLonger =
    (phase === "compiling" || phase === "tweaking") && compilingSeconds >= 8;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isExpanded && !dialog.open) {
      dialog.showModal();
    } else if (!isExpanded && dialog.open) {
      dialog.close();
    }
  }, [isExpanded]);

  // Close expanded preview if sandbox is cleared
  useEffect(() => {
    if (!htmlCode && isExpanded) {
      setIsExpanded(false);
    }
  }, [htmlCode, isExpanded]);

  const handleCopy = async () => {
    if (!htmlCode) return;
    try {
      await navigator.clipboard.writeText(htmlCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const activeStageIndex =
    phase === "reading"
      ? 0
      : phase === "identifying"
        ? 1
        : phase === "compiling" || phase === "tweaking"
          ? 2
          : -1;

  return (
    <>
      <section
        aria-label="Interactive sandbox workspace"
        className="nb-card flex min-h-[560px] flex-col overflow-hidden"
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-black bg-[#fffdf5] px-4 py-3">
          <div
            role="tablist"
            aria-label="Sandbox view mode"
            className="flex items-center gap-2"
          >
            <button
              type="button"
              role="tab"
              id="tab-preview"
              aria-selected={activeTab === "preview"}
              onClick={() => setActiveTab("preview")}
              className="nb-btn flex items-center gap-2 bg-white px-4 py-2 text-[15px] font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <Play aria-hidden="true" className="h-4 w-4" />
              <span>Live Preview</span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-code"
              aria-selected={activeTab === "code"}
              onClick={() => setActiveTab("code")}
              className="nb-btn flex items-center gap-2 bg-white px-4 py-2 text-[15px] font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <Code2 aria-hidden="true" className="h-4 w-4" />
              <span>View Code</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sandbox && (
              <span className="font-mono-tech hidden border-[2px] border-black bg-[#22C55E] px-2 py-1 text-xs font-bold text-black sm:inline">
                sandbox=&quot;allow-scripts&quot;
              </span>
            )}
            <button
              type="button"
              disabled={!htmlCode}
              onClick={handleCopy}
              title={
                htmlCode ? "Copy self-contained HTML" : "Compile a sandbox first"
              }
              className="nb-btn flex items-center gap-2 bg-white px-3.5 py-2 text-sm font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
            >
              {copied ? (
                <>
                  <Check aria-hidden="true" className="h-4 w-4" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" className="h-4 w-4" />
                  <span>Copy HTML</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!htmlCode}
              onClick={() => setIsExpanded(true)}
              aria-label="Open expanded canvas preview"
              title={
                htmlCode
                  ? "Expand simulator preview"
                  : "Compile a sandbox first"
              }
              className="nb-btn flex items-center gap-2 bg-[#4ECDC4] px-3.5 py-2 text-sm font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <Maximize2 aria-hidden="true" className="h-4 w-4" />
              <span>Expand Preview</span>
            </button>
          </div>
        </div>

        {/* Main Viewport Stage */}
        <div className="relative flex-1 bg-[#fffdf5] p-4">
          {/* Live Preview Tab Panel */}
          <div
            role="tabpanel"
            aria-labelledby="tab-preview"
            hidden={activeTab !== "preview"}
            className="h-full w-full"
          >
            {htmlCode ? (
              <iframe
                key={sandboxKey}
                title={
                  sandbox?.title
                    ? `${sandbox.title} — Chalk2Lab Interactive Sandbox`
                    : "Chalk2Lab Sandbox"
                }
                srcDoc={htmlCode}
                sandbox="allow-scripts"
                className="h-full min-h-[520px] w-full border-[3px] border-black bg-[#fffdf5]"
              />
            ) : (
              <div
                role="status"
                aria-live="polite"
                className="flex h-full min-h-[520px] flex-col items-center justify-center border-[3px] border-dashed border-black bg-white px-6 text-center"
              >
                <div className="flex h-14 w-14 items-center justify-center border-[3px] border-black bg-[#4ECDC4]">
                  <Terminal aria-hidden="true" className="h-7 w-7 text-black" />
                </div>
                <h3 className="font-display mt-5 text-2xl font-bold text-black">
                  Sandboxed Micro-Lab Ready
                </h3>
                <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#262626]">
                  Upload a photo of a classroom whiteboard or click{" "}
                  <strong className="font-bold text-black">
                    Sample 1: Bubble Sort (DSA)
                  </strong>{" "}
                  to compile a live self-contained HTML5 simulator here.
                </p>
              </div>
            )}
          </div>

          {/* Code View Tab Panel */}
          <div
            role="tabpanel"
            aria-labelledby="tab-code"
            hidden={activeTab !== "code"}
            className="h-full w-full"
          >
            <div className="h-full min-h-[520px] max-h-[680px] overflow-auto border-[3px] border-black bg-[#111827] p-4">
              {htmlCode ? (
                <pre className="font-mono-tech text-xs leading-relaxed whitespace-pre-wrap break-words text-[#f8fafc]">
                  <code>{htmlCode}</code>
                </pre>
              ) : (
                <p className="font-mono-tech text-sm text-[#e5e7eb]">
                  // No compiled HTML yet. Upload a board photo or select a
                  sample preset.
                </p>
              )}
            </div>
          </div>

          {/* Multi-step Compilation Pipeline Overlay */}
          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-4 z-10 flex flex-col items-center justify-center border-[3px] border-black bg-[#fffdf5]/95 px-6 text-center"
            >
              <div className="nb-card w-full max-w-md p-6 text-left">
                <div className="flex items-center justify-between gap-3 border-b-[3px] border-black pb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="c2l-loader shrink-0"
                      style={{ width: 44, height: 44 }}
                      aria-hidden="true"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 128 128"
                        className="c2l-mark"
                      >
                        <defs>
                          <clipPath id={flaskClipId}>
                            <path d="M48 14h32v8h-8v27l27 43a12 12 0 0 1-10 18H39a12 12 0 0 1-10-18l27-43V22h-8z" />
                          </clipPath>
                        </defs>
                        <path
                          d="M48 14h32v8h-8v27l27 43a12 12 0 0 1-10 18H39a12 12 0 0 1-10-18l27-43V22h-8z"
                          fill="#fffdf3"
                          stroke="#111"
                          strokeWidth="5"
                          strokeLinejoin="round"
                        />
                        <g clipPath={`url(#${flaskClipId})`}>
                          <path
                            d="M27 83c15-8 24 4 37-1 14-5 20-14 38-8l17 39H16z"
                            fill="#42c9bd"
                          />
                          <path
                            d="M26 96c17-7 25 5 40 1 15-4 25-11 43-4l9 26H18z"
                            fill="#22b8ad"
                          />
                        </g>
                        <path d="M53 61l25 15-25 15z" fill="#111" />
                        <circle
                          cx="77"
                          cy="48"
                          r="4"
                          fill="#42c9bd"
                          stroke="#111"
                          strokeWidth="2"
                        />
                        <circle
                          cx="88"
                          cy="39"
                          r="2.8"
                          fill="#42c9bd"
                          stroke="#111"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M17 86c-8 15 2 27 20 28 23 2 49-11 69-29"
                          fill="none"
                          stroke="#111"
                          strokeWidth="5"
                          strokeLinecap="round"
                        />
                        <path
                          d="M102 79l9 7-1-12"
                          fill="none"
                          stroke="#111"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <span className="font-display text-xl font-bold text-black">
                      {phase === "tweaking"
                        ? "Applying Sandbox Tweak"
                        : "Compiling Whiteboard"}
                    </span>
                  </div>
                  <span className="font-mono-tech shrink-0 border-[2px] border-black bg-[#4ECDC4] px-2 py-0.5 text-xs font-bold text-black">
                    GEMINI
                  </span>
                </div>

                {phase === "tweaking" ? (
                  <p className="mt-4 text-[15px] font-medium text-black">
                    Updating existing HTML/CSS/JS while preserving active
                    controls
                    <span
                      aria-hidden="true"
                      className="inline-block w-[1.2em] text-left"
                    >
                      {loadingDots}
                    </span>
                  </p>
                ) : (
                  <ol className="mt-4 flex flex-col gap-3">
                    {PIPELINE_STEPS.map((step, index) => {
                      const isDone = index < activeStageIndex;
                      const isCurrent = index === activeStageIndex;
                      return (
                        <li
                          key={step.key}
                          className="flex items-center gap-3 text-[15px]"
                        >
                          <span
                            aria-hidden="true"
                            className={`font-mono-tech flex h-7 w-7 shrink-0 items-center justify-center border-[2px] border-black text-xs font-bold ${
                              isDone
                                ? "bg-[#22C55E] text-black"
                                : isCurrent
                                  ? "bg-[#FFC53D] text-black"
                                  : "bg-white text-[#262626]"
                            }`}
                          >
                            {isDone ? "✓" : index + 1}
                          </span>
                          <span
                            className={
                              isCurrent
                                ? "font-bold text-black"
                                : isDone
                                  ? "font-medium text-black"
                                  : "text-[#262626]"
                            }
                          >
                            {step.label}
                            {isCurrent && (
                              <span
                                aria-hidden="true"
                                className="inline-block w-[1.2em] text-left"
                              >
                                {loadingDots}
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {isTakingLonger && (
                  <div
                    role="status"
                    className="mt-4 flex flex-col gap-1 border-[2px] border-black bg-[#FFC53D]/35 px-3 py-2.5 text-xs leading-relaxed text-black"
                  >
                    <div className="flex items-center justify-between gap-2 font-bold uppercase">
                      <span>Taking longer than expected</span>
                      <span className="font-mono-tech tabular">
                        {compilingSeconds}s
                      </span>
                    </div>
                    <p className="font-medium text-[#262626]">
                      {compilingSeconds >= 18
                        ? "Still working — complex simulations or a cold backend wake-up can take up to a minute. Hang tight!"
                        : "Synthesizing custom controls and interactive simulation logic. Almost there!"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Gemini-style Padded Expanded Preview Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby="expanded-sandbox-title"
        onClose={() => setIsExpanded(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            setIsExpanded(false);
          }
        }}
        className="nb-dialog p-0"
      >
        <div className="flex h-full w-full flex-col bg-[#fffdf5]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-black bg-white px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="border-[2px] border-black bg-[#FFC53D] px-2 py-0.5 text-xs font-bold text-black uppercase">
                EXPANDED PREVIEW
              </span>
              <h2
                id="expanded-sandbox-title"
                className="font-display truncate text-xl font-bold text-black"
              >
                {sandbox?.title || "Interactive Sandbox"}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setActiveTab((prev) =>
                    prev === "preview" ? "code" : "preview"
                  )
                }
                className="nb-btn flex items-center gap-2 bg-white px-3.5 py-2 text-sm font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
              >
                {activeTab === "preview" ? (
                  <>
                    <Code2 aria-hidden="true" className="h-4 w-4" />
                    <span>View Code</span>
                  </>
                ) : (
                  <>
                    <Play aria-hidden="true" className="h-4 w-4" />
                    <span>Live Preview</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="nb-btn flex items-center gap-2 bg-white px-3.5 py-2 text-sm font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
              >
                {copied ? (
                  <>
                    <Check aria-hidden="true" className="h-4 w-4" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy aria-hidden="true" className="h-4 w-4" />
                    <span>Copy HTML</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                aria-label="Close expanded preview"
                className="nb-btn flex items-center gap-1.5 bg-[#FF6B6B] px-3.5 py-2 text-sm font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
              >
                <X aria-hidden="true" className="h-4 w-4" />
                <span>Close</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden p-4">
            {activeTab === "preview" && htmlCode ? (
              <iframe
                key={`expanded-${sandboxKey}`}
                title={`${sandbox?.title || "Chalk2Lab"} — Expanded Preview`}
                srcDoc={htmlCode}
                sandbox="allow-scripts"
                className="h-full w-full border-[3px] border-black bg-[#fffdf5]"
              />
            ) : (
              <div className="h-full overflow-auto border-[3px] border-black bg-[#111827] p-4">
                <pre className="font-mono-tech text-xs leading-relaxed whitespace-pre-wrap break-words text-[#f8fafc]">
                  <code>{htmlCode}</code>
                </pre>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
