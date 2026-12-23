import { Suspense } from "react";
import { ActividadTaller } from "./actividad-taller";
import { Capas } from "@/components/app/capas";
import { CerrarSesion } from "@/components/app/cerrar-sesion";
import { NavLateral } from "@/components/app/nav-lateral";
import { NavMovil } from "@/components/app/nav-movil";
import { ResumenTaller } from "@/components/app/resumen-taller";
import { SelectorModo } from "@/components/app/selector-modo";
import { supabaseConfigurado } from "@/lib/supabase/env";

import { leerPlan } from "@/lib/datos/suscripcion";
import { avisoDePlan } from "@/lib/suscripcion";
import {Guia} from "./guia";
import {sesion} from "@/lib/datos/sesion";
import { Aviso } from "./plan/aviso";

async function Recordatorio(){
  const plan=await leerPlan();
  const aviso=avisoDePlan(plan);
  const {tallerId,usuario}=await sesion();
  return <>
    <Guia clave={"capora.guia."+tallerId+"."+usuario.id} nuevo={plan.estado==="prueba"&&plan.dias>=13&&plan.uso.productos===0}/>
    {aviso&&<Aviso maker={aviso.id==="maker"} clave={["capora",tallerId,aviso.id,plan.hasta].join(".")} titulo={aviso.titulo} accion={aviso.accion}/>}
  </>;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative min-h-dvh overflow-x-clip p-3 pb-28 sm:p-5 sm:pb-28 lg:pb-5">
      <div className="pointer-events-none absolute inset-0 max-lg:opacity-15"><Capas /></div>
      {supabaseConfigurado && <Suspense fallback={null}><ActividadTaller /></Suspense>}
      <div className="relative mx-auto flex max-w-[1400px] items-start gap-5">
        <NavLateral
          taller={
            supabaseConfigurado ? (
              <Suspense fallback={<div className="h-[34px]" />}>
                <ResumenTaller />
              </Suspense>
            ) : null
          }
          pie={
            <>
              <SelectorModo />
              {supabaseConfigurado ? <CerrarSesion /> : null}
            </>
          }
        />
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <NavMovil
            acciones={
              <>
                <SelectorModo compacto />
                {supabaseConfigurado ? <CerrarSesion compacto /> : null}
              </>
            }
          />
          <main className="flex min-w-0 flex-col gap-5">
            {supabaseConfigurado&&<Suspense fallback={null}><Recordatorio/></Suspense>}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
