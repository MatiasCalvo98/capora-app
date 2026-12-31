import { io } from "next/cache";
import { OpcionMeta } from "@/components/app/privacidad-meta";
import { Suspense } from "react";
import { precioPro, ahorroFounder, descuentoFounder } from "@/lib/suscripcion";
import { formatARS } from "@/lib/format";
import { ofertaPublica } from "@/lib/datos/suscripcion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { supabaseConfigurado, supabaseUrl } from "@/lib/supabase/env";
import { Margen } from "./margen";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, Target, Layers3, Plus, Store, Calculator, Printer, Boxes, FileText, ChartNoAxesCombined, ArrowDown } from "lucide-react";
import { Capas } from "@/components/app/capas";
import { Portada, VentaInteractiva } from "./portada";
import { Ejemplo, Recorrido } from "./demo";
import { Vidriera } from "./vidriera";
import s from "../publico.module.css";
import v from "./taller.module.css";

export const metadata = {
  title: "Tu taller de impresión 3D, de punta a punta",
  description: "Armá tu tienda online, cotizá desde un 3MF y seguí pedidos, impresoras, materiales y cobros desde Capora. Empezá gratis, sin tarjeta.",
};

const secciones = [
  [Store,"Tienda online","tienda"], [Calculator,"Cotización","ejemplo"],
  [FileText,"Pedidos","pedidos"], [Boxes,"Inventario","inventario"],
  [Printer,"Connect","connect"], [ChartNoAxesCombined,"Rentabilidad","rentabilidad"],
] as const;

const beta=!ofertaPublica();
const regular = formatARS(precioPro(false));
const lanzamiento = formatARS(precioPro(true));
const ahorro = formatARS(ahorroFounder);
const preguntas = [
    ["¿Puedo compartir mis productos sin que se vean mis costos?", "Sí. Elegí qué piezas publicar y compartí tu tienda por enlace o QR. Tus clientes ven las fotos, opciones y precios que elijas. Los costos y la receta quedan en tu taller."],
  ...(beta?[["¿Cuánto cuesta usar Capora?", "Durante la beta tenés Pro gratis, sin tarjeta ni renovación automática."]]:[
  ["¿Qué pasa cuando termina la prueba?", "Los talleres nuevos tienen 14 días de Pro sin tarjeta. Si no contratás, seguís en Maker gratis. Mantenés tus datos y podés exportarlos. Si ya superaste un límite, se frena la creación de registros de ese tipo."],
  ["¿Cómo funciona Pro Founder?", `Los primeros 100 talleres pueden contratar seis mensualidades de ${lanzamiento} ARS. Para continuar después de la sexta, confirmás el precio habitual de ${regular} ARS por mes. Podés cancelar la renovación desde Mi plan y solicitar la devolución del primer pago dentro de los 10 días. El registro gratuito no reserva un cupo.`],
  ]),
  ["¿Necesito conectar una impresora?", "Podés cotizar, presupuestar y gestionar pedidos con cualquier impresora. El seguimiento automático requiere Capora Connect en una PC Windows encendida, en la misma red que una Bambu Lab A1 mini o A1, incluida la Combo. Admite una de cada modelo por PC. La descarga aún está en desarrollo y no tiene firma digital."],
  ["¿Puedo probar con una pieza que ya vendí?", "Sí. Cargá los gramos, el tiempo y tus costos. Poné el precio al que la vendiste para ver cuánto te quedó por pieza y por hora de máquina, incluso si pagaste comisión."],
  ["¿Qué archivo tengo que usar?", "En Bambu Studio u OrcaSlicer, laminá la placa y exportá el archivo laminado (.gcode.3mf). Si guardaste solo el proyecto, podés completar a mano el tiempo y los gramos. Capora lee el archivo en tu navegador."],
  ["¿Y si imprimo varias piezas juntas?", "Cargá el consumo de la placa completa y la cantidad de unidades que podés vender. Si imprimís cuatro partes de un solo producto, poné una unidad. Si imprimís cuatro copias, poné cuatro."],
  ["¿Qué pasa cuando aumenta el filamento?", "Actualizá el precio de la bobina una vez. Capora recalcula el costo de reposición y el precio sugerido de los productos que la usan. Los presupuestos que ya armaste conservan sus importes."],
  ["¿Tengo que poner una tarjeta?", "Podés cotizar sin registrarte. Para guardar productos y armar presupuestos en PDF, creá tu cuenta gratis con un enlace que te llega por email. No necesitás tarjeta."],
];

