import { FileText } from "lucide-react";

/**
 * One grounded citation: source document + page number.
 * Later backed by real LangChain retriever metadata.
 */
export default function SourceCitation({ source, index }) {
  return (
    <span
      className="chip !gap-2 max-w-full cursor-default !border-line !py-1.5 transition-colors hover:!border-accent/45"
      title={source.snippet || `${source.documentName} — page ${source.page}`}
    >
      <span className="font-mono text-[11px] font-medium text-accent">[{index + 1}]</span>
      <FileText className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden="true" />
      <span className="max-w-[11rem] truncate font-medium text-ink sm:max-w-[15rem]">
        {source.documentName}
      </span>
      <span className="rounded bg-inset px-1.5 py-px font-mono text-[10.5px] text-soft ring-1 ring-inset ring-line">
        p. {source.page}
      </span>
    </span>
  );
}
