import { Suspense } from "react";
import Link from "next/link";
import { Encabezado } from "@/components/app/encabezado";
import { EstadoPresupuestoChip } from "@/components/app/estado-presupuesto";
import { buttonVariants } from "@/components/ui/button";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel, Vacio } from "@/components/ui/panel";
import { leerCanales, leerTaller } from "@/lib/datos/leer";
import { leerPresupuestos } from "@/lib/datos/presupuestos";
import { formatImporte, formatFecha, hoyAR } from "@/lib/format";
import { calcularPresupuesto } from "@/lib/presupuesto";

export const metadata = { title: "Presupuestos" };

export default function Page() {
  return (
    <>
      <Encabezado
        titulo="Presupuestos"
        bajada="Armalos con productos del catálogo, mandalos en PDF o por WhatsApp y mirá cuánto te deja cada uno."
        acciones={
          <Link
            href="/presupuestos/nuevo"
            className={buttonVariants({ variant: "primary" })}
          >
            Nuevo presupuesto
          </Link>
        }
      />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const [presupuestos, taller, canales] = await Promise.all([
    leerPresupuestos(),
    leerTaller(),
    leerCanales(),
  ]);
  const hoy = hoyAR();

  if (presupuestos.length === 0) {
    return (
      <Panel>
        <Vacio
          titulo="Todavía no hiciste presupuestos"
          accion={
            <Link
              href="/presupuestos/nuevo"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Hacer el primero
            </Link>
          }
        >
          También podés empezar uno desde la Calculadora, con el precio que
          acabás de calcular.
        </Vacio>
      </Panel>
    );
  }

  const filas = presupuestos.map((p) => {
    const canal = p.canalHistorico ?? canales.find((c) => c.id === p.canalId) ?? null;
    return {
      p,
      r: calcularPresupuesto(p.items, {
        ...p,
        canal,
        multObjetivo: taller.multObjetivo,
        multMinimo: taller.multMinimo,
      }),
    };
  });

  return (
    <Panel>
      {/* Celular: una tarjeta por presupuesto. */}
      <ul className="m-0 flex list-none flex-col p-0 sm:hidden">
        {filas.map(({ p, r }) => (
          <li key={p.id} className="border-t border-line first:border-t-0">
            <Link
              href={`/presupuestos/${p.id}`}
              className="flex items-center justify-between gap-3 py-3"
            >
              <span className="min-w-0">
                <span className="block font-semibold">
                  N.º {p.numero} · {p.cliente?.nombre ?? "Sin cliente"}
                </span>
                <span className="block text-xs text-ink-muted">
                  {formatFecha(p.creado)} ·{" "}
                  {p.items.length === 1
                    ? p.items[0].descripcion
                    : `${p.items.length} ítems`}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="tabular font-semibold">
                  {formatImporte(r.total)}
                </span>
                <EstadoPresupuestoChip
                  estado={p.estado}
                  vencido={p.validoHasta != null && p.validoHasta < hoy}
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] border-collapse text-sm leading-5">
          <thead>
            <tr className="text-left text-xs text-ink-muted">
              <th className="pb-2.5 font-medium">N.º</th>
              <th className="pb-2.5 font-medium">Cliente</th>
              <th className="pb-2.5 font-medium">Fecha</th>
              <th className="pb-2.5 text-right font-medium">Total</th>
              <th className="pb-2.5 text-right font-medium">Te deja</th>
              <th className="pb-2.5 pl-4 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {filas.map(({ p, r }) => {
              return (
                <tr key={p.id} className="border-t border-line">
                  <td className="tabular py-3 pr-3 text-ink-muted">
                    <Link
                      href={`/presupuestos/${p.id}`}
                      className="font-semibold text-ink hover:underline"
                    >
                      {p.numero}
                    </Link>
                  </td>
                  <td className="py-3 pr-3">
                    <Link
                      href={`/presupuestos/${p.id}`}
                      className="hover:underline"
                    >
                      {p.cliente?.nombre ?? (
                        <span className="text-ink-muted">Sin cliente</span>
                      )}
                    </Link>
                    <span className="block text-xs text-ink-muted">
                      {p.items.length === 0
                        ? "Sin ítems"
                        : p.items.length === 1
                          ? p.items[0].descripcion
                          : `${p.items.length} ítems`}
                    </span>
                  </td>
                  <td className="tabular py-3 pr-3 text-ink-muted">
                    {formatFecha(p.creado)}
                  </td>
                  <td className="tabular py-3 pr-3 text-right font-semibold">
                    {formatImporte(r.total)}
                  </td>
                  <td className="tabular py-3 pr-3 text-right text-ink-muted">
                    {r.lineas.length > r.sinCosto ? formatImporte(r.ganancia) : "—"}
                  </td>
                  <td className="py-3 pl-4">
                    <EstadoPresupuestoChip
                      estado={p.estado}
                      vencido={p.validoHasta != null && p.validoHasta < hoy}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
