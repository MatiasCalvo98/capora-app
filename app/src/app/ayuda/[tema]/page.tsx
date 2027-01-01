import {Suspense} from "react";
import {PreferenciasMeta} from "@/components/app/privacidad-meta";
import {notFound} from "next/navigation";
import Link from "next/link";
import {ArrowLeft,MessageCircle} from "lucide-react";
import {Isotipo} from "@/components/app/isotipo";
import {SelectorModo} from "@/components/app/selector-modo";
import {Capas} from "@/components/app/capas";
import {formatARS} from "@/lib/format";
import {PRECIO_REGULAR, PRECIO_FOUNDER} from "@/lib/suscripcion";
import {soporte} from "@/lib/datos/atencion";
import {esPreview,ofertaPublica} from "@/lib/datos/suscripcion";
import {Formulario} from "./formulario";

const temas={
  baja:"Baja de servicio",arrepentimiento:"Arrepentimiento",terminos:"Términos de uso",privacidad:"Privacidad",soporte:"Ayuda para tu taller"
};
export const metadata={title:"Ayuda y condiciones · Capora"};
async function Contenido({params}:PageProps<"/ayuda/[tema]">){
  const {tema}=await params;
  if(!Object.hasOwn(temas,tema))notFound();
  const whatsapp=soporte();
  const correo=process.env.CAPORA_CORREO_PUBLICO;
  const titular=process.env.CAPORA_RAZON_SOCIAL;
  const local=esPreview();
  const baja=tema==="baja";
  return <>
    <p className="text-xs font-semibold tracking-widest text-brand-text uppercase">Atención al taller</p>
    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{temas[tema as keyof typeof temas]}</h1>
    {local&&<p className="rounded-xl bg-surface-sunken p-3 text-sm">Preview local · Usá datos ficticios. Las solicitudes quedan en esta PC.</p>}
    {(baja||tema==="arrepentimiento")&&<>
      <p>{baja?"Pedí que se detengan los próximos cobros. Conservás el período abonado y tu historial. También podés cancelar la renovación directamente desde Mi plan.":"Si querés dejar sin efecto la contratación a distancia, registrá el pedido acá. Revisamos el cobro y la devolución que corresponda. La garantía comercial no limita tus derechos."}</p>
      <p>Podés hacerlo sin iniciar sesión. Recibís un código en esta pantalla. El equipo revisa el pedido y te contacta al correo registrado. Enviar el formulario no ejecuta cargos ni reintegros.</p>
      <Formulario tipo={tema}/>
    </>}
    {tema==="terminos"&&<>
      <h2>Tu cuenta y tus datos</h2>
      <p>Capora ayuda a estimar precios y gestionar un taller de impresión 3D. Revisá los costos y las condiciones antes de cotizar. Cuidá tus accesos y publicá únicamente imágenes y contenidos que puedas compartir.</p>
      <h2>Prueba y suscripción</h2>
      {ofertaPublica()?<>
      <p>El taller tiene 14 días de Pro sin tarjeta. Si no contratás, seguís en Maker sin cargo. Conservás tu historial y podés exportarlo. Los límites se aplican a nuevas operaciones.</p>
      <p>Solo el titular autoriza el pago por Mercado Pago. El mes comienza con el primer pago acreditado aunque te queden días de prueba. Para nuevas contrataciones, Pro cuesta {formatARS(PRECIO_REGULAR)} ARS por mes con renovación mensual. La oferta Pro Founder de {formatARS(PRECIO_FOUNDER)} ARS por mes admite hasta seis cuotas para los primeros 100 talleres. El cupo se reserva al iniciar el pago. Continuar al precio regular requiere otra autorización.</p>
      </>:<p>Durante la beta tenés Pro gratis, sin tarjeta ni renovación automática. El acceso gratuito no genera cobros al terminar la beta.</p>}
      <h2>Baja y devolución</h2>
      <p>Cancelá la renovación desde Mi plan o pedí la baja acá. Conservás el tiempo abonado. Para nuevas suscripciones podés pedir la devolución del primer pago dentro de 10 días desde su acreditación. La revisamos manualmente. La garantía comercial es adicional a los derechos de arrepentimiento que correspondan por ley.</p>
    </>}
    {tema==="privacidad"&&<>
      <h2>Qué guardamos</h2>
      <p>Usamos tu correo para identificarte y enviarte enlaces y avisos de cuenta. Guardamos los datos de tu taller, clientes, recetas y operaciones para prestar el servicio. El archivo 3MF se lee en tu navegador. Connect envía estados de impresión y conserva los códigos LAN en tu PC.</p>
      <p>La tienda muestra los datos y fotos que decidís publicar. Compartí solo información autorizada. Medimos visitas, cotizaciones y campañas para mejorar Capora. Una visita puede vincularse al alta. La medición del navegador respeta Do Not Track y Global Privacy Control.</p>
      <p>Para conocer el uso en vivo, el panel privado de administración recibe la sección visible, actividad reciente, campaña y zona aproximada de conexión. Si ingresaste, asociamos la presencia a tu cuenta. El mapa agrupa zonas y no solicita el GPS. La última señal se consulta hasta 24 horas y se depura con las siguientes visitas. No guardamos la IP en el registro de presencia.</p>
      {process.env.NEXT_PUBLIC_META_PIXEL_ID&&<>
        <h2>Cookies publicitarias opcionales</h2>
        <p>Si aceptás, usamos el píxel de Meta en la portada y la calculadora y la API de conversiones para medir anuncios. Podemos compartir con Meta las visitas, el registro, el inicio de la prueba, el inicio de pago y la primera suscripción con su importe. Incluimos la IP, el navegador, identificadores de clic y navegador y, al identificarte, tu correo e identificador transformados mediante SHA-256. No enviamos recetas, datos de tus clientes ni datos de tarjeta.</p>
        <p>Recordamos tu elección en este navegador por 180 días. Si aceptás y llegás desde un enlace con un identificador de clic de Meta, lo guardamos en la cookie _fbc por hasta 90 días. El píxel de Meta usa la cookie _fbp para identificar el navegador. Asociamos los datos de medición al intento de pago hasta 48 horas.</p>
        <p>Podés retirar tu permiso desde acá o desde Mi plan. Al hacerlo, borramos ambas cookies publicitarias de este navegador. Rechazar la medición publicitaria no afecta el servicio.</p>
        <PreferenciasMeta/>
      </>}
      <h2>Proveedores y controles</h2>
      <p>Vercel aloja la aplicación y Supabase gestiona la autenticación y los datos. Mercado Pago procesa los cobros. Capora registra referencias y estados de pago, sin guardar el número de tu tarjeta. Si se habilitan avisos de prueba, Resend recibe el correo para entregarlos. Podés desactivarlos en Mi plan.</p>
      <p>Conservamos el historial mientras uses el servicio y los registros necesarios para atender reclamos y obligaciones legales. Podés exportar tus datos desde Mi plan y pedir acceso, actualización o supresión por soporte. Podés presentar reclamos ante la Agencia de Acceso a la Información Pública.</p>
    </>}
    {tema==="soporte"&&<p>Contanos qué estabas intentando hacer y en qué pantalla. Nunca nos envíes contraseñas, códigos LAN ni datos de tu tarjeta.</p>}
    <div className="grid gap-2 border-t border-line pt-5 text-sm">
      <strong>{titular||"Capora"}</strong>
      {correo&&<a href={"mailto:"+correo}>{correo}</a>}
      {whatsapp&&<a className="flex items-center gap-2" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={17}/> Consultar por WhatsApp</a>}
      <nav className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {Object.entries(temas).filter(([k])=>k!==tema).map(([k,n])=><Link key={k} href={"/ayuda/"+k}>{n}</Link>)}
        <Link href="/plan">Mi plan</Link>
      </nav>
    </div>
  </>;
}
export default function Ayuda(props:PageProps<"/ayuda/[tema]">){
  return <main className="relative isolate min-h-dvh overflow-hidden px-4 pb-12">
    <div className="pointer-events-none absolute inset-0 opacity-20"><Capas/></div>
    <div className="relative mx-auto max-w-2xl">
      <header className="flex items-center justify-between py-6"><Link className="flex items-center gap-2 text-xl font-semibold" href="/descubri"><ArrowLeft size={17}/><Isotipo size={30}/>capora</Link><SelectorModo compacto/></header>
      <article className="glass grid gap-5 rounded-[28px] p-6 leading-7 sm:p-10 [&_a]:font-medium [&_a]:text-brand-text [&_h2]:text-xl [&_h2]:font-semibold [&_p]:text-ink-muted">
        <Suspense fallback={<p>Cargando…</p>}><Contenido {...props}/></Suspense>
      </article>
    </div>
  </main>;
}
