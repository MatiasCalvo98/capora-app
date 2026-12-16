"use client";

import { useActionState, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { enviarEnlace, ingresarConContrasena, type EstadoContrasena, type EstadoIngreso } from "./acciones";

const campo = "glass-strong rounded-md border-line-strong px-4 py-3 text-[15px] aria-invalid:border-norinde-fg";

/** Ingreso: con contraseña (por defecto) o con enlace por email. */
export function FormularioIngreso({ errorEnlace, registro }: { errorEnlace: boolean; registro: boolean }) {
  const [modo, setModo] = useState<"contrasena" | "enlace">(errorEnlace || registro ? "enlace" : "contrasena");
  return (
    <div className="flex flex-col gap-5">
      {modo === "contrasena" ? <FormContrasena /> : <FormEnlace errorEnlace={errorEnlace} />}
      <button
        type="button"
        onClick={() => setModo(modo === "contrasena" ? "enlace" : "contrasena")}
        className="self-start text-[13px] font-semibold text-ink-muted underline underline-offset-[3px] hover:text-ink"
      >
        {modo === "contrasena" ? "Prefiero que me manden un enlace por email" : "Entrar con contraseña"}
      </button>
    </div>
  );
}

function FormContrasena() {
  const [estado, accion, enviando] = useActionState<EstadoContrasena, FormData>(ingresarConContrasena, null);
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="email-c" className="text-sm font-medium">Tu email</label>
        <input id="email-c" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={estado?.email} placeholder="nombre@taller.com" className={campo} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="contrasena" className="text-sm font-medium">Contraseña</label>
        <input
          id="contrasena"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={estado ? true : undefined}
          aria-describedby={estado ? "contrasena-error" : undefined}
          className={campo}
        />
        {estado ? <p id="contrasena-error" className="m-0 text-[13px] text-norinde-fg">{estado.mensaje}</p> : null}
      </div>
      <Button type="submit" variant="primary" disabled={enviando} className="w-full justify-center">
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}

function FormEnlace({ errorEnlace }: { errorEnlace: boolean }) {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(
    enviarEnlace,
    errorEnlace ? { estado: "error", mensaje: "El enlace venció o ya se usó. Pedí uno nuevo." } : { estado: "inicial" },
  );
  const reducir = useReducedMotion();
  const transicion = reducir ? { duration: 0 } : { type: "spring" as const, stiffness: 380, damping: 32 };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {estado.estado === "enviado" ? (
        <motion.div
          key="enviado"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={transicion}
          className="flex flex-col gap-3"
          role="status"
        >
          <MailCheck className="size-7 text-brand-text" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="m-0 text-xl font-semibold tracking-[-0.02em]">Revisá tu correo</h2>
          <p className="m-0 text-sm leading-[21px] text-ink-muted">
            Te mandamos un enlace a <b className="font-semibold text-ink">{estado.email}</b>. Abrilo desde este mismo navegador para entrar.
          </p>
          <p className="m-0 text-xs leading-[18px] text-ink-subtle">Si no llega en un par de minutos, mirá en spam o promociones.</p>
        </motion.div>
      ) : (
        <motion.form
          key="formulario"
          action={accion}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={transicion}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-sm font-medium">Tu email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              defaultValue={estado.estado === "error" ? estado.email : undefined}
              aria-invalid={estado.estado === "error" || undefined}
              aria-describedby={estado.estado === "error" ? "email-error" : "email-ayuda"}
              placeholder="nombre@taller.com"
              className={campo}
            />
            {estado.estado === "error" ? (
              <p id="email-error" className="m-0 text-[13px] text-norinde-fg">{estado.mensaje}</p>
            ) : (
              <p id="email-ayuda" className="m-0 text-[13px] text-ink-subtle">Te mandamos un enlace para entrar, sin contraseña.</p>
            )}
          </div>
          <Button type="submit" variant="primary" disabled={enviando} className="w-full justify-center">
            {enviando ? "Enviando…" : "Enviarme el enlace"}
          </Button>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
