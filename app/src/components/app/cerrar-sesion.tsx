import { LogOut } from "lucide-react";
import { cerrarSesion } from "@/app/ingresar/acciones";
import { cn } from "@/lib/utils";

export function CerrarSesion({ compacto = false }: { compacto?: boolean }) {
  return (
    <form action={cerrarSesion}>
      <button
        type="submit"
        aria-label={compacto ? "Cerrar sesión" : undefined}
        className={cn(
          "flex items-center gap-2 text-ink-muted hover:text-ink",
          compacto ? "size-11 justify-center rounded-full" : "text-xs",
        )}
      >
        <LogOut className={compacto ? "size-5" : "size-4"} strokeWidth={1.75} aria-hidden="true" />
        {compacto ? null : "Cerrar sesión"}
      </button>
    </form>
  );
}
