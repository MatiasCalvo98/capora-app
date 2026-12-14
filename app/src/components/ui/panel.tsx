import { cn } from "@/lib/utils";

/** Bloque sólido con título: la unidad de contenido de cada pantalla. */
export function Panel({
  titulo,
  descripcion,
  acciones,
  children,
  className,
  id,
}: {
  titulo?: string;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("solid min-w-0 rounded-[24px] px-5 py-5 sm:px-6 sm:py-[22px]", className)}>
      {titulo || acciones || descripcion ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {titulo ? <h2 className="m-0 text-[17px] leading-6 font-semibold tracking-[-0.01em]">{titulo}</h2> : null}
            {descripcion ? <p className="mt-0.5 mb-0 max-w-[620px] text-[13px] leading-5 text-ink-muted">{descripcion}</p> : null}
          </div>
          {acciones ? <div className="flex flex-wrap items-center gap-2">{acciones}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Mensaje para cuando una lista todavía está vacía. */
export function Vacio({ titulo, children, accion }: { titulo: string; children?: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-line-strong px-5 py-6">
      <p className="m-0 text-sm font-semibold">{titulo}</p>
      {children ? <p className="m-0 max-w-[520px] text-[13px] leading-5 text-ink-muted">{children}</p> : null}
      {accion ? <div className="mt-1">{accion}</div> : null}
    </div>
  );
}
