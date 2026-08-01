import { FilePlus2, X } from "lucide-react";
import { getFileMeta } from "../utils/fileMeta";

/**
 * The "Attached Documents" strip pinned at the top of every active chat.
 * Retrieval for the conversation is scoped to exactly these documents.
 */
export default function AttachedDocuments({ documents = [], onAdd, onDetach }) {
  return (
    <div className="border-b border-line bg-surface/70 px-4 py-3 backdrop-blur-sm sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="kicker mr-1">Attached Documents</span>

        {documents.length === 0 && (
          <span className="text-xs text-faint">
            None yet — answers are grounded only in attached files.
          </span>
        )}

        {documents.map((doc) => {
          const meta = getFileMeta(doc.type);
          const Icon = meta.Icon;
          return (
            <span
              key={doc.id}
              className="chip group !py-1.5 transition-colors hover:!border-line-strong"
              title={doc.status === "ready" ? `${doc.name} — indexed` : `${doc.name} — ${doc.status}`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.iconClass}`} aria-hidden="true" />
              <span className="max-w-[10rem] truncate font-medium text-ink sm:max-w-[14rem]">
                {doc.name}
              </span>
              {doc.status !== "ready" && (
                <span className="font-mono text-[10px] text-warn">{doc.status}</span>
              )}
              {onDetach && (
                <button
                  type="button"
                  className="-mr-0.5 ml-0.5 rounded p-0.5 text-faint transition-colors hover:bg-raised hover:text-danger"
                  onClick={() => onDetach(doc.id)}
                  aria-label={`Detach ${doc.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          );
        })}

        <button
          type="button"
          onClick={onAdd}
          className="chip !border-dashed !border-line-strong text-soft transition-all hover:!border-accent/60 hover:!bg-accent-soft hover:text-accent"
        >
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          Add Document
        </button>
      </div>
    </div>
  );
}
