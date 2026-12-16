"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Isotipo } from "./isotipo";
import { SECCIONES, esRutaActiva } from "./secciones";
import { cn } from "@/lib/utils";

/** Navegación de escritorio (desde 1024 px). En pantallas chicas la reemplaza NavMovil. */
export function NavLateral({ taller, pie }: { taller?: React.ReactNode; pie?: React.ReactNode }) {
  return (
    <nav aria-label="Principal" className="glass sticky top-5 hidden h-[calc(100dvh-40px)] w-[240px] flex-none flex-col gap-1 overflow-y-auto rounded-xl px-3.5 py-5 lg:flex">
      <Link href="/" className="flex items-center gap-2.5 px-2.5 pt-1 pb-5 text-[22px] font-semibold tracking-[-0.04em]">
        <Isotipo />
        capora
      </Link>
      <Suspense fallback={<Enlaces ruta={null} />}>
        <EnlacesActivos />
      </Suspense>
      <div className="mt-auto flex flex-col gap-3 border-t border-line px-3 pt-3.5 pb-1">
        {taller}
        {pie}
      </div>
    </nav>
  );
}

function EnlacesActivos() {
  return <Enlaces ruta={usePathname()} />;
}

/** `ruta` null: todavía no se sabe la ruta (prerender), se muestran sin activa. */
function Enlaces({ ruta }: { ruta: string | null }) {
  return (
    <>
      {SECCIONES.map(({ href, label, Icono }) => {
        const activa = ruta != null && esRutaActiva(ruta, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={activa ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-md px-3 py-[11px] text-sm transition-colors",
              activa ? "font-semibold text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {activa ? (
              <motion.span
                layoutId="nav-activa"
                className="absolute inset-0 rounded-md bg-glass-strong shadow-[inset_0_1px_0_var(--glass-highlight)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            ) : null}
            <Icono className="relative size-[18px] flex-none" strokeWidth={1.75} aria-hidden="true" />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </>
  );
}
