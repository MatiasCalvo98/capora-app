"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { crearClienteNavegador } from "@/lib/supabase/client";

export function Verificar(){
  const [mensaje,avisar]=useState("");
  const [ocupado,esperar]=useState(false);
  const [alta,preparar]=useState<{id:string;qr:string}>();
  async function configurar(){
    esperar(true);
    avisar("");
    try{
      const {mfa}=crearClienteNavegador().auth;
      const factores=await mfa.listFactors();
      if(factores.error) throw factores.error;
      if(factores.data.totp.length) return avisar("Ya tenés un segundo factor. Usá el código de tu aplicación.");
      const {data,error}=await mfa.enroll({factorType:"totp",issuer:"Capora"});
      if(error) throw error;
      preparar({id:data.id,qr:data.totp.qr_code});
    }catch{avisar("No pudimos configurar el segundo factor. Revisá la sesión con el responsable de la plataforma.");}
    finally{esperar(false);}
  }
  async function verificar(form:FormData){
    esperar(true);
    avisar("");
    try{
      const {mfa}=crearClienteNavegador().auth;
      const {data,error}=await mfa.listFactors();
      if(error) throw error;
      const factorId=alta?.id??data.totp[0]?.id;
      if(!factorId) return avisar("Primero configurá tu aplicación de autenticación.");
      const r=await mfa.challengeAndVerify({factorId,code:String(form.get("codigo"))});
      if(r.error) throw r.error;
      window.location.reload();
    }catch{avisar("No pudimos verificar el código. Probá con uno nuevo.");}
    finally{esperar(false);}
  }
  return <form action={verificar} className="glass mx-auto my-16 grid max-w-md gap-4 rounded-3xl p-7">
    <h1 className="text-2xl font-semibold">Verificá tu identidad</h1>
    {alta?<><p className="text-sm">Escaneá este QR con tu aplicación de autenticación. Guardalo en privado.</p>
      <Image unoptimized src={alta.qr} alt="QR privado para vincular el segundo factor" width={220} height={220} className="mx-auto bg-white p-2"/>
    </>:<Button type="button" disabled={ocupado} onClick={configurar}>Configurar por primera vez</Button>}
    <label>Código de tu aplicación de autenticación
      <input className="mt-3 w-full rounded-xl border border-line-strong bg-surface p-3" inputMode="numeric" autoComplete="one-time-code" name="codigo" required pattern="[0-9]{6}" maxLength={6}/>
    </label>
    {mensaje&&<p role="alert">{mensaje}</p>}
    <Button disabled={ocupado} variant="primary">Verificar</Button>
  </form>;
}
