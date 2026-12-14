import { Suspense } from "react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { FilaEditable } from "@/components/ui/fila-editable";
import { Panel, Vacio } from "@/components/ui/panel";
import { costoHoraImpresora } from "@/lib/calculo-producto";
import { leerCanales, leerImpresoras, leerTaller, sesion } from "@/lib/datos/leer";
import { formatARS, formatPct } from "@/lib/format";
import { CanalesTipicos, EditarCanal, EditarImpresora, FormContrasena, FormMultiplicadores, FormTaller, NuevaImpresora, NuevoCanal } from "./formularios";

export const metadata = { title: "Ajustes" };

export default function Ajustes() {
  return (
    <>
      <Encabezado titulo="Ajustes" bajada="Lo que usa Capora para calcular el costo de cada pieza." />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const [taller, impresoras, canales, { usuario }] = await Promise.all([leerTaller(), leerImpresoras(), leerCanales(), sesion()]);

  return (
    <>
      <Panel titulo="Tu taller" descripcion="La luz, tu tiempo y el margen por fallas. Cambiarlos recalcula todo el catálogo.">
        <FormTaller taller={taller} />
      </Panel>

      <Panel titulo="Multiplicador" descripcion="Cuántas veces cobrás el costo de impresión. Es lo que usa Capora para sugerir precios y marcar qué rinde.">
        <FormMultiplicadores taller={taller} />
      </Panel>

      <Panel titulo="Impresoras" descripcion="Cada hora de impresión suma el desgaste de la máquina y la luz que consume.">
        {impresoras.length === 0 ? (
          <Vacio titulo="Todavía no cargaste impresoras">Agregá al menos una para que el tiempo de impresión entre en el costo.</Vacio>
        ) : (
          <div className="mb-2">
            {impresoras.map((i) => (
              <FilaEditable
                key={i.id}
                resumen={
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span>
                      <span className="font-semibold">{i.nombre}</span>
                      {i.modelo ? <span className="ml-2 text-[13px] text-ink-muted">{i.modelo}</span> : null}
                    </span>
                    <span className="tabular text-sm text-ink-muted">{formatARS(costoHoraImpresora(i, taller.precioKwh))}/h</span>
                  </div>
                }
              >
                <EditarImpresora impresora={i} />
              </FilaEditable>
            ))}
          </div>
        )}
        <details className="mt-3 rounded-lg border border-line px-4 py-3 open:pb-5">
          <summary className="cursor-pointer text-sm font-semibold">+ Agregar impresora</summary>
          <div className="pt-4">
            <NuevaImpresora />
          </div>
        </details>
      </Panel>

      <Panel titulo="Canales de venta" descripcion="Dónde vendés y cuánto se queda cada uno. Con esto se calcula el margen real de cada precio.">
        {canales.length === 0 ? (
          <Vacio titulo="Todavía no cargaste canales" accion={<CanalesTipicos />}>
            Podés cargar los típicos con comisiones de ejemplo y después ajustarlas a tu cuenta.
          </Vacio>
        ) : (
          <div className="mb-2">
            {canales.map((c) => (
              <FilaEditable
                key={c.id}
                resumen={
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="font-semibold">{c.nombre}</span>
                    <span className="tabular text-sm text-ink-muted">
                      {formatPct(c.comisionPct)}
                      {c.cargoFijo > 0 ? ` + ${formatARS(c.cargoFijo)}` : ""}
                      {c.iibbPct > 0 ? ` · IIBB ${(c.iibbPct * 100).toLocaleString("es-AR")}%` : ""}
                    </span>
                  </div>
                }
              >
                <EditarCanal canal={c} />
              </FilaEditable>
            ))}
          </div>
        )}
        <details className="mt-3 rounded-lg border border-line px-4 py-3 open:pb-5">
          <summary className="cursor-pointer text-sm font-semibold">+ Agregar canal</summary>
          <div className="pt-4">
            <NuevoCanal />
          </div>
        </details>
      </Panel>

      <Panel titulo="Tu cuenta" descripcion={<>Entrás como <b className="font-semibold text-ink">{usuario.email}</b>. Con una contraseña no dependés del enlace por email.</>}>
        <FormContrasena />
      </Panel>
    </>
  );
}
