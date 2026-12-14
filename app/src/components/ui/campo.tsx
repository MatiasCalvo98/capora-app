import { cn } from "@/lib/utils";

const caja =
  "w-full min-w-0 rounded-md border border-line-strong bg-surface-sunken px-3.5 py-2.5 text-[15px] text-ink outline-none transition-colors focus-visible:border-focus";

type BaseCampo = { etiqueta: string; ayuda?: React.ReactNode; className?: string };

/** Campo de texto con etiqueta, prefijo/sufijo opcionales ($, %, g) y ayuda. Números: usar `numerico`. */
export function Campo({
  etiqueta,
  ayuda,
  prefijo,
  sufijo,
  numerico,
  className,
  id,
  name,
  ...props
}: BaseCampo & { prefijo?: string; sufijo?: string; numerico?: boolean } & React.ComponentProps<"input">) {
  const ident = id ?? `campo-${name}`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={ident} className="text-[13px] font-medium text-ink-muted">
        {etiqueta}
      </label>
      <div className="relative flex items-center">
        {prefijo ? <span className="pointer-events-none absolute left-3.5 text-[15px] text-ink-subtle">{prefijo}</span> : null}
        <input
          id={ident}
          name={name}
          inputMode={numerico ? "decimal" : props.inputMode}
          autoComplete={numerico ? "off" : props.autoComplete}
          className={cn(caja, numerico && "tabular", prefijo && "pl-8", sufijo && "pr-12")}
          aria-describedby={ayuda ? `${ident}-ayuda` : undefined}
          {...props}
        />
        {sufijo ? <span className="pointer-events-none absolute right-3.5 text-[13px] text-ink-subtle">{sufijo}</span> : null}
      </div>
      {ayuda ? (
        <p id={`${ident}-ayuda`} className="m-0 text-xs leading-[17px] text-ink-subtle">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

export function Selector({
  etiqueta,
  ayuda,
  className,
  id,
  name,
  children,
  ...props
}: BaseCampo & React.ComponentProps<"select">) {
  const ident = id ?? `campo-${name}`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={ident} className="text-[13px] font-medium text-ink-muted">
        {etiqueta}
      </label>
      <select id={ident} name={name} className={cn(caja, "appearance-none bg-[length:16px] pr-9")} {...props}>
        {children}
      </select>
      {ayuda ? <p className="m-0 text-xs leading-[17px] text-ink-subtle">{ayuda}</p> : null}
    </div>
  );
}

/** Grilla de campos que se acomoda sola. */
export function Campos({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-4 gap-y-4", className)}>{children}</div>;
}
