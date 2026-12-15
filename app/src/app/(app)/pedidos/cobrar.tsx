"use client";

import { useState } from "react";
import { Campo, Campos, Selector } from "@/components/ui/campo";
import { FormAccion } from "@/components/ui/form-accion";
import { CONCEPTOS, MEDIOS } from "@/lib/pedidos";
import { numParaCampo } from "@/lib/numeros";
import { cobrar } from "./acciones";

export function FormCobro({ pedido, clave, hoy, falta, sena, parcial }: {
  pedido: string; clave: string; hoy: string; falta: number; sena: number; parcial: boolean;
}) {
  const [concepto, elegir] = useState(parcial ? "saldo" : sena && sena < falta ? "sena" : "total");
  const monto = concepto === "parcial" ? "" : numParaCampo(concepto === "sena" && sena ? Math.min(sena, falta) : falta);
  return <FormAccion accion={cobrar.bind(null,pedido,clave)} textoBoton="Registrar cobro">
    <Campos className="grid-cols-1 min-[450px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      <Selector etiqueta="Concepto" name="concepto" value={concepto} onChange={e => elegir(e.target.value)}>
        {Object.entries(CONCEPTOS).filter(([k]) => parcial ? !["sena","total"].includes(k) : k !== "saldo")
          .map(([k, v]) => <option value={k} key={k}>{v}</option>)}
      </Selector>
      <Campo key={concepto} etiqueta="Importe" name="monto" numerico prefijo="$" defaultValue={monto}
        readOnly={concepto === "saldo" || concepto === "total"} />
      <Selector etiqueta="Medio de pago" name="medio" defaultValue="transferencia">
        {Object.entries(MEDIOS).map(([k,v]) => <option value={k} key={k}>{v}</option>)}
      </Selector>
      <Campo etiqueta="Fecha del cobro" name="fecha" type="date" defaultValue={hoy} max={hoy} />
    </Campos>
  </FormAccion>;
}
