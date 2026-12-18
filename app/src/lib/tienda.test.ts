import { describe, expect, it } from "vitest";
import { consulta, ficha, resumen, slugPara, unitario, perfil } from "./tienda";

const producto = ficha.parse({
  id: "ff982111-bdf0-4adc-9872-d08f39442d03",
  nombre: "Florero",
  descripcion: "",
  categoria: "Hogar",
  material: "PLA",
  medidas: "",
  plazo: "",
  personalizacion: "",
  colores: ["Marfil"],
  tamanos: [],
  fotos: [],
  estado: "pedido",
  destacado: true,
  precio: 1850000,
  promo: 1590000,
  desde: 3,
  descuento: 10,
  publicada: true,
});
const item = { id: producto.id, precio: 1, cantidad: 3, colores: "Marfil", tamanos: "", detalle: "" };

describe("tienda", () => {
  it("combina la promoción con el descuento y redondea por unidad en centavos", () => {
    expect(unitario(producto, 2)).toBe(1590000);
    expect(unitario(producto, 3)).toBe(1431000);
    expect(unitario({ ...producto, promo: 105 }, 3)).toBe(95);
    expect(resumen([producto], [item]).mensaje).toContain("3 × Florero · Marfil · $42.930");
  });
  it("evita mostrar un total parcial o permitir una pieza agotada", () => {
    const libre = { ...producto, id: "libre", precio: null, promo: null, desde: null, descuento: null };
    expect(resumen([producto, libre], [item, { ...item, id: "libre" }]).monto).toBe("A cotizar");
    expect(() => resumen([{ ...producto, estado: "agotado" }], [item])).toThrow();
  });
  it("valida la ficha, el enlace comercial y la solicitud a medida", () => {
    expect(slugPara(" Estúdio 3D! ")).toBe("estudio-3d");
    expect(perfil.shape.web.safeParse("javascript:alert(1)").success).toBe(false);
    expect(ficha.safeParse({ ...producto, precio: null }).success).toBe(false);
    expect(ficha.safeParse({ ...producto, descuento: null }).success).toBe(false);
    const c = { nombre: "Sol", telefono: "1100000000", mensaje: "Una maceta", cantidad: 1, items: [], sitio: "" };
    expect(consulta.safeParse(c).success).toBe(true);
    expect(consulta.safeParse({ ...c, sitio: "spam" }).success).toBe(false);
    expect(consulta.safeParse({ ...c, mensaje: "" }).success).toBe(false);
  });
});
