"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Modo = "noche" | "dia";

function suscribir(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observador.disconnect();
}

const leerModo = (): Modo => (document.documentElement.dataset.theme === "dia" ? "dia" : "noche");

/** Cambia entre Noche y Día y lo recuerda. `compacto` muestra solo el ícono (barra del celular). */
export function SelectorModo({ compacto = false }: { compacto?: boolean }) {
  const modo = useSyncExternalStore(suscribir, leerModo, () => "noche" as Modo);
  const texto = modo === "noche" ? "Pasar a modo Día" : "Pasar a modo Noche";

  function cambiar() {
    const nuevo: Modo = modo === "noche" ? "dia" : "noche";
    document.documentElement.dataset.theme = nuevo;
    try {
      localStorage.setItem("capora-modo", nuevo);
    } catch {
      // Sin almacenamiento (modo privado): el cambio vale para esta visita.
    }
  }

  const Icono = modo === "noche" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={cambiar}
      aria-label={compacto ? texto : undefined}
      className={cn(
        "flex items-center gap-2 text-ink-muted hover:text-ink",
        compacto ? "size-11 justify-center rounded-full" : "text-xs",
      )}
    >
      <Icono className={compacto ? "size-5" : "size-4"} strokeWidth={1.75} aria-hidden="true" />
      {compacto ? null : texto}
    </button>
  );
}
