import { cn } from "@/lib/utils";

/** Placeholder mientras llegan los datos. */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-[24px] bg-glass", className)} />;
}

export function CargandoPantalla() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Cargando">
      <Esqueleto className="h-24" />
      <Esqueleto className="h-72" />
    </div>
  );
}
