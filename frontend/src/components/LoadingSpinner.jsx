import { Loader2 } from "lucide-react";

const SIZES = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-8 w-8" };

export default function LoadingSpinner({ label, size = "md", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 text-soft ${className}`}
      role="status"
      aria-live="polite"
    >
      <Loader2 className={`${SIZES[size]} animate-spin text-accent`} aria-hidden="true" />
      {label ? <span className="text-sm">{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}
