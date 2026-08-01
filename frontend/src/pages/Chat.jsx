import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Cpu,
  FilePlus2,
  FileSearch,
  Files,
  Send,
  Sparkles,
} from "lucide-react";
import * as chatService from "../services/chatService";
import * as documentService from "../services/documentService";
import * as authService from "../services/authService";
import AttachedDocuments from "../components/AttachedDocuments";
import AddDocumentModal from "../components/AddDocumentModal";
import ChatMessage, { ThinkingMessage } from "../components/ChatMessage";
import ErrorMessage from "../components/ErrorMessage";

const THINK_STAGES = ["Searching FAISS index", "Ranking passages", "Composing grounded answer"];

const SUGGESTIONS = [
  "What is the company leave policy?",
  "Summarise the key points of the attached document",
  "What does the document say about data security?",
  "Explain the expense reimbursement process",
];

export default function Chat() {
  const user = authService.getCurrentUser();
  const { chatId } = useParams();
  const navigate = useNavigate();

  const [chat, setChat] = useState(null);
  const [pendingDocIds, setPendingDocIds] = useState([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [thinkStage, setThinkStage] = useState(THINK_STAGES[0]);
  const [stream, setStream] = useState(null); // { text, sources }
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const chatRef = useRef(null);
  const pendingRef = useRef([]);
  const streamTimer = useRef(null);
  const stageTimer = useRef(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const lastQuestionRef = useRef(null);
  chatRef.current = chat;
  pendingRef.current = pendingDocIds;

  /* ------------------------- load + live sync ------------------------- */

  useEffect(() => {
    setError(null);
    setStream(null);
    setThinking(false);
    if (!chatId) {
      setChat(null);
      return;
    }
    if (chatRef.current?.id === chatId) return; // already loaded (e.g. right after creation)
    let cancelled = false;
    chatService.getChat(user.id, chatId)
      .then((loaded) => { if (!cancelled) setChat(loaded); })
      .catch((e) => { if (!cancelled) { setError(e.message); navigate("/chat", { replace: true }); } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, user.id]);

  /* Reflect renames / attachments / deletions made from the sidebar. */
  useEffect(() => {
    return chatService.subscribe(() => {
      const current = chatRef.current;
      if (!current) return;
      const fresh = chatService.getCachedChat(current.id);
      if (!fresh) {
        navigate("/chat", { replace: true });
        return;
      }
      setChat(fresh);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  /* Thinking stage cycler. */
  useEffect(() => {
    if (!thinking) return;
    let i = 0;
    stageTimer.current = setInterval(() => {
      i = (i + 1) % THINK_STAGES.length;
      setThinkStage(THINK_STAGES[i]);
    }, 950);
    return () => clearInterval(stageTimer.current);
  }, [thinking]);

  /* Autoscroll. */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat?.messages?.length, stream?.text, thinking, error]);

  /* Cleanup on unmount. */
  useEffect(
    () => () => {
      clearInterval(streamTimer.current);
      clearInterval(stageTimer.current);
    },
    []
  );

  /* ------------------------------ sending ----------------------------- */

  const startStream = (targetChatId, result) => {
    setThinking(false);
    const tokens = result.text.split(/(\s+)/);
    setStream({ text: "", sources: result.sources });
    let i = 0;
    streamTimer.current = setInterval(() => {
      i += 2;
      const partial = tokens.slice(0, i).join("");
      setStream((s) => (s ? { ...s, text: partial } : s));
      if (i >= tokens.length) {
        clearInterval(streamTimer.current);
        const completed = result.chat || chatService.getCachedChat(targetChatId);
        setChat(completed);
        if (completed) chatService.commitChat(completed);
        setStream(null);
      }
    }, 20);
  };

  const runAsk = async (activeChat, question) => {
    setThinking(true);
    setChat({
      ...activeChat,
      messages: [
        ...(activeChat.messages || []),
        { id: `pending-${Date.now()}`, role: "user", content: question, createdAt: Date.now() },
      ],
    });
    try {
      const result = await chatService.askQuestion(user.id, activeChat, question);
      startStream(activeChat.id, result);
    } catch (e) {
      setThinking(false);
      setChat(activeChat);
      setError(e.message || "Failed to generate an answer.");
    }
  };

  const send = async (overrideQuestion) => {
    const question = (overrideQuestion ?? input).trim();
    if (!question || thinking || stream) return;
    setInput("");
    setError(null);
    lastQuestionRef.current = question;
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      let active = chatRef.current;
      if (!active) {
        /* First question of a new conversation: create the chat record
           now, titled from the question. Nothing was persisted before. */
        setThinking(true);
        active = await chatService.createChat(user.id, {
          attachedDocumentIds: pendingRef.current,
          question,
        });
        setChat(active);
        setPendingDocIds([]);
        navigate(`/chat/${active.id}`, { replace: true });
        setThinking(false);
      } else {
        await runAsk(active, question);
      }
    } catch (e) {
      setThinking(false);
      setError(e.message || "Failed to start the conversation.");
    }
  };

  const retry = () => {
    const active = chatRef.current;
    const question = lastQuestionRef.current;
    if (!active || !question || thinking || stream) return;
    setError(null);
    runAsk(active, question);
  };

  /* --------------------------- attachments ---------------------------- */

  const attachedDocIds = chat ? chat.attachedDocumentIds : pendingDocIds;
  const attachedDocs = attachedDocIds
    .map((id) => documentService.getDocument(user.id, id))
    .filter(Boolean);

  const handleAttached = async (docIds) => {
    if (chatRef.current) {
      try { setChat(await chatService.attachDocuments(user.id, chatRef.current.id, docIds)); }
      catch (e) { setError(e.message); }
    } else {
      setPendingDocIds((prev) => [...new Set([...prev, ...docIds])]);
    }
  };

  const handleDetach = async (docId) => {
    if (chatRef.current) {
      try { setChat(await chatService.detachDocument(user.id, chatRef.current.id, docId)); }
      catch (e) { setError(e.message); }
    } else {
      setPendingDocIds((prev) => prev.filter((id) => id !== docId));
    }
  };

  /* ------------------------------ render ------------------------------ */

  const messages = chat?.messages ?? [];
  const busy = thinking || !!stream;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* header */}
      <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface/70 px-4 py-3.5 backdrop-blur-sm sm:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[1.05rem] font-semibold tracking-tight text-ink">
            {chat ? chat.title : "New conversation"}
          </h1>
          <p className="mt-0.5 font-mono text-[10.5px] text-faint">
            {chat
              ? `${messages.length} message${messages.length === 1 ? "" : "s"} · ${attachedDocs.length} document${attachedDocs.length === 1 ? "" : "s"} in scope`
              : "Nothing is saved until you send the first question"}
          </p>
        </div>
        {chat?.isStarred && (
          <span className="chip !border-accent/40 !bg-accent-soft font-mono text-[10px] !text-accent">
            ★ starred
          </span>
        )}
      </header>

      <AttachedDocuments
        documents={attachedDocs}
        onAdd={() => setModalOpen(true)}
        onDetach={handleDetach}
      />

      {/* message area */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          {!chat && (
            <div className="anim-fade-up pt-2 sm:pt-8">
              <p className="kicker">Grounded document QA</p>
              <h2 className="mt-2 font-display text-[1.75rem] font-bold leading-tight tracking-tight text-ink sm:text-[2rem]">
                Ask your documents.
                <br />
                <span className="text-accent">Get answers with receipts.</span>
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-soft">
                Retrieval is scoped to the documents attached to this conversation. Every answer
                cites the source document and the exact page it came from — nothing is invented.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-faint">
                <span className="chip"><Files className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> {attachedDocs.length} attached</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="chip"><FileSearch className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> FAISS top-k</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="chip"><Cpu className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> Groq grounded answer</span>
              </div>

              {attachedDocs.length === 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface/60 px-4 py-3.5">
                  <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <p className="min-w-0 flex-1 text-[13px] text-soft">
                    Attach at least one document so answers can be grounded in your sources.
                  </p>
                  <button type="button" className="btn btn-outline !py-1.5 !text-xs" onClick={() => setModalOpen(true)}>
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" /> Add Document
                  </button>
                </div>
              )}

              <div className="mt-8">
                <p className="kicker mb-2.5">Try asking</p>

                {/* Option 1 — simple front-style lead line */}
                <button
                  type="button"
                  onClick={() => {
                    setInput(SUGGESTIONS[0]);
                    textareaRef.current?.focus();
                  }}
                  className="group flex w-full items-baseline gap-3.5 border-b border-line-strong py-2.5 text-left transition-colors hover:border-accent/70"
                  style={{ animation: "fade-up 0.45s cubic-bezier(0.2,0.7,0.3,1) 0.08s both" }}
                >
                  <span className="font-mono text-[11px] font-medium text-accent">01</span>
                  <span className="font-display text-lg font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-accent sm:text-xl">
                    {SUGGESTIONS[0]}
                  </span>
                  <ArrowRight
                    className="ml-auto h-4 w-4 shrink-0 self-center text-faint transition-all group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </button>

                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {SUGGESTIONS.slice(1).map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setInput(s);
                        textareaRef.current?.focus();
                      }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left text-[13px] font-medium text-soft transition-all hover:-translate-y-0.5 hover:border-accent/45 hover:text-ink hover:shadow-[var(--shadow-soft)]"
                      style={{ animation: `fade-up 0.45s cubic-bezier(0.2,0.7,0.3,1) ${0.14 + i * 0.06}s both` }}
                    >
                      <span className="flex items-baseline gap-2.5">
                        <span className="font-mono text-[10.5px] text-faint">0{i + 2}</span>
                        {s}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-faint transition-all group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {chat && (
            <div className="space-y-6">
              {messages.map((m) => (
                <ChatMessage key={m.id} message={m} />
              ))}

              {thinking && <ThinkingMessage stageLabel={thinkStage} />}

              {stream && (
                <ChatMessage
                  message={{
                    id: "streaming",
                    role: "assistant",
                    content: stream.text,
                    createdAt: Date.now(),
                  }}
                  isStreaming
                />
              )}

              {error && (
                <ErrorMessage
                  title="Answer generation failed"
                  message={error}
                  onRetry={retry}
                />
              )}
            </div>
          )}
          <div ref={bottomRef} className="h-px" />
        </div>
      </div>

      {/* composer */}
      <div className="shrink-0 border-t border-line bg-surface/70 px-4 py-3.5 backdrop-blur-sm sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <form
            className="flex items-end gap-2 rounded-xl border border-line bg-raised p-2 shadow-[var(--shadow-soft)] transition-colors focus-within:border-accent/50"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <button
              type="button"
              className="icon-btn !h-9 !w-9 shrink-0 hover:!text-accent"
              onClick={() => setModalOpen(true)}
              aria-label="Add document to this chat"
              title="Add Document"
            >
              <FilePlus2 className="h-[18px] w-[18px]" />
            </button>
            <label htmlFor="chat-input" className="sr-only">
              Ask a question about your documents
            </label>
            <textarea
              id="chat-input"
              ref={textareaRef}
              rows={1}
              className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-relaxed text-ink outline-none placeholder:text-faint"
              placeholder={
                attachedDocs.length > 0
                  ? `Ask about ${attachedDocs.length} attached document${attachedDocs.length > 1 ? "s" : ""}…`
                  : "Ask a question… (attach documents for grounded answers)"
              }
              value={input}
              disabled={busy}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button
              type="submit"
              className="btn btn-accent !rounded-lg !px-3.5 !py-2.5 shrink-0"
              disabled={!input.trim() || busy}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
          <p className="mt-2 text-center font-mono text-[10px] text-faint">
            Enter to send · Shift+Enter for a new line · Answers cite document name + page
          </p>
        </div>
      </div>

      <AddDocumentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        userId={user.id}
        attachedIds={attachedDocIds}
        onAttached={handleAttached}
      />
    </div>
  );
}
