"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { DatosProduccion } from "@/lib/datos/produccion";
import type { Placa, Tanda } from "@/lib/produccion";
import { destinos } from "@/lib/produccion";
import { Button } from "@/components/ui/button";
import { Campo, Campos, Selector } from "@/components/ui/campo";
import { ejecutar } from "./acciones";

type Props = { datos: DatosProduccion };
type Op = {
  accion: string;
  texto: string;
  titulo?: string;
  campos: Record<string, string>;
  children?: ReactNode;
  boton?: string;
  principal?: boolean;
};
export function Operacion({ accion, texto, titulo, campos, children, boton, principal }: Op) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(""),
    [codigo, setCodigo] = useState(""),
    [pendiente, setPendiente] = useState(false);
  const [abierto, abrir] = useState(false);
  const [avisoCopia, avisar] = useState("");
  async function guardar(form: FormData) {
    setPendiente(true);
    setError("");
    try {
      const r = await ejecutar(form);
      if (r.error) setError(r.error);
      else if (r.codigo) setCodigo(r.codigo);
      else ref.current?.close();
    } catch {
      setError("No se pudo guardar. Volvé a intentar.");
    } finally {
      setPendiente(false);
    }
  }
  return (
    <>
      <Button
        size="sm"
        variant={principal ? "primary" : "secondary"}
        onClick={() => {
          setError("");
          setCodigo("");
          avisar("");
          abrir(true);
          ref.current?.showModal();
        }}
      >
        {texto}
      </Button>
      <dialog
        ref={ref}
        aria-label={titulo || texto}
        onClose={() => abrir(false)}
        className="m-auto max-h-[86dvh] w-[min(92vw,510px)] overflow-y-auto rounded-[26px] border border-line bg-surface p-5 text-ink shadow-surface backdrop:bg-black/60 sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">{titulo || texto}</h2>
          <button
            aria-label="Cerrar"
            onClick={() => ref.current?.close()}
            className="rounded-full bg-surface-sunken p-2"
          >
            <X className="size-4" />
          </button>
        </div>
        {codigo ? (
          <div className="space-y-3 text-sm">
            <p>
              Pegá este código en la tarjeta de la misma impresora en Capora Connect. Vence en 10 minutos y se usa
              una sola vez.
            </p>
            <code className="block rounded-lg bg-surface-sunken p-3 break-all select-all">{codigo}</code>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(codigo);
                  avisar("Código copiado");
                } catch {
                  avisar("Seleccioná el código para copiarlo manualmente.");
                }
              }}
            >
              Copiar código
            </Button>
            <p role="status" className="text-ink-muted">
              {avisoCopia}
            </p>
            <a
              href="http://127.0.0.1:3260/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-brand-text"
            >
              Abrir Connect en esta PC →
            </a>
          </div>
        ) : (
          abierto && (
            <form
              className="grid gap-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                void guardar(new FormData(e.currentTarget));
              }}
            >
              <input type="hidden" name="accion" value={accion} />
              {Object.entries(campos).map(([k, v]) => (
                <input type="hidden" key={k} name={k} value={v} />
              ))}
              {children}
              {error && (
                <p role="alert" className="text-norinde-fg">
                  {error}
                </p>
              )}
              <Button variant="primary" disabled={pendiente}>
                {pendiente ? "Guardando…" : boton || "Guardar"}
              </Button>
            </form>
          )
        )}
      </dialog>
    </>
  );
}

function opciones(datos: DatosProduccion) {
  return datos.pedidos
    .filter((p) => ["por_imprimir", "imprimiendo"].includes(p.estado))
    .map((p) => (
      <option value={p.id} key={p.id}>
        #{p.numero} · {p.nombre}
      </option>
    ));
}

