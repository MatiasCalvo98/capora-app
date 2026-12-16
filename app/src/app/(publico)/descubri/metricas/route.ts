const permitidos = new Set(["visita", "cotizacion", "continuar"]);

export function POST(request: Request) {
  const evento = request.headers.get("x-capora-evento");
  if (request.headers.get("sec-fetch-site") !== "same-origin" || !evento || !permitidos.has(evento)) {
    return new Response(null, { status: 400 });
  }
  // Solo categorías fijas, sin datos de cotización, identificadores ni URL de origen.
  console.info("capora.adquisicion", evento);
  return new Response(null, { status: 204 });
}
