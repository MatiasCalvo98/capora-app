"use client";

import { motion, useReducedMotion } from "motion/react";

const BARRAS = [
  { ml: 190, w: 500 }, { ml: 110, w: 640 }, { ml: 50, w: 220 }, { ml: 20, w: 220 },
  { ml: 20, w: 220 }, { ml: 50, w: 220 }, { ml: 110, w: 640 }, { ml: 190, w: 500 },
];

/** Fondo de capas: la C del isotipo "imprimiéndose" de arriba hacia abajo. Va detrás del vidrio. */
export function Capas() {
  const reducir = useReducedMotion();
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute -top-64 right-10 size-[640px] rounded-full"
        style={{ background: "radial-gradient(circle, var(--glow), transparent 68%)" }}
      />
      <div className="absolute -right-36 -top-8 flex w-[760px] flex-col gap-3.5">
        {BARRAS.map((b, i) => (
          <motion.span
            key={i}
            className="block h-[46px] rounded-full"
            style={{ marginLeft: b.ml, width: b.w, background: `var(--capa-${i + 1})`, transformOrigin: "right center" }}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={reducir ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 22, delay: 0.08 + i * 0.06 }}
          />
        ))}
      </div>
    </div>
  );
}
