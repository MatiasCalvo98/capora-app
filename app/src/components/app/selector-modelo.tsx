"use client";

import { Selector } from "@/components/ui/campo";
import { MODELOS_IMPRESORA, nombreModelo } from "@/lib/impresoras";

const MARCAS = [...new Set(MODELOS_IMPRESORA.map((m) => m.marca))];
export const OTRO_MODELO = "otro";

/** Selector de modelos conocidos con su consumo. Al elegir uno, avisa los watts para autocompletar. */
export function SelectorModelo({
  valor,
  onCambio,
  name = "modelo_preset",
  etiqueta = "Modelo",
}: {
  valor: string;
  onCambio: (nombre: string, watts: number | null) => void;
  name?: string;
  etiqueta?: string;
}) {
  return (
    <Selector
      etiqueta={etiqueta}
      name={name}
      value={valor}
      onChange={(e) => {
        const m = MODELOS_IMPRESORA.find((x) => nombreModelo(x) === e.target.value);
        onCambio(e.target.value, m ? m.watts : null);
      }}
      ayuda="Autocompleta el consumo. Si no está, elegí Otro."
    >
      {MARCAS.map((marca) => (
        <optgroup key={marca} label={marca}>
          {MODELOS_IMPRESORA.filter((m) => m.marca === marca).map((m) => (
            <option key={m.modelo} value={nombreModelo(m)}>
              {nombreModelo(m)} ({m.watts} W)
            </option>
          ))}
        </optgroup>
      ))}
      <option value={OTRO_MODELO}>Otro / personalizado</option>
    </Selector>
  );
}
