// ============================================================================
// 1. Document & Block Schemas (Backend Pydantic & JSON Artifacts)
// ============================================================================

export type BlockType = "TEXT" | "IMAGE" | "TABLE";

/** [x1, y1, x2, y2] in original page pixel coordinates */
export type BoundingBox = [number, number, number, number];

/** Step 1: Raw parsed block (<name>.parse.json) */
export interface ParsedBlock {
  block_id: string;
  page_index: number;
  block_type: BlockType;
  bbox: BoundingBox;
  text: string | null;
}

/** Step 2 & 4: Cropped page/block image metadata (<name>.crop.PO.json | <name>.crop.B.json) */
export interface CroppedBlock {
  page_index: number;
  block_id?: string; // Present in mode="B", omitted in page-level mode="PO"
  image_url: string;
}

/** Step 3: Logically grouped block (<name>.parse.group.json) */
export interface GroupedBlock extends ParsedBlock {
  reason: string;
}

/** Step 5: VLM verified & corrected block (<name>.parse.group.correct.json) */
export interface CorrectedBlock extends GroupedBlock {
  old_text: string | null;
  text: string | null;
}

/** VLM layout inspection output (<name>.parse.inspect.json) */
export interface InspectResult {
  page_index: number;
  is_valid: boolean;
  issues: string[];
}

export interface ParseThresholds {
  merge_threshold: number;
  filter_tolerance: number;
  image_min_area: number;
}

// ============================================================================
// 2. Session Artifacts
// ============================================================================

export type ArtifactStep =
  | "upload"
  | "sample"
  | "parse"
  | "crop"
  | "inspect"
  | "group"
  | "correct"
  | string;

export interface ArtifactItem {
  step: ArtifactStep;
  filename: string;
  description: string;
}

// ============================================================================
// 3. Agent Tools, Chat Messages & SSE Streaming
// ============================================================================

export type ToolStepName =
  | "sample_pdf_page_tool"
  | "parse_block_from_pdf_tool"
  | "crop_block_from_pdf_tool"
  | "inspect_block_by_vlm_tool"
  | "group_block_by_vlm_tool"
  | "correct_block_by_vlm_tool"
  | "check_artifacts_tool"
  | "view_json_tool"
  | string;

export type ToolExecutionStatus = "running" | "completed" | "error";

export interface ToolCallEvent {
  toolCallId: string;
  toolName: ToolStepName;
  status: ToolExecutionStatus;
  args?: Record<string, unknown>;
  result?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  toolCalls?: ToolCallEvent[];
  isStreaming?: boolean;
}

export interface SendMessagePayload {
  sessionId: string;
  message: string;
  pdfFilename?: string;
}

export interface AgentStreamCallbacks {
  onToken?: (textChunk: string) => void;
  onToolStart?: (tool: ToolCallEvent) => void;
  onToolEnd?: (tool: ToolCallEvent) => void;
  onArtifactUpdated?: () => void;
  onError?: (error: Error) => void;
  onDone?: () => void;
}