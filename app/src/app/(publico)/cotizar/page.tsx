import { Prueba } from "./prueba";

export const metadata = {
  title: "Calculadora de costos de impresión 3D gratis",
  description: "Calculá el costo por pieza, compará precios con y sin comisión y estimá cuánto te deja una hora de impresión 3D. Manual o desde tu archivo 3MF.",
};

export default function Cotizar() {
  return <main className="mx-auto w-[90%] max-w-[1100px] py-10 sm:py-16">
    <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">¿Cuánto cobrar por tu pieza?</h1>
    <p className="mt-4 mb-8 text-ink-muted">Cambiá los datos del florero por los tuyos o importá tu placa laminada. Todos los valores están en pesos argentinos.</p>
    <Prueba/>
  </main>;
}