export function Programar({
  datos,
  pedido = "",
  maquina,
  placa,
  tanda,
}: Props & { pedido?: string; maquina?: string; placa?: Placa; tanda?: Tanda }) {
  if (!datos.pro && !tanda) return <Link href="/plan" className="text-sm font-semibold text-brand-text">Programar con Pro →</Link>;
  const origen = placa || tanda;
  const id = origen?.pedido_id || pedido;
  const p = datos.pedidos.find((p) => p.id === id);
  const cantidad = origen?.unidades || p?.unidades || 1;
  return (
    <Operacion
      texto={placa ? "Reimprimir" : tanda ? "Reprogramar" : "Programar"}
      principal={!origen}
      campos={tanda ? { tanda: tanda.id } : {}}
      accion={tanda ? "reprogramar" : "planificar"}
      titulo={tanda ? "Reprogramar tanda" : "Programar producción"}
      boton={tanda ? "Guardar cambios" : "Agregar a la cola"}
    >
      <Selector name="pedido" etiqueta="Pedido opcional" defaultValue={id}>
        <option value="">Trabajo independiente</option>
        {opciones(datos)}
      </Selector>
      <Campo
        name="nombre"
        etiqueta="Trabajo"
        required
        maxLength={120}
        defaultValue={origen?.nombre || p?.nombre || ""}
        placeholder="Ej. Soportes para macetas"
      />
      <Selector name="maquina" etiqueta="Impresora" defaultValue={maquina || origen?.impresora_id} required>
        {datos.maquinas.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nombre}
          </option>
        ))}
      </Selector>
      <Campos>
        <Campo
          name="unidades"
          etiqueta="Unidades totales"
          type="number"
          min={1}
          required
          defaultValue={cantidad}
        />
        {!tanda && (
          <Campo
            name="rendimiento"
            etiqueta="Unidades por placa"
            type="number"
            min={1}
            required
            defaultValue={cantidad}
          />
        )}
        <Campo
          name="estimados"
          etiqueta="Minutos por placa"
          type="number"
          min={1}
          required
          defaultValue={origen?.estimados || undefined}
        />
        <Selector name="prioridad" etiqueta="Prioridad" defaultValue={tanda?.prioridad ?? 2}>
          <option value="3">Alta</option>
          <option value="2">Normal</option>
          <option value="1">Baja</option>
        </Selector>
      </Campos>
      <Campo
        name="fecha"
        type="date"
        etiqueta="Entrega prevista"
        defaultValue={p?.entrega || tanda?.fecha || ""}
      />
      <p className="text-ink-muted">
        Cada placa ocupará un lugar en la cola. Iniciá la impresión desde tu laminador y vinculala cuando aparezca.
      </p>
    </Operacion>
  );
}

export function Editar({ datos, p }: Props & { p: Placa }) {
  const cola = datos.cola
    .filter((t) => t.impresora_id === p.impresora_id)
    .sort((a, b) => b.prioridad - a.prioridad || a.creada.localeCompare(b.creada));
  return (
    <Operacion
      accion="editar"
      texto={p.destino === "libre" ? "Clasificar" : "Editar"}
      titulo="Destino de la impresión"
      campos={{ placa: p.id }}
    >
      {!!cola.length && (
        <Selector etiqueta="Vincular una tanda de esta máquina" name="tanda">
          <option value="">Elegir el destino manualmente</option>
          {cola.map((t, i) => (
            <option key={t.id} value={t.id}>
              {i === 0 ? "Sugerida · " : ""}
              {t.nombre} · {t.unidades} u.{" "}
              {t.pedido_id ? "· #" + datos.pedidos.find((x) => x.id === t.pedido_id)?.numero : ""}
            </option>
          ))}
        </Selector>
      )}
      {!!cola.length && (
        <p className="text-xs text-ink-muted">
          Si elegís una tanda se usan su pedido, nombre, cantidad y duración.
        </p>
      )}
      <Destino datos={datos} p={p} />
      <Campo etiqueta="Nombre opcional" name="nombre" maxLength={120} defaultValue={p.nombre} />
      <Campos>
        <Campo etiqueta="Unidades" name="unidades" type="number" min={1} required defaultValue={p.unidades} />
        <Campo
          etiqueta="Minutos previstos"
          name="estimados"
          type="number"
          min={1}
          defaultValue={p.estimados ?? ""}
        />
      </Campos>
      <Selector name="insumo" etiqueta="Filamento opcional" defaultValue={p.insumo_id ?? ""}>
        <option value="">Sin asignar</option>
        {datos.materiales.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nombre} · {i.stock == null ? "sin stock controlado" : i.stock + " g"}
          </option>
        ))}
      </Selector>
      <Campo
        etiqueta="Gramos estimados o medidos"
        name="gramos"
        type="number"
        min={0.001}
        step="0.001"
        defaultValue={p.gramos ?? ""}
      />
      <p className="text-xs text-ink-muted">
        Guardar no descuenta material. Al vincular un pedido pendiente pasa a Imprimiendo. Si lo desvinculás,
        revisá su estado en Pedidos.
      </p>
    </Operacion>
  );
}
function Destino({ datos, p }: Props & { p: Placa }) {
  const [pedido, setPedido] = useState(!!p.pedido_id);
  return (
    <>
      <Selector
        name="destino"
        etiqueta="Destino"
        defaultValue={p.destino}
        onChange={(e) => setPedido(e.target.value === "pedido")}
      >
        {Object.entries(destinos).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </Selector>
      {pedido && (
        <Selector name="pedido" etiqueta="Pedido" defaultValue={p.pedido_id ?? ""}>
          <option value="">Elegí un pedido</option>
          {opciones(datos)}
        </Selector>
      )}
    </>
  );
}
