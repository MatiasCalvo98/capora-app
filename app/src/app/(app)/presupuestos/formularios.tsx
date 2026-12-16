"use client";

import { esDirecto } from "@/lib/costos";
import { useActionState, useState, useTransition } from "react";
import { Check, Copy, MessageCircle, X } from "lucide-react";
import { BotonAccion, FormAccion } from "@/components/ui/form-accion";
import { Campo, Campos, Selector } from "@/components/ui/campo";
import type { CanalVenta, Cliente, EstadoPresupuesto, Presupuesto } from "@/lib/datos/tipos";
import { ESTADO_PRESUPUESTO_TEXTO } from "@/lib/datos/tipos";
import { leerNumero, numParaCampo, pctParaCampo } from "@/lib/numeros";
import { precioItem, type ItemDesdeCalculadora } from "@/lib/item-calculadora";
import { formatARS } from "@/lib/format";
import { coincideCliente } from "@/lib/pedidos";
import { cn } from "@/lib/utils";
import {
  agregarItemMedida,
  agregarProducto,
  borrarPresupuesto,
  cambiarEstado,
  crearPresupuesto,
  editarItem,
  editarPresupuesto,
  quitarItem,
} from "./acciones";

const caja =
  "w-full min-w-0 rounded-md border border-line-strong bg-surface-sunken px-3.5 py-2.5 text-[15px] text-ink outline-none transition-colors focus-visible:border-focus";

function ElegirCliente({ clientes, inicial }: { clientes: Cliente[]; inicial?: Cliente | null }) {
  const [elegido, elegir] = useState(inicial ?? null);
  const [nombre, escribir] = useState("");
  const [contacto, cambiarContacto] = useState("");
  const opciones = clientes.filter(c => coincideCliente(c, nombre)).slice(0, 6);
  if (elegido) return (
    <div className="col-span-full flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-sunken p-4 text-sm">
      <input type="hidden" name="cliente_id" value={elegido.id} />
      <div className="min-w-0 break-words"><b>{elegido.nombre}</b><div className="text-ink-muted">{elegido.contacto ?? "Sin contacto"}</div></div>
      <button type="button" className="font-semibold underline" onClick={() => { elegir(null); escribir(""); cambiarContacto(""); }}>Cambiar cliente</button>
    </div>
  );
  return (
    <div className="col-span-full grid gap-3 sm:grid-cols-2">
      <Campo etiqueta="Cliente" name="cliente" value={nombre} maxLength={160} onChange={e => escribir(e.target.value)}
        placeholder="Buscá o escribí un nombre nuevo" autoComplete="off" />
      <Campo etiqueta="Contacto del cliente" name="contacto" value={contacto} maxLength={200} onChange={e => cambiarContacto(e.target.value)}
        placeholder="WhatsApp, Instagram o email" />
      {!!opciones.length && <div className="col-span-full flex flex-wrap gap-2">
        {opciones.map(c => <button type="button" key={c.id} onClick={() => elegir(c)}
          className="max-w-full rounded-md border border-line-strong px-3 py-2 text-left text-xs break-words hover:bg-surface-sunken">
          <b>{c.nombre}</b> · {c.contacto || c.origen || c.id.slice(-6)}
        </button>)}
      </div>}
      <p className="col-span-full text-xs text-ink-muted">{nombre.trim()
        ? "Elegí una coincidencia para usar su ficha. Si seguís con el nombre escrito, se creará un cliente nuevo."
        : "Buscá por nombre o contacto. También podés presupuestar sin cliente."}</p>
    </div>
  );
}

