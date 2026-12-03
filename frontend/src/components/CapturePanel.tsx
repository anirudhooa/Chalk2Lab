import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Camera, ImagePlus, Upload } from "lucide-react";
import type { SamplePreset, SandboxPayload } from "../types";

export const DEMO_SAMPLES: SamplePreset[] = [
  {
    id: "bubble-sort",
    label: "Sample 1: Bubble Sort (DSA)",
    tag: "TECH / DSA",
    categoryColor: "#22C55E",
    imagePath: "/samples/bubble-sort.jpg",
    fileName: "bubble-sort.jpg",
    description: "Array [5, 2, 9, 1, 5, 6] with swap passes & loop logic",
  },
  {
    id: "projectile",
    label: "Sample 2: Projectile Motion",
    tag: "ACADEMIC",
    categoryColor: "#4ECDC4",
    imagePath: "/samples/projectile.jpg",
    fileName: "projectile.jpg",
    description: "Launch angle θ, initial velocity v₀, and trajectory equations",
  },
  {
    id: "fsm",
    label: "Sample 3: Finite State Machine",
    tag: "AUTOMATA",
    categoryColor: "#A78BFA",
    imagePath: "/samples/fsm.jpg",
    fileName: "fsm.jpg",
    description: "3-state binary mod-3 recognizer graph with transitions",
  },
];

const CONTROL_CHIP_COLORS = [
  "#4ECDC4",
  "#22C55E",
  "#A78BFA",
  "#F59E0B",
  "#EC4899",
  "#FF6B6B",
];

interface CapturePanelProps {
  previewUrl: string | null;
  activeFileName: string | null;
  activeSampleId: string | null;
  sandbox: SandboxPayload | null;
  isBusy: boolean;
  onCompileFile: (file: File) => void;
  onSelectSample: (sample: SamplePreset) => void;
  onValidationError: (message: string) => void;
}

