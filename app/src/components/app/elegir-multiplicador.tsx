"use client";

import { useState } from "react";
import { MULTIPLICADORES } from "@/lib/costos";
import { formatMult } from "@/lib/format";
import { leerNumero, numParaCampo } from "@/lib/numeros";
import { cn } from "@/lib/utils";

const esReferencia = (v: number) => MULTIPLICADORES.some((m) => m.valor === v);

/**
 * Multiplicadores de referencia a la vista, cada uno con su caso de uso, y uno personalizado.
 * Con `name` manda el valor elegido en un formulario.
 */
export function ElegirMultiplicador({
  valor,
  onCambio,
  name,
  etiqueta = "Multiplicador",
  className,
}: {
  valor: number;
  onCambio?: (valor: number) => void;
  name?: string;
  etiqueta?: string;
  className?: string;
}) {
  const [elegido, setElegido] = useState(valor);
  const [personalizado, setPersonalizado] = useState(!esReferencia(valor));
  const [texto, setTexto] = useState(esReferencia(valor) ? "" : numParaCampo(valor));

  const elegir = (v: number, propio: boolean) => {
    setElegido(v);
    setPersonalizado(propio);
    onCambio?.(v);
  };

  const tarjeta = (activo: boolean) =>
    cn(
      "flex min-h-[72px] flex-col items-start justify-center gap-0.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors",
      activo ? "border-transparent bg-action text-on-action shadow-action" : "border-line-strong bg-surface-sunken text-ink hover:border-ink-subtle",
    );

  return (
    <fieldset className={cn("m-0 min-w-0 border-0 p-0", className)}>
      <legend className="mb-2 p-0 text-[13px] font-medium text-ink-muted">{etiqueta}</legend>
      {name ? <input type="hidden" name={name} value={numParaCampo(elegido)} /> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MULTIPLICADORES.map((m) => {
          const activo = !personalizado && elegido === m.valor;
          return (
            <button key={m.valor} type="button" aria-pressed={activo} onClick={() => elegir(m.valor, false)} className={tarjeta(activo)}>
              <span className="tabular text-lg leading-6 font-semibold">{formatMult(m.valor)}</span>
              <span className={cn("text-xs leading-4", activo ? "opacity-75" : "text-ink-muted")}>{m.uso}</span>
            </button>
          );
        })}
        <div className={cn(tarjeta(personalizado), "cursor-text")} onClick={(e) => e.currentTarget.querySelector("input")?.focus()}>
          <label htmlFor={`${name ?? "mult"}-propio`} className={cn("text-xs leading-4", personalizado ? "opacity-75" : "text-ink-muted")}>
            Personalizado
          </label>
          <div className="flex items-baseline gap-0.5">
            <span className="text-lg leading-6 font-semibold">×</span>
            <input
              id={`${name ?? "mult"}-propio`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="2,8"
              value={texto}
              onFocus={() => {
                const v = leerNumero(texto);
                if (v != null && v > 0) elegir(v, true);
              }}
              onChange={(e) => {
                setTexto(e.target.value);
                const v = leerNumero(e.target.value);
                if (v != null && v > 0) elegir(v, true);
              }}
              className="tabular w-full min-w-0 bg-transparent text-lg leading-6 font-semibold outline-none placeholder:font-normal placeholder:opacity-50"
            />
          </div>
        </div>
      </div>
      <p className="mt-2 mb-0 text-xs text-ink-subtle">Costo de impresión × multiplicador = tu precio. Los insumos se cobran aparte con 30% de recargo.</p>
    </fieldset>
  );
}
