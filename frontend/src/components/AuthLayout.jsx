import { Database, FileStack, ScanText, Cpu } from "lucide-react";

const PIPELINE = [
  { Icon: ScanText, label: "Ingest", note: "PDF · DOCX · TXT", delay: "0s" },
  { Icon: Database, label: "Embed & index", note: "Jina → FAISS", delay: "0.35s" },
  { Icon: Cpu, label: "Retrieve & answer", note: "LangChain → Groq", delay: "0.7s" },
];

/**
 * Shared split-screen shell for Login / Register.
 * Left: product story + live pipeline motif. Right: the form.
 */
export default function AuthLayout({ kicker, title, subtitle, children, footer }) {
  return (
    <div className="min-h-full lg:grid lg:grid-cols-[1.08fr_1fr]">
      {/* ------------------------------ brand panel ----------------------------- */}
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface/45 lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-[0_6px_18px_rgba(229,168,59,0.28)]">
            <FileStack className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-lg font-bold leading-tight text-ink">Corpus</span>
            <span className="block font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase">
              Document Intelligence
            </span>
          </span>
        </div>

        <div className="max-w-lg">
          <h1 className="font-display text-[2.1rem] font-bold leading-[1.12] tracking-tight text-ink xl:text-[2.5rem]">
            Ask your documents.
            <br />
            <span className="text-accent">Trust the answer.</span>
          </h1>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-soft">
            A secure multi-user workspace where every answer is grounded in the PDFs, DOCX and
            TXT files you upload — with the source document and exact page number cited every time.
          </p>

          {/* live pipeline motif */}
          <div className="panel mt-8 overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="kicker">Retrieval pipeline</span>
              <span className="font-mono text-[10px] text-faint">per-user FAISS index</span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-line">
              {PIPELINE.map(({ Icon, label, note, delay }) => (
                <div key={label} className="relative px-4 py-4">
                  <span
                    className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-accent"
                    style={{ animation: `pulse-dot 1.8s ease-in-out ${delay} infinite` }}
                    aria-hidden="true"
                  />
                  <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                  <p className="mt-2.5 text-[13px] font-semibold text-ink">{label}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-faint">{note}</p>
                </div>
              ))}
            </div>

            {/* document → chunks → answer */}
            <div className="flex items-center gap-4 border-t border-line px-4 py-4">
              <div className="relative h-24 w-[74px] shrink-0 overflow-hidden rounded-md border border-line bg-raised p-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className="mb-1.5 block h-1 rounded-sm bg-line-strong"
                    style={{ width: `${88 - i * 13}%` }}
                  />
                ))}
                <span
                  className="absolute left-0 h-[2px] w-full bg-accent/80 shadow-[0_0_10px_rgba(229,168,59,0.7)]"
                  style={{ animation: "scan-line 3.6s ease-in-out infinite" }}
                  aria-hidden="true"
                />
              </div>
              <div className="grid shrink-0 grid-cols-3 gap-1" aria-hidden="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-4 w-7 rounded-[3px] border border-line bg-raised"
                    style={{ animation: `chunk-glow 3.6s ease-in-out ${0.4 + i * 0.12}s infinite` }}
                  />
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-medium text-ink">
                  “Annual leave is 24 days, accrued monthly…”
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="chip !px-1.5 !py-0.5 font-mono text-[9.5px]">HR_Policy.pdf · p.4</span>
                  <span className="chip !px-1.5 !py-0.5 font-mono text-[9.5px]">Handbook.docx · p.12</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {["FastAPI", "SQLite", "JWT", "LangChain", "FAISS", "Groq LLM", "Jina Embeddings"].map((t) => (
            <span key={t} className="chip !border-line !bg-transparent font-mono text-[10px] !text-faint">
              {t}
            </span>
          ))}
        </div>
      </aside>

      {/* ------------------------------- form column ---------------------------- */}
      <main className="flex min-h-full flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink">
            <FileStack className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-lg font-bold leading-tight text-ink">Corpus</span>
            <span className="block font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase">
              Document Intelligence
            </span>
          </span>
        </div>

        <div className="anim-fade-up w-full max-w-md">
          <p className="kicker">{kicker}</p>
          <h2 className="mt-2 font-display text-[1.7rem] font-bold tracking-tight text-ink">{title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-soft">{subtitle}</p>
          <div className="panel mt-6 p-6 sm:p-7">{children}</div>
          {footer && <div className="mt-5 text-center text-sm text-soft">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