export function CapturePanel({
  previewUrl,
  activeFileName,
  activeSampleId,
  sandbox,
  isBusy,
  onCompileFile,
  onSelectSample,
  onValidationError,
}: CapturePanelProps) {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const presetButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type.toLowerCase())) {
      onValidationError(
        "Unsupported file type. Please choose a JPEG, PNG, or WebP whiteboard image."
      );
      return;
    }
    onCompileFile(file);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFilePicked(event.target.files?.[0]);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isBusy) return;
    handleFilePicked(event.dataTransfer.files?.[0]);
  };

  const handlePresetKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = DEMO_SAMPLES.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % count;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = count - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      presetButtonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <aside
      aria-label="Whiteboard capture and concept controls"
      className="flex flex-col gap-6"
    >
      {/* 1. Board Input Card */}
      <section
        aria-labelledby="capture-heading"
        className="nb-card flex flex-col gap-4 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-black pb-3">
          <h2
            id="capture-heading"
            className="font-display text-2xl leading-tight font-bold text-black"
          >
            1. Board Input
          </h2>
          {activeFileName && (
            <span className="font-mono-tech border-[2px] border-black bg-[#fffdf5] px-2 py-0.5 text-xs font-bold text-black">
              {activeFileName}
            </span>
          )}
        </div>

        <label htmlFor="whiteboard-upload-input" className="visually-hidden">
          Upload whiteboard image file
        </label>
        <input
          id="whiteboard-upload-input"
          ref={uploadInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          onChange={handleInputChange}
          disabled={isBusy}
          className="visually-hidden"
        />

        <label htmlFor="whiteboard-camera-input" className="visually-hidden">
          Capture whiteboard photo using camera
        </label>
        <input
          id="whiteboard-camera-input"
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleInputChange}
          disabled={isBusy}
          className="visually-hidden"
        />

        {/* Dropzone / Preview */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isBusy) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-[3px] border-black transition-transform ${
            isDragging ? "bg-[#FFC53D]" : "bg-[#fffdf5]"
          }`}
        >
          {previewUrl ? (
            <div className="aspect-[16/10] w-full bg-white">
              <img
                src={previewUrl}
                alt={
                  activeFileName
                    ? `Uploaded whiteboard preview: ${activeFileName}`
                    : "Uploaded whiteboard preview"
                }
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 px-4 text-center">
              <ImagePlus aria-hidden="true" className="h-8 w-8 text-black" />
              <p className="text-[15px] font-bold text-black">
                Drop a whiteboard photo here
              </p>
              <p className="text-[14px] text-[#262626]">
                Algorithms, physics diagrams, equations, or state machines
              </p>
            </div>
          )}
        </div>

        {/* Upload / Camera Buttons */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => uploadInputRef.current?.click()}
            className="nb-btn flex items-center justify-center gap-2 bg-[#4ECDC4] px-4 py-2.5 text-[15px] font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
          >
            <Upload aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>Upload Photo</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => cameraInputRef.current?.click()}
            className="nb-btn flex items-center justify-center gap-2 bg-white px-4 py-2.5 text-[15px] font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
          >
            <Camera aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>Use Camera</span>
          </button>
        </div>
      </section>

      {/* 2. Demo Presets (Bulletin Filter Pills Pattern) */}
      <section
        aria-labelledby="samples-heading"
        className="nb-card flex flex-col gap-3 p-5"
      >
        <div className="flex items-center justify-between gap-2 border-b-[3px] border-black pb-3">
          <h2
            id="samples-heading"
            className="font-display text-2xl leading-tight font-bold text-black"
          >
            2. Demo Presets
          </h2>
          <span className="text-xs font-bold tracking-wide text-black uppercase">
            1-Click Compile
          </span>
        </div>

        <div
          role="group"
          aria-label="Demo whiteboard presets"
          className="flex flex-col gap-3"
        >
          {DEMO_SAMPLES.map((sample, idx) => {
            const isSelected = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                ref={(el) => {
                  presetButtonRefs.current[idx] = el;
                }}
                type="button"
                disabled={isBusy}
                aria-pressed={isSelected}
                onClick={() => onSelectSample(sample)}
                onKeyDown={(e) => handlePresetKeyDown(e, idx)}
                className={`nb-btn flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left ${
                  isSelected
                    ? "nb-btn-selected"
                    : "bg-white text-black hover:-translate-y-0.5"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-black">
                    {sample.label}
                  </div>
                  <div className="mt-0.5 text-[14px] text-[#262626]">
                    {sample.description}
                  </div>
                </div>
                <span
                  style={{ backgroundColor: sample.categoryColor }}
                  className="shrink-0 border-[2px] border-black px-2 py-0.5 text-xs font-bold tracking-wide text-black uppercase"
                >
                  {sample.tag}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Extracted Concept Card */}
      <section
        aria-labelledby="concept-heading"
        className="nb-card flex flex-col gap-3 p-5"
      >
        <h2
          id="concept-heading"
          className="font-display border-b-[3px] border-black pb-3 text-2xl leading-tight font-bold text-black"
        >
          3. Extracted Concept
        </h2>

        {sandbox ? (
          <div className="flex flex-col gap-3">
            <div>
              <h3 className="font-display text-2xl leading-tight font-bold text-black">
                {sandbox.title}
              </h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#262626]">
                {sandbox.concept_summary}
              </p>
            </div>

            {sandbox.controls_included.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-bold tracking-wide text-black uppercase">
                  Controls Synthesized
                </div>
                <ul className="flex flex-wrap gap-2">
                  {sandbox.controls_included.map((ctrl, idx) => (
                    <li
                      key={ctrl}
                      style={{
                        backgroundColor:
                          CONTROL_CHIP_COLORS[idx % CONTROL_CHIP_COLORS.length],
                      }}
                      className="border-[2px] border-black px-2.5 py-1 text-xs font-bold text-black"
                    >
                      {ctrl}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div
            role="status"
            aria-live="polite"
            className="border-[3px] border-dashed border-black bg-[#fffdf5] p-4 text-[15px] text-[#262626]"
          >
            Upload a board photo or pick a demo preset to extract the concept
            and synthesized simulator controls.
          </div>
        )}
      </section>
    </aside>
  );
}
