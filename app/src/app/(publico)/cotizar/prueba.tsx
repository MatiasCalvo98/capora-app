"use client";

import { Meta } from "./meta";
import { Desgaste } from "@/components/app/desgaste";
import { medir } from "../metricas";
import { useEffect, useState } from "react";
import { ArrowRight, Plus, X } from "lucide-react";
import { Importar3mf, type DatosImportados } from "@/app/(app)/calculadora/importar-3mf";
import { SelectorModelo } from "@/components/app/selector-modelo";
import { Campo } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { buscarModelo } from "@/lib/impresoras";
import { numParaCampo, leerNumero } from "@/lib/numeros";
import { formatARS, formatPct } from "@/lib/format";
import { gananciaPorHora, netoCanal } from "@/lib/costos";
import { estimar, florero, venta, type Entrada } from "@/lib/primera-cotizacion";
import { recordar } from "@/lib/borrador-publico";

const grilla = "grid grid-cols-2 gap-4 sm:grid-cols-3";
type Fila = Entrada["materiales"][number];

export function Prueba() {
  const [e, set] = useState(florero);
  const [lista, precio] = useState(String(venta));
  const [parcial, marcar] = useState(false);
  const [confirmada, confirmar] = useState(false);
  const [aviso, avisar] = useState(false);
  const importar = (d: DatosImportados, mismo: boolean) => {
    const modelo = buscarModelo(d.impresora);
    const materiales = d.filamentos.length ? d.filamentos : [{ indice: 1, gramos: d.gramos }];
    set({ ...e, nombre: d.nombre.slice(0, 200), horas: d.minutos == null ? "" : String(Math.floor(d.minutos / 60)),
      minutos: d.minutos == null ? "" : String(d.minutos % 60), unidades: d.placas > 1 ? "" : "1",
      ...(!mismo && d.impresora ? { modelo: modelo ? d.impresora : "otro", watts: modelo ? String(modelo.watts) : "" } : {}),
      materiales: materiales.map(f => ({ gramos: numParaCampo(f.gramos), indice: f.indice,
        kilo: mismo ? e.materiales.find(l => l.indice === f.indice)?.kilo ?? "" : "" })),
    });
    if (!mismo) precio("");
    marcar(d.faltan > 0 || !d.placas || d.inconsistente);
    confirmar(false);
  };
  function campo(k: Exclude<keyof Entrada, "materiales">, etiqueta: string, sufijo?: string, pesos = false) {
    return <Campo name={k} etiqueta={etiqueta} numerico={k !== "nombre"} value={e[k]} maxLength={k === "nombre" ? 200 : 20}
      sufijo={sufijo} prefijo={pesos ? "$" : undefined} onChange={ev => set({ ...e, [k]: ev.target.value })}/>;
  }
  const fila = (i: number, cambio: Partial<Fila>) => set({ ...e, materiales: e.materiales.map((f, j) => i === j ? { ...f, ...cambio } : f) });
  const { resultado: r, error } = estimar(e);
  const valor = lista ? leerNumero(lista) : r?.directo;
  const problema = parcial && !confirmada ? "Revisá y confirmá los datos de la placa." : error ||
    (!valor || valor < 0 || valor > 1e10 ? "Revisá el precio de venta." : "");
  // Ver el florero precargado no cuenta como cotización propia.
  const personalizada = e.materiales !== florero.materiales || e.horas !== florero.horas ||
    e.minutos !== florero.minutos || e.unidades !== florero.unidades || lista !== String(venta);
  useEffect(() => {
    if (personalizada && !problema) medir("cotizacion");
  }, [personalizada, problema]);
  const seguir = () => {
    if (!recordar(e)) return avisar(true);
    medir("continuar");
    // Descargar el documento público y su píxel antes de entrar a la cuenta.
    window.location.assign(new URL("/ingresar?registro=1",location.origin));
  };

  return <div className="grid min-w-0 gap-5">
    {/* El panel sticky termina con las columnas de la cotización, antes de la meta. */}
    <div id="datos" className="grid min-w-0 scroll-mt-5 items-start gap-5 lg:grid-cols-[1.45fr_1fr]">
      <div className="grid min-w-0 gap-5">
        <Panel titulo="Tu impresión" descripcion="Exportá el archivo .gcode.3mf desde el laminador o completá los campos a mano.">
          <Importar3mf onImportar={importar}/>
          <details className="mt-4 text-sm text-ink-muted"><summary className="cursor-pointer font-semibold text-brand-text">¿Cómo reparto una placa entre varias piezas?</summary><p className="mt-2">Ingresá el tiempo y los gramos de toda la placa. Si salen cuatro copias, indicá cuatro piezas. Si son cuatro partes de un mismo producto, indicá una. La reserva por fallas cubre un riesgo estimado. Cuando analices el pedido terminado, usá la pérdida real en su lugar.</p></details>
          <div className="mt-6 mb-4">{campo("nombre", "Producto")}</div>
          <div className={grilla}>{campo("horas", "Horas", "h")}{campo("minutos", "Minutos", "min")}{campo("unidades", "Piezas terminadas")}</div>
          {e.materiales.map((f, i) => <div className="mt-4 flex items-end gap-3 [&>div]:flex-1" key={f.indice}>
            <Campo etiqueta={"Filamento " + f.indice} numerico sufijo="g" value={f.gramos} name={"gramos"+i} maxLength={20} onChange={ev => fila(i, { gramos: ev.target.value })}/>
            <Campo etiqueta="Precio por kilo" numerico prefijo="$" value={f.kilo} name={"kilo"+i} maxLength={20} onChange={ev => fila(i, { kilo: ev.target.value })}/>
            {e.materiales.length > 1 && <button className="py-3" aria-label={"Quitar filamento " + f.indice}
              onClick={() => set({ ...e, materiales: e.materiales.filter(l => l !== f) })}><X size={17}/></button>}
          </div>)}
          <button className="mt-4 text-sm font-medium text-brand-text" disabled={e.materiales.length >= 64}
            onClick={() => set({ ...e, materiales: [...e.materiales, { gramos: "", kilo: "", indice: Math.max(...e.materiales.map(f => f.indice)) + 1 }] })}>
            <Plus size={16}/>Agregar filamento</button>
          {parcial && <label className="mt-4 flex gap-3 text-sm text-justo-fg"><input type="checkbox" checked={confirmada} onChange={ev => confirmar(ev.target.checked)}/>Revisé y completé el tiempo y los gramos de todas las placas elegidas.</label>}
        </Panel>
        <Panel titulo="Costos de tu taller" descripcion="Revisá los valores de ejemplo. El trabajo manual y los extras corresponden a toda la tanda.">
          <SelectorModelo valor={e.modelo} onCambio={(modelo, w) => set({ ...e, modelo, watts: w == null ? "" : String(w) })}/>
          <Desgaste key={e.modelo} valor={e.desgaste} cambiar={desgaste => set({ ...e, desgaste })}
            minutos={(leerNumero(e.horas) ?? 0) * 60 + (leerNumero(e.minutos) ?? 0)}/>
          <div className={grilla + " mt-5"}>
            {campo("watts", "Consumo", "W")}
            {campo("kwh", "Luz por kWh", undefined, true)}{campo("trabajo", "Trabajo manual", "min")}
            {campo("hora", "Tu hora", undefined, true)}{campo("reserva", "Reserva por fallas", "%")}
            {campo("extra", "Extras y caja", undefined, true)}
          </div>
        </Panel>
      </div>
      <div className="solid min-w-0 rounded-xl p-6 lg:sticky lg:top-5">
        <h2 className="mb-5 text-xl font-semibold">Tu venta por pieza</h2>
        <div id="comision" className="grid grid-cols-[1.35fr_1fr] gap-3">
          <Campo etiqueta="Precio de venta" prefijo="$" numerico name="venta" placeholder={numParaCampo(r?.directo)} value={lista} maxLength={20} onChange={ev => precio(ev.target.value)}/>
          {campo("comision", "Comisión", "%")}
        </div>
        <p className="mt-2 text-xs text-ink-muted">Probá el precio del florero, escribí el tuyo o borrá el valor para usar el sugerido.</p>
        {problema || !r || !valor ? <p className="mt-6 text-justo-fg" role="status">{problema}</p> :
          <>
            <div aria-live="polite" className="mt-5 break-words">
              <p id="placa" className="text-sm text-ink-muted">Costo por pieza</p>
              <p className="text-3xl font-semibold tracking-tight">{formatARS(r.costo.porUnidad)}</p>
              {["Venta directa", "Con comisión del " + formatPct(r.canal.comisionPct)].map((titulo, i) => {
                const ganancia = (i ? netoCanal(valor, r.canal).neto : valor) - r.costo.porUnidad;
                return <div key={i} className="mt-4 border-t border-line pt-4 text-sm">
                  <p className="font-medium">{titulo}</p>
                  <p className={(ganancia < 0 ? "text-norinde-fg" : "text-brand-text") + " mt-1 text-lg font-semibold"}>
                    {formatARS(ganancia)} de ganancia
                  </p>
                  <p className="mt-1 text-ink-muted">{formatARS(gananciaPorHora(ganancia, r.datos.unidadesPorPlaca, r.datos.minutosImpresion))}/h · Sugerido {formatARS(i ? r.precios[0].precio! : r.directo)}</p>
                </div>;
              })}
            </div>
            <p className="my-5 text-xs leading-5 text-ink-muted">Sugerido a ×3 sobre impresión y 30% sobre extras. La comparación usa el mismo precio de venta en ambos canales.</p>
            <Button variant="primary" className="w-full justify-center px-3" onClick={seguir}>Continuar con mi receta <ArrowRight size={16}/></Button>
            <p className="mt-3 text-xs leading-5 text-ink-muted">Creá tu cuenta gratis para guardar en el catálogo o armar un PDF. Al continuar, la receta queda disponible 24 horas en este navegador. Los precios se recalculan con tu taller.</p>
            {aviso && <p role="alert" className="mt-3 text-sm text-justo-fg">No pudimos conservar la receta. Revisá los datos y permití el almacenamiento local para continuar.</p>}
          </>}
      </div>
    </div>
    <Meta venta={!problema && r && valor ? {
      nombre: e.nombre.trim() || "Tu pieza", ganancia: valor-r.costo.porUnidad, comision: netoCanal(valor,r.canal).neto-r.costo.porUnidad,
      unidades: r.datos.unidadesPorPlaca, minutos: r.datos.minutosImpresion,
    } : null}/>
  </div>;
}
