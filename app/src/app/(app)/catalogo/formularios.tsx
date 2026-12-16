"use client";

import { useActionState, useState } from "react";
import { X } from "lucide-react";
import { BotonAccion, FormAccion } from "@/components/ui/form-accion";
import { Campo, Campos, Selector } from "@/components/ui/campo";
import { MarginChip } from "@/components/ui/margin-chip";
import { analizarCanal } from "@/lib/calculo-producto";
import type { CostoUnidad } from "@/lib/costos";
import type { CanalVenta, Impresora, Insumo, Producto, Taller } from "@/lib/datos/tipos";
import { formatARS } from "@/lib/format";
import { leerNumero, numParaCampo, pctParaCampo } from "@/lib/numeros";
import { cn } from "@/lib/utils";
import { agregarLinea, archivarProducto, cambiarCantidad, crearProducto, editarProducto, guardarPrecio, quitarLinea } from "./acciones";

function CamposProducto({ producto, impresoras, reservaTaller }: { producto?: Producto; impresoras: Impresora[]; reservaTaller: number }) {
  const minutos = producto?.minutosImpresion ?? 0;
  return (
    <Campos>
      <Campo etiqueta="Nombre" name="nombre" defaultValue={producto?.nombre} placeholder="Soporte para auriculares" className="col-span-full sm:col-span-2" />
      <Selector etiqueta="Impresora" name="impresora_id" defaultValue={producto?.impresoraId ?? impresoras[0]?.id ?? ""}>
        <option value="">Sin impresora</option>
        {impresoras.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nombre}
          </option>
        ))}
      </Selector>
      <Campo etiqueta="Unidades por placa" name="unidades_por_placa" numerico defaultValue={String(producto?.unidadesPorPlaca ?? 1)} ayuda="Cuántas salen en una impresión." />
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink-muted">Tiempo de impresión por placa</span>
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="Horas" name="horas" numerico sufijo="h" defaultValue={producto ? String(Math.floor(minutos / 60)) : ""} className="[&>label]:sr-only" />
          <Campo etiqueta="Minutos" name="minutos" numerico sufijo="min" defaultValue={producto ? String(minutos % 60) : ""} className="[&>label]:sr-only" />
        </div>
        <p className="m-0 text-xs leading-[17px] text-ink-subtle">Lo dice el laminador.</p>
      </div>
      <Campo etiqueta="Tu trabajo por placa" name="minutos_trabajo" numerico sufijo="min" defaultValue={producto ? String(producto.minutosTrabajo) : ""} ayuda="Sacar soportes, lijar, armar, empacar." />
      <Campo
        etiqueta="Reserva por fallas"
        name="reserva_fallas"
        numerico
        sufijo="%"
        defaultValue={producto?.reservaFallas != null ? pctParaCampo(producto.reservaFallas) : ""}
        placeholder={pctParaCampo(reservaTaller)}
        ayuda="Vacío: usa la del taller."
      />
      <Campo etiqueta="Extras por placa" name="extra" numerico prefijo="$" defaultValue={numParaCampo(producto?.extraPlaca)} placeholder="0" ayuda="Importe fijo de insumos o embalaje, sin reserva por fallas." />
      <Campo etiqueta="Luz por kWh" name="kwh" numerico prefijo="$" defaultValue={numParaCampo(producto?.precioKwh)} placeholder="Usar la del taller" ayuda="Dejalo vacío para seguir la tarifa del taller." />
      <Campo etiqueta="Descripción" name="descripcion" defaultValue={producto?.descripcion ?? ""} placeholder="Opcional" className="col-span-full" />
    </Campos>
  );
}

export function NuevoProducto({ impresoras, reservaTaller }: { impresoras: Impresora[]; reservaTaller: number }) {
  return (
    <FormAccion accion={crearProducto} textoBoton="Crear y armar la receta">
      <CamposProducto impresoras={impresoras} reservaTaller={reservaTaller} />
    </FormAccion>
  );
}

export function EditarProducto({ producto, impresoras, reservaTaller }: { producto: Producto; impresoras: Impresora[]; reservaTaller: number }) {
  return (
    <div className="grid gap-4">
      <FormAccion accion={editarProducto.bind(null, producto.id)} variante="secondary">
        <CamposProducto producto={producto} impresoras={impresoras} reservaTaller={reservaTaller} />
      </FormAccion>
      <BotonAccion accion={archivarProducto.bind(null, producto.id)} confirmar={`¿Archivar ${producto.nombre}? Deja de aparecer en el catálogo.`}>
        Archivar producto
      </BotonAccion>
    </div>
  );
}

export function AgregarLinea({ productoId, insumos }: { productoId: string; insumos: Insumo[] }) {
  const [insumoId, setInsumoId] = useState("");
  const elegido = insumos.find((i) => i.id === insumoId);
  return (
    <FormAccion accion={agregarLinea.bind(null, productoId)} textoBoton="Agregar a la receta" variante="secondary" limpiar>
      <div className="grid grid-cols-[minmax(0,1fr)_140px] gap-3">
        <Selector etiqueta="Insumo" name="insumo_id" value={insumoId} onChange={(e) => setInsumoId(e.target.value)}>
          <option value="">Elegí…</option>
          {(["filamento", "insumo", "packaging"] as const).map((tipo) => (
            <optgroup key={tipo} label={{ filamento: "Filamentos", insumo: "Insumos", packaging: "Packaging" }[tipo]}>
              {insumos
                .filter((i) => i.tipo === tipo)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nombre}
                  </option>
                ))}
            </optgroup>
          ))}
        </Selector>
        <Campo etiqueta="Por placa" name="cantidad" numerico sufijo={elegido?.unidad ?? ""} />
      </div>
    </FormAccion>
  );
}