export default function Landing() {
  return <main>
    <VentaInteractiva>
      <Portada imagen={
        <Image src="/florero.webp" width={1254} height={1254} alt="Una impresora 3D termina un florero de PLA con relieve en espiral" preload unoptimized/>
      }>
        <div className={s.intro}>
          <p className={s.etiqueta}><Layers3 size={17}/> Para talleres de impresión 3D</p>
          <h1>Tu taller 3D,<br/><em>de punta a punta.</em></h1>
          <p className={s.bajada}>Mostrá tus piezas en una tienda online, pasá presupuestos y seguí cada pedido desde la primera capa hasta el último cobro.</p>
          <div className={s.acciones}>
            <a className={s.boton} href="/ingresar?registro=1">Crear mi taller gratis <ArrowRight size={19}/></a>
            <a href="#tienda" className={s.enlaceMeta}>Explorar la demo <ArrowDown size={17}/></a>
          </div>
          <div className={s.nota}><Check size={15}/> {beta?"Pro gratis en beta":"14 días de Pro"} <Check size={15}/> Sin tarjeta</div>
          <Link href="/cotizar" className={s.lanzamiento}>Usar la calculadora sin registro <ArrowRight size={16}/></Link>
        </div>
      </Portada>
      <div className={s.ancho}>
        <nav className={v.mapa} aria-label="Explorá las funciones">
          {secciones.map(([Icono,nombre,id])=><a key={id} href={"#"+id}><Icono size={20}/>{nombre}</a>)}
        </nav>
        <OpcionMeta/>
        <Vidriera/>
        <Ejemplo/>
        <Recorrido/>
      </div>
    </VentaInteractiva>
    <div className={s.ancho}>
      <aside className={s.objetivo} aria-label="Calculadora gratuita de objetivo mensual">
        <div>
          <p className={s.etiqueta}><Target size={18}/> Objetivo mensual · Gratis</p>
          <h2>¿Podés vivir de tus impresiones?</h2>
          <p>Elegí cuánto querés ganar al mes. Calculá cuántas piezas necesitás vender y si te alcanzan las horas de máquina para hacerlas.</p>
        </div>
        <Link href="/cotizar#meta" className={s.boton}>Calcular mi objetivo <ArrowRight size={18}/></Link>
      </aside>
      <Suspense fallback={<Oferta/>}><OfertaVigente/></Suspense>
      <section id="preguntas" className={s.preguntas}>
        <h2>Preguntas<br/> frecuentes</h2>
        <div>{preguntas.map(([q, a]) => <details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}</div>
      </section>
      <section className={s.cierre}>
        <Capas/>
        <div><h2>Tu próxima pieza<br/>ya tiene dónde venderse.</h2>
          <a className={s.boton} href="/ingresar?registro=1">Crear mi taller gratis <ArrowRight size={18}/></a>
        </div>
      </section>
    </div>
  </main>;
}

async function OfertaVigente(){
  if(beta) return <Oferta/>;
  if(!supabaseConfigurado) {
    // En la demo local se puede probar la promoción sin simular un contador de cupos.
    const demoLocal = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(supabaseUrl ?? "");
    return <Oferta demoLocal={demoLocal}/>;
  }
  await io();
  const supabase=await crearClienteServidor();
  const {data,error}=await supabase.rpc("cupos");
  const libres=!error && Number.isInteger(data) && data>=0 && data<=100 ? Number(data) : null;
  return <Oferta libres={libres}/>;
}

function Oferta({libres,demoLocal=false}:{libres?:number|null;demoLocal?:boolean}){
  const fundador = !beta && (libres == null ? demoLocal : libres > 0);
  return <>
      <Margen disponible={fundador} beta={beta}/>
      <section id="planes" className={s.planes}>
        <p className={s.etiqueta}>Planes para tu taller</p>
        <h2>{beta?<>Durante la beta, <em>Pro es gratis.</em></>:<>Probá Pro con <em>tu próximo pedido.</em></>}</h2>
        {!beta&&<p className={s.aclaracion}>Tenés 14 días para probar todo, sin tarjeta. Si no contratás Pro, seguís con Maker gratis y conservás tus datos.</p>}
        <div className={s.opciones}>
          <article>
            <h3>Maker <span>Gratis</span></h3>
            <p>{beta?"El plan gratuito que vas a poder usar después de la beta.":"Para cotizar sin límites a mano, mostrar tus primeras piezas y empezar a tomar pedidos."}</p>
            <ul>{["Calculadora de objetivo mensual","Cotización manual ilimitada y 10 archivos 3MF al mes en tu taller", "15 productos y 20 clientes", "Catálogo online de 5 piezas con QR y WhatsApp", "10 presupuestos con marca Capora y 10 pedidos al mes","Dos impresoras y un vínculo con Connect"].map(t => <li key={t}><Check size={17}/>{t}</li>)}</ul>
            <a className={s.boton} href="/ingresar?registro=1">Crear mi cuenta gratis <ArrowRight size={17}/></a>
          </article>
          <article>
            <h3>{fundador?"Pro Founder":"Pro"} <span>{beta?"Beta gratuita":fundador?`${descuentoFounder}% de descuento`:"14 días gratis"}</span></h3>
            {beta?<p>Usá todas las herramientas desde el primer día. Sin tarjeta ni renovación automática.</p>:<>
            <div className={s.precio}>
              {fundador&&<del aria-label="Precio regular">{regular}</del>}
              <strong>{fundador?lanzamiento:regular}</strong> ARS / mes
            </div>
            {libres!=null&&<div className={s.cupos}>
              <strong>{libres===0?"Cupos fundadores agotados":libres===1?"Queda 1 de 100 lugares":libres+" de 100 lugares disponibles"}</strong>
              <small>{libres>0?"El cupo se reserva al iniciar el pago.":"Podés contratar Pro al precio regular."}</small>
            </div>}
            {fundador?<p><b>Precio de lanzamiento fijo por 6 meses. Ahorrás {ahorro}.</b> Para los primeros 100 talleres que contraten. Después, solo seguís a {regular} por mes si lo autorizás.</p>:
              <p>{libres==null?`Consultá en Mi plan si todavía hay cupos para Pro Founder a ${lanzamiento} por mes durante 6 meses. `:""}Con renovación mensual. Cancelá cuando quieras.</p>}</>}
            <ul>{["3MF, productos, clientes, presupuestos y pedidos ilimitados", "Tienda sin límite de publicaciones, con carrito y promociones", "Tu logo en los PDF y reservas de materiales", "Rentabilidad por canal y producto, análisis de fallas", "Calendario de producción y Connect con ambas máquinas compatibles"].map(t=><li key={t}><Check size={17}/>{t}</li>)}</ul>
            <a className={s.boton} href={beta?"/ingresar?registro=1":"/ingresar?registro=1&plan=pro"}>{beta?"Probar Pro sin tarjeta":"Probar 14 días gratis"} <ArrowRight size={17}/></a>
          </article>
        </div>
        {!beta&&<p className={s.aclaracion}>Cancelá cuando quieras desde Mi plan. Tenés 10 días desde el primer pago para pedir la devolución.</p>}
      </section>
  </>;
}
