import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, UploadCloud, X } from "lucide-react";
import * as documentService from "../services/documentService";
import { PROCESSING_STAGES, validateFile } from "../services/documentService";
import { formatBytes, uid } from "../services/storageService";
import { getFileMeta } from "../utils/fileMeta";

/**
 * Drag-and-drop + browse uploader with a live processing queue.
 * Each file runs through the staged pipeline (Uploading → … → Ready);
 * failed files can be retried, invalid files can be removed.
 *
 * onDocumentReady(doc) fires when a file becomes indexed — the chat
 * page uses it to attach the new document to the open conversation.
 */
export default function FileUpload({ userId, compact = false, onDocumentReady, openRef }) {
  const [items, setItems] = useState([]);
  const [dragging, setDragging] = useState(false);
  const queueRef = useRef([]);
  const busyRef = useRef(false);
  const inputRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    if (openRef) openRef.current = { open: () => inputRef.current?.click() };
    return () => {
      if (openRef) openRef.current = null;
    };
  }, [openRef]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sync = () => {
    if (mountedRef.current) setItems([...queueRef.current]);
  };

  const patch = (key, p) => {
    const item = queueRef.current.find((i) => i.key === key);
    if (item) Object.assign(item, p);
    sync();
  };

  const processItem = async (item) => {
    patch(item.key, { status: "processing", pct: 2, stageIndex: 0, error: null });
    try {
      const onProgress = (stageIndex, pct) => patch(item.key, { stageIndex, pct });
      const doc = item.docId
        ? await documentService.retryDocument(userId, item.docId, onProgress)
        : await documentService.processDocument(userId, item.file, onProgress, item.attempts);
      if (!mountedRef.current) return;
      patch(item.key, { status: "ready", pct: 100, docId: doc.id, doc });
      onDocumentReady?.(doc);
    } catch (e) {
      if (!mountedRef.current) return;
      patch(item.key, { status: "failed", error: e.message, docId: e.docId || item.docId });
    }
  };

  const drain = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    for (;;) {
      const next = queueRef.current.find((i) => i.status === "queued");
      if (!next) break;
      await processItem(next); // eslint-disable-line no-await-in-loop
    }
    busyRef.current = false;
  };

  const addFiles = (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const mapped = files.map((file) => {
      const error = validateFile(file);
      return {
        key: uid("up"),
        name: file.name,
        size: file.size,
        file,
        status: error ? "invalid" : "queued",
        error,
        pct: 0,
        stageIndex: 0,
        attempts: 1,
        docId: null,
      };
    });
    queueRef.current = [...queueRef.current, ...mapped];
    sync();
    drain();
  };

  const retry = (item) => {
    patch(item.key, {
      status: "queued",
      error: null,
      pct: 0,
      stageIndex: 0,
      attempts: (item.attempts || 1) + 1,
    });
    drain();
  };

  const removeItem = (key) => {
    queueRef.current = queueRef.current.filter((i) => i.key !== key);
    sync();
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload documents: drag and drop or browse files"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition-all duration-150 ${
          compact ? "px-4 py-6" : "px-6 py-10"
        } ${
          dragging
            ? "border-accent/70 bg-accent-soft scale-[1.005]"
            : "border-line-strong bg-surface/60 hover:border-accent/45 hover:bg-surface"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          multiple
          accept=".pdf,.docx,.txt"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className={`flex items-center justify-center rounded-xl border border-line bg-raised text-accent ${compact ? "h-10 w-10" : "h-12 w-12"}`}>
          <UploadCloud className={compact ? "h-5 w-5" : "h-6 w-6"} aria-hidden="true" />
        </div>
        <p className={`mt-3 font-display font-semibold text-ink ${compact ? "text-sm" : "text-base"}`}>
          {dragging ? "Drop files to start processing" : "Drag & drop documents here"}
        </p>
        <p className="mt-1 text-xs text-soft">
          or{" "}
          <span className="font-medium text-accent underline decoration-accent/40 underline-offset-2">
            browse files
          </span>{" "}
          from your device
        </p>
        <p className="mt-2.5 font-mono text-[10.5px] tracking-wide text-faint">
          PDF · DOCX · TXT&nbsp;&nbsp;|&nbsp;&nbsp;max 25 MB each&nbsp;&nbsp;|&nbsp;&nbsp;multi-file supported
        </p>
      </div>

      {items.length > 0 && (
        <ul className={`mt-3 space-y-2 ${compact ? "max-h-56 overflow-y-auto pr-0.5" : ""}`}>
          {items.map((item) => {
            const meta = getFileMeta(item.name.split(".").pop()?.toLowerCase());
            const Icon = meta.Icon;
            return (
              <li
                key={item.key}
                className="anim-fade-in flex items-center gap-3 rounded-lg border border-line bg-raised px-3 py-2.5"
              >
                <Icon className={`h-4 w-4 shrink-0 ${meta.iconClass}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[13px] font-medium text-ink" title={item.name}>
                      {item.name}
                    </p>
                    <span className="shrink-0 font-mono text-[10.5px] text-faint">
                      {formatBytes(item.size)}
                    </span>
                  </div>

                  {item.status === "processing" && (
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-inset ring-1 ring-inset ring-line">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-200"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                      <span className="w-32 shrink-0 truncate text-right font-mono text-[10.5px] text-soft">
                        {PROCESSING_STAGES[Math.min(item.stageIndex, PROCESSING_STAGES.length - 2)]} · {item.pct}%
                      </span>
                    </div>
                  )}

                  {item.status === "failed" && (
                    <p className="mt-0.5 truncate text-[11.5px] text-danger" title={item.error}>
                      {item.error}
                    </p>
                  )}
                  {item.status === "invalid" && (
                    <p className="mt-0.5 truncate text-[11.5px] text-danger" title={item.error}>
                      {item.error}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {item.status === "ready" && (
                    <span className="flex items-center gap-1 font-mono text-[10.5px] text-ok">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Ready
                    </span>
                  )}
                  {item.status === "failed" && (
                    <button
                      type="button"
                      className="btn btn-outline !px-2.5 !py-1 !text-[11px] !border-warn/40 hover:!bg-warn-soft"
                      onClick={() => retry(item)}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" /> Retry
                    </button>
                  )}
                  {item.status === "invalid" && (
                    <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
                  )}
                  {item.status === "queued" && (
                    <span className="font-mono text-[10.5px] text-faint">Queued</span>
                  )}
                  {item.status !== "processing" && (
                    <button
                      type="button"
                      className="icon-btn !h-7 !w-7"
                      onClick={() => removeItem(item.key)}
                      aria-label={`Remove ${item.name} from queue`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
