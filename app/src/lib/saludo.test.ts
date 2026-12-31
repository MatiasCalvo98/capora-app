import { expect, it } from "vitest";
import { saludo } from "./saludo";

const enArgentina = (hora: string) => new Date(`2026-08-12T${hora}:00-03:00`);

it.each([
  ["05:59", "Buenas noches"], ["06:00", "Buen día"], ["12:59", "Buen día"],
  ["13:00", "Buenas tardes"], ["19:59", "Buenas tardes"], ["20:00", "Buenas noches"],
])("saluda a las %s de Argentina con el nombre del perfil", (hora, texto) => {
  const usuario = { user_metadata: { full_name: "  ángel García " }, email: "otro.nombre@example.com" };
  expect(saludo(enArgentina(hora), usuario)).toBe(`${texto}, Ángel`);
});

it("admite nombres con guion y descarta valores inválidos del perfil", () => {
  const user_metadata = { nombre: 123, first_name: " ", given_name: "Ana-Luz" };
  expect(saludo(enArgentina("09:00"), { user_metadata })).toBe("Buen día, Ana-Luz");
});

it("personaliza las altas por enlace con nombre.apellido sin exponer el correo", () => {
  expect(saludo(enArgentina("15:00"), { email: "LUIS.perez+prueba@example.com" })).toBe("Buenas tardes, Luis");
});

it.each([undefined, "ventas.taller@example.com", "a123@example.com", "alias@example.com"])(
  "conserva el saludo sin datos identificables para %s", (email) => {
    const user_metadata = { name: "persona@example.com", full_name: "a".repeat(60) };
    expect(saludo(enArgentina("23:00"), { email, user_metadata })).toBe("Buenas noches");
  },
);
