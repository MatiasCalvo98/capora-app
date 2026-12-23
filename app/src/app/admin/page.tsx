import { Suspense } from "react";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Capas } from "@/components/app/capas";
import { Isotipo } from "@/components/app/isotipo";
import { SelectorModo } from "@/components/app/selector-modo";
import { CerrarSesion } from "@/components/app/cerrar-sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/env";
import { esPreview } from "@/lib/datos/suscripcion";
import { probarTaller } from "@/app/ingresar/acciones";
import { Button } from "@/components/ui/button";
import { resumen } from "./acciones";
import { Verificar } from "./verificar";
import { Solicitudes } from "./solicitudes";
import { Panel } from "./panel";

export const metadata={title:"Administración · Capora",robots:{index:false,follow:false}};

async function Acceso(){
  await io();
  if(!supabaseConfigurado) notFound();
  const db=await crearClienteServidor();
  const {data}=await db.rpc("estado_admin");
  if(data==="suspendida") redirect("/suspendida");
  if(data==="verificar") return <Verificar/>;
  if(data!=="admin"){
    if(!esPreview()) notFound();
    // La preview puede compartir cookies con un taller de prueba de otro sprint.
    return <main className="glass mx-auto my-12 grid max-w-md gap-4 rounded-3xl p-7">
      <p className="text-xs font-semibold tracking-wider text-brand-text">DEMO LOCAL · DATOS FICTICIOS</p>
      <h1 className="text-2xl font-semibold tracking-tight">Abrí la demo de Capora Admin</h1>
      <p className="text-sm leading-6 text-ink-muted">
        {data==="denegado"?"La sesión actual corresponde a un taller sin acceso al panel.":"No pudimos validar la sesión actual."}
        {" "}Cambiá a la cuenta de demostración para probar Crecimiento.
      </p>
      <form action={probarTaller}>
        <Button className="w-full" variant="primary" name="destino" value="admin">Entrar a Capora Admin →</Button>
      </form>
    </main>;
  }
  const datos=await resumen(30);
  if(!datos) return <p role="alert">No pudimos consultar el panel. Volvé a ingresar.</p>;
  return <><Solicitudes/><Panel inicial={datos} preview={esPreview()}/></>;
}

export default function Administracion(){
  return <div className="relative min-h-dvh overflow-x-clip">
    <div className="pointer-events-none absolute inset-0 opacity-20 sm:opacity-30"><Capas/></div>
    <div className="relative mx-auto max-w-[1280px] px-4 pb-16 sm:px-8">
      <header className="flex items-center gap-2 border-b border-line py-4">
        <Link className="flex items-center gap-1.5 text-2xl font-semibold tracking-[-.05em]" href="/"><Isotipo size={32}/>capora</Link>
        <span className="mr-auto text-sm text-ink-muted">Admin</span>
        <Link className="hidden text-sm text-ink-muted hover:text-brand-text sm:block" href="/">Volver al taller</Link>
        <SelectorModo compacto/><CerrarSesion compacto/>
      </header>
      <Suspense fallback={<p className="py-10">Verificando acceso…</p>}><Acceso/></Suspense>
    </div>
  </div>;
}
