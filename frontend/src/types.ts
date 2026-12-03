export interface SandboxPayload {
  title: string;
  concept_summary: string;
  controls_included: string[];
  html_code: string;
}

export interface SamplePreset {
  id: string;
  label: string;
  tag: string;
  categoryColor: string;
  imagePath: string;
  fileName: string;
  description: string;
}

export interface DocumentPreviewMeta {
  name: string;
  kind: "PDF" | "PPTX" | "TEXT";
  sizeLabel: string;
  snippet?: string;
}

export type PipelinePhase =
  | "idle"
  | "reading"
  | "identifying"
  | "compiling"
  | "tweaking";
