import { CerrarSesion } from "@/components/app/cerrar-sesion";
import { Isotipo } from "@/components/app/isotipo";

export default function Suspendida(){
  return <main className="glass mx-auto my-20 grid max-w-md gap-4 rounded-3xl p-8">
    <Isotipo/>
    <h1 className="text-2xl font-semibold">Acceso suspendido</h1>
    <p>Contactá a Capora para revisar el acceso a tu cuenta. Los datos de tu taller se conservan.</p>
    <CerrarSesion/>
  </main>;
}