function CamposDatos({ inicial, presupuesto, seleccion, clientes, canales, validoPorDefecto }: {
  inicial?: Cliente;
  presupuesto?: Presupuesto;
  seleccion?: { id: string; cambiar: (id: string) => void };
  clientes: Cliente[];
  canales: CanalVenta[];
  validoPorDefecto: string;
}) {
  return (
    <Campos>
      <ElegirCliente key={presupuesto?.cliente?.id ?? "nuevo"} clientes={clientes} inicial={presupuesto?.cliente ?? inicial} />
      <Selector etiqueta="Canal" name="canal_id" {...(seleccion ? { value: seleccion.id, onChange: (e) => seleccion.cambiar(e.target.value) } : { defaultValue: presupuesto?.canalId ?? "" })} ayuda="Define los precios y las comisiones.">
        <option value="">Venta directa</option>
        {presupuesto?.canalHistorico && !canales.some((c) => c.id === presupuesto.canalId && !esDirecto(c)) &&
          <option value={presupuesto.canalId ?? ""}>{presupuesto.canalHistorico.nombre} · original</option>}
        {canales
          .filter((c) => !esDirecto(c))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
      </Selector>
      <Campo etiqueta="Válido hasta" name="valido_hasta" type="date" defaultValue={presupuesto ? (presupuesto.validoHasta ?? "") : validoPorDefecto} />
      <Campo etiqueta="Descuento" name="descuento" numerico sufijo="%" defaultValue={presupuesto ? pctParaCampo(presupuesto.descuentoPct) : "0"} />
      <Campo etiqueta="Seña" name="sena" numerico sufijo="%" defaultValue={presupuesto ? pctParaCampo(presupuesto.senaPct) : "50"} ayuda="Lo que pedís para empezar." />
      <div className="col-span-full flex min-w-0 flex-col gap-1.5">
        <label htmlFor="campo-notas" className="text-[13px] font-medium text-ink-muted">
          Notas para el cliente
        </label>
        <textarea
          id="campo-notas"
          name="notas"
          rows={3}
          defaultValue={presupuesto?.notas ?? ""}
          placeholder="Colores, plazos de entrega, forma de pago…"
          className={cn(caja, "resize-y leading-5")}
        />
      </div>
    </Campos>
  );
}


export function NuevoPresupuesto({
  inicial,
  clientes,
  canales,
  validoPorDefecto,
  item,
}: {
  clientes: Cliente[];
  canales: CanalVenta[];
  validoPorDefecto: string;
  item: ItemDesdeCalculadora | null;
  inicial?: Cliente;
}) {
  const [canal, setCanal] = useState(item?.canal ?? "");
  const precio = item && precioItem({ ...item, canal }, canales);
  return (
    <FormAccion accion={crearPresupuesto} textoBoton="Crear y agregar productos">
      {item && (
        <div className="rounded-lg bg-surface-sunken px-4 py-3 text-sm" role="status">
          <p className="break-words font-semibold">{item.descripcion}</p>
          <p className="tabular">{precio == null ? "Revisá las comisiones del canal." : `${item.cantidad} × ${formatARS(precio)} · ${formatARS(item.cantidad * precio)} antes del descuento`}</p>
          <input type="hidden" name="item_materiales" value={item.materiales.map(m => m.insumo+"="+m.cantidad).join(";")} />
          {item.reserva != null && <input type="hidden" name="item_reserva" value={item.reserva} />}
          <input type="hidden" name="item_precio" value={precio ?? ""} />
          {(["descripcion", "cantidad", "mult", "impresion", "insumos"] as const).map((k) =>
            <input key={k} type="hidden" name={`item_${k}`} value={item[k]} />)}
        </div>
      )}
      <CamposDatos inicial={inicial} clientes={clientes} canales={canales} validoPorDefecto={validoPorDefecto} seleccion={{ id: canal, cambiar: setCanal }} />
    </FormAccion>
  );
}

export function EditarPresupuesto({ presupuesto, clientes, canales }: { presupuesto: Presupuesto; clientes: Cliente[]; canales: CanalVenta[] }) {
  return (
    <FormAccion accion={editarPresupuesto.bind(null, presupuesto.id)}>
      <CamposDatos presupuesto={presupuesto} clientes={clientes} canales={canales} validoPorDefecto="" />
    </FormAccion>
  );
}

export function AgregarProducto({ presupuestoId, productos }: { presupuestoId: string; productos: { id: string; nombre: string }[] }) {
  return (
    <FormAccion accion={agregarProducto.bind(null, presupuestoId)} textoBoton="Agregar" variante="secondary" limpiar>
      <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
        <Selector etiqueta="Producto del catálogo" name="producto_id" defaultValue="">
          <option value="">Elegí…</option>
          {productos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </Selector>
        <Campo etiqueta="Cantidad" name="cantidad" numerico defaultValue="1" />
      </div>
    </FormAccion>
  );
}

export function AgregarItemMedida({ presupuestoId }: { presupuestoId: string }) {
  return (
    <FormAccion accion={agregarItemMedida.bind(null, presupuestoId)} textoBoton="Agregar" variante="secondary" limpiar>
      <Campos>
        <Campo etiqueta="Qué es" name="descripcion" placeholder="Diseño a medida, envío…" className="col-span-full sm:col-span-2" />
        <Campo etiqueta="Cantidad" name="cantidad" numerico defaultValue="1" />
        <Campo etiqueta="Precio por unidad" name="precio" numerico prefijo="$" />
        <Campo etiqueta="Tu costo por unidad" name="costo" numerico prefijo="$" ayuda="Opcional: para ver cuánto te deja." />
      </Campos>
    </FormAccion>
  );
}

/** Número editable dentro de la tabla: se guarda al salir del campo. */
export function NumeroItem({
  itemId,
  campo,
  valor,
  prefijo,
  etiqueta,
  className,
  vista = "tabla",
}: {
  itemId: string;
  campo: "cantidad" | "precio";
  /** La misma fila se dibuja en tabla (computadora) y en tarjeta (celular): ids distintos. */
  vista?: "tabla" | "tarjeta";
  valor: number;
  prefijo?: string;
  etiqueta: string;
  className?: string;
}) {
  const [resultado, enviar, enviando] = useActionState(editarItem.bind(null, itemId), null);
  const id = `${campo}-${vista}-${itemId}`;
  return (
    <form action={enviar} className="inline-flex items-center justify-end gap-1">
      <label className="sr-only" htmlFor={id}>
        {etiqueta}
      </label>
      {prefijo ? <span className="text-xs text-ink-subtle">{prefijo}</span> : null}
      <input
        id={id}
        name={campo}
        inputMode="decimal"
        defaultValue={numParaCampo(valor)}
        onBlur={(e) => {
          if (leerNumero(e.currentTarget.value) !== valor) e.currentTarget.form?.requestSubmit();
        }}
        className={cn(
          "tabular rounded-sm border border-transparent bg-transparent px-1.5 py-1 text-right text-sm hover:border-line-strong focus-visible:border-focus",
          resultado && !resultado.ok && "border-norinde-fg",
          className,
        )}
      />
      {enviando ? <span className="text-xs text-ink-subtle">…</span> : null}
    </form>
  );
}

export function QuitarItem({ itemId, nombre }: { itemId: string; nombre: string }) {
  const [, enviar, enviando] = useActionState(quitarItem.bind(null, itemId), null);
  return (
    <form action={enviar}>
      <button
        type="submit"
        disabled={enviando}
        aria-label={`Quitar ${nombre}`}
        className="flex size-8 items-center justify-center rounded-full text-ink-subtle hover:bg-glass hover:text-ink"
      >
        <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </form>
  );
}

const SIGUIENTES: Record<EstadoPresupuesto, EstadoPresupuesto[]> = {
  borrador: ["enviado"],
  enviado: ["rechazado"],
  aceptado: ["enviado"],
  rechazado: ["enviado"],
  vencido: ["enviado"],
};

const TEXTO_BOTON: Record<EstadoPresupuesto, string> = {
  borrador: "Volver a borrador",
  enviado: "Marcar como enviado",
  aceptado: "Lo aceptó",
  rechazado: "No lo aceptó",
  vencido: "Marcar como vencido",
};

export function CambiarEstado({ id, estado }: { id: string; estado: EstadoPresupuesto }) {
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {SIGUIENTES[estado].map((e) => (
        <button
          key={e}
          type="button"
          disabled={pendiente}
          onClick={() =>
            empezar(async () => {
              const r = await cambiarEstado(id, e);
              setError(r && !r.ok ? r.mensaje : null);
            })
          }
          className="rounded-full border border-line-strong px-3.5 py-1.5 text-[13px] font-semibold hover:border-ink-subtle disabled:opacity-50"
        >
          {TEXTO_BOTON[e]}
        </button>
      ))}
      {error ? <span className="text-[13px] text-norinde-fg">{error}</span> : null}
      <span className="sr-only" aria-live="polite">
        {pendiente ? "Guardando" : `Estado: ${ESTADO_PRESUPUESTO_TEXTO[estado]}`}
      </span>
    </div>
  );
}

export function CompartirWhatsapp({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3.5 py-1.5 text-[13px] font-semibold hover:border-ink-subtle"
      >
        {copiado ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
        {copiado ? "Copiado" : "Copiar texto"}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3.5 py-1.5 text-[13px] font-semibold hover:border-ink-subtle"
      >
        <MessageCircle className="size-3.5" aria-hidden />
        Abrir WhatsApp
      </a>
    </div>
  );
}

export function BorrarPresupuesto({ id, numero }: { id: string; numero: number }) {
  return (
    <BotonAccion accion={borrarPresupuesto.bind(null, id)} confirmar={`¿Borrar el presupuesto N.º ${numero}? No se puede deshacer.`}>
      Borrar presupuesto
    </BotonAccion>
  );
}
