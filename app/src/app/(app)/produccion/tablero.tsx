"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import {
  Activity,
  Archive,
  CalendarDays,
  CircleCheck,
  Clock3,
  Layers3,
  ListOrdered,
  Printer,
  Radio,
  TriangleAlert,
  Unplug,
} from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { Panel, Vacio } from "@/components/ui/panel";
import { Campo, Selector } from "@/components/ui/campo";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDuracion, formatImporte, formatFecha } from "@/lib/format";
import { activas, avance, destinos, estimarCosto, planificar, vigente, type Placa } from "@/lib/produccion";
import type { DatosProduccion } from "@/lib/datos/produccion";
import { Operacion, Programar, Editar } from "./operaciones";

const vistas = [
  ["vivo", "En vivo", Radio],
  ["cola", "Cola", ListOrdered],
  ["calendario", "Calendario", CalendarDays],
  ["historial", "Historial", Archive],
  ["connect", "Connect", Unplug],
] as const;
const hora = (ms: number) =>
  new Date(ms).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Argentina/Buenos_Aires",
  });
const dia = (ms: number) =>
  new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
const tiempo = (s: number) => formatDuracion(Math.round(s / 60));
type Props = { datos: DatosProduccion };
const fila = "flex flex-wrap items-center gap-2";
const nota = "text-[13px] text-ink-muted";
const link = "text-[13px] font-semibold text-brand-text";
const maquina = (d: DatosProduccion, id: string) => d.maquinas.find((m) => m.id === id)?.nombre ?? "Archivada";
function Pedido({ datos, id }: Props & { id: string | null }) {
  if (!id) return null;
  const p = datos.pedidos.find((x) => x.id === id);
  return (
    <Link href={"/pedidos/" + id} className={link}>
      Pedido #{p?.numero} →
    </Link>
  );
}

function Barra({ valor }: { valor: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Avance"
      aria-valuenow={valor}
      className="my-3 h-2 overflow-hidden rounded-full bg-surface-sunken"
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-brand/60 to-brand transition-all"
        style={{ width: valor + "%" }}
      />
    </div>
  );
}

