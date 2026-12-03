import { useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { CapturePanel } from "./components/CapturePanel";
import { FloatingConceptCapsule } from "./components/FloatingConceptCapsule";
import { SandboxViewer } from "./components/SandboxViewer";
import { TweakBar } from "./components/TweakBar";
import {
  compileSourceFile,
  compileTextSource,
  tweakSandboxHtml,
} from "./services/api";
import type {
  DocumentPreviewMeta,
  PipelinePhase,
  SamplePreset,
  SandboxPayload,
} from "./types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function App() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [docPreview, setDocPreview] = useState<DocumentPreviewMeta | null>(
    null
  );
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [sandbox, setSandbox] = useState<SandboxPayload | null>(null);
  const [sandboxVersion, setSandboxVersion] = useState(0);
  const [phase, setPhase] = useState<PipelinePhase>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const objectUrlRef = useRef<string | null>(null);
  const stageTimersRef = useRef<number[]>([]);

  const clearStageTimers = () => {
    stageTimersRef.current.forEach((id) => window.clearTimeout(id));
    stageTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearStageTimers();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const clearPreviews = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPreviewUrl(null);
    setDocPreview(null);
  };

  const setPreviewFromFile = (file: File) => {
    clearPreviews();
    setActiveFileName(file.name);

    const lower = file.name.toLowerCase();
    const mime = file.type.toLowerCase();
    if (
      mime.startsWith("image/") ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".png") ||
      lower.endsWith(".webp")
    ) {
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      setPreviewUrl(url);
      return;
    }

    const kind: DocumentPreviewMeta["kind"] =
      mime === "application/pdf" || lower.endsWith(".pdf")
        ? "PDF"
        : lower.endsWith(".pptx")
          ? "PPTX"
          : "TEXT";
    setDocPreview({
      name: file.name,
      kind,
      sizeLabel: formatBytes(file.size),
    });
  };

  const startStageTimers = () => {
    clearStageTimers();
    setPhase("reading");
    stageTimersRef.current = [
      window.setTimeout(() => setPhase("identifying"), 900),
      window.setTimeout(() => setPhase("compiling"), 2200),
    ];
  };

  const handleCompileFile = async (
    file: File,
    sampleId: string | null = null
  ) => {
    setErrorMessage(null);
    setActiveSampleId(sampleId);
    setPreviewFromFile(file);
    setSandbox(null);
    startStageTimers();

    try {
      const result = await compileSourceFile(file);
      setSandbox(result);
      setSandboxVersion((v) => v + 1);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to compile uploaded file.";
      setErrorMessage(message);
    } finally {
      clearStageTimers();
      setPhase("idle");
    }
  };

  const handleCompileText = async (text: string) => {
    setErrorMessage(null);
    setActiveSampleId(null);
    clearPreviews();
    setActiveFileName("pasted-notes.txt");
    setDocPreview({
      name: "Pasted Notes / Code",
      kind: "TEXT",
      sizeLabel: `${text.length} chars`,
      snippet: text.slice(0, 180),
    });
    setSandbox(null);
    startStageTimers();

    try {
      const result = await compileTextSource(text);
      setSandbox(result);
      setSandboxVersion((v) => v + 1);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to compile text input.";
      setErrorMessage(message);
    } finally {
      clearStageTimers();
      setPhase("idle");
    }
  };

  const handleSelectSample = async (sample: SamplePreset) => {
    setErrorMessage(null);
    try {
      const response = await fetch(sample.imagePath);
      if (!response.ok) {
        throw new Error(`Could not load ${sample.label}`);
      }
      const blob = await response.blob();
      const file = new File([blob], sample.fileName, {
        type: blob.type || "image/jpeg",
      });
      await handleCompileFile(file, sample.id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load demo sample."
      );
    }
  };

  const handleSubmitTweak = async (request: string) => {
    if (!sandbox?.html_code) return;
    setErrorMessage(null);
    setPhase("tweaking");

    try {
      const updated = await tweakSandboxHtml(sandbox.html_code, request);
      setSandbox(updated);
      setSandboxVersion((v) => v + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to apply sandbox tweak."
      );
    } finally {
      setPhase("idle");
    }
  };

  const isBusy = phase !== "idle";

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-black">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
        {/* Bulletin Masthead Header */}
        <header className="nb-card flex flex-wrap items-center justify-between gap-4 bg-white px-6 py-4">
          <div className="flex items-start gap-4 sm:items-center">
            <img
              src="/chalk2lab-logo.svg"
              alt="Chalk2Lab logo"
              width={64}
              height={64}
              className="h-14 w-14 shrink-0 border-[3px] border-black bg-[#fffdf5] p-1 shadow-[3px_3px_0_#000] sm:h-16 sm:w-16"
            />
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="border-[3px] border-black bg-[#22C55E] px-2.5 py-0.5 text-xs font-bold tracking-wider text-black uppercase">
                  CHALK2LAB
                </span>
                <span className="border-[3px] border-black bg-[#4ECDC4] px-2.5 py-0.5 text-xs font-bold tracking-wider text-black uppercase">
                  BULLETIN WORKBENCH
                </span>
              </div>
              <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.08] font-bold tracking-tight text-black">
                Whiteboard to Live Sandbox
              </h1>
              <p className="text-[15px] font-medium text-[#262626]">
                Upload a classroom photo, PDF, PowerPoint (.pptx), or paste notes
                to compile an interactive micro-lab.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono-tech border-[3px] border-black bg-[#fffdf5] px-3 py-1.5 text-xs font-bold text-black">
              MODEL: gemini-4-hydrogen
            </span>
          </div>
        </header>

        {/* Accessible Error Toast Banner */}
        {errorMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="nb-card flex items-center justify-between gap-3 bg-[#FF6B6B] px-4 py-3 text-[15px] font-bold text-black"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="nb-btn flex h-9 min-h-[36px] w-9 items-center justify-center bg-white text-black hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Main Split-Screen Workspace (35% Left / 65% Right on desktop) */}
        <main className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[35fr_65fr]">
          <CapturePanel
            previewUrl={previewUrl}
            docPreview={docPreview}
            activeFileName={activeFileName}
            activeSampleId={activeSampleId}
            sandbox={sandbox}
            isBusy={isBusy}
            onCompileFile={(f) => handleCompileFile(f, null)}
            onCompileText={handleCompileText}
            onSelectSample={handleSelectSample}
            onValidationError={(msg) => setErrorMessage(msg)}
          />

          <div className="flex flex-col gap-6">
            <SandboxViewer
              sandbox={sandbox}
              sandboxKey={sandboxVersion}
              phase={phase}
            />
            <TweakBar
              hasSandbox={Boolean(sandbox?.html_code)}
              isBusy={isBusy}
              onSubmitTweak={handleSubmitTweak}
              onVoiceError={(msg) => setErrorMessage(msg)}
            />
          </div>
        </main>
      </div>

      {sandbox && (
        <FloatingConceptCapsule
          sandbox={sandbox}
          sandboxVersion={sandboxVersion}
        />
      )}
    </div>
  );
}

export default App;
