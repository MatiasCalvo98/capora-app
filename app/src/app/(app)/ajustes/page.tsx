import { Suspense } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { FilaEditable } from "@/components/ui/fila-editable";
import { Panel, Vacio } from "@/components/ui/panel";
import { costoHoraImpresora } from "@/lib/calculo-producto";
import { leerCanales, leerImpresoras, leerTaller, sesion } from "@/lib/datos/leer";
import { formatARS, formatPct } from "@/lib/format";
import { CanalesTipicos, EditarCanal, EditarImpresora, FormContacto, FormContrasena, FormLogo, FormMultiplicadores, FormTaller, NuevaImpresora, NuevoCanal } from "./formularios";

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
  const [taller, impresoras, canales, { usuario, supabase }] = await Promise.all([leerTaller(), leerImpresoras(), leerCanales(), sesion()]);
  const urlLogo =
    taller.plan === "pro" && taller.logoPath ? ((await supabase.storage.from("logos").createSignedUrl(taller.logoPath, 3600)).data?.signedUrl ?? null) : null;

  return (
    <>
      <Link href="/plan" className="glass flex items-center justify-between gap-3 rounded-xl p-5 text-sm font-semibold">Mi plan · {taller.plan==="pro"?"Pro":"Maker"}<span className="text-brand-text">Uso y suscripción →</span></Link>
      <Panel titulo="Tu taller" descripcion="La luz, tu tiempo y el margen por fallas. Cambiarlos recalcula todo el catálogo.">
        <FormTaller taller={taller} />
      </Panel>

      <Panel titulo="Multiplicador" descripcion="Cuántas veces cobrás el costo de impresión. Es lo que usa Capora para sugerir precios y marcar qué rinde.">
        <FormMultiplicadores taller={taller} />
      </Panel>

      <Panel
        titulo="Tus presupuestos"
        descripcion="Lo que va en el encabezado del PDF."
        acciones={
          <span className={taller.plan === "pro" ? "rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white" : "rounded-full border border-line-strong px-2.5 py-1 text-xs font-medium text-ink-muted"}>
            Plan {taller.plan === "pro" ? "Pro" : "Maker"}
          </span>
        }
      >
        <div className="flex flex-col gap-6">
          <FormContacto contacto={taller.contacto} />
          <div className="border-t border-line pt-5">
            <h3 className="m-0 mb-1 text-sm font-semibold">Tu logo</h3>
            {taller.plan === "pro" ? (
              <>
                <p className="mt-0 mb-4 text-[13px] text-ink-muted">Reemplaza la marca de Capora en tus presupuestos.</p>
                <FormLogo urlLogo={urlLogo} />
              </>
            ) : (
              <div className="flex gap-3 rounded-lg border border-dashed border-line-strong px-4 py-3.5 text-[13px] leading-5 text-ink-muted">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p className="m-0">
                  Poner tu propio logo es del <b className="font-semibold text-ink">plan Pro</b>. Mientras tanto, tus presupuestos salen con el nombre de tu taller y la marca
                  de Capora.
                </p>
              </div>
            )}
          </div>
        </div>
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
                      {formatPct(c.comisionPct)} de comisión
                      {c.extras?.financiacionPct ? " · Financiación " + formatPct(c.extras.financiacionPct) : ""}
                      {c.extras?.publicidadPct ? " · Publicidad " + formatPct(c.extras.publicidadPct) : ""}
                      {c.extras?.envio ? " · Envío " + formatARS(c.extras.envio) : ""}
                      {c.extras?.otros ? " · Otros " + formatARS(c.extras.otros) : ""}
                      {c.extras?.tramos.length ? " · Cargo por tramo" : ""}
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
