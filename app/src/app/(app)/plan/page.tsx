import Link from "next/link";
import { leerCatalogo, sesion } from "@/lib/datos/leer";
import { puedeContratar } from "@/lib/datos/piloto";
import { Suspense } from "react";
import { ArrowUpRight, Check, Gift, Layers3, Sparkles } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Button, buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { formatARS } from "@/lib/format";
import { recursos, precioPro, ahorroFounder, descuentoFounder, type MiPlan } from "@/lib/suscripcion";
import { esPreview, habilitado, leerPlan } from "@/lib/datos/suscripcion";
import { EsperarPago } from "./esperar-pago";
import { gestionar } from "./acciones";
import { PreferenciasMeta } from "@/components/app/privacidad-meta";

export const metadata={title:"Mi plan"};
const regular = formatARS(precioPro(false));
const avisos:Record<string,string>={
  error:"No pudimos completar la operación. Revisá tu plan, el precio o el código e intentá de nuevo.",
  pro:"Se acreditó el pago de prueba. Podés simular la baja desde esta pantalla.",
  ultimos:"Te quedan dos días de prueba. Entrá a Inicio para ver el recordatorio.",
  pendiente:"Pago pendiente de autorización. Podés retomar el mismo intento.",
  rechazo:"Pago de prueba rechazado. No se acreditó ninguna cuota. Podés volver a intentarlo.",
  sexta:"Se acreditó la sexta cuota. La renovación automática quedó cancelada.",
  regular:"Terminó el período fundador. Para seguir con Pro tenés que autorizar el precio regular.",
  cancelar:"La renovación quedó cancelada. Conservás el acceso hasta el vencimiento.",
  avisos:"Guardamos tus preferencias de correo.",
  garantia:"Recibimos tu solicitud de devolución. Queda pendiente la revisión del pago.",
  invitar:"Invitación registrada. Podés consultar las condiciones abajo.",
  canjear:"Se activó tu mes de regalo.",maker:"Estás probando los límites de Maker.",prueba:"Empezaste una nueva prueba simulada.",
};
export default function Page({searchParams}:PageProps<"/plan">) {
  return <><Encabezado titulo="Mi plan" bajada="Tu suscripción, el uso del taller y los beneficios que tenés disponibles."/>
    <Suspense fallback={<CargandoPantalla/>}><Contenido params={searchParams}/></Suspense></>;
}

const nombres={beta:"Capora Pro · Beta gratuita",prueba:"Prueba Pro",activo:"Capora Pro",maker:"Maker",cancelado:"Pro sin renovación",cortesia:"Pro de cortesía"};
const fecha=(valor:string)=>new Date(valor).toLocaleDateString("es-AR",{day:"numeric",month:"long",year:"numeric",timeZone:"America/Argentina/Buenos_Aires"});

