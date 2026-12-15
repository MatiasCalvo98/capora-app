import { createElement, type ReactElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { leerCanales, leerTaller, sesion } from "@/lib/datos/leer";
import { leerPresupuesto } from "@/lib/datos/presupuestos";
import { formatImporte, formatFecha, formatPct } from "@/lib/format";
import { aLatin1, PresupuestoPdf, type DatosPdf } from "@/lib/pdf/presupuesto-pdf";
import { calcularPresupuesto } from "@/lib/presupuesto";

/** Descarga el presupuesto en PDF. */
export async function GET(_: Request, { params }: RouteContext<"/presupuestos/[id]/pdf">) {
  const { id } = await params;
  const [p, taller, canales] = await Promise.all([leerPresupuesto(id), leerTaller(), leerCanales()]);
  if (!p) return new Response("No existe ese presupuesto.", { status: 404 });

  const canal = p.canalHistorico ?? canales.find((c) => c.id === p.canalId) ?? null;
  const r = calcularPresupuesto(p.items, { ...p, canal, multObjetivo: taller.multObjetivo, multMinimo: taller.multMinimo });
  const pro = taller.plan === "pro";
  const cantidad = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 3 });

  const datos: DatosPdf = {
    taller: { nombre: taller.nombre, contacto: taller.contacto },
    logo: pro ? await leerLogo(taller.logoPath) : null,
    marcaCapora: !pro,
    numero: p.numero,
    fecha: formatFecha(p.creado),
    validoHasta: p.validoHasta ? formatFecha(p.validoHasta) : null,
    cliente: p.cliente ? { nombre: p.cliente.nombre, contacto: p.cliente.contacto } : null,
    items: r.lineas.map((l) => ({ descripcion: l.descripcion, cantidad: cantidad(l.cantidad), precio: formatImporte(l.precioUnitario), subtotal: formatImporte(l.subtotal) })),
    subtotal: formatImporte(r.subtotal),
    descuento: r.descuento > 0 ? { pct: formatPct(p.descuentoPct), monto: formatImporte(r.descuento) } : null,
    total: formatImporte(r.total),
    sena: r.sena > 0 ? { pct: formatPct(p.senaPct), monto: formatImporte(r.sena), saldo: formatImporte(r.saldo) } : null,
    notas: p.notas,
  };

  const pdf = await renderToBuffer(createElement(PresupuestoPdf, { d: datos }) as unknown as ReactElement<DocumentProps>);
  const cliente = p.cliente ? `-${aLatin1(p.cliente.nombre).replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase()}` : "";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="presupuesto-${p.numero}${cliente}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Baja el logo del taller de Storage y lo devuelve como data URI. */
async function leerLogo(ruta: string | null) {
  if (!ruta) return null;
  const { supabase } = await sesion();
  const { data, error } = await supabase.storage.from("logos").download(ruta);
  if (error || !data) return null;
  const tipo = data.type === "image/jpeg" ? "image/jpeg" : "image/png";
  return `data:${tipo};base64,${Buffer.from(await data.arrayBuffer()).toString("base64")}`;
}
