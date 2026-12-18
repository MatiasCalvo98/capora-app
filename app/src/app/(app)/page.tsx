import { leerPlan } from "@/lib/datos/suscripcion";
import { ResumenProduccion } from "./produccion/resumen";
import { Retomar } from "./retomar";
import { informe } from "@/lib/datos/rentabilidad";
import { ResumenInventario } from "./insumos/resumen";
import { Suspense } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { Aviso } from "@/components/ui/aviso";
import { buttonVariants } from "@/components/ui/button";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { KpiCard } from "@/components/ui/kpi-card";
import { MarginChip } from "@/components/ui/margin-chip";
import { Panel } from "@/components/ui/panel";
import { leerPedidos } from "@/lib/datos/pedidos";
import { activo, atrasado, indicadores, saldo, ESTADOS } from "@/lib/pedidos";
import { hoyAR, formatImporte } from "@/lib/format";
import { leerCatalogo } from "@/lib/datos/leer";
import { formatARS, formatMult, formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";

const ZONA = "America/Argentina/Buenos_Aires";
const fechaLarga = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: ZONA });
const diaCorto = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: ZONA });
const diaNumero = new Intl.DateTimeFormat("es-AR", { day: "numeric", timeZone: ZONA });
const hora = new Intl.DateTimeFormat("es-AR", { hour: "numeric", hourCycle: "h23", timeZone: ZONA });

export default function Inicio() {
  return (
    <Suspense fallback={<CargandoPantalla />}>
      <Contenido />
    </Suspense>
  );
}