async function Contenido({params}:{params:PageProps<"/plan">["searchParams"]}){
  const [plan,{aviso},{productos}]=await Promise.all([leerPlan(),params,leerCatalogo()]);
  const revisar=productos.filter(p=>!p.sinPrecio.length && p.canales.some(c=>c.estado&&c.estado!=="rinde"));
  const demo=esPreview();
  const founder=plan.precio===precioPro(true);
  const cobrar=demo||puedeContratar(await sesion(),plan);
  const enCurso=plan.renovacion==="activo"||plan.renovacion==="pausado";
  const pendiente=plan.renovacion==="pendiente";
  const verificar=plan.duenio&&habilitado()&&(pendiente||(plan.renovacion==="activo"&&plan.estado==="maker"));
  const confirmado=aviso==="avisos"||aviso==="error" || (aviso==="cancelar"&&plan.renovacion==="cancelado") ||
    (aviso==="garantia"&&plan.solicitud) || (aviso==="invitar"&&plan.referido) ||
    (aviso==="canjear"&&plan.estado==="cortesia");
  const texto=(demo||confirmado)&&typeof aviso==="string"&&Object.hasOwn(avisos,aviso)?avisos[aviso]:null;
  return <>
    {((aviso==="volver"&&pendiente)||verificar)&&<EsperarPago verificar={verificar}/>}
    {aviso==="volver"&&plan.estado==="activo"&&<p role="status" className="rounded-lg bg-rinde-bg p-4 text-sm text-rinde-fg">Pago confirmado. Ya tenés Pro en tu taller.</p>}
    {texto&&<p role="status" className={"rounded-lg p-4 text-sm "+(aviso==="error"||aviso==="rechazo"?"bg-norinde-bg text-norinde-fg":"bg-rinde-bg text-rinde-fg")}>{texto}</p>}
    {demo&&<form action={gestionar} className="glass flex flex-wrap items-center gap-2 rounded-xl p-3">
      <b className="mr-auto px-2 text-xs text-brand-text">Preview local · Sin cobros reales</b>
      <Link className={buttonVariants({size:"sm"})} href="/">Recorrer el taller →</Link>
      {!enCurso&&plan.estado!=="cancelado"&&<>
        {!pendiente&&<Button size="sm" name="accion" value="pendiente">Dejar pago pendiente</Button>}
        <Button size="sm" name="accion" value="rechazo">Simular rechazo</Button>
      </>}
      {enCurso&&founder&&<>
        <Button size="sm" name="accion" value="sexta">Simular sexta cuota</Button>
        <Button size="sm" name="accion" value="regular">Terminar promoción</Button>
      </>}
      <Button size="sm" name="accion" value="ultimos">Últimos 2 días</Button>
      <Button size="sm" name="accion" value="maker">Probar Maker</Button>
      <Button size="sm" name="accion" value="prueba">Reiniciar prueba</Button>
    </form>}
    <div className="grid items-start gap-5 xl:grid-cols-[1.25fr_1fr]">
      <section className="glass relative isolate overflow-hidden rounded-[26px] p-6 sm:p-8">
        <div aria-hidden className="absolute -right-14 -top-12 -z-10 size-72 rounded-full bg-brand opacity-[0.13] blur-3xl"/>
        <div className="flex items-center gap-2 text-sm font-semibold text-brand-text"><Layers3 size={18}/>{nombres[plan.estado]}</div>
        <h2 className="mt-5 text-[32px] leading-tight font-semibold tracking-[-0.04em] sm:text-[38px]">
          {plan.estado==="prueba" ? (plan.dias===1?"Último día de Pro":"Te quedan "+plan.dias+" días de Pro") : plan.pro?"Tu taller con Pro":"Tu taller, sin cargo"}
        </h2>
        <p className="mt-2 text-sm leading-6 text-ink-muted">{plan.pro && plan.hasta ? "Acceso hasta el "+fecha(plan.hasta)+". " : ""}
          {plan.estado==="beta"?"Todas las herramientas están incluidas durante la beta. No tenés que cargar una tarjeta y no hay cobros automáticos.":plan.estado==="prueba"?"Al terminar, volvés a Maker sin cargos. Conservás todo tu historial.":plan.estado==="cancelado"?"Después volvés a Maker y mantenés tus datos.":plan.pro?"Tenés acceso a todas las herramientas del taller.":"Cotizá y consultá tu historial cuando quieras."}</p>
        {plan.estado==="prueba"&&<div className="mt-5 flex gap-1.5" aria-hidden>{Array.from({length:14},(_,i)=><i key={i} className={"h-1.5 grow rounded-full "+(i<plan.dias?"bg-brand":"bg-surface-sunken")}/>)}</div>}
        {plan.estado==="prueba"&&!pendiente&&<a className="mt-4 inline-block text-[13px] font-medium text-brand-text" href="/plan/recordatorio" download>Agregar vencimiento al calendario ↓</a>}
        {plan.estado==="cancelado"&&plan.cuotas===6&&<p className="mt-5 rounded-xl bg-surface-sunken p-4 text-sm">Llevás seis cuotas pagas. Al vencer el período, podés volver a contratar Pro por {regular} al mes. No se te va a cobrar automáticamente.</p>}
        {plan.renovacion==="pausado"&&<p className="mt-4 text-sm">Revisá el medio de pago en tus suscripciones de Mercado Pago para reanudar Pro.</p>}
        {enCurso&&founder&&<p className="mt-4 text-sm text-ink-muted">La renovación se detiene después de la sexta cuota. Solo pasás a {regular} al mes si volvés a autorizar el pago.</p>}
        {enCurso||pendiente?<p className="mt-5 text-sm font-medium">{pendiente?"Autorización pendiente":plan.renovacion==="pausado"?"Renovación en pausa":"Renovación mensual"} · {formatARS(plan.precio)} ARS {founder&&"· "+plan.cuotas+" de 6 pagos"}</p>:null}
        {!enCurso && plan.estado!=="beta" && plan.estado!=="cortesia" && plan.estado!=="cancelado" && <div className="mt-6 border-t border-line pt-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-text"><Sparkles size={16}/>{founder?`Pro Founder · ${descuentoFounder}% de descuento`:"Capora Pro"}</p>
          <p className="mt-1"><b className="tabular text-3xl font-semibold tracking-tight">{formatARS(plan.precio)}</b> ARS / mes</p>
          <p className="mt-2 text-[13px] leading-5 text-ink-muted">{founder?`Ahorrás ${formatARS(ahorroFounder)} en seis meses con el precio de lanzamiento para los primeros 100 talleres. Para seguir después, confirmás el precio habitual de ${regular} por mes. `:"Renovación mensual. "}Podés cancelar cuando quieras. Si pagás ahora, el primer mes comienza hoy.</p>
          {!plan.primerPago&&<p className="mt-3 text-[13px] font-medium text-brand-text">Garantía de {plan.diasGarantia} días desde el primer pago.</p>}
          {plan.duenio&&!cobrar&&<p className="mt-3 text-sm text-ink-muted">Las nuevas contrataciones están pausadas. Conservás tu acceso actual.</p>}
          {plan.duenio&&cobrar&&!(aviso==="volver"&&pendiente)&&<form action={gestionar} className="mt-5">
            {!demo&&process.env.CAPORA_CHECKOUT==="privado"&&<p className="mb-3 text-sm font-medium text-brand-text">Piloto privado · Pago real de {formatARS(plan.precio)} ARS por mes, hasta seis pagos. Cancelá la renovación después de la prueba.</p>}
            <p className="mb-3 text-xs leading-5 text-ink-muted">Al confirmar en Mercado Pago autorizás el cobro mensual. Consultá los <Link href="/ayuda/terminos" className="underline">términos</Link> y cómo <Link href="/ayuda/baja" className="underline">dar de baja</Link>.</p>
            <input type="hidden" name="precio" value={plan.precio}/>
            <Button name="accion" value="pro" variant="primary">{demo?(pendiente?"Retomar y simular pago":"Simular pago Pro"):pendiente?"Retomar el pago":"Ir a Mercado Pago"} <ArrowUpRight size={17}/></Button>
          </form>}
        </div>}
        {plan.duenio&&(enCurso||pendiente)&&<details className="mt-5 text-sm">
          <summary className="cursor-pointer font-medium">{pendiente?"Cancelar intento de pago":"Cancelar renovación"}</summary>
          <form action={gestionar}><p className="my-3">No se generarán nuevas cuotas. El tiempo ya pago sigue disponible.</p>
            <Button size="sm" name="accion" value="cancelar">Confirmar cancelación</Button></form>
        </details>}
        {!plan.duenio&&plan.estado!=="beta"&&<p className="mt-4 text-sm">El titular del taller gestiona los pagos.</p>}
        {plan.solicitud?<p className="mt-3 text-sm">Solicitud de devolución registrada.</p>:plan.duenio&&plan.garantia&&<details className="mt-4 text-sm">
          <summary className="cursor-pointer">Garantía de {plan.diasGarantia} días</summary>
          <form action={gestionar}><p className="my-3">Solicitá la revisión de tu primer pago. La devolución se procesa manualmente. Cancelá también la renovación para evitar nuevos cargos.</p>
          <Button size="sm" name="accion" value="garantia">Solicitar devolución</Button></form>
        </details>}
      </section>
      <Uso plan={plan}/>
    </div>
    <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-sm">
      {plan.duenio&&plan.avisos!=null&&<form action={gestionar} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="recibir" value={String(!plan.avisos)}/>
        <span>Avisos de prueba por correo · {plan.avisos?"Activos":"Desactivados"}</span>
        <Button size="sm" name="accion" value="avisos">{plan.avisos?"Desactivar":"Activar"}</Button>
      </form>}
      <nav className="flex flex-wrap gap-4 font-medium text-brand-text">
        <Link href="/ayuda/soporte">Soporte</Link>
        <PreferenciasMeta/>
        <Link href="/ayuda/baja">Baja de servicio</Link>
        <Link href="/ayuda/arrepentimiento">Arrepentimiento</Link>
      </nav>
    </div>
    <Panel titulo="Así trabajaste este mes" acciones={plan.duenio?<a href="/plan/exportar" className={buttonVariants({size:"sm"})}>Exportar mis datos</a>:null} descripcion="Actividad de tu taller desde el primer día del mes en Argentina.">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[["Presupuestos",plan.uso.presupuestos],["Pedidos",plan.uso.pedidos],["Horas observadas",plan.horas.toLocaleString("es-AR")],["Saldo de todas las entregas",formatARS(plan.pendiente/100)]].map(([n,v])=>
          <div key={n} className="min-w-0 rounded-lg bg-surface-sunken p-4"><b className="tabular block text-xl break-words">{v}</b><span className="text-xs text-ink-muted">{n}</span></div>)}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        {revisar.length?<Link className="font-semibold text-brand-text" href="/catalogo">{revisar.length===1?"Un producto por debajo del objetivo":revisar.length+" productos por debajo del objetivo"} · Revisar catálogo →</Link>:
          <Link href="/calculadora" className="font-semibold text-brand-text">Calcular el margen de una pieza →</Link>}
        <Link href="/cotizar#meta" className="font-semibold text-brand-text">Proyectar mi meta mensual →</Link>
      </div>
    </Panel>
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel titulo="Qué cambia con Pro" descripcion="El cálculo de costos es igual de preciso en los dos planes.">
        {["Presupuestos, pedidos, productos y clientes ilimitados","Tu logo en los PDF y reservas automáticas de stock","Programación de tandas y análisis de rentabilidad por producto, canal y fallas","Connect con los dos modelos compatibles","Tienda sin límite de publicaciones, hasta ocho fotos por pieza, carrito, promociones y conversión a pedidos"].map(x=><p key={x} className="mb-3 flex gap-2 text-sm"><Check size={17} className="shrink-0 text-brand-text"/>{x}</p>)}
        <Link href="/tienda" className="text-sm font-semibold text-brand-text">Abrir mi tienda →</Link>
        <p className="mt-4 text-xs leading-5 text-ink-muted">Maker incluye cinco publicaciones, dos fotos por pieza, QR y consultas. Connect requiere Windows y admite una A1 mini y una A1 o A1 Combo por PC. Al bajar de plan se conservan trabajos y vínculos anteriores. Los límites se aplican a nuevas altas.</p>
      </Panel>
      {plan.duenio&&plan.estado!=="beta"&&<Panel titulo="Un mes para cada taller" descripcion="Compartí tu código con otro taller. Se ingresa antes del primer pago.">
        <div className="flex items-center gap-2 rounded-lg bg-rinde-bg p-4 text-rinde-fg"><Gift size={19} className="shrink-0"/><code className="text-xs break-all select-all">{plan.invitacion}</code></div>
        <p className="my-4 text-sm text-ink-muted">Pasados 30 días del primer pago sin devolución, ambos reciben un mes para usar al volver a Maker. Créditos disponibles · {plan.credito}</p>
        {plan.credito>0&&!plan.pro&&!enCurso&&!pendiente&&<form action={gestionar}><Button name="accion" value="canjear">Usar un mes gratis</Button></form>}
        {plan.referido?<p className="text-sm text-brand-text">Invitación registrada</p>:!plan.renovacion&&<details className="text-sm"><summary className="cursor-pointer font-medium">Tengo un código de invitación</summary>
          <form action={gestionar} className="mt-3 grid gap-3"><input aria-label="Código de invitación" className="glass-strong min-w-0 rounded-lg p-3" required name="codigo" maxLength={36}/><Button name="accion" value="invitar">Usar código</Button></form></details>}
      </Panel>}
    </div>
  </>;
}

