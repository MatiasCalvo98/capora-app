"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CLAVE, leerBorrador } from "@/lib/borrador-publico";
import { buttonVariants } from "@/components/ui/button";

export function Retomar({ nuevo = false }: { nuevo?: boolean }) {
  const [pendiente, mostrar] = useState(false);
  useEffect(() => {
    const revisar = () => mostrar(Boolean(leerBorrador()));
    revisar();
    window.addEventListener("storage", revisar);
    return () => window.removeEventListener("storage", revisar);
  }, []);
  if (!nuevo && !pendiente) return null;
  return <section className="glass flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
    <div>
      <h2 className="text-lg font-semibold">{pendiente ? "Tu cotización está lista para retomar" : "Prepará tu taller"}</h2>
      <p className="mt-1 text-sm text-ink-muted">{pendiente ? "Hay una receta en este navegador. Revisala antes de guardarla." : "Configurá tus costos, tu impresora y tu primer filamento."}</p>
    </div>
    <div className="flex flex-wrap items-center gap-4">
      {pendiente && <button className="text-sm text-ink-muted" onClick={() => {
        localStorage.removeItem(CLAVE);
        mostrar(false);
      }}>Descartar receta</button>}
      <Link href="/empezar" className={buttonVariants({ variant: "primary", size: "sm" })}>{pendiente ? "Retomar cotización" : "Configurar mi taller"}</Link>
    </div>
  </section>;
}
