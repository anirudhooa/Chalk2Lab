import type { SandboxPayload } from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string" && data.detail.trim()) {
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
      return String(data.detail[0].msg);
    }
  } catch {
    // Fallback to status text below
  }
  return `Request failed (${response.status} ${response.statusText || "Error"})`;
}

export async function compileSourceFile(file: File): Promise<SandboxPayload> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(apiUrl("/api/compile"), {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response));
  }

  return (await response.json()) as SandboxPayload;
}

export async function compileTextSource(text: string): Promise<SandboxPayload> {
  const formData = new FormData();
  formData.append("text", text);

  const response = await fetch(apiUrl("/api/compile"), {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response));
  }

  return (await response.json()) as SandboxPayload;
}

export async function tweakSandboxHtml(
  currentHtml: string,
  tweakRequest: string
): Promise<SandboxPayload> {
  const response = await fetch(apiUrl("/api/tweak"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      current_html: currentHtml,
      tweak_request: tweakRequest,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response));
  }

  return (await response.json()) as SandboxPayload;
}

export async function transcribeAudioBlob(
  audioBlob: Blob,
  fileName = "recording.webm"
): Promise<string> {
  const formData = new FormData();
  formData.append("audio", audioBlob, fileName);

  const response = await fetch(apiUrl("/api/transcribe"), {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response));
  }

  const data = (await response.json()) as { transcript?: string };
  return (data.transcript ?? "").trim();
}

export async function fetchHealthStatus(): Promise<{
  status: string;
  model: string;
  project_number?: string;
}> {
  const response = await fetch(apiUrl("/api/health"));
  if (!response.ok) {
    throw new Error("Backend API is unreachable");
  }
  return response.json();
}
