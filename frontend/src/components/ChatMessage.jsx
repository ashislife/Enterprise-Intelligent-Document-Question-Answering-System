import { useEffect, useState } from "react";
import { Bot, Check, Copy, UserRound } from "lucide-react";
import SourceCitation from "./SourceCitation";
import { useToast } from "./ToastNotification";
import { copyText } from "../utils/fileMeta";
import { formatMessageTime } from "../services/storageService";

export default function ChatMessage({ message, isStreaming = false }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const handleCopy = async () => {
    const ok = await copyText(message.content);
    if (ok) {
      setCopied(true);
      toast("success", "Answer copied to clipboard");
    } else {
      toast("error", "Could not copy the answer");
    }
  };

  if (isUser) {
    return (
      <div className="anim-fade-up flex justify-end gap-3">
        <div className="max-w-[86%] sm:max-w-[75%]">
          <div className="rounded-xl rounded-tr-sm border border-accent/25 bg-accent-soft px-4 py-3">
            <p className="whitespace-pre-wrap text-[0.925rem] leading-relaxed text-ink">
              {message.content}
            </p>
          </div>
          <p className="mt-1 text-right font-mono text-[10.5px] text-faint">
            {formatMessageTime(message.createdAt)}
          </p>
        </div>
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-soft">
          <UserRound className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>
    );
  }

  return (
    <div className="anim-fade-up flex gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft text-accent">
        <Bot className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="max-w-[88%] min-w-0 flex-1 sm:max-w-[80%]">
        <div className="relative rounded-xl rounded-tl-sm border border-line bg-surface px-4 py-3.5 shadow-[var(--shadow-soft)]">
          <button
            type="button"
            onClick={handleCopy}
            disabled={isStreaming}
            className="icon-btn absolute right-2.5 top-2.5 disabled:opacity-30"
            aria-label="Copy answer"
            title="Copy answer"
          >
            {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
          </button>

          <p className="pr-8 whitespace-pre-wrap text-[0.925rem] leading-relaxed text-ink">
            {message.content}
            {isStreaming && (
              <span
                className="ml-0.5 inline-block h-[1em] w-[7px] translate-y-[2px] rounded-[2px] bg-accent"
                style={{ animation: "caret-blink 0.9s steps(1) infinite" }}
                aria-hidden="true"
              />
            )}
          </p>

          {!isStreaming && message.sources && message.sources.length > 0 && (
            <div className="mt-3.5 border-t border-line pt-3">
              <p className="kicker mb-2">Sources</p>
              <div className="flex flex-wrap gap-1.5">
                {message.sources.map((source, i) => (
                  <SourceCitation key={source.id || i} source={source} index={i} />
                ))}
              </div>
            </div>
          )}
        </div>
        <p className="mt-1 font-mono text-[10.5px] text-faint">
          Corpus Assistant · {formatMessageTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
}

/** Animated "retrieving + generating" placeholder shown while the LLM works. */
export function ThinkingMessage({ stageLabel }) {
  return (
    <div className="anim-fade-in flex gap-3" aria-live="polite">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft text-accent">
        <Bot className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="rounded-xl rounded-tl-sm border border-line bg-surface px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex items-end gap-1" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-accent"
                style={{ animation: `pulse-dot 1.1s ease-in-out ${i * 0.18}s infinite` }}
              />
            ))}
          </span>
          <span className="font-mono text-xs text-soft">{stageLabel}…</span>
        </div>
      </div>
    </div>
  );
}
