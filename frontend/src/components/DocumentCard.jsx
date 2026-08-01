import { CalendarDays, FileQuestion, Hash, Info, RefreshCw, Trash2, Weight } from "lucide-react";
import { getFileMeta } from "../utils/fileMeta";
import { formatBytes, formatDate } from "../services/storageService";
import StatusPill from "./StatusPill";

/** Mobile card view of a document record (desktop uses the table). */
export default function DocumentCard({ doc, onDetails, onDelete, onRetry }) {
  const meta = getFileMeta(doc.type);
  const Icon = meta.Icon;

  return (
    <div className="panel anim-fade-up p-4">
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-raised ${meta.iconClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink" title={doc.name}>
            {doc.name}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`rounded px-1.5 py-px font-mono text-[10px] font-medium uppercase tracking-wide ${meta.badgeClass}`}>
              {meta.label}
            </span>
            <StatusPill doc={doc} />
          </div>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
        <div>
          <dt className="flex items-center gap-1 text-faint"><Weight className="h-3 w-3" /> Size</dt>
          <dd className="mt-0.5 font-mono text-soft">{formatBytes(doc.size)}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-faint"><Hash className="h-3 w-3" /> Pages</dt>
          <dd className="mt-0.5 font-mono text-soft">{doc.pages ?? "—"}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-faint"><CalendarDays className="h-3 w-3" /> Added</dt>
          <dd className="mt-0.5 font-mono text-soft">{formatDate(doc.uploadedAt)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center gap-2">
        <button type="button" className="btn btn-outline !px-3 !py-1.5 !text-xs flex-1" onClick={() => onDetails(doc)}>
          <Info className="h-3.5 w-3.5" aria-hidden="true" /> Details
        </button>
        {doc.status === "failed" && (
          <button type="button" className="btn btn-outline !px-3 !py-1.5 !text-xs flex-1 !border-warn/40 hover:!bg-warn-soft" onClick={() => onRetry(doc)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        )}
        <button
          type="button"
          className="icon-btn !text-faint hover:!bg-danger-soft hover:!text-danger"
          onClick={() => onDelete(doc)}
          aria-label={`Delete ${doc.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function DocumentPlaceholderIcon() {
  return <FileQuestion className="h-5 w-5" />;
}
