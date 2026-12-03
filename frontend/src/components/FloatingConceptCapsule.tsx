import { useEffect, useId, useState } from "react";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { SandboxPayload } from "../types";

const CONTROL_CHIP_COLORS = [
  "#4ECDC4",
  "#22C55E",
  "#A78BFA",
  "#F59E0B",
  "#EC4899",
  "#FF6B6B",
];

interface FloatingConceptCapsuleProps {
  sandbox: SandboxPayload;
  sandboxVersion: number;
}

export function FloatingConceptCapsule({
  sandbox,
  sandboxVersion,
}: FloatingConceptCapsuleProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [hasUnreadPulse, setHasUnreadPulse] = useState(true);
  const headingId = useId();
  const bodyId = useId();

  // Re-expand and trigger attention indicator whenever a new sandbox compiles
  useEffect(() => {
    if (sandboxVersion > 0) {
      setIsExpanded(true);
      setHasUnreadPulse(true);
    }
  }, [sandboxVersion]);

  const handleToggle = () => {
    setIsExpanded((prev) => !prev);
    setHasUnreadPulse(false);
  };

  if (!isExpanded) {
    return (
      <div className="fixed right-5 bottom-5 z-40 max-w-[calc(100vw-2.5rem)]">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={false}
          aria-controls={bodyId}
          className="nb-btn group flex items-center gap-2.5 !rounded-full bg-[#A78BFA] px-4 py-2.5 text-left text-black shadow-[4px_4px_0_#000] hover:-translate-y-0.5 active:scale-[0.97]"
        >
          {/* Attention Beacon */}
          <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-85" />
            <span className="relative inline-flex h-3 w-3 rounded-full border border-black bg-[#22C55E]" />
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border-[2px] border-black bg-[#FFC53D] px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase">
            <Sparkles aria-hidden="true" className="h-3 w-3" />
            <span>Concept</span>
          </span>

          <span className="font-display max-w-[200px] truncate text-sm font-bold text-black sm:max-w-[260px]">
            {sandbox.title}
          </span>

          <ChevronUp
            aria-hidden="true"
            className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5"
          />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-labelledby={headingId}
      className="fixed right-5 bottom-5 z-40 w-[min(430px,calc(100vw-2.5rem))]"
    >
      {/* Attention Indicator Pill floating on top-left edge of the capsule */}
      <div className="mb-2 flex items-center justify-end gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border-[2px] border-black bg-[#FFC53D] px-3 py-1 text-[11px] font-bold tracking-wider text-black uppercase shadow-[3px_3px_0_#000]">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            <span
              className={`absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-85 ${
                hasUnreadPulse ? "animate-ping" : ""
              }`}
            />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-black bg-[#22C55E]" />
          </span>
          <span>Concept Ready</span>
        </span>
      </div>

      {/* Floating Capsule Card */}
      <div
        id={bodyId}
        className="nb-card flex flex-col gap-3 !rounded-2xl bg-white p-4 shadow-[6px_6px_0_#000]"
      >
        <div className="flex flex-nowrap items-center justify-between gap-2 border-b-[3px] border-black pb-2.5">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-[2px] border-black bg-[#A78BFA] px-3 py-0.5 text-xs font-bold tracking-wider text-black uppercase shadow-[2px_2px_0_#000]">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Extracted Concept</span>
          </span>

          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={true}
            aria-controls={bodyId}
            aria-label="Minimize extracted concept capsule"
            className="nb-btn flex min-h-[32px] shrink-0 items-center gap-1 !rounded-full bg-[#fffdf5] px-3 py-0.5 text-xs font-bold text-black uppercase hover:-translate-y-0.5 active:scale-[0.97]"
          >
            <span>Minimize</span>
            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex max-h-[42vh] flex-col gap-3 overflow-y-auto pr-1">
          <div>
            <h2
              id={headingId}
              className="font-display text-xl leading-tight font-bold text-black"
            >
              {sandbox.title}
            </h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#262626]">
              {sandbox.concept_summary}
            </p>
          </div>

          {sandbox.controls_included.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-bold tracking-wide text-black uppercase">
                Controls Synthesized
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {sandbox.controls_included.map((ctrl, idx) => (
                  <li
                    key={ctrl}
                    style={{
                      backgroundColor:
                        CONTROL_CHIP_COLORS[idx % CONTROL_CHIP_COLORS.length],
                    }}
                    className="rounded-full border-[2px] border-black px-2.5 py-0.5 text-xs font-bold text-black"
                  >
                    {ctrl}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
