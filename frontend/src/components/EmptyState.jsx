export default function EmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div
      className={`anim-fade-in flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface/40 px-6 py-12 text-center ${className}`}
    >
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-raised text-accent">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-soft">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
