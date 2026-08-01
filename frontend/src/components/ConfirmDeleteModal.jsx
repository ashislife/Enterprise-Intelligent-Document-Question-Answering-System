import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export default function ConfirmDeleteModal({
  open,
  title = "Delete this item?",
  message,
  confirmLabel = "Delete",
  onCancel,
  onConfirm,
  busy = false,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onCancel?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Close dialog"
        className="anim-fade-in absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={() => !busy && onCancel?.()}
      />
      <div className="panel anim-scale-in relative w-full max-w-md p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-soft">{message}</p>
          </div>
          <button type="button" className="icon-btn -mr-1 -mt-1" onClick={() => !busy && onCancel?.()} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy} autoFocus>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
