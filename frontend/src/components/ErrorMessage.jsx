import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ErrorMessage({ title = "Something went wrong", message, onRetry, compact = false }) {
  return (
    <div
      role="alert"
      className={`anim-fade-in flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft px-4 ${
        compact ? "py-2.5" : "py-3.5"
      }`}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="text-sm font-semibold text-danger">{title}</p>}
        {message && <p className="mt-0.5 text-sm leading-relaxed text-soft">{message}</p>}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-outline !py-1.5 !px-3 !text-xs shrink-0">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}
