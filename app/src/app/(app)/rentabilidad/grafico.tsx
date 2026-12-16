"use client";

import { useId, useState } from "react";
import { formatFecha, formatImporte } from "@/lib/format";
import type { evolucion } from "@/lib/rentabilidad";
import { Panel } from "@/components/ui/panel";

type Serie = ReturnType<typeof evolucion>;
type Punto = { fecha: string; ventas: number; ganancia: number | null };

const corta = (iso: string) => formatFecha(iso).slice(0, 5);
const tramo = (b: Serie[number]) => b.desde === b.hasta ? corta(b.desde) : corta(b.desde) + " – " + corta(b.hasta);
const importe = (n: number | null) => n == null ? "Pendiente" : (n < 0 ? "−" : "") + formatImporte(Math.abs(n));
function escalaPesos(n: number) {
  const valor = Math.abs(n);
  const factor = valor >= 1e6 ? 1e6 : valor >= 1e3 ? 1e3 : 1;
  const unidad = factor === 1e6 ? " M" : factor === 1e3 ? " mil" : "";
  return (n < 0 ? "−$" : "$") + (valor/factor).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + unidad;
}

function puntos(serie: Serie, acumulado: boolean): Punto[] {
  let ventas = 0, ganancia = 0, incompleto = false;
  return serie.map(b => {
    ventas += b.ventas;
    ganancia += b.ganancia;
    incompleto ||= b.incompleto;
    return acumulado
      ? { fecha: "Hasta el " + corta(b.hasta), ventas, ganancia: incompleto ? null : ganancia }
      : { fecha: tramo(b), ventas: b.ventas, ganancia: b.incompleto ? null : b.ganancia };
  });
}

function Dato({ label, valor, color, guion = false }: {
  label: string; valor: string; color: string; guion?: boolean;
}) {
  return <div className="min-w-0">
    <div className="flex items-center gap-2 text-[13px] text-ink-muted">
      <span className={"w-4 border-t-2 " + (guion ? "border-dashed" : "")} style={{ borderColor: color }} />
      {label}
    </div>
    <p className="tabular mt-1 text-[clamp(14px,4cqw,21px)] font-medium tracking-tight [overflow-wrap:anywhere]" style={{ color }}>{valor}</p>
  </div>;
}

// Los controles quedan dentro de sus dos observaciones. Ninguna curva inventa máximos ni mínimos.
function trazos(valores: (number | null)[], y: (n: number) => number) {
  const paso = 100 / (valores.length - 1);
  const segmentos: { inicio: number; fin: number; d: string; altura: number }[] = [];
  valores.forEach((n, i) => {
    if (n == null) return;
    const x = i * paso;
    const previo = segmentos.at(-1);
    if (!previo || valores[i - 1] == null) {
      segmentos.push({ inicio: x, fin: x, d: "M" + x + " " + y(n), altura: y(n) });
    } else {
      const medio = x - paso / 2;
      previo.d += " C" + medio + " " + previo.altura + " " + medio + " " + y(n) + " " + x + " " + y(n);
      previo.fin = x;
      previo.altura = y(n);
    }
  });
  return segmentos;
}

