import { Prueba } from "./prueba";
import { OpcionMeta } from "@/components/app/privacidad-meta";

export const metadata = {
  title: "Calculadora de costos de impresión 3D gratis",
  description: "Calculá el costo por pieza, compará precios con y sin comisión y estimá cuánto te deja una hora de impresión 3D. Manual o desde tu archivo 3MF.",
};

export default function Cotizar() {
  return <main className="mx-auto w-[90%] max-w-[1100px] py-10 sm:py-16">
    <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">¿Cuánto cobrar por tu pieza?</h1>
    <p className="mt-4 mb-8 text-ink-muted">Cambiá los datos del florero por los tuyos o importá tu placa laminada. Todos los valores están en pesos argentinos.</p>
    <nav aria-label="Herramientas de cotización" className="mb-6 flex flex-wrap gap-2 text-sm font-medium text-brand-text">
      {[["#placa","Costo por pieza"],["#comision","Comisiones"],["#meta","Objetivo mensual · Gratis"]].map(([href,t])=><a key={href} href={href} className={href==="#meta"?"rounded-full bg-rinde-bg px-4 py-2 text-rinde-fg":"glass rounded-full px-4 py-2"}>{t} ↓</a>)}
    </nav>
    <Prueba/>
    <OpcionMeta/>
  </main>;
}
