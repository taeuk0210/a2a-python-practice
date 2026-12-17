# Web UI Development Guides

## Todo
- ToolExecution 고도화

## Core Principles
- **Mode:** React Router v7 SPA mode (`ssr: false`).
- **Types:** 모든 도메인/API/SSE 타입은 `app/types.ts` 단일 파일에서 관리한다.
- **Separation of Concerns:**
  - `services/`: React 훅(`useState`, `useEffect`) 금지. 순수 `fetch`와 에러 변환(`ApiError`)만 담당.
  - `hooks/`: `services/`를 호출해 React 상태, 스트리밍 누적, 에러/로딩 상태 관리.
  - `routes/` & `components/`: UI 렌더링과 이벤트 바인딩만 담당.
- **Styling:** Tailwind CSS v4 (`app/app.css`의 `@import "tailwindcss";`).

## Page Layout Design
- **전체 프레임:** `h-screen overflow-hidden flex flex-col` (브라우저 전체 스크롤 방지, 영역별 독립 스크롤).
- **AppHeader (상단 고정, `h-12 shrink-0`):**
  - 좌측: 왼쪽 사이드바(Context 히스토리) 접기/펼치기 토글 버튼, 서비스명.
  - 중앙/우측: 현재 활성화된 `context_id` 배지 및 PDF 파일명 표시.
- **Main Workspace (3단 Flex 레이아웃, `min-h-0 flex-1 flex`):**
  1. **좌측 사이드바 — Context 히스토리 (`w-64 shrink-0`, 접힘 시 `w-0 overflow-hidden`):**
     - 문서 업로드 시 **문서 파일명**으로 새 항목이 생성되며, 고유 `context_id`로 하나의 문맥(PDF + 채팅 + 아티팩트)을 관리.
     - 다른 문서를 업로드하거나 **[+ 새 문서]**를 누르면 기존 문맥과 분리된 새 `context_id` 생성.
     - 목록 클릭 시 해당 `context_id`로 전환, 상단 토글 버튼으로 접기/펼치기.
  2. **중앙 메인 영역 — PDF 업로드 & 문서 뷰어 (`min-w-0 flex-1 flex flex-col`):**
     - **초기 상태(문서 없음):** 화면 가운데 드래그 앤 드롭 업로드 존 표시.
     - **문서 로드 후:** PDF 페이지 뷰어 + 하단 툴바(이전/다음 페이지, 페이지 번호 입력, 확대/축소, 오버레이 ON/OFF).
     - **JSON 오버레이 레이어:** 우측 `[오버레이]` 탭에서 선택된 JSON 아티팩트의 `bbox` 좌표를 현재 페이지 위에 렌더링.
  3. **우측 사이드 영역 — 탭 전환 패널 (`w-96 shrink-0 border-l flex flex-col`):**
     - 상단 탭 바: **`[채팅]`** | **`[오버레이 (JSON)]`** (기본 활성 탭: `채팅`).
     - **`채팅` 탭:** 현재 `context_id`의 메시지 목록, LangGraph 툴 실행 카드(`sample`, `parse`, `inspect`, `group`, `correct`), 하단 입력창.
     - **`오버레이` 탭:** 생성된 JSON 아티팩트 단계 선택 드롭다운/리스트, 오버레이 표시 ON/OFF 토글, 현재 페이지의 블록 리스트(클릭 시 중앙 PDF 박스와 하이라이트 동기화).

## MVP Spec

### 1. API Spec
| # | API 이름 | Method | 용도 | 비고 |
| :-: | :--- | :---: | :--- | :--- |
| **1** | PDF 파일 업로드 | `POST` | 신규 PDF 문서 업로드 | `multipart/form-data`, 업로드 시 `context_id` 생성 |
| **2** | 채팅 메시지 전송 / SSE 스트리밍 | `POST` | 에이전트 실행 요청 및 실시간 응답·툴 상태 수신 | `text/event-stream` (SSE) |
| **3** | 아티팩트(JSON) 목록 조회 | `GET` | 현재 `context_id`에서 생성된 JSON 산출물 목록 조회 | `tool_end` 수신 시 갱신 호출 |
| **4** | JSON 파일 다운로드/조회 | `GET` | 선택한 아티팩트 JSON 본문 조회 | 오버레이 좌표(`bbox`) 렌더링용 |
| **5** | PDF 파일 조회 | `GET` | 원본 PDF 파일 바이너리/URL 조회 | 과거 `context_id` 전환 시 뷰어 복원용 |