function Curvas({ datos, elegido, elegir, serie }: {
  datos: Punto[]; elegido: number; elegir: (i: number) => void; serie: Serie;
}) {
  const id = useId();
  const valores = datos.flatMap(p => [p.ventas, p.ganancia ?? 0]);
  const max = Math.max(0, ...valores), min = Math.min(0, ...valores);
  // Dejar espacio para los extremos sin regalarle un intervalo entero a una pérdida chica.
  const intervalo = Math.max(0.01,(max-min)/3 || 1);
  const unidad = 10 ** Math.floor(Math.log10(intervalo));
  const paso = Math.max(0.01, Math.round(intervalo/unidad)*unidad);
  const tope = max === 0 ? (min === 0 ? 1 : 0) : Math.max(max, Math.round(max/paso)*paso);
  const piso = min === 0 ? 0 : Math.min(min, Math.round(min/paso)*paso);
  const y = (n: number) => 100 * (tope - n) / (tope - piso);
  const x = (i: number) => i * 100 / (datos.length - 1);
  const marcas: number[] = [];
  for (let i = Math.ceil(piso/paso); i <= Math.floor(tope/paso); i++) marcas.push(i*paso);
  const venta = trazos(datos.map(d => d.ventas), y);
  const ganancia = trazos(datos.map(d => d.ganancia), y);
  const seleccionado = datos[elegido];

  return <div className="relative mt-7 mr-3 mb-8 ml-[60px] h-40">
    {marcas.map(n => <div key={n} className={"absolute inset-x-0 border-t " + (n === 0 ? "border-ink-muted/30" : "border-dashed border-ink-muted/20")} style={{ top: y(n) + "%" }}>
      <span className="tabular absolute right-full -mt-px mr-2 -translate-y-1/2 whitespace-nowrap text-[10px] text-ink-muted">
        {escalaPesos(n)}
      </span>
    </div>)}
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--brand)" stopOpacity=".27" />
          <stop offset="1" stopColor="var(--brand)" stopOpacity=".015" />
        </linearGradient>
        <clipPath id={id+"-perdida"}><rect y={y(0)} width="100" height={100-y(0)} /></clipPath>
      </defs>
      {venta.map(s => <path key={s.inicio} d={s.d} fill="none" stroke="var(--ink-muted)" strokeWidth="1.7"
        strokeDasharray="4 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
      {ganancia.map(s => <g key={s.inicio}>
        <path d={s.d+" L"+s.fin+" "+y(0)+" H"+s.inicio+" Z"} fill={"url(#"+id+")"} />
        <path d={s.d} fill="none" stroke="var(--brand)" strokeWidth="2.75" vectorEffect="non-scaling-stroke" />
        <path d={s.d} fill="none" stroke="var(--norinde-fg)" strokeWidth="2.75" clipPath={"url(#"+id+"-perdida)"} vectorEffect="non-scaling-stroke" />
      </g>)}
    </svg>
    <div aria-hidden className="absolute inset-y-0 border-l border-dashed border-ink-muted/45" style={{ left: x(elegido)+"%" }} />
    {datos.map((p,i) => <div key={i} className="absolute inset-y-0" style={{ left: x(i)+"%" }}>
      {i === elegido && <span className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-surface bg-ink-muted" style={{ top: y(seleccionado.ventas)+"%" }}/>}
      {p.ganancia != null && <span className={"absolute -translate-1/2 rounded-full border-2 border-surface " +
        (i === elegido ? "size-3 ring-4 ring-brand/15 " : "size-2 ") + (p.ganancia < 0 ? "bg-norinde-fg" : "bg-brand")}
        style={{ top: y(p.ganancia)+"%" }} />}
    </div>)}
    {datos.map((p,i) => {
      const ancho = 100 / (datos.length - 1);
      const borde = i === 0 || i === datos.length - 1;
      const etiqueta = borde || i === Math.floor((datos.length-1)/2) && datos.length > 2;
      return <button type="button" key={i} aria-pressed={i === elegido}
        aria-label={p.fecha + " · Ventas " + importe(p.ventas) + " · Ganancia " + importe(p.ganancia)}
        onPointerEnter={e => { if (e.pointerType === "mouse") elegir(i); }} onFocus={() => elegir(i)} onClick={() => elegir(i)}
        className="absolute inset-y-0 cursor-pointer rounded-md"
        style={{ left: i ? (x(i)-ancho/2)+"%" : "-10px", width: borde ? "calc("+ancho/2+"% + 10px)" : ancho+"%" }}>
        {etiqueta && <span className={"tabular absolute top-full mt-3 text-[11px] text-ink-muted " +
          (i === 0 ? "left-0" : borde ? "right-0" : "left-1/2 -translate-x-1/2")}>{corta(serie[i].hasta)}</span>}
      </button>;
    })}
  </div>;
}

export function Ventas({ serie }: { serie: Serie }) {
  const [acumulado, cambiar] = useState(true);
  const [activo, elegir] = useState(serie.length - 1);
  const datos = puntos(serie, acumulado);
  const p = datos[activo];
  const modo = serie.length > 1 && <div className="flex rounded-full bg-surface-sunken p-1">
    {["Acumulado","Por fecha"].map((s,i) => <button key={s} type="button" aria-pressed={acumulado === (i===0)}
      className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-sm"
      onClick={() => { cambiar(i===0); elegir(serie.length-1); }}>{s}</button>)}
  </div>;
  const perdida = p.ganancia != null && p.ganancia < 0;
  return <Panel titulo="Ventas y ganancia" acciones={modo} className="@container">
    <div className="flex flex-wrap items-end justify-between gap-3" aria-live="polite">
      <div className="grid min-w-0 grid-cols-2 gap-4 @min-[400px]:gap-7">
        <Dato label="Ventas" valor={importe(p.ventas)} color="var(--ink-muted)" guion />
        <Dato label={perdida ? "Pérdida" : "Ganancia"} valor={importe(p.ganancia)} color={perdida ? "var(--norinde-fg)" : "var(--brand-text)"} />
      </div>
      <span className="mb-1 rounded-full bg-surface-sunken px-3 py-1 text-xs text-ink-muted">{p.fecha}</span>
    </div>
    {datos.every(d=>d.ventas===0 && d.ganancia===0) ?
      <p className="py-10 text-sm text-ink-muted">Todavía no hay ventas ni costos en estas fechas.</p> :
      datos.length>1 ? <Curvas datos={datos} serie={serie} elegido={activo} elegir={elegir}/> :
      <div className="my-8 space-y-4">
        {[p.ventas,p.ganancia].map((n,i)=>n!=null && <div key={i} className="text-xs text-ink-muted">
          {i ? perdida ? "Pérdida" : "Ganancia" : "Ventas"}
          <div className="mt-2 h-2 rounded-full bg-surface-sunken">
            <div className={"h-full rounded-full "+(!i?"bg-ink-muted":perdida?"bg-norinde-fg":"bg-brand")}
              style={{width:100*Math.abs(n)/Math.max(0.01,p.ventas,Math.abs(p.ganancia??0))+"%"}}/>
          </div>
        </div>)}
      </div>}
    <p className="mt-4 text-xs leading-5 text-ink-muted">Ventas al entregar · Ganancia después de gastos y costos de cancelaciones.</p>
  </Panel>;
}

export function Fallas({ serie }: { serie: Serie }) {
  const [activo, elegir] = useState<number | null>(null);
  const b = activo == null ? null : serie[activo];
  const cantidad = serie.reduce((s,d) => s + d.fallas, 0);
  const max = Math.max(...serie.map(d => d.fallas));
  const mismoMes = serie[0].desde.slice(0,7) === serie.at(-1)!.hasta.slice(0,7);
  const perdida = serie.some(d=>d.sinCosto) ? null : serie.reduce((s,d) => s + d.perdida, 0);
  return <Panel titulo="Fallas registradas" className="@container">
    <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
      <Dato label="En el período" valor={cantidad + (cantidad===1 ? " falla" : " fallas")} color="var(--ink)" />
      <Dato label="Costo de fallas" valor={importe(perdida)} color="var(--brand-text)" />
    </div>
    {cantidad > 0 && serie.length > 1 && <>
      <div className="mt-4 flex h-28" onMouseLeave={()=>elegir(null)} onBlur={()=>elegir(null)}>
        {serie.map((d,i) => <button key={d.desde} type="button" aria-pressed={i===activo}
          className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-2 rounded-sm"
          onFocus={()=>elegir(i)} onClick={()=>elegir(i)} onMouseEnter={()=>elegir(i)}
          aria-label={tramo(d)+" · "+d.fallas+" fallas · "+importe(d.sinCosto ? null : d.perdida)}>
          <span className="tabular text-[11px] text-ink-muted">{d.fallas || " "}</span>
          <span className="relative h-16 w-[38%] max-w-4 rounded-full bg-surface-sunken group-hover:bg-rinde-bg">
            <span className="absolute inset-x-0 bottom-0 rounded-full bg-brand" style={{height:d.fallas*100/max+"%"}}/>
          </span>
          <span className="tabular whitespace-nowrap text-[10px] text-ink-muted">{mismoMes ? d.hasta.slice(8) : i%3===1 ? corta(d.hasta) : " "}</span>
        </button>)}
      </div>
      <p aria-live="polite" className="mt-3 text-[13px] text-ink-muted">
        {b ? tramo(b)+" · "+b.fallas+(b.fallas===1?" falla":" fallas")+" · "+importe(b.sinCosto?null:b.perdida)
          : formatFecha(serie[0].desde)+" – "+formatFecha(serie.at(-1)!.hasta)}
      </p>
    </>}
    <p className="mt-4 text-xs leading-5 text-ink-muted">Se muestran al ocurrir, incluso en pedidos abiertos. Se descuentan de la ganancia al cerrar el pedido.</p>
  </Panel>;
}
