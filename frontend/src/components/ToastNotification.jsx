import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

const STYLES = {
  success: { icon: CheckCircle2, ring: "border-ok/35", text: "text-ok" },
  error: { icon: AlertCircle, ring: "border-danger/35", text: "text-danger" },
  info: { icon: Info, ring: "border-line-strong", text: "text-accent" },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type = "info", message) => {
      const id = ++counter.current;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => dismiss(id), 3800);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[80] flex w-[min(92vw,22rem)] flex-col gap-2">
        {toasts.map((toast) => {
          const s = STYLES[toast.type] || STYLES.info;
          const Icon = s.icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={`panel anim-toast-in pointer-events-auto flex items-start gap-2.5 border px-3.5 py-3 ${s.ring}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.text}`} aria-hidden="true" />
              <p className="flex-1 text-sm leading-snug text-ink">{toast.message}</p>
              <button
                type="button"
                className="icon-btn !h-6 !w-6 shrink-0"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
