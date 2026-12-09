"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { CircleDot, FileText, House, LayoutGrid, Package, Settings } from "lucide-react";
import { Isotipo } from "./isotipo";
import { SelectorModo } from "./selector-modo";
import { cn } from "@/lib/utils";

const SECCIONES = [
  { href: "/", label: "Inicio", Icono: House },
  { href: "/catalogo", label: "Catálogo", Icono: LayoutGrid },
  { href: "/presupuestos", label: "Presupuestos", Icono: FileText },
  { href: "/pedidos", label: "Pedidos", Icono: Package },
  { href: "/insumos", label: "Insumos", Icono: CircleDot },
  { href: "/ajustes", label: "Ajustes", Icono: Settings },
];

export function NavLateral() {
  const ruta = usePathname();
  const activa = (href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));

  return (
    <nav aria-label="Principal" className="glass flex flex-[1_1_220px] flex-col gap-1 self-stretch rounded-xl px-3.5 py-5 md:max-w-[260px]">
      <Link href="/" className="flex items-center gap-2.5 px-2.5 pt-1 pb-5 text-[22px] font-semibold tracking-[-0.04em]">
        <Isotipo />
        capora
      </Link>
      {SECCIONES.map(({ href, label, Icono }) => {
        const esActiva = activa(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={esActiva ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-md px-3 py-[11px] text-sm transition-colors",
              esActiva ? "font-semibold text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {esActiva ? (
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
      <div className="mt-auto flex flex-col gap-3 border-t border-line px-3 pt-3.5 pb-1">
        <div className="text-xs leading-[17px] text-ink-muted">
          Mi taller
          <b className="block font-semibold text-ink">1 impresora · Bambu Lab A1</b>
        </div>
        <SelectorModo />
      </div>
    </nav>
  );
}
