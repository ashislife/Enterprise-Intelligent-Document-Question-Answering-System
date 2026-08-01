import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Database,
  FolderOpen,
  Hash,
  Info,
  RefreshCw,
  Trash2,
  Upload,
  Weight,
  X,
} from "lucide-react";
import * as documentService from "../services/documentService";
import { PROCESSING_STAGES } from "../services/documentService";
import * as authService from "../services/authService";
import { formatBytes, formatDate, formatTime } from "../services/storageService";
import FileUpload from "../components/FileUpload";
import DocumentCard from "../components/DocumentCard";
import StatusPill from "../components/StatusPill";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import EmptyState from "../components/EmptyState";
import { useToast } from "../components/ToastNotification";
import { getFileMeta } from "../utils/fileMeta";

function PipelineChecklist({ doc }) {
  const done = doc.status === "ready" ? PROCESSING_STAGES.length : doc.stageIndex || 0;
  return (
    <ol className="space-y-1.5">
      {PROCESSING_STAGES.map((stage, i) => {
        const isFailed = doc.status === "failed" && doc.failedStage === stage;
        const isDone = i < done;
        const isCurrent = doc.status === "processing" && i === done;
        return (
          <li key={stage} className="flex items-center gap-2.5 text-[13px]">
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] ${
                isFailed
                  ? "border-danger/50 bg-danger-soft text-danger"
                  : isDone
                    ? "border-ok/45 bg-ok-soft text-ok"
                    : isCurrent
                      ? "border-warn/50 bg-warn-soft text-warn"
                      : "border-line bg-raised text-faint"
              }`}
              aria-hidden="true"
            >
              {isFailed ? "✕" : isDone ? "✓" : i + 1}
            </span>
            <span className={isFailed ? "text-danger" : isDone ? "text-ink" : isCurrent ? "text-warn" : "text-faint"}>
              {stage}
              {isCurrent && <span className="ml-1.5 font-mono text-[10.5px]">running…</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function Documents() {
  const user = authService.getCurrentUser();
  const toast = useToast();
  const [, setTick] = useState(0);
  const [details, setDetails] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const uploadOpenRef = useRef(null);

  useEffect(() => documentService.subscribe(() => setTick((t) => t + 1)), []);

  const docs = documentService.listDocuments(user.id);
  const readyCount = docs.filter((d) => d.status === "ready").length;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentService.deleteDocument(user.id, deleteTarget.id);
      toast("success", `Deleted “${deleteTarget.name}” — detached from all chats`);
      if (details?.id === deleteTarget.id) setDetails(null);
      setDeleteTarget(null);
    } catch (error) {
      toast("error", error.message || "Unable to delete the document.");
    } finally {
      setDeleting(false);
    }
  };

  const handleRetry = async (doc) => {
    toast("info", `Re-running the pipeline for “${doc.name}”…`);
    try {
      await documentService.retryDocument(user.id, doc.id);
      toast("success", `“${doc.name}” is indexed and ready`);
    } catch (e) {
      toast("error", e.message);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* header */}
      <div className="anim-fade-up flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker">Library</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink">My Documents</h1>
          <p className="mt-1 text-sm text-soft">
            {docs.length === 0
              ? "Upload PDF, DOCX or TXT files — each one gets chunked, embedded and indexed."
              : `${docs.length} document${docs.length === 1 ? "" : "s"} · ${readyCount} indexed and attachable`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => uploadOpenRef.current?.open()}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload Document
        </button>
      </div>

      {/* upload zone */}
      <section className="anim-fade-up mt-6" aria-label="Upload documents" style={{ animationDelay: "0.05s" }}>
        <FileUpload
          userId={user.id}
          openRef={uploadOpenRef}
          onDocumentReady={(doc) => toast("success", `“${doc.name}” is processed and ready to attach`)}
        />
      </section>

      {/* library */}
      <section className="mt-8" aria-label="Uploaded documents">
        {docs.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No documents yet"
            description="Drag files into the upload area above, or browse from your device. Documents are private to your account and become attachable to chats once Ready."
            action={
              <button type="button" className="btn btn-accent" onClick={() => uploadOpenRef.current?.open()}>
                <Upload className="h-4 w-4" aria-hidden="true" /> Upload your first document
              </button>
            }
          />
        ) : (
          <>
            {/* desktop table */}
            <div className="panel anim-fade-up hidden overflow-hidden md:block" style={{ animationDelay: "0.08s" }}>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-inset/60">
                    {["Document", "Type", "Size", "Pages", "Uploaded", "Status", ""].map((h, i) => (
                      <th key={h || "actions"} className={`px-4 py-3 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-faint ${i >= 2 && i <= 4 ? "w-24" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {docs.map((doc) => {
                    const meta = getFileMeta(doc.type);
                    const Icon = meta.Icon;
                    return (
                      <tr key={doc.id} className="group border-b border-line transition-colors last:border-0 hover:bg-raised/50">
                        <td className="max-w-0 px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-raised ${meta.iconClass}`}>
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink" title={doc.name}>{doc.name}</p>
                              <p className="font-mono text-[10.5px] text-faint">id: {doc.id.slice(0, 14)}…</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] font-medium uppercase ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-soft">{formatBytes(doc.size)}</td>
                        <td className="px-4 py-3 font-mono text-xs text-soft">{doc.pages ?? "—"}</td>
                        <td className="px-4 py-3 font-mono text-xs text-soft">{formatDate(doc.uploadedAt)}</td>
                        <td className="px-4 py-3"><StatusPill doc={doc} /></td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-0.5">
                            {doc.status === "failed" && (
                              <button type="button" className="icon-btn hover:!bg-warn-soft hover:!text-warn" onClick={() => handleRetry(doc)} aria-label={`Retry processing ${doc.name}`} title="Retry">
                                <RefreshCw className="h-4 w-4" />
                              </button>
                            )}
                            <button type="button" className="icon-btn" onClick={() => setDetails(doc)} aria-label={`View details of ${doc.name}`} title="Details">
                              <Info className="h-4 w-4" />
                            </button>
                            <button type="button" className="icon-btn hover:!bg-danger-soft hover:!text-danger" onClick={() => setDeleteTarget(doc)} aria-label={`Delete ${doc.name}`} title="Delete">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* mobile cards */}
            <div className="grid gap-3 md:hidden">
              {docs.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  onDetails={setDetails}
                  onDelete={setDeleteTarget}
                  onRetry={handleRetry}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* details modal */}
      {details && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Document details">
          <button type="button" aria-label="Close dialog" className="anim-fade-in absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={() => setDetails(null)} />
          <div className="panel anim-scale-in relative max-h-[88vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {(() => {
                  const meta = getFileMeta(details.type);
                  const Icon = meta.Icon;
                  return (
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-raised ${meta.iconClass}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  );
                })()}
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-semibold text-ink" title={details.name}>
                    {details.name}
                  </h2>
                  <div className="mt-1"><StatusPill doc={details} /></div>
                </div>
              </div>
              <button type="button" className="icon-btn shrink-0" onClick={() => setDetails(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3">
              {[
                { Icon: Weight, label: "File size", value: formatBytes(details.size) },
                { Icon: Hash, label: "Pages", value: details.pages ?? "—" },
                { Icon: CalendarDays, label: "Uploaded", value: `${formatDate(details.uploadedAt)} · ${formatTime(details.uploadedAt)}` },
                { Icon: Database, label: "FAISS index", value: `faiss_${details.id.slice(4, 12)}` },
              ].map(({ Icon, label, value }) => (
                <div key={label} className="rounded-lg border border-line bg-raised/70 px-3.5 py-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-faint"><Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}</dt>
                  <dd className="mt-1 truncate font-mono text-[12.5px] text-ink" title={String(value)}>{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5">
              <p className="kicker mb-2.5">Processing pipeline</p>
              <div className="rounded-lg border border-line bg-inset/60 p-4">
                <PipelineChecklist doc={details} />
              </div>
              <p className="mt-3 font-mono text-[10.5px] leading-relaxed text-faint">
                ~{details.pages ? details.pages * 4 : "—"} chunks (est.) · embeddings: jina-embeddings · scope: user-private index
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              {details.status === "failed" && (
                <button type="button" className="btn btn-outline !border-warn/40 hover:!bg-warn-soft" onClick={() => { handleRetry(details); setDetails(null); }}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry processing
                </button>
              )}
              <button type="button" className="btn btn-outline !border-danger/40 !text-danger hover:!bg-danger-soft" onClick={() => { setDeleteTarget(details); setDetails(null); }}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title={`Delete “${deleteTarget?.name}”?`}
        message="The file, its text chunks and its FAISS index entries will be removed. It will also be detached from every chat that references it."
        confirmLabel="Delete document"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
