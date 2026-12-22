import {revalidatePath} from "next/cache";
import {z} from "zod";
import {crearClienteServidor} from "@/lib/supabase/server";
import {Button} from "@/components/ui/button";

async function resolver(form:FormData){
  "use server";
  const db=await crearClienteServidor();
  const {error}=await db.rpc("atencion_admin",{resolver:z.uuid().parse(form.get("codigo"))});
  if(error) throw Error("No se pudo cerrar la solicitud.");
  revalidatePath("/admin");
}

export async function Solicitudes(){
  const db=await crearClienteServidor();
  const {data,error}=await db.rpc("atencion_admin",{resolver:null});
  if(error) return <p role="alert">No se pudo consultar la bandeja de bajas y arrepentimientos.</p>;
  const solicitudes=z.array(z.object({codigo:z.uuid(),tipo:z.enum(["baja","arrepentimiento"]),correo:z.string(),fecha:z.string()})).parse(data);
  if(!solicitudes.length)return null;
  return <details className="glass my-5 rounded-2xl p-5 text-sm">
    <summary className="cursor-pointer font-semibold text-brand-text">Bajas y arrepentimientos pendientes · {solicitudes.length}</summary>
    <p className="my-3 text-ink-muted">Verificá la identidad, procesá el pedido y respondé al titular. Marcar como atendido solo cierra el ticket.</p>
    {solicitudes.map(s=><form key={s.codigo} action={resolver} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3">
      <div className="break-all"><b>{s.tipo}</b> · {new Date(s.fecha).toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})} · {s.correo}<br/>{s.codigo}</div>
      <Button name="codigo" size="sm" value={s.codigo}>Marcar como atendido</Button>
    </form>)}
  </details>;
}
