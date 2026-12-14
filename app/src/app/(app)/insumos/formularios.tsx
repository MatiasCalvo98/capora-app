"use client";

import { useState } from "react";
import { BotonAccion, FormAccion } from "@/components/ui/form-accion";
import { Campo, Campos, Selector } from "@/components/ui/campo";
import { numParaCampo } from "@/lib/numeros";
import type { Insumo, TipoInsumo, UnidadInsumo } from "@/lib/datos/tipos";
import { archivarInsumo, cargarPrecio, crearInsumo, editarInsumo } from "./acciones";

const UNIDAD_POR_TIPO: Record<TipoInsumo, UnidadInsumo> = { filamento: "g", insumo: "u", packaging: "u" };
const PRESENTACION_POR_TIPO: Record<TipoInsumo, string> = { filamento: "1000", insumo: "", packaging: "" };

function CamposInsumo({ insumo }: { insumo?: Insumo }) {
  const [tipo, setTipo] = useState<TipoInsumo>(insumo?.tipo ?? "filamento");
  const [unidad, setUnidad] = useState<UnidadInsumo>(insumo?.unidad ?? "g");
  const esFilamento = tipo === "filamento";

  return (
    <Campos>
      <Selector
        etiqueta="Tipo"
        name="tipo"
        value={tipo}
        onChange={(e) => {
          const t = e.target.value as TipoInsumo;
          setTipo(t);
          if (!insumo) setUnidad(UNIDAD_POR_TIPO[t]);
        }}
      >
        <option value="filamento">Filamento</option>
        <option value="insumo">Insumo (imanes, tornillos, pintura…)</option>
        <option value="packaging">Packaging</option>
      </Selector>
      <Campo etiqueta="Nombre" name="nombre" defaultValue={insumo?.nombre} placeholder={esFilamento ? "PLA negro mate" : "Imanes de neodimio 10 mm"} />
      {esFilamento ? (
        <>
          <Campo etiqueta="Material" name="material" defaultValue={insumo?.material ?? ""} placeholder="PLA, PETG, TPU…" />
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="campo-color" className="text-[13px] font-medium text-ink-muted">Color</label>
            <input id="campo-color" name="color_hex" type="color" defaultValue={insumo?.colorHex ?? "#1F1F24"} className="h-[46px] w-full cursor-pointer rounded-md border border-line-strong bg-surface-sunken p-1.5" />
          </div>
        </>
      ) : null}
      <Selector etiqueta="Se mide en" name="unidad" value={unidad} onChange={(e) => setUnidad(e.target.value as UnidadInsumo)}>
        <option value="g">Gramos (g)</option>
        <option value="u">Unidades (u)</option>
        <option value="ml">Mililitros (ml)</option>
      </Selector>
      <Campo
        key={tipo}
        etiqueta="Viene de a"
        name="presentacion"
        numerico
        sufijo={unidad}
        defaultValue={insumo ? numParaCampo(insumo.presentacion) : PRESENTACION_POR_TIPO[tipo]}
        ayuda={esFilamento ? "Gramos por bobina." : "Cuántas trae el paquete que comprás."}
      />
    </Campos>
  );
}

export function NuevoInsumo() {
  return (
    <FormAccion
      accion={crearInsumo}
      textoBoton="Guardar insumo"
      limpiar
      pie={
        <label className="flex items-center gap-2 text-[13px] text-ink-muted">
          <input type="checkbox" name="otro" value="1" className="size-4 accent-[var(--brand)]" />
          Cargar otro después
        </label>
      }
    >
      <CamposInsumo />
      <Campos>
        <Campo etiqueta="Precio que pagaste" name="precio" numerico prefijo="$" ayuda="Por la presentación completa (la bobina, la bolsa)." />
        <Campo etiqueta="Dónde lo compraste" name="fuente" placeholder="Opcional" />
      </Campos>
    </FormAccion>
  );
}

export function EditarInsumo({ insumo }: { insumo: Insumo }) {
  return (
    <FormAccion
      accion={editarInsumo.bind(null, insumo.id)}
      variante="secondary"
      pie={
        <BotonAccion accion={archivarInsumo.bind(null, insumo.id)} confirmar={`¿Archivar ${insumo.nombre}? Las recetas que lo usan mantienen su último precio.`}>
          Archivar
        </BotonAccion>
      }
    >
      <CamposInsumo insumo={insumo} />
    </FormAccion>
  );
}

export function NuevoPrecio({ insumo }: { insumo: Insumo }) {
  return (
    <FormAccion accion={cargarPrecio.bind(null, insumo.id)} textoBoton="Cargar precio" limpiar>
      <Campos>
        <Campo etiqueta={`Precio de hoy por ${numParaCampo(insumo.presentacion)} ${insumo.unidad}`} name="precio" numerico prefijo="$" />
        <Campo etiqueta="Dónde" name="fuente" placeholder="Opcional" />
      </Campos>
    </FormAccion>
  );
}
