import { PROCESSING_STAGES } from "../services/documentService";

export default function StatusPill({ doc }) {
  if (doc.status === "ready") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2 py-0.5 font-mono text-[10.5px] font-medium text-ok">
        <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
        Ready
      </span>
    );
  }
  if (doc.status === "failed") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2 py-0.5 font-mono text-[10.5px] font-medium text-danger"
        title={doc.failedStage ? `Failed at: ${doc.failedStage}` : undefined}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-danger" aria-hidden="true" />
        Failed
      </span>
    );
  }
  const stage = PROCESSING_STAGES[Math.min(doc.stageIndex || 0, PROCESSING_STAGES.length - 2)];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-2 py-0.5 font-mono text-[10.5px] font-medium text-warn">
      <span
        className="h-1.5 w-1.5 rounded-full bg-warn"
        style={{ animation: "pulse-dot 1.2s ease-in-out infinite" }}
        aria-hidden="true"
      />
      {stage}…
    </span>
  );
}
