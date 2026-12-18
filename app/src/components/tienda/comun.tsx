"use client";
import { useState } from "react";
import { Copy, QrCode, Check, ImagePlus, X, Box } from "lucide-react";
import Image from "next/image";
import { imagen } from "@/lib/tienda";

export const campo =
  "w-full min-w-0 rounded-2xl border border-line-strong bg-surface-sunken px-3 py-2.5 text-sm text-ink";
export const rotulo = "grid min-w-0 content-start gap-1.5 text-sm font-medium text-ink-muted";
export const panel = "solid rounded-[26px] p-5 sm:p-7";
export const fila = "flex flex-wrap items-center gap-3";
export const titulo = "text-2xl font-semibold tracking-[-0.045em]";
export const ceja = "text-[11px] font-bold tracking-[.16em] text-brand-text uppercase";
export const nota = "text-sm leading-relaxed text-ink-muted";
export const marcar = "flex items-center gap-2 text-sm font-medium";

export function Foto({
  id,
  alt,
  clase = "",
  prioridad = false,
}: {
  id?: string | null;
  alt: string;
  clase?: string;
  prioridad?: boolean;
}) {
  return (
    <div className={"relative overflow-hidden bg-surface-sunken " + clase}>
      {id ? (
        <Image
          alt={alt}
          unoptimized
          fill
          loading={prioridad ? "eager" : "lazy"}
          src={imagen(id)}
          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 grid place-content-center bg-radial from-brand/25 to-transparent text-brand-text">
          <Box size={42} strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}

export function Compartir({ ruta }: { ruta: string }) {
  const [copiado, set] = useState(false);
  async function compartir(qr: boolean) {
    const link = location.origin + ruta;
    if (!qr) {
      try {
        await navigator.clipboard.writeText(link);
        set(true);
        setTimeout(() => set(false), 2200);
      } catch {
        window.prompt("Copiá el enlace", link);
      }
      return;
    }
    const QR = await import("qrcode");
    const a = document.createElement("a");
    a.href = await QR.toDataURL(link, {
      width: 960,
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#121019" },
    });
    a.download = ruta.slice(3).replaceAll("/", "-") + ".png";
    a.click();
  }
  return (
    <div className="flex flex-wrap gap-4 text-sm font-medium">
      <button className="flex items-center gap-2 hover:underline" type="button" onClick={() => compartir(false)}>
        {copiado ? <Check size={16} /> : <Copy size={16} />}
        {copiado ? "Copiado" : "Copiar enlace"}
      </button>
      <button className="flex items-center gap-2 hover:underline" type="button" onClick={() => compartir(true)}>
        <QrCode size={17} /> Descargar QR
      </button>
    </div>
  );
}

export function Cargar({
  texto,
  alSubir,
  bloqueado = false,
  multiple = false,
}: {
  texto: string;
  alSubir: (archivos: File[]) => void;
  bloqueado?: boolean;
  multiple?: boolean;
}) {
  return (
    <label className="relative flex w-fit cursor-pointer items-center gap-2 rounded-full border border-dashed border-line-strong px-4 py-2 text-sm font-medium focus-within:ring-2 hover:bg-surface-sunken">
      <ImagePlus size={17} />
      {texto}
      <input
        type="file"
        className="sr-only"
        accept="image/png,image/jpeg,image/webp"
        multiple={multiple}
        disabled={bloqueado}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) alSubir(files);
        }}
      />
    </label>
  );
}
export function Quitar({ accion }: { accion: () => void }) {
  return (
    <button
      type="button"
      aria-label="Quitar"
      className="rounded-full bg-surface p-2 hover:text-brand-text"
      onClick={accion}
    >
      <X size={16} />
    </button>
  );
}

export async function prepararFoto(file: File) {
  if (file.size > 12582912 || !["image/png", "image/webp", "image/jpeg"].includes(file.type))
    throw Error("Elegí un JPG, PNG o WebP de hasta 12 MB.");
  const bitmap = await createImageBitmap(file);
  const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const calidad of [0.87, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", calidad));
    if (blob && blob.size <= 850000) {
      const form = new FormData();
      form.set("foto", blob, "foto.webp");
      return form;
    }
  }
  throw Error("Elegí una imagen de menor tamaño.");
}
