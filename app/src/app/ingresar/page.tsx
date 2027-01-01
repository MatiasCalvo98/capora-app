import { esPreview, ofertaPublica } from "@/lib/datos/suscripcion";
import { probarTaller } from "./acciones";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Suspense } from "react";
import { Capas } from "@/components/app/capas";
import { Isotipo } from "@/components/app/isotipo";
import { FormularioIngreso } from "./formulario";
import { Presencia } from "@/components/app/presencia";

export const metadata = { title: "Ingresar" };

async function Formulario({ searchParams }: { searchParams: PageProps<"/ingresar">["searchParams"] }) {
  const { error, registro } = await searchParams;
  const alta = registro === "1";
  const bienvenida=ofertaPublica()?"Probá Pro 14 días sin tarjeta. Después seguís en Maker gratis, salvo que elijas pagar.":"Durante la beta tenés Pro gratis, sin tarjeta ni renovación automática.";
  return <>
    <Presencia pagina={alta?"registro":"ingresar"}/>
    <div>
      <h1 className="m-0 text-[28px] leading-9 font-semibold tracking-[-0.035em]">{alta ? "Creá tu taller gratis" : "Entrá a tu taller"}</h1>
      <p className="mt-1 text-sm leading-5 text-ink-muted">{alta ? bienvenida+" Si ya tenés cuenta, vas a entrar a tu taller." : "Capa por capa, sabé cuánto te deja cada pieza."}</p>
    </div>
    {esPreview() ? <form action={probarTaller} className="grid gap-3">
      <Button variant="primary">Entrar al taller de prueba →</Button>
      <Button name="destino" value="inicio">Recorrer el taller →</Button>
      <Button name="destino" value="admin">Entrar a Capora Admin →</Button>
      <Button name="destino" value="vivo">Abrir En vivo →</Button>
      <p className="text-center text-xs text-ink-muted">Preview local · Sin correos ni pagos reales</p>
    </form> : <FormularioIngreso errorEnlace={error === "enlace"} registro={alta} />}
    <p className="text-xs leading-5 text-ink-muted">Al continuar aceptás los <Link href="/ayuda/terminos" className="underline">términos de uso</Link> y podés consultar la <Link href="/ayuda/privacidad" className="underline">política de privacidad</Link>.</p>
    {!alta && <Link href="/ingresar?registro=1" className="text-sm font-medium text-brand-text">Crear una cuenta gratis →</Link>}
  </>;
}

export default function Ingresar({ searchParams }: PageProps<"/ingresar">) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden p-5">
      <Capas />
      <main className="glass relative flex w-full max-w-[420px] flex-col gap-7 rounded-xl px-8 py-9">
        <div className="flex flex-col gap-4">
          <Link href="/descubri" className="flex items-center gap-2.5 text-[22px] font-semibold tracking-[-0.04em]">
            <Isotipo />
            capora
          </Link>
        </div>
        <Suspense fallback={<div className="h-[148px]" />}>
          <Formulario searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
