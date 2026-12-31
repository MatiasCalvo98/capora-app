import { Encabezado } from "@/components/app/encabezado";
import { saludo, type Cuenta } from "@/lib/saludo";

const fechaLarga = new Intl.DateTimeFormat("es-AR", {
  weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires",
});

export function EncabezadoInicio({ ahora, usuario, taller, acciones }: {
  ahora: Date;
  usuario: Cuenta;
  taller: string;
  acciones?: React.ReactNode;
}) {
  const fecha = fechaLarga.format(ahora);
  return (
    <Encabezado
      titulo={saludo(ahora, usuario)}
      bajada={
        <>
          ¿Qué vamos a hacer hoy?
          <span className="mt-1 block text-xs text-ink-subtle">
            {fecha.charAt(0).toUpperCase() + fecha.slice(1)} · {taller}
          </span>
        </>
      }
      acciones={acciones}
    />
  );
}
