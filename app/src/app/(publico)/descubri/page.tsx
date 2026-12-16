import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Box, Check, CirclePlay, Layers3, Plus, TrendingUp } from "lucide-react";
import { Capas } from "@/components/app/capas";
import { formatARS, formatPct } from "@/lib/format";
import { simularVenta, venta } from "@/lib/primera-cotizacion";
import { Ejemplo, Recorrido } from "./demo";
import s from "../publico.module.css";

export const metadata = {
  title: "Calculadora de impresión 3D y gestión de tu taller",
  description: "Calculá costos y precios de impresión 3D en pesos. Importá un 3MF, compará comisiones y descubrí cuánto ganás por pieza. Probá Capora sin registro.",
};

const preguntas = [
  ["¿Puedo probar con una pieza que ya vendí?", "Sí. Cargá los gramos, el tiempo y tus costos. Poné el precio al que la vendiste para ver cuánto te quedó por pieza y por hora de máquina, incluso si pagaste comisión."],
  ["¿Qué archivo tengo que usar?", "En Bambu Studio u OrcaSlicer, laminá la placa y exportá el archivo laminado (.gcode.3mf). Si guardaste solo el proyecto, podés completar a mano el tiempo y los gramos. Capora lee el archivo en tu navegador."],
  ["¿Y si imprimo varias piezas juntas?", "Cargá el consumo de la placa completa y la cantidad de unidades que podés vender. Si imprimís cuatro partes de un solo producto, poné una unidad. Si imprimís cuatro copias, poné cuatro."],
  ["¿Qué pasa cuando aumenta el filamento?", "Actualizá el precio de la bobina una vez. Capora recalcula el costo de reposición y el precio sugerido de los productos que la usan. Los presupuestos que ya armaste conservan sus importes."],
  ["¿Tengo que poner una tarjeta?", "Podés cotizar sin registrarte. Para guardar productos y armar presupuestos en PDF, creá tu cuenta gratis con un enlace que te llega por email. No necesitás tarjeta."],
];

export default function Landing() {
  const { ganancia } = simularVenta(false, false, false);
  return <main>
    <section className={s.portada}>
      <div className={s.ancho}>
        <div className={s.intro}>
          <p className={s.etiqueta}><Layers3 size={17}/> Para talleres de impresión 3D</p>
          <h1>Imprimís sin parar.<br/><em>¿Cuánto te queda?</em></h1>
          <p className={s.bajada}>El filamento es solo una parte. Sumá luz, desgaste, fallas y tu tiempo. Capora te muestra cuánto cobrar y cuánto ganás por pieza.</p>
          <div className={s.acciones}>
            <Link className={s.boton} href="/cotizar">Cotizar gratis <ArrowRight size={19}/></Link>
            <a href="#ejemplo"><CirclePlay size={20}/> Probar el ejemplo</a>
          </div>
          <div className={s.nota}><Check size={15}/> Sin registro <Check size={15}/> Sin tarjeta</div>
        </div>
        <figure className={s.foto} aria-label="Ejemplo de venta directa de un florero">
          <Image src="/florero.webp" width={1254} height={1254} alt="Una impresora 3D termina un florero de PLA con relieve en espiral" sizes="(max-width: 760px) 100vw, 650px" preload unoptimized/>
          <div className={s.archivo}>
            <Box size={24} strokeWidth={1.55}/>
            <div><b>Florero.3mf</b><span>160 g · 4 h</span></div>
          </div>
          <figcaption className={s.ganancia}>
            <span><TrendingUp size={17}/> Ganancia por pieza</span>
            <div>{formatARS(ganancia)} <small>{formatPct(ganancia / venta)}</small></div>
            <p>Venta directa · {formatARS(venta)}</p>
          </figcaption>
        </figure>
      </div>
    </section>
    <div className={s.ancho}>
      <Ejemplo/>
      <Recorrido/>
      <section id="planes" className={s.planes}>
        <p className={s.etiqueta}>Planes</p>
        <h2>Empezá con una pieza.</h2>
        <div className={s.opciones}>
          <article>
            <h3>Maker <span>Gratis</span></h3>
            <p>Para pasar de un precio a ojo a tu primer presupuesto.</p>
            <ul>{["Calculadora manual e importación 3MF", "Catálogo con costos de reposición", "Presupuestos en PDF con marca Capora"].map(t => <li key={t}><Check size={17}/>{t}</li>)}</ul>
            <Link className={s.boton} href="/ingresar?registro=1">Crear mi cuenta gratis <ArrowRight size={17}/></Link>
          </article>
          <article>
            <h3>Pro <span>Próximamente</span></h3>
            <p>Para talleres que quieren presentar cada presupuesto con su propia marca.</p>
            <ul><li><Check size={17}/>Todo lo de Maker</li><li><Check size={17}/>Tu logo en los presupuestos en PDF</li></ul>
            <p>Mientras preparamos Pro, podés empezar gratis con Maker.</p>
          </article>
        </div>
      </section>
      <section id="preguntas" className={s.preguntas}>
        <h2>Preguntas<br/> frecuentes</h2>
        <div>{preguntas.map(([q, a]) => <details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}</div>
      </section>
      <section className={s.cierre}>
        <Capas/>
        <div><h2>¿Cuánto te dejó tu<br/>última impresión?</h2>
          <Link className={s.boton} href="/cotizar">Calcular mi ganancia <ArrowRight size={18}/></Link>
        </div>
      </section>
    </div>
  </main>;
}
