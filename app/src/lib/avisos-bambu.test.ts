import { describe, it, expect } from "vitest";
import { avisosBambu, textoAvisos } from "./avisos-bambu.mjs";

describe("Avisos de la impresora", () => {
  it("agrupa la pausa de la Combo y sus dos reportes de boquilla sin perder el segundo problema", () => {
    const avisos = avisosBambu(
      "La impresión está pausada. · Error 03008014 · Avisos HMS · 03001A00-00020001, 05000500-00010031",
    );
    expect(avisos.map((a) => a.titulo)).toEqual([
      "La impresión está pausada.",
      "Revisá la boquilla y la placa",
      "Posible incompatibilidad con el software de impresión",
    ]);
  });
  it("explica el aviso real de la Combo sin diagnosticar una causa única", () => {
    const [a] = avisosBambu("Avisos HMS · 03001A00-00020001");
    expect(a.titulo).toBe("Revisá la boquilla y la placa");
    expect(a.detalle).toMatch(/filamento.*placa/i);
    expect(a.guia).toMatch(/^https:\/\/wiki\.bambulab\.com\//);
    expect(textoAvisos("Avisos HMS · 03001A00-00020001")).not.toMatch(/HMS|0300|0002/i);
  });
  it("lee formatos históricos y separa los avisos sin repetirlos", () => {
    const mensajes = avisosBambu(
      "La impresión está pausada. · Error 03004006 · Avisos HMS · 03001A00-00020002, 03001a00-00020001, 03001A00-00020001",
    );
    expect(mensajes.map((a) => a.titulo)).toEqual([
      "La impresión está pausada.",
      "Posible obstrucción en la boquilla",
      "Revisá la boquilla y la placa",
    ]);
    expect(textoAvisos("HMS_0300-1A00-0002-0001")).toBe(textoAvisos("Avisos HMS · 03001A00-00020001"));
  });
  it("oculta códigos desconocidos o incompletos y conserva los avisos conocidos", () => {
    const aviso = textoAvisos("Error 0ABC1234 · Avisos HMS · 07112888-00010000, 07002200-00020001, DEADB");
    expect(aviso).not.toMatch(/HMS|0ABC|0711|0700|DEADB/);
    expect(aviso).toContain("pantalla");
    expect(aviso).toContain("posición 3");
    expect(avisosBambu("Avisos HMS · 03001A00-00020003")[0].guia).toBeUndefined();
  });
  it("preserva errores de conexión y limpia alertas al desaparecer", () => {
    expect(textoAvisos("Acceso rechazado. Revisá el código de red.")).toBe(
      "Acceso rechazado. Revisá el código de red.",
    );
    expect(avisosBambu(null)).toEqual([]);
    expect(textoAvisos("")).toBe("");
  });
});
