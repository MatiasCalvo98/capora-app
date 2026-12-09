"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

type Modo = "noche" | "dia";

function suscribir(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observador.disconnect();
}

const leerModo = (): Modo => (document.documentElement.dataset.theme === "dia" ? "dia" : "noche");

export function SelectorModo() {
  const modo = useSyncExternalStore(suscribir, leerModo, () => "noche" as Modo);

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
    <button type="button" onClick={cambiar} className="flex items-center gap-2 text-xs text-ink-muted hover:text-ink">
      <Icono className="size-4" strokeWidth={1.75} aria-hidden="true" />
      {modo === "noche" ? "Pasar a modo Día" : "Pasar a modo Noche"}
    </button>
  );
}