function Uso({plan}: {plan:MiPlan}){
  return <Panel titulo="Uso del taller" descripcion={plan.estado==="beta"?"Pro sin cargo durante la beta. Los límites de Maker son orientativos.":plan.pro?"Sin topes de plan. Referencia de Maker a la derecha.":"Los tres primeros cupos se renuevan el día 1 de cada mes."}>
    <ul className="grid gap-3.5">{(Object.keys(recursos) as (keyof typeof recursos)[]).map(k=>{
      const n=plan.uso[k],max=plan.limites[k];
      return <li key={k}>
        {!plan.pro&&n>=max*.8&&<p className="mb-1 text-xs font-medium text-brand-text">{n>=max?"Llegaste al límite.":"Te queda poco cupo."} Con Pro podés seguir {k==="archivos"?"importando placas":k==="conexiones"?"conectando impresoras":"agregando "+recursos[k].toLowerCase()}.</p>}
        <div className="mb-1.5 flex justify-between gap-2 text-[13px]"><span>{recursos[k]}</span>
          <span className="tabular font-semibold">{n} <span className="font-normal text-ink-muted">{plan.pro?"· Maker ":"/ "}{max}</span></span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunken"><div className={"h-full rounded-full "+(!plan.pro&&n>=max?"bg-justo-fg":"bg-brand")} style={{width:Math.min(100,n*100/max)+"%"}}/></div>
      </li>;
    })}</ul>
  </Panel>;
}
