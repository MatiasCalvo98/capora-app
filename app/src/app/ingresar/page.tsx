import { Suspense } from "react";
import { Capas } from "@/components/app/capas";
import { Isotipo } from "@/components/app/isotipo";
import { FormularioIngreso } from "./formulario";

export const metadata = { title: "Ingresar" };

async function Formulario({ searchParams }: { searchParams: PageProps<"/ingresar">["searchParams"] }) {
  const { error } = await searchParams;
  return <FormularioIngreso errorEnlace={error === "enlace"} />;
}

export default function Ingresar({ searchParams }: PageProps<"/ingresar">) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden p-5">
      <Capas />
      <main className="glass relative flex w-full max-w-[420px] flex-col gap-7 rounded-xl px-8 py-9">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 text-[22px] font-semibold tracking-[-0.04em]">
            <Isotipo />
            capora
          </div>
          <div>
            <h1 className="m-0 text-[28px] leading-9 font-semibold tracking-[-0.035em]">Entrá a tu taller</h1>
            <p className="mt-1 text-sm leading-5 text-ink-muted">Capa por capa, sabé cuánto te deja cada pieza.</p>
          </div>
        </div>
        <Suspense fallback={<div className="h-[148px]" />}>
          <Formulario searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
