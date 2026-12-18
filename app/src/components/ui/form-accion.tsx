"use client";

import Link from "next/link";
import { Fragment, useActionState, useState } from "react";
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
  // Reiniciar juntos el modelo seleccionado y su consumo controlado después de un alta.
  const [version,reiniciar] = useState(0);
  const [resultado, enviar, enviando] = useActionState(async (previo:Resultado,datos:FormData)=>{
    const res=await accion(previo,datos);
    if(limpiar&&res?.ok) reiniciar(x=>x+1);
    return res;
  }, null);

  return (
    <form action={enviar} className={cn("flex flex-col gap-4", className)} noValidate>
      <Fragment key={version}>{children}</Fragment>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variante} size="sm" disabled={enviando}>
          {enviando ? "Guardando…" : textoBoton}
        </Button>
        {pie}
        <p role="status" aria-live="polite" className={cn("m-0 text-[13px]", resultado?.ok ? "text-rinde-fg" : "text-norinde-fg")}>
          {resultado && !enviando ? resultado.mensaje : ""}
          {!enviando && resultado?.mensaje.includes("Mi plan") && <Link className="ml-2 font-semibold text-brand-text" href="/plan">Ver opciones →</Link>}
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
