import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  FileText,
  ImagePlus,
  Sparkles,
  Upload,
} from "lucide-react";
import type {
  DocumentPreviewMeta,
  SamplePreset,
  SandboxPayload,
} from "../types";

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

const ACCEPTED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".pptx",
  ".txt",
  ".md",
  ".csv",
  ".py",
  ".java",
  ".js",
  ".ts",
  ".c",
  ".cpp",
]);

interface CapturePanelProps {
  previewUrl: string | null;
  docPreview: DocumentPreviewMeta | null;
  activeFileName: string | null;
  activeSampleId: string | null;
  sandbox: SandboxPayload | null;
  isBusy: boolean;
  onCompileFile: (file: File) => void;
  onCompileText: (text: string) => void;
  onSelectSample: (sample: SamplePreset) => void;
  onValidationError: (message: string) => void;
}

export function CapturePanel({
  previewUrl,
  docPreview,
  activeFileName,
  activeSampleId,
  sandbox,
  isBusy,
  onCompileFile,
  onCompileText,
  onSelectSample,
  onValidationError,
}: CapturePanelProps) {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const presetButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [pastedText, setPastedText] = useState("");
  const [isInputCollapsed, setIsInputCollapsed] = useState(false);
  const [isPresetsCollapsed, setIsPresetsCollapsed] = useState(false);
  const inputBodyId = useId();
  const presetsBodyId = useId();

  const hasSandbox = Boolean(sandbox);
  useEffect(() => {
    if (hasSandbox) {
      setIsInputCollapsed(true);
      setIsPresetsCollapsed(true);
    }
  }, [hasSandbox]);

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const ext = lowerName.includes(".")
      ? `.${lowerName.split(".").pop()}`
      : "";
    const mime = file.type.toLowerCase();

    if (ext === ".ppt" || mime === "application/vnd.ms-powerpoint") {
      onValidationError(
        "Legacy .ppt binary files are not supported directly. Please save/export as .pptx or .pdf."
      );
      return;
    }

    const isAllowed =
      mime.startsWith("image/") ||
      mime === "application/pdf" ||
      mime ===
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
      mime.startsWith("text/") ||
      ACCEPTED_EXTENSIONS.has(ext);

    if (!isAllowed) {
      onValidationError(
        "Unsupported file type. Upload an image (JPEG/PNG/WebP), PDF, PPTX, or text/code file."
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

  const handleTextSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = pastedText.trim();
    if (!trimmed || isBusy) return;
    onCompileText(trimmed);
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
      {/* 1. Board & Document Input Card */}
      <section
        aria-labelledby="capture-heading"
        className="nb-card flex flex-col gap-4 p-5"
      >
        <div
          className={`flex flex-nowrap items-center justify-between gap-3 ${
            isInputCollapsed ? "" : "border-b-[3px] border-black pb-3"
          }`}
        >
          <div className="min-w-0 flex-1">
            <h2
              id="capture-heading"
              className="font-display text-xl leading-tight font-bold text-black sm:text-2xl"
            >
              1. Board &amp; Doc Input
            </h2>
            {activeFileName && (
              <span className="font-mono-tech mt-1 inline-block max-w-full truncate border-[2px] border-black bg-[#fffdf5] px-2 py-0.5 text-xs font-bold text-black">
                {activeFileName}
              </span>
            )}
          </div>
          <button
            type="button"
            aria-expanded={!isInputCollapsed}
            aria-controls={inputBodyId}
            aria-label={
              isInputCollapsed
                ? "Expand Board & Doc Input"
                : "Collapse Board & Doc Input"
            }
            onClick={() => setIsInputCollapsed((prev) => !prev)}
            className="nb-btn flex min-h-[34px] shrink-0 items-center gap-1 bg-[#fffdf5] px-2.5 py-1 text-xs font-bold text-black uppercase hover:-translate-y-0.5 active:scale-[0.97]"
          >
            <span>{isInputCollapsed ? "Expand" : "Hide"}</span>
            {isInputCollapsed ? (
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <div
          id={inputBodyId}
          hidden={isInputCollapsed}
          className="flex flex-col gap-4"
        >

        {/* Mode Switcher: File/Photo vs Paste Text */}
        <div
          role="group"
          aria-label="Input source mode"
          className="grid grid-cols-2 gap-2"
        >
          <button
            type="button"
            disabled={isBusy}
            aria-pressed={inputMode === "file"}
            onClick={() => setInputMode("file")}
            className={`nb-btn flex items-center justify-center gap-2 px-3 py-2 text-sm font-bold ${
              inputMode === "file"
                ? "nb-btn-selected"
                : "bg-white text-black hover:-translate-y-0.5"
            }`}
          >
            <Upload aria-hidden="true" className="h-4 w-4" />
            <span>Photo / PDF / PPTX</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            aria-pressed={inputMode === "text"}
            onClick={() => setInputMode("text")}
            className={`nb-btn flex items-center justify-center gap-2 px-3 py-2 text-sm font-bold ${
              inputMode === "text"
                ? "nb-btn-selected"
                : "bg-white text-black hover:-translate-y-0.5"
            }`}
          >
            <FileText aria-hidden="true" className="h-4 w-4" />
            <span>Paste Text</span>
          </button>
        </div>

        {inputMode === "file" ? (
          <>
            <label htmlFor="whiteboard-upload-input" className="visually-hidden">
              Upload whiteboard photo, PDF, PPTX, or text file
            </label>
            <input
              id="whiteboard-upload-input"
              ref={uploadInputRef}
              type="file"
              accept="image/*,.pdf,.pptx,.txt,.md,.csv,.py,.java,.js,.ts"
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
              ) : docPreview ? (
                <div className="flex aspect-[16/10] w-full flex-col justify-center gap-2 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{
                        backgroundColor:
                          docPreview.kind === "PDF"
                            ? "#FF6B6B"
                            : docPreview.kind === "PPTX"
                              ? "#F59E0B"
                              : "#A78BFA",
                      }}
                      className="border-[2px] border-black px-2 py-0.5 text-xs font-bold text-black uppercase"
                    >
                      {docPreview.kind}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#262626]">
                      {docPreview.sizeLabel}
                    </span>
                  </div>
                  <div className="font-display truncate text-lg font-bold text-black">
                    {docPreview.name}
                  </div>
                  {docPreview.snippet && (
                    <p className="line-clamp-3 font-mono-tech border-[2px] border-black bg-[#fffdf5] p-2 text-xs text-[#262626]">
                      {docPreview.snippet}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 px-4 text-center">
                  <ImagePlus
                    aria-hidden="true"
                    className="h-8 w-8 text-black"
                  />
                  <p className="text-[15px] font-bold text-black">
                    Drop a photo, PDF, PPTX, or text file
                  </p>
                  <p className="text-[14px] text-[#262626]">
                    Whiteboards, lecture slides (.pptx), PDFs, or code/notes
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
                <span>Upload File</span>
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
          </>
        ) : (
          <form onSubmit={handleTextSubmit} className="flex flex-col gap-3">
            <div>
              <label
                htmlFor="compile-text-input"
                className="mb-1.5 block text-xs font-bold tracking-wide text-black uppercase"
              >
                Paste Notes, Equations, or Code
              </label>
              <textarea
                id="compile-text-input"
                rows={6}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                disabled={isBusy}
                placeholder="Paste a sorting algorithm, physics formula, Java/Python class, or study notes..."
                className="nb-input w-full resize-y p-3 text-[14px] font-medium placeholder:text-[#525252] disabled:cursor-not-allowed disabled:bg-[#f3f4f6]"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy || !pastedText.trim()}
              className="nb-btn flex items-center justify-center gap-2 bg-[#4ECDC4] px-4 py-2.5 text-[15px] font-bold text-black hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>Compile Text</span>
            </button>
          </form>
        )}
        </div>
      </section>

      {/* 2. Demo Presets (Bulletin Filter Pills Pattern) */}
      <section
        aria-labelledby="samples-heading"
        className="nb-card flex flex-col gap-3 p-5"
      >
        <div
          className={`flex flex-nowrap items-center justify-between gap-3 ${
            isPresetsCollapsed ? "" : "border-b-[3px] border-black pb-3"
          }`}
        >
          <h2
            id="samples-heading"
            className="font-display min-w-0 flex-1 text-xl leading-tight font-bold text-black sm:text-2xl"
          >
            2. Demo Presets
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-xs font-bold tracking-wide text-black uppercase sm:inline">
              1-Click Compile
            </span>
            <button
              type="button"
              aria-expanded={!isPresetsCollapsed}
              aria-controls={presetsBodyId}
              aria-label={
                isPresetsCollapsed
                  ? "Expand Demo Presets"
                  : "Collapse Demo Presets"
              }
              onClick={() => setIsPresetsCollapsed((prev) => !prev)}
              className="nb-btn flex min-h-[34px] shrink-0 items-center gap-1 bg-[#fffdf5] px-2.5 py-1 text-xs font-bold text-black uppercase hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <span>{isPresetsCollapsed ? "Expand" : "Hide"}</span>
              {isPresetsCollapsed ? (
                <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <div
          id={presetsBodyId}
          hidden={isPresetsCollapsed}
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
    </aside>
  );
}
