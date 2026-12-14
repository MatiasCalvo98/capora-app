import { ChevronDown } from "lucide-react";

/** Fila de lista que se despliega para editar. */
export function FilaEditable({ resumen, children }: { resumen: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line first:border-t-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">{resumen}</div>
        <span className="flex items-center gap-1 text-[13px] font-semibold text-ink-muted group-open:text-ink">
          Editar
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" strokeWidth={1.75} aria-hidden="true" />
        </span>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}
