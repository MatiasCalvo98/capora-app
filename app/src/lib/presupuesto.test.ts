import { describe, expect, it } from "vitest";
import { calcularPresupuesto, textoWhatsapp } from "./presupuesto";

const ml = { nombre: "ML", comisionPct: 0.15, cargoFijo: 1100, iibbPct: 0.035 };
const opciones = { descuentoPct: 0, senaPct: 0.5, canal: null, multObjetivo: 3, multMinimo: 2 };

describe("presupuesto", () => {
  it("conserva las centésimas del descuento máximo al compartirlo", () => {
    expect(textoWhatsapp({
      taller: "Taller", numero: 1, cliente: null, items: [], descuento: 375.36, descuentoPct: 0.0204,
      total: 18024.64, sena: 0, senaPct: 0, validoHasta: null, notas: null, formatear: String, fecha: String,
    })).toContain("Descuento 2,04%");
  });
  it("suma líneas, descuento y seña", () => {
    const r = calcularPresupuesto(
      [
        { cantidad: 2, precioUnitario: 3000, costo: { impresion: 1000, insumos: 0 } },
        { cantidad: 1, precioUnitario: 1500, costo: { impresion: 0, insumos: 0 } },
      ],
      { ...opciones, descuentoPct: 0.1 },
    );
    expect(r.subtotal).toBe(7500);
    expect(r.descuento).toBe(750);
    expect(r.total).toBe(6750);
    expect(r.sena).toBe(3375);
    expect(r.saldo).toBe(3375);
    // 3000 con 10% de descuento = 2700 por unidad: ×2,7 sobre $1000 de impresión, justo (objetivo ×3, mínimo ×2).
    expect(r.lineas[0].multiplicador).toBeCloseTo(2.7);
    expect(r.lineas[0].estado).toBe("justo");
    expect(r.lineas[0].ganancia).toBeCloseTo(3400);
    // El ítem a medida sin costo no tiene ganancia ni multiplicador.
    expect(r.lineas[1]).toMatchObject({ ganancia: null, multiplicador: null });
    expect(r.sinCosto).toBe(1);
  });

  it("redondea a centavos como el pedido y nunca pide más que el total", () => {
    const item = { cantidad: 1, precioUnitario: 1.5, costo: { impresion: 0, insumos: 0 } };
    expect(calcularPresupuesto([item], { ...opciones, descuentoPct: 0.33, senaPct: 1 }))
      .toMatchObject({ total: 1.01, descuento: 0.49, sena: 1, saldo: 0.01 });
    expect(calcularPresupuesto([item], { ...opciones, senaPct: 1 }))
      .toMatchObject({ total: 1.5, sena: 1.5, saldo: 0 });
    expect(calcularPresupuesto([{ ...item, cantidad: 0.125, precioUnitario: 10.04 }], opciones).total).toBe(1.26);
  });

  it("en un canal descuenta sus comisiones", () => {
    const r = calcularPresupuesto([{ cantidad: 1, precioUnitario: 6900, costo: { impresion: 1000, insumos: 200 } }], { ...opciones, canal: ml });
    // neto = 6900 − 15% − 3,5% − 1100 = 4523,5; (4523,5 − 260) / 1000 = ×4,26
    expect(r.lineas[0].multiplicador).toBeCloseTo(4.2635);
    expect(r.lineas[0].estado).toBe("rinde");
    expect(r.ganancia).toBeCloseTo(3323.5);
  });

  it("arma el texto de WhatsApp", () => {
    const t = textoWhatsapp({
      taller: "Mi taller",
      numero: 7,
      cliente: "Ana",
      items: [{ descripcion: "Llavero", cantidad: 10, subtotal: 15000 }],
      descuento: 1500,
      descuentoPct: 0.1,
      total: 13500,
      sena: 6750,
      senaPct: 0.5,
      validoHasta: "2026-12-30",
      notas: null,
      formatear: (n) => `$${n}`,
      fecha: () => "30/12",
    });
    expect(t).toBe(
      "*Mi taller* · Presupuesto N.º 7\nPara Ana\n\n• 10 × Llavero: $15000\n\nDescuento 10%: −$1500\n*Total: $13500*\nSeña para empezar (50%): $6750\nVálido hasta el 30/12",
    );
  });
});
