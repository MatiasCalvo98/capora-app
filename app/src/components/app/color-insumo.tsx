import type { Insumo } from "@/lib/datos/tipos";

/** Muestra del color del filamento, o un punto neutro para insumos y packaging. */
export function ColorInsumo({ insumo }: { insumo: Pick<Insumo, "colorHex" | "tipo"> }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3.5 flex-none rounded-full border border-line-strong"
      style={{ background: insumo.colorHex ?? (insumo.tipo === "packaging" ? "var(--surface-sunken)" : "var(--glass-strong)") }}
    />
  );
}