### 2. UI Spec
| # | 영역 | 기능 | 세부 동작 |
| :-: | :--- | :--- | :--- |
| **1** | **업로드 / Context** | 신규 `context_id` 생성 및 히스토리 추가 | 새 문서 업로드 시 기존 문맥과 분리된 `context_id`를 발급하고 좌측 목록에 파일명으로 추가 |
| **2** | **좌측 사이드바** | 접기/펼치기 및 Context 전환 | 토글 버튼으로 사이드바 열림/닫힘 전환, 목록 클릭 시 해당 `context_id`의 문서·채팅·오버레이 상태로 전환 |
| **3** | **중앙 PDF 뷰어** | 뷰어 조작 + JSON `bbox` 오버레이 | 페이지 이동(이전/다음), 확대/축소 지원 및 줌 배율에 맞춘 `bbox` 오버레이 좌표 동기화 |
| **4** | **우측 사이드 영역** | `[채팅]` / `[오버레이]` 탭 전환 및 제어 | 기본 `[채팅]` 탭과 `[오버레이]` 탭 전환, 아티팩트 단계별 파일 선택, 오버레이 표시 ON/OFF 토글 |

## Backend API & SSE Contract

- **Hybrid Architecture:**
  - **에이전트 채팅 및 SSE 스트리밍:** 기존 A2A JSON-RPC 엔드포인트(`POST /a2a` 또는 서버 루트 `/`)를 그대로 사용 (`method: "message/stream"`).
  - **파일 업로드/조회 & 아티팩트 조회:** FastAPI REST 라우터(`/api/...`)를 같은 앱에 나란히 구성.
- **Dev Proxy (`vite.config.ts`):** `/api` 및 `/a2a` → FastAPI (`http://localhost:8000`).
- **Base Error Format:** HTTP 4xx/5xx 응답은 `apiClient.ts`에서 `ApiError(status, message, detail)`로 변환하고, A2A 응답의 `error` 객체(`{ code, message }`)는 `agentApi.ts`에서 `Error`로 변환한다.

### 1. Endpoints (MVP 5개)

| # | 기능 | Protocol / Method & Endpoint | Request | Response |
| :-: | :--- | :--- | :--- | :--- |
| **1** | PDF 파일 업로드 | **REST** `POST /api/files/upload` | `multipart/form-data` (`file`: PDF) | `{ "context_id": "ctx_...", "filename": "doc.pdf", "pdf_url": "/api/files/ctx_.../doc.pdf" }` |
| **2** | 채팅 메시지 전송 (SSE) | **A2A JSON-RPC** `POST /a2a` | `method: "message/stream"`, `params.message.contextId` 포함 | `text/event-stream` (A2A SSE) |
| **3** | 아티팩트(JSON) 목록 조회 | **REST** `GET /api/contexts/:contextId/artifacts` | Path: `contextId` | `{ "artifacts": [{ "step": "parse", "filename": "doc.parse.json", "description": "..." }] }` |
| **4** | JSON 파일 다운로드/조회 | **REST** `GET /api/contexts/:contextId/artifacts/:filename` | Path: `contextId`, `filename` | `ParsedBlock[]` \| `GroupedBlock[]` \| `CorrectedBlock[]` \| `InspectResult[]` |
| **5** | PDF 파일 조회 | **REST** `GET /api/files/:contextId/:filename` | Path: `contextId`, `filename` | `application/pdf` 바이너리 스트림 (`FileResponse`) |

### 2. A2A JSON-RPC Streaming Request (`POST /a2a`)

- 최상위 필드: `jsonrpc` (`"2.0"`), `id` (요청 UUID), `method` (`"message/stream"`), `params`
- `params.message`: `role` (`"user"`), `messageId` (메시지 UUID), `contextId` (현재 활성 `context_id`), `parts` (배열 내 `{ "kind": "text", "text": "..." }`)

### 3. A2A SSE Streaming Events (`Content-Type: text/event-stream`)

각 이벤트는 빈 줄(`\n\n`)로 구분된 `data: <JSON-RPC Response>\n\n` 형식으로 수신하며, `result.kind` 또는 `result.status.state` 기준으로 분기 처리한다.

