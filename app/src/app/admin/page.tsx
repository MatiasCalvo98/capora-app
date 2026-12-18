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
import { resumen } from "./acciones";
import { Verificar } from "./verificar";
import { Panel } from "./panel";

export const metadata={title:"Administración · Capora",robots:{index:false,follow:false}};

async function Acceso(){
  await io();
  if(!supabaseConfigurado) notFound();
  const db=await crearClienteServidor();
  const {data}=await db.rpc("estado_admin");
  if(data==="suspendida") redirect("/suspendida");
  if(data==="verificar") return <Verificar/>;
  if(data!=="admin") notFound();
  const datos=await resumen(30);
  if(!datos) return <p role="alert">No pudimos consultar el panel. Volvé a ingresar.</p>;
  return <Panel inicial={datos} preview={esPreview()}/>;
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
