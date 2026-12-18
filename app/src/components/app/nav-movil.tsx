"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, CircleDot, UsersRound } from "lucide-react";
import { motion } from "motion/react";
import { Isotipo } from "./isotipo";
import { SECCIONES, esRutaActiva } from "./secciones";
import { cn } from "@/lib/utils";

/** Cinco pestañas en el celular. Clientes se abre desde la cabecera. */
const PESTANIAS = SECCIONES.filter(s => !["/tienda", "/plan", "/ajustes", "/presupuestos", "/clientes", "/rentabilidad", "/insumos"].includes(s.href));
const AJUSTES = SECCIONES.find((s) => s.href === "/ajustes")!;

/** Navegación de celular y tablet: barra superior con marca y acciones, y pestañas fijas abajo. */
export function NavMovil({ acciones }: { acciones?: React.ReactNode }) {
  return (
    <>
      <header className="glass sticky top-3 z-20 flex items-center justify-between rounded-full py-1 pr-1.5 pl-4 lg:hidden">
        <Link href="/" aria-label="Capora" className="flex items-center gap-2 text-lg font-semibold tracking-[-0.04em]">
          <Isotipo size={22} />
          <span className="hidden min-[380px]:inline">capora</span>
        </Link>
        <div className="flex items-center">
          <Link href="/insumos" aria-label="Insumos" className="flex size-8 items-center justify-center text-ink-muted hover:text-ink"><CircleDot className="size-5"/></Link>
          <Link href="/rentabilidad" aria-label="Rentabilidad" className="flex size-9 items-center justify-center text-ink-muted hover:text-ink">
            <ChartNoAxesCombined className="size-5" aria-hidden />
          </Link>
          <Link href="/clientes" aria-label="Clientes" className="flex size-10 items-center justify-center text-ink-muted hover:text-ink">
            <UsersRound className="size-5" aria-hidden />
          </Link>
          {acciones}
          <Link
            href={AJUSTES.href}
            aria-label="Ajustes"
            className="flex size-11 items-center justify-center rounded-full text-ink-muted hover:text-ink"
          >
            <AJUSTES.Icono className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <nav
        aria-label="Principal"
        className="glass-strong fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-[26px] p-1.5 lg:hidden"
      >
        <Suspense fallback={<Pestanias ruta={null} />}>
          <PestaniasActivas />
        </Suspense>
      </nav>
    </>
  );
}

function PestaniasActivas() {
  return <Pestanias ruta={usePathname()} />;
}

function Pestanias({ ruta }: { ruta: string | null }) {
  return (
    <>
        {PESTANIAS.map(({ href, label, Icono }) => {
          const activa = ruta != null && esRutaActiva(ruta, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={activa ? "page" : undefined}
              className={cn(
                "relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] text-[10.5px] leading-none tracking-[-0.01em] transition-colors",
                activa ? "font-semibold text-ink" : "text-ink-muted",
              )}
            >
              {activa ? (
                <motion.span
                  layoutId="pestania-activa"
                  className="absolute inset-0 rounded-[20px] bg-glass shadow-[inset_0_1px_0_var(--glass-highlight)]"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              ) : null}
              <Icono className={cn("relative size-5", activa && "text-brand-text")} strokeWidth={1.75} aria-hidden="true" />
              <span className="relative max-w-full truncate">{href==="/produccion"?"Taller":label}</span>
            </Link>
          );
        })}
    </>
  );
}
