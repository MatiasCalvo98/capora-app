"use client";

import { useEffect } from "react";
import { medir } from "./metricas";
import { Presencia } from "@/components/app/presencia";
import { BotonCookies, PreferenciasMeta, Salida } from "@/components/app/privacidad-meta";
import { useSelectedLayoutSegment } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Isotipo } from "@/components/app/isotipo";
import { SelectorModo } from "@/components/app/selector-modo";
import s from "./publico.module.css";

function Marca() {
  return <Link href="/descubri" className={s.marca}><Isotipo size={35}/>capora</Link>;
}

export default function Publico({ children }: { children: React.ReactNode }) {
  useEffect(() => { medir("visita"); }, []);
  const base = useSelectedLayoutSegment() === "cotizar" ? "/descubri" : "";
  return <div className={s.web}>
    <Presencia pagina={base?"cotizar":"portada"}/>
    <header className={s.barra}>
      <div className={s.ancho}>
        <Marca/>
        <nav aria-label="Conocé Capora">
          <a href={base + "#tienda"}>Tienda online</a>
          <Link href="/cotizar">Calculadora</Link>
          <a href={base + "#taller"}>Producción</a>
          <Link href="/cotizar#meta">Objetivo mensual</Link>
          <a href={base + "#planes"}>Planes</a>
        </nav>
        <div className={s.acceso}>
          <SelectorModo compacto/>
          <a href="/ingresar">Ingresar</a>
          <a href="/ingresar?registro=1" className={s.boton}>Crear cuenta <ArrowUpRight size={16}/></a>
        </div>
      </div>
    </header>
    <div className={s.servicio}>
      <Salida href="/ayuda/baja">Botón de baja de servicio</Salida>
      <Salida href="/ayuda/arrepentimiento">Botón de arrepentimiento</Salida>
    </div>
    <PreferenciasMeta pagina={base?"Calculadora":"Portada"}>
      {children}
      <footer className={s.ancho}>
        <Marca/>
        <span>Hecho para talleres de impresión 3D.</span>
        <Salida href="/ayuda/soporte">Soporte</Salida>
        <Salida href="/ayuda/terminos">Términos</Salida>
        <Salida href="/ayuda/privacidad">Privacidad</Salida>
        <BotonCookies/>
        <Link href="/cotizar">Calculadora</Link>
        <a href="/ingresar">Ingresar</a>
      </footer>
    </PreferenciasMeta>
  </div>;
}
