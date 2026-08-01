import { formatBytes } from "../services/storageService";

export default function StorageProgress({ used, quota }) {
  const pct = Math.min(100, Math.round((used / quota) * 100));
  const tone =
    pct >= 90
      ? { bar: "bg-danger", text: "text-danger" }
      : pct >= 70
        ? { bar: "bg-warn", text: "text-warn" }
        : { bar: "bg-accent", text: "text-soft" };

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="kicker">Storage</span>
        <span className={`font-mono text-[11px] ${tone.text}`}>
          {formatBytes(used)} / {formatBytes(quota)}
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-raised ring-1 ring-inset ring-line"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Storage usage"
      >
        <div
          className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
          style={{ width: `${Math.max(pct, used > 0 ? 2 : 0)}%` }}
        />
      </div>
    </div>
  );
}
