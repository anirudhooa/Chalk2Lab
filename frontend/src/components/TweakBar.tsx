import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Mic, Send, Square } from "lucide-react";
import { transcribeAudioBlob } from "../services/api";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface TweakBarProps {
  hasSandbox: boolean;
  isBusy: boolean;
  onSubmitTweak: (request: string) => void;
  onVoiceError: (message: string) => void;
}

export function TweakBar({
  hasSandbox,
  isBusy,
  onSubmitTweak,
  onVoiceError,
}: TweakBarProps) {
  const [tweakText, setTweakText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const cleanupMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      cleanupMediaStream();
    };
  }, []);

  const startMediaRecorder = async (): Promise<boolean> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeCandidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const chosenMime =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        cleanupMediaStream();
        setIsListening(false);
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (chunks.length === 0) return;

        const blobType = recorder.mimeType || chosenMime || "audio/webm";
        const audioBlob = new Blob(chunks, { type: blobType });
        if (audioBlob.size < 100) return;

        setIsTranscribing(true);
        try {
          const ext = blobType.includes("ogg")
            ? "ogg"
            : blobType.includes("mp4")
              ? "mp4"
              : "webm";
          const transcript = await transcribeAudioBlob(
            audioBlob,
            `tweak.${ext}`
          );
          if (transcript) {
            setTweakText((prev) =>
              prev.trim() ? `${prev.trim()} ${transcript}` : transcript
            );
          } else {
            onVoiceError("No speech detected. Try speaking closer to the mic.");
          }
        } catch (err) {
          onVoiceError(
            err instanceof Error
              ? err.message
              : "Audio transcription failed. Please type your tweak."
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      return true;
    } catch (err) {
      cleanupMediaStream();
      setIsListening(false);
      onVoiceError(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission denied. Allow mic access or type your tweak."
          : "Could not access microphone. Please type your tweak instead."
      );
      return true; // Handled error; do not fall back to SpeechRecognition
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const toggleVoice = async () => {
    if (isBusy || isTranscribing || !hasSandbox) return;

    if (isListening) {
      stopRecording();
      return;
    }

    // Prefer MediaRecorder + Gemini /api/transcribe so it works reliably across Linux/Chromium/Firefox
    const startedRecorder = await startMediaRecorder();
    if (startedRecorder) return;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onVoiceError(
        "Voice recording is unavailable in this browser. Please type your tweak."
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      const baseText = tweakText.trim();
      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        const combined = baseText
          ? `${baseText} ${transcript.trim()}`
          : transcript.trim();
        setTweakText(combined);
      };

      recognition.onerror = (event: { error: string }) => {
        setIsListening(false);
        if (event.error !== "aborted" && event.error !== "no-speech") {
          onVoiceError(
            `Voice capture error (${event.error}). Please type your tweak.`
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      onVoiceError(
        "Could not start voice capture. Please type your tweak instead."
      );
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = tweakText.trim();
    if (!trimmed || !hasSandbox || isBusy || isTranscribing) return;
    if (isListening) {
      stopRecording();
    }
    onSubmitTweak(trimmed);
    setTweakText("");
  };

  const controlsDisabled = !hasSandbox || isBusy || isTranscribing;

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Tweak live sandbox with voice or text"
      className="nb-card flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:gap-3"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void toggleVoice()}
          disabled={controlsDisabled}
          aria-pressed={isListening}
          aria-label={
            isTranscribing
              ? "Transcribing voice input"
              : isListening
                ? "Stop voice recording"
                : "Start voice tweak recording"
          }
          title={
            !hasSandbox
              ? "Compile a whiteboard first to tweak it"
              : isTranscribing
                ? "Transcribing audio..."
                : isListening
                  ? "Tap to stop & transcribe"
                  : "Record a voice tweak"
          }
          className={`nb-btn relative flex h-[46px] w-[46px] shrink-0 items-center justify-center hover:-translate-y-0.5 active:scale-[0.97] ${
            isListening
              ? "bg-[#FF6B6B] text-black shadow-[6px_6px_0_#000]"
              : isTranscribing
                ? "bg-[#FFC53D] text-black"
                : "bg-white text-black"
          }`}
        >
          {isTranscribing ? (
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
          ) : isListening ? (
            <Square aria-hidden="true" className="h-4 w-4 fill-black" />
          ) : (
            <Mic aria-hidden="true" className="h-5 w-5" />
          )}
        </button>

        {isListening && (
          <span className="border-[2px] border-black bg-[#FF6B6B] px-2 py-1 text-xs font-bold text-black">
            RECORDING — TAP ■ TO TRANSCRIBE
          </span>
        )}
        {isTranscribing && (
          <span className="border-[2px] border-black bg-[#FFC53D] px-2 py-1 text-xs font-bold text-black">
            TRANSCRIBING...
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <label
          htmlFor="tweak-request-input"
          className="mb-1.5 block text-xs font-bold tracking-wide text-black uppercase"
        >
          Voice or Text Sandbox Tweak
        </label>
        <input
          id="tweak-request-input"
          name="tweak_request"
          type="text"
          value={tweakText}
          onChange={(e) => setTweakText(e.target.value)}
          disabled={controlsDisabled}
          placeholder={
            hasSandbox
              ? "e.g. Add a swap counter, comparison counter, and speed slider"
              : "Compile a whiteboard photo or sample first to unlock live tweaks"
          }
          className="nb-input w-full px-3.5 text-[15px] font-medium placeholder:text-[#525252] disabled:cursor-not-allowed disabled:bg-[#f3f4f6] disabled:text-[#525252]"
        />
      </div>

      <button
        type="submit"
        disabled={controlsDisabled || !tweakText.trim()}
        className="nb-btn flex h-[46px] shrink-0 items-center justify-center gap-2 bg-[#FFC53D] px-5 text-[15px] font-bold text-black shadow-[6px_6px_0_#000] hover:-translate-y-0.5 active:scale-[0.97]"
      >
        <Send aria-hidden="true" className="h-4 w-4" />
        <span>Apply Tweak</span>
      </button>
    </form>
  );
}
