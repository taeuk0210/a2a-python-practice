import { useState } from "react";
import type { ArtifactItem, ChatMessage } from "../types";

export default function WorkspaceIndex() {
  const [sessionId] = useState(() => crypto.randomUUID());
  const [activePdf, setActivePdf] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [artifacts, setArtifacts] = useState<ArtifactItem[]>([]);
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactItem | null>(null);
  const [input, setInput] = useState("");

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    // TODO: useAgentStream의 sendMessage 연결
  };

  return (
    <div className="flex h-screen flex-col">
      {/* AppHeader 영역 */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Doc Parsing Agent
          </span>
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
            session: {sessionId.slice(0, 8)}
          </span>
        </div>

        <div className="text-xs text-slate-500">
          {activePdf ? `활성 문서: ${activePdf}` : "업로드된 PDF 없음"}
        </div>
      </header>

      {/* SplitWorkspace 영역 */}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* 좌측: 에이전트 채팅 패널 */}
        <section className="flex min-h-0 flex-col border-r border-slate-200 bg-white lg:col-span-5">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                PDF 문서를 업로드하고 파싱·검증 작업을 요청하세요.
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg px-3.5 py-2.5 text-sm ${
                    msg.role === "user"
                      ? "ml-8 bg-slate-900 text-white"
                      : "mr-8 bg-slate-100 text-slate-800"
                  }`}
                >
                  {msg.content}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-slate-200 p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="예: 2페이지 샘플링해서 레이아웃 먼저 검사해줘"
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              전송
            </button>
          </form>
        </section>

        {/* 우측: 문서 및 JSON 인스펙터 패널 */}
        <section className="flex min-h-0 flex-col bg-slate-50 lg:col-span-7">
          <div className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-4">
            <span className="text-xs font-medium text-slate-500">산출물:</span>
            {artifacts.length === 0 ? (
              <span className="text-xs text-slate-400">생성된 아티팩트 없음</span>
            ) : (
              artifacts.map((item) => (
                <button
                  key={item.filename}
                  type="button"
                  onClick={() => setSelectedArtifact(item)}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${
                    selectedArtifact?.filename === item.filename
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {item.step} ({item.filename})
                </button>
              ))
            )}
          </div>

          <div className="flex flex-1 items-center justify-center p-6 text-sm text-slate-400">
            {selectedArtifact
              ? `${selectedArtifact.filename} 뷰어 영역`
              : "좌측에서 작업을 실행하면 파싱 결과 및 오버레이 이미지가 여기에 표시됩니다."}
          </div>
        </section>
      </main>
    </div>
  );
}