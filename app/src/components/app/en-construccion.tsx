import { Encabezado } from "./encabezado";

/** Pantalla diseñada en el canvas que todavía no está construida. */
export function EnConstruccion({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return (
    <>
      <Encabezado titulo={titulo} />
      <section className="solid rounded-[24px] px-6 py-10">
        <p className="m-0 max-w-[520px] text-[15px] leading-[22px] text-ink-muted">{descripcion}</p>
      </section>
    </>
  );
}