| 이벤트 구분 | 핵심 필드 예시 | 프론트엔드 처리 |
| :--- | :--- | :--- |
| **`status-update` (`working`)** | `result: { kind: "status-update", contextId, status: { state: "working", message: { parts: [...] } } }` | `parts` 내 텍스트가 있으면 어시스턴트 메시지/상태 표시 업데이트, 툴 실행 메타데이터가 있으면 `ToolExecutionCard`를 `running`으로 표시 |
| **`artifact-update`** | `result: { kind: "artifact-update", contextId, artifact: { name, parts: [...] } }` | 생성된 텍스트 청크 누적 또는 `useArtifacts.refresh()` 트리거 |
| **`status-update` (`completed`)** | `result: { kind: "status-update", status: { state: "completed" }, final: true }` | `isStreaming = false`, `ToolExecutionCard` 완료 처리 및 `useArtifacts.refresh()` 최종 호출 |
| **`status-update` (`failed`) / `error`** | `error: { code, message }` 또는 `status.state === "failed"` | 스트림 종료 및 에러 배너/토스트 표시 |

---

## State & Data Flow

### 1. 핵심 상태 구조 (Single Source of Truth)

- **Context 상태:** `contexts: ContextItem[]`, `activeContextId: string | null`
- **UI 레이아웃 상태:** `isSidebarOpen: boolean`, `activeRightTab: "chat" | "overlay"`, `isOverlayVisible: boolean`
- **뷰어 & 선택 상태 (`useBlockSelection`):** `currentPage: number`, `zoom: number`, `selectedBlockId: string | null`
- **아티팩트 상태 (`useArtifacts`):** `artifacts: ArtifactItem[]`, `selectedArtifact: ArtifactItem | null`, `artifactData: unknown[]`
- **채팅/스트림 상태 (`useAgentStream`):** `messages: ChatMessage[]`, `isStreaming: boolean`, `abortControllerRef`

### 2. 주요 데이터 흐름 (User Journey)

1. **신규 PDF 업로드 → Context 생성**
   - 사용자가 중앙 업로드 존에 PDF 드롭(또는 좌측 `[+ 새 문서]` 클릭) → `useFileUpload`가 **REST** `POST /api/files/upload` 호출.
   - 응답으로 받은 `context_id`, `filename`, `pdf_url`로 새 `ContextItem`을 생성해 좌측 사이드바 목록에 추가하고 `activeContextId`로 설정.
   - 중앙 영역이 업로드 존에서 **PDF 뷰어**로 전환되며 `currentPage = 1`, `zoom = 1.0`으로 초기화.

2. **채팅 전송 → A2A JSON-RPC SSE 스트리밍 → 아티팩트 자동 갱신**
   - 우측 `[채팅]` 탭에서 메시지 전송 → `useAgentStream`이 **A2A** `POST /a2a` (`method: "message/stream"`, `contextId: activeContextId`)로 SSE 연결.
   - `status-update` / `artifact-update` 수신 시 실시간으로 채팅 메시지와 `ToolExecutionCard` 상태 업데이트.
   - `artifact-update` 또는 `final: true` (`completed`) 수신 시 `useArtifacts.refresh(activeContextId)`를 호출(`GET /api/contexts/:contextId/artifacts`)해 우측 `[오버레이]` 탭의 산출물 목록을 즉시 갱신.

3. **JSON 오버레이 로드 및 배율 동기화**
   - 사용자가 우측 `[오버레이]` 탭에서 아티팩트(예: `doc.parse.json`, `doc.parse.group.json`) 선택 → **REST** `GET /api/contexts/:contextId/artifacts/:filename` 호출.
   - 응답 JSON에서 `page_index === currentPage`인 블록을 필터링해, 중앙 PDF 뷰어 위에 `bbox` 좌표를 현재 `zoom` 배율에 맞춰 스케일링하여 오버레이 렌더링.
   - `오버레이 ON/OFF` 토글로 오버레이 레이어 표시 여부 즉시 제어.

4. **좌측 사이드바 Context 전환**
   - 사용자가 좌측 히스토리에서 다른 `context_id` 클릭 시:
     1. 진행 중인 A2A SSE 스트리밍이 있으면 `AbortController.abort()`로 즉시 중단.
     2. `activeContextId` 변경 → **REST** `GET /api/files/:contextId/:filename`으로 중앙 PDF 교체 (`currentPage = 1`, `selectedBlockId = null`).
     3. 해당 `context_id`의 아티팩트 목록(`GET /api/contexts/:contextId/artifacts`)을 다시 조회하고 선택된 오버레이 상태를 초기화.

