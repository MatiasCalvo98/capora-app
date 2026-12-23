"use client";

import { useEffect } from "react";
import { medir } from "./metricas";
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
    <header className={s.barra}>
      <div className={s.ancho}>
        <Marca/>
        <nav aria-label="Conocé Capora">
          <a href={base + "#ejemplo"}>Cómo funciona</a>
          <Link href="/cotizar#meta">Objetivo mensual</Link>
          <a href={base + "#taller"}>Funciones</a>
          <a href={base + "#planes"}>Planes</a>
          <a href={base + "#preguntas"}>Preguntas</a>
        </nav>
        <div className={s.acceso}>
          <SelectorModo compacto/>
          <Link href="/ingresar">Ingresar</Link>
          <Link href="/ingresar?registro=1" className={s.boton}>Crear cuenta <ArrowUpRight size={16}/></Link>
        </div>
      </div>
    </header>
    <div className={s.servicio}>
      <Link href="/ayuda/baja">Botón de baja de servicio</Link>
      <Link href="/ayuda/arrepentimiento">Botón de arrepentimiento</Link>
    </div>
    {children}
    <footer className={s.ancho}>
      <Marca/>
      <span>Hecho para talleres de impresión 3D.</span>
      <Link href="/ayuda/soporte">Soporte</Link>
      <Link href="/ayuda/terminos">Términos</Link>
      <Link href="/ayuda/privacidad">Privacidad</Link>
      <Link href="/cotizar">Calculadora</Link>
      <Link href="/ingresar">Ingresar</Link>
    </footer>
  </div>;
}