function Maquinas({ datos }: Props) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {datos.maquinas.map((m) => {
        const e = datos.equipos.find((e) => e.impresora_id === m.id);
        const viva = e?.vinculado && vigente(e.recibido, datos.ahora);
        const p = datos.placas.find((p) => p.id === e?.trabajo && !p.fin);
        const estado = !e?.vinculado ? "Sin vincular" : !viva ? "Sin señal" : e.estado;
        const alerta = viva && e?.alerta;
        return (
          <section
            key={m.id}
            className="glass relative flex min-w-0 flex-col overflow-hidden rounded-[26px] p-5 sm:p-6"
          >
            <div className="pointer-events-none absolute -top-20 right-0 size-52 rounded-full bg-brand/10 blur-3xl" />
            <div className={fila + " justify-between"}>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-brand-text">
                <Printer className="size-4" />
                {m.modelo || "Impresora"}
              </span>
              <span
                className={
                  "rounded-full px-3 py-1 text-xs font-semibold " +
                  (alerta
                    ? "bg-justo-bg text-justo-fg"
                    : viva
                      ? "bg-rinde-bg text-rinde-fg"
                      : "bg-surface-sunken text-ink-muted")
                }
              >
                {estado}
              </span>
            </div>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight break-words">{m.nombre}</h2>
            {p && viva ? (
              <div className="my-4">
                <div className={fila + " justify-between"}>
                  <p className="text-sm break-words">{p.nombre || destinos[p.destino]}</p>
                  <Pedido datos={datos} id={p.pedido_id} />
                </div>
                <div className={fila + " mt-3 justify-between"}>
                  <b className="tabular text-3xl tracking-tight">
                    {p.porcentaje == null ? "Iniciando" : p.porcentaje + " %"}
                  </b>
                  {p.minutos != null && (
                    <span className={nota}>
                      {p.minutos === 0 ? "Terminando…" : "Quedan " + formatDuracion(p.minutos)}
                    </span>
                  )}
                </div>
                {p.porcentaje != null && <Barra valor={p.porcentaje} />}
                <div className={fila + " justify-between " + nota}>
                  <span>
                    {p.capas
                      ? p.capa == null
                        ? p.capas + " capas"
                        : "Capa " + p.capa + " de " + p.capas
                      : "Esperando capas"}
                  </span>
                  {p.minutos != null && p.minutos > 0 && p.estado === "Imprimiendo" && (
                    <span>Fin estimado · {hora(Date.parse(p.recibido) + p.minutos * 60000)}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="my-5 flex items-center gap-3 rounded-2xl bg-surface-sunken/70 p-4 text-sm">
                {viva ? (
                  <CircleCheck className="size-6 shrink-0 text-brand-text" />
                ) : (
                  <Unplug className="size-6 shrink-0 text-ink-muted" />
                )}
                {viva
                  ? e.estado === "Finalizada"
                    ? "Placa terminada · Revisá las piezas"
                    : e.estado === "Disponible"
                      ? "Lista para la próxima impresión"
                      : "Sin impresión en curso"
                  : e?.vinculado
                    ? "Esperando datos de Connect"
                    : "Vinculá esta máquina desde Connect."}
              </div>
            )}
            {alerta && <p className="mb-4 text-sm break-words text-justo-fg">{alerta}</p>}
            <div className={fila + " mt-auto justify-between"}>
              <span className={nota}>
                {e?.recibido ? "Última lectura · " + hora(Date.parse(e.recibido)) : "Sin lecturas"}
              </span>
              {p ? <Editar p={p} datos={datos} /> : <Programar datos={datos} maquina={m.id} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Historial({ datos, pedido }: Props & { pedido: string }) {
  const [destino, filtrar] = useState("todos");
  const [mes, elegir] = useState("");
  const lista = datos.placas.filter(
    (p) => (!pedido || p.pedido_id === pedido) && (!mes || dia(Date.parse(p.inicio)).startsWith(mes)),
  );
  const placas = lista.filter((p) => destino === "todos" || p.destino === destino);
  const grupos = Object.entries(destinos)
    .map(([k, v]) => ({ nombre: v, filas: lista.filter((p) => p.destino === k) }))
    .filter((g) => g.filas.length);
  return (
    <>
      <Panel
        titulo="Uso del taller"
        descripcion="Incluye impresiones independientes y fallas. Los costos estimados se mantienen separados de la ganancia comercial."
        acciones={
          <input
            aria-label="Mes"
            type="month"
            className="rounded-lg bg-surface-sunken p-2 text-sm"
            value={mes}
            onChange={(e) => elegir(e.target.value)}
          />
        }
      >
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          {datos.maquinas.map((m) => {
            const trabajos = lista.filter((p) => p.impresora_id === m.id);
            const fallas = trabajos.filter((p) => p.estado === "Falló la impresión").length;
            const exitos = trabajos.filter((p) => p.estado === "Finalizada").length;
            const segundos = trabajos.reduce((s, p) => s + p.segundos, 0);
            const energia = trabajos.reduce((s, p) => s + (p.segundos * p.watts) / 3600000, 0);
            const gramos = trabajos.reduce((s, p) => s + (p.gramos || 0), 0);
            return (
              <div key={m.id} className="rounded-2xl bg-surface-sunken p-4">
                <div className={fila + " justify-between font-semibold"}>
                  <span>{m.nombre}</span>
                  <span className="tabular text-brand-text">{tiempo(segundos)}</span>
                </div>
                <p className={nota + " mt-1"}>
                  {exitos} finalizadas · {fallas} fallidas ·{" "}
                  {energia.toLocaleString("es-AR", { maximumFractionDigits: 3 })} kWh est.
                </p>
                {gramos > 0 && <p className={nota}>{gramos.toLocaleString("es-AR")} g registrados</p>}
              </div>
            );
          })}
        </div>
        {grupos.map((g) => (
          <div key={g.nombre} className={fila + " justify-between border-b border-line py-3 text-sm"}>
            <b>
              {g.nombre} · {g.filas.length}
            </b>
            <span className="tabular">
              {tiempo(g.filas.reduce((a, p) => a + p.segundos, 0))} ·{" "}
              {formatImporte(g.filas.reduce((a, p) => a + estimarCosto(p).total, 0))}
            </span>
          </div>
        ))}
        <p className={nota + " mt-3"}>
          Tiempo observado sin pausas. Luz y desgaste según las tarifas al iniciar. Solo se suma el filamento que
          tenga gramos y precio.
        </p>
      </Panel>
      <Panel
        titulo="Impresiones"
        acciones={
          <select
            aria-label="Filtrar por destino"
            value={destino}
            onChange={(e) => filtrar(e.target.value)}
            className="max-w-full rounded-lg bg-surface-sunken p-2 text-sm"
          >
            <option value="todos">Todos los destinos</option>
            {Object.entries(destinos).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        }
      >
        {!placas.length && <p className={nota}>Sin impresiones para este filtro.</p>}
        {placas.map((p) => (
          <Ficha key={p.id} p={p} datos={datos} />
        ))}
      </Panel>
    </>
  );
}

function Ficha({ datos, p }: Props & { p: Placa }) {
  const c = estimarCosto(p);
  const fin = !!p.fin;
  const error = ["Falló la impresión", "Interrumpida"].includes(p.estado);
  const historial = datos.eventos.filter((e) => e.impresion_id === p.id);
  return (
    <article className="grid gap-3 border-t border-line py-5 first:border-0">
      <div className={fila + " justify-between"}>
        <div className="min-w-0">
          <h3 className="font-semibold break-words">
            {p.nombre || maquina(datos, p.impresora_id)} · {p.unidades} u.
          </h3>
          <p className={nota}>
            {formatFecha(dia(Date.parse(p.inicio)))} · {hora(Date.parse(p.inicio))} ·{" "}
            {maquina(datos, p.impresora_id)}
          </p>
        </div>
        <span className={error ? "text-sm text-justo-fg" : "text-sm text-brand-text"}>
          {p.estado} · {destinos[p.destino]}
        </span>
      </div>
      <div className={fila}>
        <Pedido datos={datos} id={p.pedido_id} />
        <span className={nota}>
          {tiempo(p.segundos)} registrados{p.estimados ? " · " + formatDuracion(p.estimados) + " previstos" : ""} ·{" "}
          {formatImporte(c.total)} estimados
        </span>
      </div>
      <details className={nota}>
        <summary className="cursor-pointer font-semibold">Costos y actividad</summary>
        <p className="my-2">
          Luz {formatImporte(c.energia)} · Desgaste {formatImporte(c.maquina)} ·{" "}
          {p.material == null ? "Material sin valorar" : p.gramos + " g · " + formatImporte(c.material)}
        </p>
        {p.estimados && p.estado === "Finalizada" && (
          <p className="mb-2">
            Diferencia de máquina frente a lo previsto ·{" "}
            {formatImporte(
              c.maquina + c.energia - estimarCosto({ ...p, material: 0, segundos: p.estimados * 60 }).total,
            )}
          </p>
        )}
        {historial.map((e) => (
          <p key={e.momento}>
            {hora(Date.parse(e.momento))} · {e.estado} {e.porcentaje != null ? e.porcentaje + " %" : ""} {e.alerta}
          </p>
        ))}
        {p.motivo && <p>Motivo · {p.motivo}</p>}
      </details>
      <div className={fila}>
        {!p.confirmado ? <Editar p={p} datos={datos} /> : <span className={nota}>Registro confirmado</span>}
        {p.confirmado && !p.pedido_id && (
          <Operacion texto="Cambiar destino" accion="destino" campos={{ placa: p.id }}>
            <Selector etiqueta="Destino" name="destino" defaultValue={p.destino}>
              {Object.entries(destinos)
                .filter(([k]) => k !== "pedido")
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </Selector>
            <p>El consumo ya se confirmó. Podés corregir la categoría sin volver a descontar material.</p>
          </Operacion>
        )}
        {fin && <Programar datos={datos} placa={p} />}
        {fin && !p.confirmado && !p.pedido_id && p.insumo_id && (
          <Operacion
            accion="consumo"
            campos={{ placa: p.id }}
            texto="Confirmar consumo"
            boton="Descontar del stock"
          >
            Se descontarán {p.gramos} g de {datos.materiales.find((i) => i.id === p.insumo_id)?.nombre}. Al
            confirmar se bloquea la edición para evitar descontar dos veces. Si corresponde a un pedido, vinculalo
            antes.
          </Operacion>
        )}
        {fin && !p.confirmado && !p.motivo && (
          <Operacion accion="falla" campos={{ placa: p.id }} texto="Registrar falla" boton="Confirmar falla">
            <Campo name="motivo" etiqueta="Motivo" maxLength={300} required />
            <p>
              {p.pedido_id
                ? "Se registrarán en el pedido " +
                  tiempo(p.segundos) +
                  " y " +
                  (p.gramos || 0) +
                  " g de merma. Revisá el material antes de confirmar. La reserva se mantiene."
                : "El consumo independiente se confirma aparte. Si corresponde a un pedido, vinculalo primero."}{" "}
              Para volver a la cola usá Reimprimir.
            </p>
          </Operacion>
        )}
      </div>
    </article>
  );
}

function Conexion({ datos }: Props) {
  return (
    <Panel
      titulo="Capora Connect"
      descripcion="En la PC del taller abrí Connect, conectá cada Bambu por Wi-Fi y pegá el código temporal de su tarjeta. El código LAN queda en esa PC."
    >
      {datos.maquinas.map((m) => {
        const vinculada = datos.equipos.find((e) => e.impresora_id === m.id)?.vinculado;
        return (
          <div key={m.id} className={fila + " justify-between border-t border-line py-4"}>
            <div>
              <b>{m.nombre}</b>
              <p className={nota}>{vinculada ? "Vinculada" : "Pendiente de vinculación"}</p>
            </div>
            <div className={fila}>
              <Operacion
                campos={{ maquina: m.id }}
                accion="codigo"
                texto="Vincular"
                titulo={"Vincular " + m.nombre}
                boton="Generar código"
              >
                {vinculada
                  ? "Al usar el nuevo código se reemplazará la conexión anterior."
                  : "Usá este código solo en tu propia PC."}
              </Operacion>
              {vinculada && (
                <Operacion campos={{ maquina: m.id }} accion="revocar" texto="Revocar" boton="Revocar acceso">
                  Se interrumpirá el seguimiento de esta máquina. Se conserva el historial y la impresora sigue
                  trabajando.
                </Operacion>
              )}
            </div>
          </div>
        );
      })}
      <Link className={link} href="/ajustes">
        Administrar impresoras en Ajustes →
      </Link>
    </Panel>
  );
}

function EnCola({ datos, calendario, pedido }: Props & { calendario: boolean; pedido: string }) {
  const ocupado: Record<string, number> = {};
  const inciertas = new Set<string>();
  for (const e of datos.equipos) {
    if (!e.vinculado) continue;
    if (
      !vigente(e.recibido, datos.ahora) ||
      e.estado === "En pausa" ||
      e.alerta ||
      (activas.includes(e.estado) && e.minutos == null)
    )
      inciertas.add(e.impresora_id);
    if (activas.includes(e.estado)) ocupado[e.impresora_id] = e.minutos || 0;
  }
  const plan = planificar(datos.cola, ocupado);
  const lista = plan.filter((t) => !pedido || t.pedido_id === pedido);
  if (calendario) lista.sort((a, b) => a.inicio - b.inicio);
  return (
    <Panel
      titulo={calendario ? "Calendario de máquinas" : "Próximas tandas"}
      descripcion="Estimación continua desde ahora, sin cambios de placa ni horarios de cierre. Cada máquina tiene su propia cola."
    >
      {calendario && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {datos.maquinas.map((m) => {
            const minutos = plan.filter((t) => t.impresora_id === m.id).at(-1)?.fin ?? ocupado[m.id] ?? 0;
            const fin = datos.ahora + minutos * 60000;
            return (
              <div key={m.id} className="rounded-2xl bg-surface-sunken p-4">
                <div className={fila + " justify-between"}>
                  <b>{m.nombre}</b>
                  <span className="text-sm text-brand-text">{formatDuracion(minutos)} en agenda</span>
                </div>
                <p className={nota + " mt-2"}>
                  {inciertas.has(m.id)
                    ? "Disponibilidad por confirmar"
                    : minutos
                      ? "Libre desde " + formatFecha(dia(fin)) + " · " + hora(fin)
                      : "Sin trabajo programado"}
                </p>
              </div>
            );
          })}
        </div>
      )}
      {!lista.length && (
        <Vacio titulo="Sin tandas pendientes">Usá Programar para organizar el trabajo del taller.</Vacio>
      )}
      {lista.map((t) => {
        const inicio = datos.ahora + t.inicio * 60000,
          fin = datos.ahora + t.fin * 60000;
        const fecha = t.fecha || datos.pedidos.find((p) => p.id === t.pedido_id)?.entrega;
        const demora = fecha && dia(fin) > fecha;
        const incierta = inciertas.has(t.impresora_id);
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4" key={t.id}>
            <div className="min-w-0">
              {calendario && (
                <p className="mb-1 font-semibold text-brand-text">
                  {formatFecha(dia(inicio))} · {hora(inicio)}
                </p>
              )}
              <b className="break-words">
                {t.nombre} · {t.unidades} u.
              </b>
              <p className={nota}>
                {maquina(datos, t.impresora_id)} · {formatDuracion(t.estimados)} · Prioridad{" "}
                {["", "baja", "normal", "alta"][t.prioridad]}
              </p>
              <p className={demora || incierta ? "text-sm text-justo-fg" : nota}>
                {incierta
                  ? "Horario tentativo · Revisá la máquina"
                  : "Fin estimado · " + formatFecha(dia(fin)) + " " + hora(fin)}
                {demora ? " · Entrega en riesgo" : ""}
              </p>
              <Pedido datos={datos} id={t.pedido_id} />
            </div>
            <div className={fila}>
              <Programar datos={datos} tanda={t} />
              <Operacion accion="quitar" texto="Quitar" campos={{ tanda: t.id }} boton="Quitar de la cola">
                Se quitará esta tanda pendiente. El pedido y las reservas se conservan.
              </Operacion>
            </div>
          </div>
        );
      })}
    </Panel>
  );
}
export function Tablero({ datos, pedido, vista }: Props & { pedido: string; vista: string }) {
  const [tab, cambiar] = useState(vistas.some(([k]) => k === vista) ? vista : "vivo");
  const router = useRouter();
  const [avisos, activar] = useState(false);
  const anterior = useRef(new Map<string, string>());
  const [permiso, setPermiso] = useState("");
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.querySelector("dialog[open]")) router.refresh();
    }, 10000);
    return () => clearInterval(id);
  }, [router]);
  useEffect(() => {
    for (const e of datos.equipos) {
      const texto =
        (e.vinculado && (!vigente(e.recibido, datos.ahora) ? "Sin señal" : e.alerta || e.estado)) || "";
      if (
        avisos &&
        texto &&
        anterior.current.get(e.impresora_id) !== texto &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(maquina(datos, e.impresora_id), { body: texto, tag: e.impresora_id });
        } catch {
          /* El panel sigue mostrando los avisos. */
        }
      }
      anterior.current.set(e.impresora_id, texto);
    }
  }, [datos, avisos]);
  async function notificar() {
    if (avisos) {
      activar(false);
      return;
    }
    if (!("Notification" in window) || (await Notification.requestPermission()) !== "granted")
      setPermiso("Avisos en pantalla. Tu navegador no habilitó las notificaciones.");
    else {
      activar(true);
      setPermiso("");
    }
  }
  const visibles = datos.equipos.filter(
    (e) => e.vinculado && vigente(e.recibido, datos.ahora) && e.estado !== "Fuera de línea",
  );
  const activasAhora = visibles.filter((e) => e.estado === "Imprimiendo");
  const alertas = datos.equipos.filter((e) => e.vinculado && (e.alerta || !visibles.includes(e)));
  const p = datos.pedidos.find((p) => p.id === pedido);
  const cuenta =
    p &&
    avance(
      datos.placas.filter((x) => x.pedido_id === pedido),
      p.unidades,
    );
  return (
    <>
      <Encabezado
        titulo="Producción"
        bajada="Cada impresión se guarda, aunque no tenga pedido."
        acciones={datos.maquinas.length > 0 ? <Programar datos={datos} pedido={pedido} /> : null}
      />
      <nav aria-label="Vistas de producción" className={fila}>
        {vistas.map(([k, v, I]) => (
          <Button
            key={k}
            aria-pressed={tab === k}
            size="sm"
            variant={tab === k ? "primary" : "secondary"}
            onClick={() => cambiar(k)}
          >
            <I className="size-4" />
            {v}
          </Button>
        ))}
      </nav>
      {p && cuenta && (
        <Panel
          titulo={"Pedido #" + p.numero + " · " + p.nombre}
          acciones={
            <Link className={link} href="/produccion">
              Ver todo el taller
            </Link>
          }
        >
          <p className={nota}>
            {cuenta.terminadas} terminadas · {cuenta.enCurso} en curso · {cuenta.pendientes} pendientes ·{" "}
            {cuenta.porcentaje} %
          </p>
          <Barra valor={cuenta.porcentaje} />
        </Panel>
      )}
      {!datos.maquinas.length && (
        <Vacio
          titulo="Agregá tu primera impresora"
          accion={
            <Link href="/ajustes" className={buttonVariants({ size: "sm" })}>
              Ir a Ajustes
            </Link>
          }
        >
          Después podés vincularla con Connect.
        </Vacio>
      )}
      {tab === "vivo" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [Radio, "Conectadas", visibles.length],
              [Activity, "Imprimiendo", activasAhora.length],
              [Layers3, "En cola", datos.cola.length],
              [TriangleAlert, "Avisos", alertas.length],
            ].map(([I, label, n]) => {
              const Icono = I as typeof Activity;
              return (
                <div className="solid rounded-[22px] p-4" key={String(label)}>
                  <div className={fila + " " + nota}>
                    <Icono className="size-4 text-brand-text" />
                    {String(label)}
                  </div>
                  <p className="tabular mt-1 text-[28px] font-semibold">{String(n)}</p>
                </div>
              );
            })}
          </div>
          <Maquinas datos={datos} />
          <Panel
            titulo="Actividad reciente"
            descripcion="Los avisos del navegador funcionan mientras este tablero permanece abierto."
            acciones={
              <Button size="sm" onClick={notificar}>
                {avisos ? "Silenciar avisos" : "Activar avisos"}
              </Button>
            }
          >
            {permiso && (
              <p role="status" className={nota}>
                {permiso}
              </p>
            )}
            {!datos.eventos.length && <p className={nota}>Cuando empiece una impresión vas a verla acá.</p>}
            {datos.eventos.slice(0, 6).map((e) => {
              const placa = datos.placas.find((p) => p.id === e.impresion_id);
              return (
                <div className={fila + " border-t border-line py-3 text-sm"} key={e.impresion_id + e.momento}>
                  <Clock3 className="size-4 text-brand-text" />
                  <span className={nota}>{hora(Date.parse(e.momento))}</span>
                  <b>{placa && maquina(datos, placa.impresora_id)}</b>
                  <span className="break-words">
                    {e.estado} {e.porcentaje != null ? e.porcentaje + " %" : ""}
                  </span>
                  {!!placa?.fin && (
                    <button className={link} onClick={() => cambiar("historial")}>
                      Ver historial →
                    </button>
                  )}
                </div>
              );
            })}
          </Panel>
        </>
      )}
      {(tab === "cola" || tab === "calendario") && (
        <EnCola datos={datos} calendario={tab === "calendario"} pedido={pedido} />
      )}
      {tab === "historial" && <Historial datos={datos} pedido={pedido} />}
      {tab === "connect" && <Conexion datos={datos} />}
    </>
  );
}
