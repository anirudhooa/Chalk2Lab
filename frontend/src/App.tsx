import { useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { CapturePanel } from "./components/CapturePanel";
import { SandboxViewer } from "./components/SandboxViewer";
import { TweakBar } from "./components/TweakBar";
import { compileWhiteboardImage, tweakSandboxHtml } from "./services/api";
import type { PipelinePhase, SamplePreset, SandboxPayload } from "./types";

export function App() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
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

  const setPreviewFromFile = (file: File) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setPreviewUrl(url);
    setActiveFileName(file.name);
  };

  const handleCompileFile = async (file: File, sampleId: string | null = null) => {
    setErrorMessage(null);
    setActiveSampleId(sampleId);
    setPreviewFromFile(file);
    setSandbox(null);
    clearStageTimers();
    setPhase("reading");

    stageTimersRef.current = [
      window.setTimeout(() => setPhase("identifying"), 900),
      window.setTimeout(() => setPhase("compiling"), 2200),
    ];

    try {
      const result = await compileWhiteboardImage(file);
      setSandbox(result);
      setSandboxVersion((v) => v + 1);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to compile whiteboard image.";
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
              Snap a classroom diagram and compile it into an interactive,
              self-contained micro-lab.
            </p>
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
            activeFileName={activeFileName}
            activeSampleId={activeSampleId}
            sandbox={sandbox}
            isBusy={isBusy}
            onCompileFile={(f) => handleCompileFile(f, null)}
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
    </div>
  );
}

export default App;
