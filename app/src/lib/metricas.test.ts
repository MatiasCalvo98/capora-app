import { expect, test, vi } from "vitest";
import { POST } from "../app/(publico)/descubri/metricas/route";

test("las métricas solo registran eventos admitidos del mismo sitio", () => {
  const registro = vi.spyOn(console, "info").mockImplementation(() => {});
  const enviar = (evento: string, sitio = "same-origin") => POST(new Request("https://example.test/descubri/metricas", {
    method: "POST",
    headers: { "X-Capora-Evento": evento, "Sec-Fetch-Site": sitio },
    body: "contenido descartado",
  }));
  try {
    expect(enviar("visita", "cross-site").status).toBe(400);
    expect(enviar("dato privado").status).toBe(400);
    for (const evento of ["visita", "cotizacion", "continuar"]) expect(enviar(evento).status).toBe(204);
    expect(registro.mock.calls).toEqual([
      ["capora.adquisicion", "visita"],
      ["capora.adquisicion", "cotizacion"],
      ["capora.adquisicion", "continuar"],
    ]);
  } finally {
    registro.mockRestore();
  }
});
