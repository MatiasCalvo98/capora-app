"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "./button";
import type { Resultado } from "@/lib/acciones";
import { cn } from "@/lib/utils";

/**
 * Formulario conectado a una Server Action: muestra "Guardando…" y el resultado debajo del botón.
 * `limpiar` vacía los campos después de guardar bien (formularios de alta).
 */
export function FormAccion({
  accion,
  children,
  textoBoton = "Guardar",
  variante = "primary",
  limpiar = false,
  className,
  pie,
}: {
  accion: (previo: Resultado, datos: FormData) => Promise<Resultado>;
  children: React.ReactNode;
  textoBoton?: string;
  variante?: "primary" | "secondary";
  limpiar?: boolean;
  className?: string;
  pie?: React.ReactNode;
}) {
  const [resultado, enviar, enviando] = useActionState(accion, null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (limpiar && resultado?.ok) form.current?.reset();
  }, [resultado, limpiar]);

  return (
    <form ref={form} action={enviar} className={cn("flex flex-col gap-4", className)} noValidate>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variante} size="sm" disabled={enviando}>
          {enviando ? "Guardando…" : textoBoton}
        </Button>
        {pie}
        <p role="status" aria-live="polite" className={cn("m-0 text-[13px]", resultado?.ok ? "text-rinde-fg" : "text-norinde-fg")}>
          {resultado && !enviando ? resultado.mensaje : ""}
        </p>
      </div>
    </form>
  );
}

/** Botón que ejecuta una acción sin campos (borrar, archivar). Pide confirmación si se indica. */
export function BotonAccion({
  accion,
  children,
  confirmar,
  className,
}: {
  accion: (previo: Resultado, datos: FormData) => Promise<Resultado>;
  children: React.ReactNode;
  confirmar?: string;
  className?: string;
}) {
  const [resultado, enviar, enviando] = useActionState(accion, null);
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
      className="inline-flex flex-wrap items-center gap-2"
    >
      <button type="submit" disabled={enviando} className={cn("text-[13px] font-semibold text-ink-muted underline underline-offset-[3px] hover:text-ink disabled:opacity-50", className)}>
        {enviando ? "…" : children}
      </button>
      {resultado && !resultado.ok ? <span className="text-[13px] text-norinde-fg">{resultado.mensaje}</span> : null}
    </form>
  );
}
