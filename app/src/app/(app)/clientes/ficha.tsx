import { Campo, Campos } from "@/components/ui/campo";
import { FormAccion } from "@/components/ui/form-accion";
import type { Cliente } from "@/lib/datos/tipos";
import { guardarCliente } from "./acciones";

export function Ficha({ cliente }: { cliente?: Cliente }) {
  return <FormAccion accion={guardarCliente.bind(null, cliente?.id ?? null)} textoBoton={cliente ? "Guardar cambios" : "Crear cliente"}>
    <Campos>
      <Campo etiqueta="Nombre o empresa" name="nombre" defaultValue={cliente?.nombre} maxLength={160} />
      <Campo etiqueta="Contacto" name="contacto" defaultValue={cliente?.contacto ?? ""} placeholder="Teléfono, email o WhatsApp" maxLength={200} />
      <Campo etiqueta="Origen" name="origen" defaultValue={cliente?.origen ?? ""} placeholder="Instagram, recomendación…" maxLength={100} />
    </Campos>
    <label className="text-[13px] font-medium text-ink-muted">Notas del taller
      <textarea name="notas" defaultValue={cliente?.notas ?? ""} rows={3} maxLength={2000}
        className="mt-1.5 block w-full rounded-md border border-line-strong bg-surface-sunken p-3 text-sm text-ink" /></label>
  </FormAccion>;
}