function saludo(ahora: Date) {
  const h = Number(hora.format(ahora));
  return h < 6 ? "Buenas noches" : h < 13 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

async function Contenido() {
  const [catalogo, todos, plan] = await Promise.all([leerCatalogo(), leerPedidos(), leerPlan()]);
  const siguiente = !plan.uso.productos ? ["Cotizá tu primera pieza", "/calculadora"] :
    !plan.uso.presupuestos ? ["Prepará tu primer presupuesto", "/presupuestos/nuevo"] :
    !plan.uso.pedidos ? ["Convertí un presupuesto en pedido", "/presupuestos"] :
    !plan.uso.conexiones ? ["Descubrí Connect", "/produccion?vista=connect"] : ["Revisá tu margen", "/rentabilidad"];
  const avisoPlan = <aside className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3 text-sm">
    <Link className="font-semibold text-brand-text" href="/plan">{plan.estado==="beta"?"Capora Pro · Beta gratuita":plan.estado==="prueba"?"Prueba Pro · "+plan.dias+(plan.dias===1?" día restante":" días restantes"):plan.pro?"Capora Pro":"Maker · Ver mis límites"} →</Link>
    {plan.estado==="beta"&&<Link className="font-medium" href="/tienda">Abrir mi tienda →</Link>}
    {plan.estado==="prueba"&&<Link className="font-medium" href={plan.dias<3?"/plan":siguiente[1]}>{plan.dias<3?"Ver lo que hiciste este mes":siguiente[0]} →</Link>}
  </aside>;
  const hoy = hoyAR();
  const mes=await informe({desde:hoy.slice(0,7)+"-01",hasta:hoy},false);
  const r = indicadores(todos, hoy);
  const pedidos = todos.filter(activo).sort((a,b) => (a.entrega ?? "9999").localeCompare(b.entrega ?? "9999")).slice(0,4);
  const resumen = <section className="glass rounded-[24px] p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-[17px] font-semibold">Actividad del taller</h2>
      <Link className="text-sm font-semibold text-brand-text" href="/pedidos">Ver pedidos →</Link>
    </div>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
      {[["Pedidos activos", r.activos], ["Entregas de hoy", r.hoy], ["Atrasados", r.atrasados],
        ["Para entregar", r.listos], ["Por cobrar", formatImporte(r.pendiente)]].map(([label,valor]) =>
        <div key={label} className="min-w-0">
          <div className="text-[13px] text-ink-muted">{label}</div>
          <div className={cn("tabular text-xl font-semibold break-words sm:text-2xl", label === "Atrasados" && !!r.atrasados && "text-norinde-fg")}>{valor}</div>
        </div>)}
    </div>
    <Link href="/rentabilidad" className="mt-4 flex flex-wrap justify-between gap-2 border-t border-line pt-4 text-sm">
      <span>Ganancia del mes{mes.pendientes?" · estimada":""} <b className="tabular">{mes.ganancia==null?"Pendiente":formatImporte(mes.ganancia)}</b></span>
      <span className="font-semibold text-brand-text">Ver rentabilidad →</span>
    </Link>
  </section>;
  const { productos, canales, insumos, impresoras, taller } = catalogo;
  const ahora = new Date();
  const fecha = fechaLarga.format(ahora);
  const bajada = `${fecha.charAt(0).toUpperCase()}${fecha.slice(1)} · ${taller.nombre}`;
  const acciones = (
    <Link href="/catalogo/nuevo" className={buttonVariants({ variant: "primary" })}>
      Nuevo producto
    </Link>
  );

  if (productos.length === 0 && !todos.length) {
    const pasos = [
      { hecho: taller.horaTrabajo > 0 || taller.precioKwh > 0, titulo: "Contale a Capora sobre tu taller", detalle: "Tu multiplicador, el precio de la luz y tu hora de trabajo.", href: "/ajustes", boton: "Ir a Ajustes" },
      { hecho: impresoras.length > 0, titulo: "Cargá tus impresoras", detalle: "Con el desgaste por hora y el consumo, el tiempo de impresión entra en el costo.", href: "/ajustes", boton: "Agregar impresora" },
      { hecho: canales.length > 0, titulo: "Cargá dónde vendés", detalle: "Mercado Libre, venta directa, Mercado Pago… con sus comisiones.", href: "/ajustes", boton: "Agregar canales" },
      { hecho: insumos.length > 0, titulo: "Cargá tus insumos", detalle: "Filamentos, insumos y packaging con lo que pagaste.", href: "/insumos/nuevo", boton: "Agregar insumo" },
      { hecho: false, titulo: "Armá tu primer producto", detalle: "Su receta por placa y sus precios. Capora te dice si rinde.", href: "/catalogo/nuevo", boton: "Crear producto" },
    ];
    const siguiente = pasos.findIndex((p) => !p.hecho);
    return (
      <>
        <Encabezado titulo={saludo(ahora)} bajada={bajada} />
        <Retomar nuevo/>
        {avisoPlan}
        {resumen}
        <ResumenProduccion/>
        <ResumenInventario pedidos={todos} />
        <Panel titulo="Empecemos" descripcion="Cinco pasos y Capora te muestra cuánto te deja cada pieza.">
          <ol className="m-0 list-none p-0">
            {pasos.map((p, i) => (
              <li key={p.titulo} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-4 first:border-t-0">
                <span
                  className={cn(
                    "tabular flex size-8 flex-none items-center justify-center rounded-full text-sm font-semibold",
                    p.hecho ? "bg-rinde-bg text-rinde-fg" : i === siguiente ? "bg-action text-on-action" : "bg-surface-sunken text-ink-muted",
                  )}
                >
                  {p.hecho ? <Check className="size-4" strokeWidth={2.25} aria-label="Hecho" /> : i + 1}
                </span>
                <div className="min-w-0 flex-[1_1_240px]">
                  <div className={cn("font-semibold", p.hecho && "text-ink-muted")}>{p.titulo}</div>
                  <div className="text-[13px] text-ink-muted">{p.detalle}</div>
                </div>
                {!p.hecho ? (
                  <Link href={p.href} className={buttonVariants({ variant: i === siguiente ? "primary" : "secondary", size: "sm" })}>
                    {p.boton}
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
        </Panel>
      </>
    );
  }

  const canal = canales[0] ?? null;
  const filas = productos
    .map((p) => ({ p, c: p.canales.find((x) => x.canal.id === canal?.id) ?? null }))
    .sort((a, b) => (b.c?.porHora ?? -Infinity) - (a.c?.porHora ?? -Infinity));
  const conPrecio = filas.filter((f) => f.c?.precio != null);
  const conMult = conPrecio.filter((f) => f.c!.multiplicador != null);
  const multPromedio = conMult.length ? conMult.reduce((s, f) => s + (f.c!.multiplicador ?? 0), 0) / conMult.length : null;
  const mejor = conPrecio.find((f) => f.p.producto.minutosImpresion > 0) ?? null;
  const debajo = conPrecio.filter((f) => f.c!.estado !== "rinde");

  // Insumo que más subió en los últimos 30 días, y cuántos productos que lo usan quedaron por debajo del objetivo.
  const hace30 = ahora.getTime() - 30 * 24 * 60 * 60 * 1000;
  const suba = insumos
    .filter((i) => (i.variacion ?? 0) > 0.005 && i.precios[0] && new Date(i.precios[0].vigenteDesde).getTime() >= hace30)
    .sort((a, b) => (b.variacion ?? 0) - (a.variacion ?? 0))[0];
  const afectados = suba ? debajo.filter((f) => f.p.lineas.some((l) => l.insumoId === suba.id)).length : 0;

  return (
    <>
      <Encabezado titulo={saludo(ahora)} bajada={bajada} acciones={acciones} />

      <Retomar/>
      {avisoPlan}
      {resumen}
      <ResumenProduccion/>
      <ResumenInventario pedidos={todos} />
      {suba ? (
        <Aviso
          titulo={`${suba.nombre} subió ${formatPct(suba.variacion ?? 0)}.`}
          accion={
            <Link href="/catalogo" className={buttonVariants({ size: "sm" })}>
              Revisar precios
            </Link>
          }
        >
          {afectados > 0
            ? `${afectados} ${afectados === 1 ? "producto quedó" : "productos quedaron"} por debajo de tu multiplicador objetivo.`
            : "Tus productos siguen rindiendo."}
        </Aviso>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 xl:grid-cols-4">
        <KpiCard label="Productos en el catálogo" value={String(productos.length)} note={`${conPrecio.length} con precio${canal ? ` en ${canal.nombre}` : ""}`} />
        <KpiCard
          label={`Multiplicador promedio${canal ? ` en ${canal.nombre}` : ""}`}
          value={multPromedio != null ? formatMult(multPromedio) : "—"}
          note={`Objetivo ${formatMult(taller.multObjetivo)}`}
          tone={multPromedio == null ? "neutral" : multPromedio >= taller.multObjetivo * 0.99 ? "positive" : multPromedio < taller.multMinimo ? "negative" : "neutral"}
        />
        <KpiCard
          label="Ganancia por hora de impresora"
          value={mejor?.c?.porHora != null ? `${formatARS(mejor.c.porHora)}/h` : "—"}
          note={mejor ? `Mejor: ${mejor.p.producto.nombre.toLowerCase()}` : "Cargá precios y tiempos"}
        />
        <KpiCard
          label="Debajo del objetivo"
          value={String(debajo.length)}
          note={debajo.length === 0 ? "Todo rinde" : debajo.length === 1 ? "producto para revisar" : "productos para revisar"}
          tone={debajo.length === 0 ? "positive" : "neutral"}
        />
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <Panel
          titulo={canal ? `Catálogo · ${canal.nombre}` : "Catálogo"}
          acciones={
            <Link href="/catalogo" className="text-[13px] font-semibold underline underline-offset-[3px]">
              Ver {productos.length === 1 ? "el producto" : `los ${productos.length} productos`}
            </Link>
          }
          className="flex-[999_1_560px]"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm leading-5">
              <thead>
                <tr className="text-left text-xs text-ink-muted">
                  <th className="py-2 font-medium">Producto</th>
                  <th className="py-2 text-right font-medium">Costo/u</th>
                  <th className="py-2 text-right font-medium">Precio</th>
                  <th className="py-2 pl-4 text-right font-medium">Rinde</th>
                  <th className="py-2 text-right font-medium">Ganancia/h</th>
                </tr>
              </thead>
              <tbody>
                {filas.slice(0, 6).map(({ p, c }) => (
                  <tr key={p.producto.id} className="border-t border-line">
                    <td className="py-3">
                      <Link href={`/catalogo/${p.producto.id}`} className="font-semibold hover:underline hover:underline-offset-[3px]">
                        {p.producto.nombre}
                      </Link>
                    </td>
                    <td className="tabular text-right">{formatARS(p.costo.porUnidad)}</td>
                    <td className="tabular text-right">{c?.precio != null ? formatARS(c.precio) : <span className="text-ink-subtle">—</span>}</td>
                    <td className="pl-4 text-right">{c?.estado ? <MarginChip estado={c.estado} multiplicador={c.multiplicador} /> : <span className="text-ink-subtle">—</span>}</td>
                    <td className={cn("tabular text-right", (c?.porHora ?? 0) < 0 && "text-norinde-fg")}>
                      {c?.porHora != null && p.producto.minutosImpresion > 0 ? formatARS(c.porHora) : <span className="text-ink-subtle">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel titulo="Próximas entregas" className="flex flex-[1_1_260px] flex-col">
          {pedidos.length === 0 ? (
            <p className="m-0 text-[13px] leading-5 text-ink-muted">Sin entregas pendientes. Los presupuestos confirmados aparecen acá.</p>
          ) : (
            pedidos.map((e) => {
              const f = e.entrega ? new Date(`${e.entrega}T12:00:00-03:00`) : null;
              return (
                <Link key={e.id} href={`/pedidos/${e.id}`} className="flex gap-3 border-t border-line py-3 first:border-t-0 hover:text-brand-text">
                  <span className="tabular flex w-11 flex-none flex-col items-center rounded-sm bg-surface-sunken py-1.5 text-[11px] leading-[14px] uppercase text-ink-muted">
                    {f ? diaCorto.format(f).replace(".", "") : "—"}
                    <span className="text-base leading-5 text-ink">{f ? diaNumero.format(f) : ""}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{e.cliente?.nombre ?? "Sin cliente"} · N.º {e.numero}</div>
                    <div className={cn("text-xs", atrasado(e,hoy) ? "text-norinde-fg" : "text-ink-muted")}>{atrasado(e,hoy) && "Atrasado · "}{ESTADOS[e.estado]}</div>
                    <div className="text-xs leading-[17px] text-ink-muted">{saldo(e) > 0 ? `Falta cobrar ${formatImporte(saldo(e))}` : "Cobrado"}</div>
                  </div>
                </Link>
              );
            })
          )}
        </Panel>
      </div>
    </>
  );
}
