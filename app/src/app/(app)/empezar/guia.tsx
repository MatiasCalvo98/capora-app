"use client";

import { useActionState, useEffect, useState } from "react";
import { SelectorModelo } from "@/components/app/selector-modelo";
import { Button } from "@/components/ui/button";
import { Campo, Campos } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import { leerBorrador } from "@/lib/borrador-publico";
import { DESGASTE_INICIAL } from "@/lib/desgaste";
import type { Entrada } from "@/lib/primera-cotizacion";
import { formatARS } from "@/lib/format";
import { numParaCampo, pctParaCampo } from "@/lib/numeros";
import type { CanalVenta, Impresora, Insumo, Taller } from "@/lib/datos/tipos";
import { guardarTaller, crearImpresora } from "../ajustes/acciones";
import { crearInsumo } from "../insumos/acciones";
import { Calculadora } from "../calculadora/calculadora";

type Contexto = { taller: Taller; impresoras: Impresora[]; insumos: Insumo[]; canales: CanalVenta[] };

export function Guia(props: Contexto) {
  const [entrada, cargar] = useState<Entrada | null>();
  useEffect(() => {
    const revisar = () => cargar(leerBorrador());
    revisar();
  }, []);
  if (entrada === undefined) return <p role="status">Buscando tu receta…</p>;
  return <Pasos {...props} receta={entrada}/>;
}

function Pasos({ taller, impresoras, insumos, canales, receta }: Contexto & { receta: Entrada | null }) {
  const [modelo, elegir] = useState(receta?.modelo ?? "Bambu Lab A1");
  const [watts, consumo] = useState(receta?.watts ?? "95");
  const [costos, guardar, espera] = useActionState(guardarTaller, null);
  const [maquina, agregar, creando] = useActionState(crearImpresora, null);
  const [filamento, cargar, cargando] = useActionState(crearInsumo, null);
  const bobina = insumos.some(i => i.tipo === "filamento" && i.unidad === "g" && i.precioUnidad != null);

  if (!impresoras.length && !bobina && !costos?.ok) return (
    <Panel titulo="Tu taller" descripcion="Indicá cuánto pagás por la luz y cuánto querés cobrar por tu tiempo. Estos valores se aplican al catálogo.">
      <form action={guardar} className="grid gap-5">
        <Campo etiqueta="Nombre del taller" name="nombre" defaultValue={taller.nombre} required maxLength={100}/>
        <Campos>
          <Campo etiqueta="Luz por kWh" name="precio_kwh" numerico prefijo="$" defaultValue={receta?.kwh ?? numParaCampo(taller.precioKwh)} required/>
          <Campo etiqueta="Hora de trabajo" name="hora_trabajo" numerico prefijo="$" defaultValue={receta?.hora ?? numParaCampo(taller.horaTrabajo)} required/>
          <Campo etiqueta="Reserva por fallas" name="reserva_fallas" numerico sufijo="%" defaultValue={receta?.reserva ?? pctParaCampo(taller.reservaFallas)} required/>
        </Campos>
        {costos && <p role="alert">{costos.mensaje}</p>}
        <Button variant="primary" className="justify-self-start" disabled={espera}>Guardar y seguir</Button>
      </form>
    </Panel>
  );
  if (!impresoras.length) return (
    <Panel titulo="Tu primera impresora" descripcion="Podés ajustar el desgaste por hora en la calculadora según el valor de tu impresora y sus repuestos.">
      <form key="maquina" action={agregar} className="grid gap-5">
        <SelectorModelo valor={modelo} name="modelo" onCambio={(m, w) => { elegir(m); consumo(w == null ? "" : String(w)); }}/>
        <Campos>
          <Campo etiqueta="Nombre de la impresora" name="nombre" key={modelo} defaultValue={modelo === "otro" ? "" : modelo} required maxLength={100}/>
          <Campo etiqueta="Consumo" name="consumo_watts" numerico sufijo="W" value={watts} onChange={ev => consumo(ev.target.value)} required/>
          <Campo etiqueta="Desgaste de la máquina" name="amortizacion_hora" numerico prefijo="$" sufijo="/h" defaultValue={receta?.desgaste ?? DESGASTE_INICIAL} required/>
        </Campos>
        {maquina && <p role="status">{maquina.mensaje}</p>}
        <Button variant="primary" className="justify-self-start" disabled={creando || maquina?.ok}>Guardar impresora</Button>
      </form>
    </Panel>
  );
  if (!bobina) return (
    <Panel titulo="Tu primer filamento" descripcion="Cargá el precio de un kilo. Para otras presentaciones, podés editar el material en Insumos.">
      <form key="bobina" action={cargar} className="grid gap-5">
        <input type="hidden" name="tipo" value="filamento"/>
        <input type="hidden" name="unidad" value="g"/>
        <input type="hidden" name="presentacion" value="1000"/>
        <input type="hidden" name="otro" value="1"/>
        <Campos>
          <Campo etiqueta="Nombre de la bobina" name="nombre" placeholder="PLA lila" required maxLength={100}/>
          <Campo etiqueta="Precio por kilo" name="precio" numerico prefijo="$" defaultValue={receta?.materiales[0].kilo} required/>
        </Campos>
        {filamento && <p role="status">{filamento.mensaje}</p>}
        <Button variant="primary" className="justify-self-start" disabled={cargando || filamento?.ok}>Guardar y cotizar</Button>
      </form>
    </Panel>
  );
  return <>
    {receta && <p className="rounded-lg bg-rinde-bg p-4 text-sm text-rinde-fg">Recuperamos tu receta. Revisá la impresora, las bobinas y sus precios antes de guardar. Usamos la hora de tu taller ({formatARS(taller.horaTrabajo)}), tu multiplicador y tus canales. Los materiales con precio a mano requieren una bobina del taller para guardar el producto.</p>}
    <Calculadora inicial={receta ?? undefined} taller={taller} impresoras={impresoras} insumos={insumos} canales={canales}/>
  </>;
}