/** Cantidad editable en línea dentro de la tabla de receta. */
export function CantidadLinea({ lineaId, cantidad, unidad }: { lineaId: string; cantidad: number; unidad: string }) {
  const [resultado, enviar, enviando] = useActionState(cambiarCantidad.bind(null, lineaId), null);
  return (
    <form action={enviar} className="inline-flex items-center gap-1.5">
      <label className="sr-only" htmlFor={`cant-${lineaId}`}>Cantidad</label>
      <input
        id={`cant-${lineaId}`}
        name="cantidad"
        inputMode="decimal"
        defaultValue={numParaCampo(cantidad)}
        onBlur={(e) => {
          if (leerNumero(e.currentTarget.value) !== cantidad) e.currentTarget.form?.requestSubmit();
        }}
        className={cn("tabular w-16 rounded-sm border border-transparent bg-transparent px-1.5 py-1 text-right text-sm hover:border-line-strong focus-visible:border-focus", resultado && !resultado.ok && "border-norinde-fg")}
      />
      <span className="w-5 text-xs text-ink-muted">{unidad}</span>
      {enviando ? <span className="text-xs text-ink-subtle">…</span> : null}
    </form>
  );
}

export function QuitarLinea({ lineaId, nombre }: { lineaId: string; nombre: string }) {
  const [, enviar, enviando] = useActionState(quitarLinea.bind(null, lineaId), null);
  return (
    <form action={enviar}>
      <button type="submit" disabled={enviando} aria-label={`Quitar ${nombre}`} className="flex size-8 items-center justify-center rounded-full text-ink-subtle hover:bg-glass hover:text-ink">
        <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </form>
  );
}

/** Precio de un canal con el margen calculado mientras escribís. */
export function PrecioCanal({
  productoId,
  canal,
  precio,
  costoUnidad,
  producto,
  taller,
}: {
  productoId: string;
  canal: CanalVenta;
  precio: number | null;
  costoUnidad: CostoUnidad;
  producto: Pick<Producto, "unidadesPorPlaca" | "minutosImpresion">;
  taller: Pick<Taller, "multObjetivo" | "multMinimo">;
}) {
  const [valor, setValor] = useState(precio ? numParaCampo(precio) : "");
  const [resultado, enviar, enviando] = useActionState(guardarPrecio.bind(null, productoId, canal.id), null);
  const actual = analizarCanal(canal, leerNumero(valor), costoUnidad, producto, taller);
  const cambiado = (leerNumero(valor) ?? null) !== (precio ?? null);

  return (
    <form action={enviar} className="flex flex-col gap-2.5 border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{canal.nombre}</span>
        {actual.estado ? <MarginChip estado={actual.estado} multiplicador={actual.multiplicador} /> : <span className="text-xs text-ink-subtle">Sin precio</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex min-w-0 flex-[1_1_140px] items-center">
          <span className="pointer-events-none absolute left-3.5 text-[15px] text-ink-subtle">$</span>
          <label className="sr-only" htmlFor={`precio-${canal.id}`}>Precio en {canal.nombre}</label>
          <input
            id={`precio-${canal.id}`}
            name="precio"
            inputMode="decimal"
            autoComplete="off"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="0"
            className="tabular w-full rounded-md border border-line-strong bg-surface-sunken py-2.5 pr-3 pl-8 text-[15px] outline-none focus-visible:border-focus"
          />
        </div>
        <button
          type="submit"
          disabled={enviando || !cambiado}
          className="rounded-full bg-action px-4 py-2.5 text-[13px] font-semibold text-on-action disabled:opacity-40"
        >
          {enviando ? "…" : "Guardar"}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="tabular">
          {actual.ganancia != null ? (
            <>
              Te quedan <b className={cn("font-semibold", actual.ganancia < 0 ? "text-norinde-fg" : "text-ink")}>{formatARS(actual.ganancia)}</b> por unidad
              {actual.porHora != null && producto.minutosImpresion > 0 ? ` · ${formatARS(actual.porHora)}/h` : ""}
            </>
          ) : (
            "Poné un precio para ver el margen."
          )}
        </span>
        {actual.sugerido != null ? (
          <button type="button" onClick={() => setValor(numParaCampo(actual.sugerido))} className="tabular font-semibold text-brand-text underline underline-offset-[3px]">
            Sugerido {formatARS(actual.sugerido)}
          </button>
        ) : (
          <span>Las comisiones de este canal se llevan todo el precio.</span>
        )}
      </div>
      {resultado && !enviando ? <p role="status" className={cn("m-0 text-xs", resultado.ok ? "text-rinde-fg" : "text-norinde-fg")}>{resultado.mensaje}</p> : null}
    </form>
  );
}