## Project structure

```bash
web/
├── app/
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppHeader.tsx            # 상단 고정 헤더 (사이드바 토글, 서비스명, 활성 context_id/파일명)
│   │   │   └── ContextSidebar.tsx       # 좌측 접이식 사이드바 (context_id 히스토리 목록, [+ 새 문서] 버튼)
│   │   ├── panel/
│   │   │   ├── ChatPanel.tsx            # 채팅 메시지 목록, 하단 입력 폼, 전송/중단 버튼
│   │   │   ├── MessageBubble.tsx        # 유저/에이전트 메시지 말풍선 및 마크다운 렌더링
│   │   │   ├── ArtifactPanel.tsx         # 아티팩트 단계별 선택 드롭다운, 오버레이 ON/OFF, 현재 페이지 블록 목록
│   │   │   ├── PanelContainer.tsx       # 우측 탭 전환 컨테이너 ([채팅] | [오버레이(JSON)])
│   │   │   └── ToolExecutionCard.tsx    # A2A status-update 기반 툴 실행 상태 카드 (running/completed/error)
│   │   └── viewer/
│   │       ├── BboxOverlayLayer.tsx     # 현재 페이지·줌 배율에 맞춰 JSON bbox 좌표를 PDF 위에 렌더링
│   │       ├── FileDropZone.tsx         # 중앙 드래그 앤 드롭 PDF 업로드 UI 및 파일 확장자 안내
│   │       ├── PdfPageViewer.tsx        # PDF 페이지 렌더링 및 하단 툴바 (페이지 이동, Zoom, 오버레이 토글)
│   │       └── PdfWorkspace.tsx         # 중앙 영역 컨테이너 (문서 없음: 업로드 존 / 문서 있음: 뷰어 전환)
│   ├── hooks/
│   │   ├── useAgentStream.ts            # A2A JSON-RPC SSE 수신, 메시지/툴 상태 누적, AbortController 취소
│   │   ├── useArtifacts.ts              # 아티팩트 목록 조회/갱신 및 선택된 JSON 본문 로드
│   │   ├── useBlockSelection.ts         # currentPage, zoom, selectedBlockId 관리 (PDF 오버레이 ↔ 블록 목록 동기화)
│   │   ├── useContexts.ts               # contexts 목록, activeContextId, 신규 추가 및 Context 전환 관리
│   │   └── useFileUpload.ts             # PDF 업로드(POST /api/files/upload) 상태, 에러, 완료 후 Context 생성 트리거
│   ├── routes/
│   │   ├── _index.tsx                   # 메인 3단 워크스페이스 (모든 훅 연결 및 레이아웃 조립)
│   │   └── $.tsx                        # 존재하지 않는 경로용 404 폴백 페이지
│   ├── services/
│   │   ├── agentApi.ts                  # A2A JSON-RPC message/stream 요청 생성 및 SSE 파싱
│   │   ├── apiClient.ts                 # 공통 fetch 래퍼, ApiError 변환, FormData 자동 감지
│   │   └── fileApi.ts                   # REST API (PDF 업로드, 아티팩트 목록, JSON 조회, PDF URL 생성)
│   │    
│   ├── app.css                          # Tailwind CSS v4 엔트리 및 전역 기본 스타일
│   ├── root.tsx                         # 전역 HTML 셸, 메타/링크, 전역 ErrorBoundary
│   ├── routes.ts                        # 라우트 매핑 (_index.tsx, 404 폴백 $.tsx)
│   └── types.ts                         # 단일 공통 타입 파일 (Context, 문서 블록, 아티팩트, A2A SSE 규격)
│
├── package.json                         # 의존성 및 스크립트 정의
├── react-router.config.ts               # React Router v7 SPA 모드 설정 (ssr: false)
├── tsconfig.json                        # 경로 별칭(~/*) 및 자동 생성 타입(.react-router/types) 연결
└── vite.config.ts                       # Vite + Tailwind v4 플러그인, 개발 프록시 (/api, /a2a -> FastAPI)
```
