import { useEffect, useState } from "react";
import { Check, LibraryBig, Upload, X } from "lucide-react";
import * as documentService from "../services/documentService";
import FileUpload from "./FileUpload";
import { useToast } from "./ToastNotification";
import { getFileMeta } from "../utils/fileMeta";
import { formatBytes } from "../services/storageService";

/**
 * Attach documents to the current conversation.
 *  - Library tab: pick from the user's indexed (Ready) documents.
 *  - Upload tab: upload + process new files; each one is attached the
 *    moment it becomes Ready — without creating a new chat.
 */
export default function AddDocumentModal({ open, onClose, userId, attachedIds = [], onAttached }) {
  const toast = useToast();
  const [tab, setTab] = useState("library");
  const [selected, setSelected] = useState([]);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (open) {
      setTab("library");
      setSelected([]);
    }
  }, [open]);

  useEffect(() => documentService.subscribe(() => setTick((t) => t + 1)), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const docs = documentService.listDocuments(userId);
  const readyDocs = docs.filter((d) => d.status === "ready");
  const pendingCount = docs.length - readyDocs.length;

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const attachSelected = () => {
    if (selected.length === 0) return;
    onAttached?.(selected);
    toast(
      "success",
      `Attached ${selected.length} document${selected.length > 1 ? "s" : ""} to this conversation`
    );
    setSelected([]);
    onClose?.();
  };

  const handleUploaded = (doc) => {
    onAttached?.([doc.id]);
    toast("success", `${doc.name} is indexed and attached to this chat`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Add documents to chat"
    >
      <button
        type="button"
        aria-label="Close dialog"
        className="anim-fade-in absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="panel anim-scale-in relative flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">Add Document</h2>
            <p className="mt-0.5 text-xs text-soft">
              Retrieval for this chat searches only its attached documents.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-line px-5 pt-3" role="tablist" aria-label="Add document source">
          {[
            { id: "library", label: "My Library", Icon: LibraryBig },
            { id: "upload", label: "Upload New", Icon: Upload },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${
                tab === id
                  ? "border-accent text-accent"
                  : "border-transparent text-soft hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {tab === "library" ? (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {readyDocs.length === 0 ? (
                <div className="flex flex-col items-center py-10 text-center">
                  <LibraryBig className="h-8 w-8 text-faint" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-ink">No indexed documents yet</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-soft">
                    Upload a PDF, DOCX or TXT file first — it becomes attachable the moment
                    processing reaches <span className="font-mono text-[11px] text-ok">Ready</span>.
                  </p>
                  <button type="button" className="btn btn-outline mt-4 !text-xs" onClick={() => setTab("upload")}>
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Upload a document
                  </button>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {readyDocs.map((doc) => {
                    const meta = getFileMeta(doc.type);
                    const Icon = meta.Icon;
                    const already = attachedIds.includes(doc.id);
                    const checked = selected.includes(doc.id);
                    return (
                      <li key={doc.id}>
                        <button
                          type="button"
                          disabled={already}
                          onClick={() => toggle(doc.id)}
                          aria-pressed={checked}
                          className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
                            already
                              ? "cursor-default border-line bg-inset opacity-60"
                              : checked
                                ? "border-accent/55 bg-accent-soft"
                                : "border-line bg-raised hover:border-line-strong"
                          }`}
                        >
                          <span
                            className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors ${
                              checked || already
                                ? "border-accent bg-accent text-accent-ink"
                                : "border-line-strong bg-inset"
                            }`}
                            aria-hidden="true"
                          >
                            {(checked || already) && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                          <Icon className={`h-4 w-4 shrink-0 ${meta.iconClass}`} aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-ink">
                              {doc.name}
                            </span>
                            <span className="block font-mono text-[10.5px] text-faint">
                              {meta.label} · {doc.pages} pages · {formatBytes(doc.size)}
                            </span>
                          </span>
                          {already && (
                            <span className="shrink-0 rounded bg-raised px-1.5 py-0.5 font-mono text-[10px] text-soft ring-1 ring-inset ring-line">
                              Attached
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {pendingCount > 0 && (
                <p className="mt-3 font-mono text-[10.5px] text-faint">
                  {pendingCount} document{pendingCount > 1 ? "s" : ""} still processing — attachable once Ready.
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5">
              <span className="text-xs text-soft">
                {selected.length > 0
                  ? `${selected.length} selected`
                  : "Select documents to attach"}
              </span>
              <button
                type="button"
                className="btn btn-accent !py-2"
                onClick={attachSelected}
                disabled={selected.length === 0}
              >
                Attach {selected.length > 0 ? `(${selected.length})` : ""}
              </button>
            </div>
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <FileUpload userId={userId} compact onDocumentReady={handleUploaded} />
            <p className="mt-3 text-center font-mono text-[10.5px] text-faint">
              New files are attached to this chat automatically when processing completes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
