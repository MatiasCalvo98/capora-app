"use client";
import {useActionState} from "react";
import {Button} from "@/components/ui/button";
import {solicitar} from "./acciones";

export function Formulario({tipo}:{tipo:string}){
  const [estado,enviar,pendiente]=useActionState(solicitar,{});
  if(estado.codigo) return <div role="status" className="rounded-xl bg-rinde-bg p-5 text-rinde-fg">
    <strong>Solicitud registrada</strong><p>Guardá tu comprobante. Vamos a verificar la titularidad antes de hacer cambios.</p>
    <code className="mt-2 block text-sm break-all select-all">{estado.codigo}</code>
  </div>;
  return <form action={enviar} className="grid gap-4">
    <input type="hidden" name="tipo" value={tipo}/>
    <label className="grid gap-2 font-medium">Correo de tu cuenta
      <input className="glass-strong min-w-0 rounded-xl p-3" type="email" autoComplete="email" required maxLength={254} name="correo"/>
    </label>
    {estado.error&&<p role="alert" className="text-norinde-fg">{estado.error}</p>}
    <Button variant="primary" disabled={pendiente}>{pendiente?"Registrando…":tipo==="baja"?"Solicitar baja":"Solicitar arrepentimiento"}</Button>
  </form>;
}
