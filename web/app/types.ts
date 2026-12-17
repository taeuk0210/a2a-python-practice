// ============================================================
// 1. UI & Context
// ============================================================

export type RightPanelTab = "chat" | "overlay";

export interface ContextItem {
  context_id: string;
  filename: string;
  pdf_url: string;
  createdAt: string;
}

export interface FileUploadResponse {
  context_id: string;
  filename: string;
  pdf_url: string;
}

// ============================================================
// 2. Flexible Overlay Blocks & Artifacts
// ============================================================

/** [x1, y1, x2, y2] */
export type BBox = [number, number, number, number];

export interface ArtifactItem {
  /** 단계명 또는 사용자 지정 구분값 (예: "parse", "group", "custom") */
  step: string;
  filename: string;
  description?: string;
}

export interface ArtifactListResponse {
  artifacts: ArtifactItem[];
}

/**
 * 스키마를 강제하지 않는 유연한 오버레이 블록 타입.
 * 오버레이 위치 계산에 필요한 page_index, bbox만 최소한으로 정의하고
 * 나머지 속성은 자유롭게 허용한다.
 */
export interface OverlayBlock {
  page_index?: number;
  bbox?: BBox;
  block_type?: string;
  /** 블록 식별용 (없으면 배열 인덱스나 생성된 키로 폴백) */
  id?: string;
  block_id?: string;
  /** 화면 표시용 기본 텍스트/라벨 (없으면 동적 탐색) */
  label?: string;
  text?: string;
  content?: string;
  [key: string]: unknown;
}

/** 어떤 구조의 JSON이 와도 받을 수 있는 아티팩트 본문 타입 */
export type ArtifactPayload = OverlayBlock[] | Record<string, unknown>;

/** 추후 사용자 지정 필드 매핑이 필요할 때 사용할 설정 타입 */
export interface OverlayFieldMapping {
  pageField?: string;
  bboxField?: string;
  labelField?: string;
  textField?: string;
  colorByField?: string;
}

// ============================================================
// 3. Chat & Tool Execution
// ============================================================

export type ChatRole = "user" | "assistant" | "system";

export type ToolStatus = "running" | "completed" | "error";

export interface ToolCallEvent {
  id: string;
  name: string;
  status: ToolStatus;
  args?: Record<string, unknown>;
  result?: unknown;
  errorMessage?: string;
}

export interface ChatMessage {
  id: string;
  contextId: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  toolCalls?: ToolCallEvent[];
  isStreaming?: boolean;
  isError?: boolean;
}

// ============================================================
// 4. A2A JSON-RPC Protocol
// ============================================================

export type A2ATaskState =
  | "TASK_STATE_SUBMITTED"
  | "TASK_STATE_WORKING"
  | "TASK_STATE_INPUT_REQUIRED"
  | "TASK_STATE_COMPLETED"
  | "TASK_STATE_CANCELED"
  | "TASK_STATE_FAILED"
  | "TASK_STATE_REJECTED";

export interface A2APart {
  text?: string;
}

export interface A2AMessage {
  messageId: string;
  contextId?: string;
  taskId?: string;
  role: "ROLE_USER" | "ROLE_AGENT";
  parts: A2APart[];
}

export interface A2AStreamRequest {
  jsonrpc: "2.0";
  id: string;
  method: "SendStreamingMessage";
  params: {
    message: A2AMessage;
  };
}
export interface A2ATaskEvent {
  id: string;
  contextId: string;
  status: {
    state: A2ATaskState;
    message?: A2AMessage;
  };
  history?: A2AMessage[];
}

export interface A2AStatusUpdateEvent {
  taskId: string;
  contextId: string;
  status: {
    state: A2ATaskState;
    message?: A2AMessage;
  };
  timestamp?: string;
}

export interface A2AArtifactUpdateEvent {
  taskId: string;
  contextId: string;
  artifact: {
    artifactId: string;
    name?: string;
    parts: A2APart[];
  };
}

export type A2AStreamResult =
  | { task: A2ATaskEvent }
  | { statusUpdate: A2AStatusUpdateEvent }
  | { artifactUpdate: A2AArtifactUpdateEvent };

export interface A2AStreamResponse {
  jsonrpc: "2.0";
  id: string;
  result?: A2AStreamResult;
  error?: {
    code: number;
    message: string;
  };
}

export interface A2AStreamCallbacks {
  onStatusUpdate?: (event: A2AStatusUpdateEvent) => void;
  onArtifactUpdate?: (event: A2AArtifactUpdateEvent) => void;
  onError?: (error: Error) => void;
  onComplete?: () => void;
}
