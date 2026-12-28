"use client";

import { useState } from "react";
import { ElegirMultiplicador } from "@/components/app/elegir-multiplicador";
import { OTRO_MODELO, SelectorModelo } from "@/components/app/selector-modelo";
import { buscarModelo, KWH_PROMEDIO } from "@/lib/impresoras";
import { formatARS } from "@/lib/format";
import { MINIMO_CONTRASENA } from "@/lib/contrasena";
import { DESGASTE_INICIAL } from "@/lib/desgaste";

import { BotonAccion, FormAccion } from "@/components/ui/form-accion";
import { Campo, Campos } from "@/components/ui/campo";
import { numParaCampo, pctParaCampo } from "@/lib/numeros";
import type { CanalVenta, Impresora, Taller } from "@/lib/datos/tipos";
import {
  cambiarContrasena,
  cargarCanalesTipicos,
  crearCanal,
  crearImpresora,
  editarCanal,
  editarImpresora,
  guardarContacto,
  guardarMultiplicadores,
  quitarLogo,
  subirLogo,
  guardarTaller,
  quitarCanal,
  quitarImpresora,
} from "./acciones";

export function FormTaller({ taller }: { taller: Taller }) {
  return (
    <FormAccion accion={guardarTaller}>
      <Campos>
        <Campo etiqueta="Nombre del taller" name="nombre" defaultValue={taller.nombre} className="col-span-full sm:col-span-2" />
        <Campo etiqueta="Margen de error" name="reserva_fallas" numerico sufijo="%" defaultValue={pctParaCampo(taller.reservaFallas)} ayuda="Por fallas: se suma al costo de impresión." />
        <Campo
          etiqueta="Precio de la luz"
          name="precio_kwh"
          numerico
          prefijo="$"
          sufijo="/kWh"
          defaultValue={numParaCampo(taller.precioKwh)}
          placeholder={String(KWH_PROMEDIO)}
          ayuda={`Aproximado: ${formatARS(KWH_PROMEDIO)} el kWh, como promedio. El tuyo está en la factura.`}
        />
        <Campo etiqueta="Tu hora de trabajo" name="hora_trabajo" numerico prefijo="$" sufijo="/h" defaultValue={numParaCampo(taller.horaTrabajo)} ayuda="Para lijado, armado, empaque." />
      </Campos>
    </FormAccion>
  );
}

/** Multiplicador objetivo (con los de referencia a la vista) y el mínimo aceptable. */
export function FormMultiplicadores({ taller }: { taller: Taller }) {
  const redondo = (v: number) => Math.round(v * 10) / 10;
  return (
    <FormAccion accion={guardarMultiplicadores}>
      <ElegirMultiplicador valor={redondo(taller.multObjetivo)} name="mult_objetivo" etiqueta="Tu multiplicador de siempre" />
      <Campos>
        <Campo
          etiqueta="Multiplicador mínimo"
          name="mult_minimo"
          numerico
          prefijo="×"
          defaultValue={numParaCampo(redondo(taller.multMinimo))}
          ayuda="Por debajo de esto, el producto se marca como que no rinde."
        />
      </Campos>
    </FormAccion>
  );
}

function CamposImpresora({ impresora }: { impresora?: Impresora }) {
  const conocido = impresora ? buscarModelo(impresora.modelo) : buscarModelo("Bambu Lab A1");
  const [preset, setPreset] = useState(conocido ? `${conocido.marca} ${conocido.modelo}` : OTRO_MODELO);
  const [consumo, setConsumo] = useState(impresora ? numParaCampo(impresora.consumoWatts) : String(conocido?.watts ?? ""));
  return (
    <Campos>
      <Campo etiqueta="Nombre" name="nombre" defaultValue={impresora?.nombre} placeholder="La A1 del medio" />
      <SelectorModelo
        valor={preset}
        onCambio={(nombre, watts) => {
          setPreset(nombre);
          if (watts != null) setConsumo(String(watts));
        }}
      />
      {preset === OTRO_MODELO ? (
        <Campo etiqueta="¿Qué modelo?" name="modelo" defaultValue={impresora?.modelo ?? ""} placeholder="Marca y modelo" />
      ) : (
        <input type="hidden" name="modelo" value={preset} />
      )}
      <Campo
        etiqueta="Desgaste por hora"
        name="amortizacion_hora"
        numerico
        prefijo="$"
        sufijo="/h"
        defaultValue={numParaCampo(impresora?.amortizacionHora ?? DESGASTE_INICIAL)}
        ayuda="Dividí el valor de la impresora más los repuestos por las horas de uso previstas."
      />
      <Campo etiqueta="Consumo" name="consumo_watts" numerico sufijo="W" value={consumo} onChange={(e) => setConsumo(e.target.value)} ayuda="Promedio imprimiendo." />
    </Campos>
  );
}

export function NuevaImpresora() {
  return (
    <FormAccion accion={crearImpresora} textoBoton="Agregar impresora" limpiar>
      <CamposImpresora />
    </FormAccion>
  );
}

export function EditarImpresora({ impresora }: { impresora: Impresora }) {
  return (
    <>
      <FormAccion accion={editarImpresora.bind(null, impresora.id)} variante="secondary">
        <CamposImpresora impresora={impresora} />
      </FormAccion>
      <div className="mt-2">
        <BotonAccion accion={quitarImpresora.bind(null, impresora.id)} confirmar={`¿Quitar ${impresora.nombre}? Los productos que la usan quedan sin impresora.`}>
          Quitar
        </BotonAccion>
      </div>
    </>
  );
}

function CamposCanal({ canal }: { canal?: CanalVenta }) {
  return (
    <Campos>
      <Campo etiqueta="Nombre" name="nombre" defaultValue={canal?.nombre} placeholder="Mercado Libre · Premium" />
      <Campo etiqueta="Comisión" name="comision" numerico sufijo="%" defaultValue={pctParaCampo(canal?.comisionPct ?? null)} ayuda="Sobre el precio de venta." />
      <Campo etiqueta="Cargo fijo por unidad" name="cargo_fijo" numerico prefijo="$" defaultValue={numParaCampo(canal?.cargoFijo)} />
      <Campo etiqueta="Ingresos Brutos" name="iibb" numerico sufijo="%" defaultValue={pctParaCampo(canal?.iibbPct ?? null)} ayuda="Retención o percepción." />
      <Campo etiqueta="Financiación" name="financiacion" numerico sufijo="%" defaultValue={pctParaCampo(canal?.extras?.financiacionPct)} />
      <Campo etiqueta="Publicidad" name="publicidad" numerico sufijo="%" defaultValue={pctParaCampo(canal?.extras?.publicidadPct)} />
      <Campo etiqueta="Envío por unidad" name="envio" numerico prefijo="$" defaultValue={numParaCampo(canal?.extras?.envio)} ayuda="Solo lo que pagás vos." />
      <Campo etiqueta="Otros por unidad" name="otros" numerico prefijo="$" defaultValue={numParaCampo(canal?.extras?.otros)} />
      <details className="col-span-full">
        <summary className="cursor-pointer text-sm font-semibold text-brand-text">Cargos por tramo de precio</summary>
        <p className="my-3 text-xs text-ink-muted">Cada tramo reemplaza el cargo fijo desde ese precio unitario con descuento. Usá 0 si deja de cobrarse.</p>
        {[0,1,2].map(i=><div key={i} className="mb-3 grid grid-cols-2 gap-3">
          <Campo etiqueta={"Desde · tramo "+(i+1)} name={"desde"+i} numerico prefijo="$" defaultValue={numParaCampo(canal?.extras?.tramos[i]?.desde)} />
          <Campo etiqueta="Cargo por unidad" name={"fijo"+i} numerico prefijo="$" defaultValue={numParaCampo(canal?.extras?.tramos[i]?.cargo)} />
        </div>)}
      </details>
    </Campos>
  );
}

export function NuevoCanal() {
  return (
    <FormAccion accion={crearCanal} textoBoton="Agregar canal" limpiar>
      <CamposCanal />
    </FormAccion>
  );
}

export function EditarCanal({ canal }: { canal: CanalVenta }) {
  return (
    <>
      <FormAccion accion={editarCanal.bind(null, canal.id)} variante="secondary">
        <CamposCanal canal={canal} />
      </FormAccion>
      <div className="mt-2">
        <BotonAccion accion={quitarCanal.bind(null, canal.id)} confirmar={`¿Quitar ${canal.nombre}?`}>
          Quitar
        </BotonAccion>
      </div>
    </>
  );
}

export function CanalesTipicos() {
  return <BotonAccion accion={cargarCanalesTipicos} className="text-sm text-ink">Cargar Venta directa, Mercado Libre y Mercado Pago</BotonAccion>;
}

export function FormContrasena() {
  return (
    <FormAccion accion={cambiarContrasena} textoBoton="Guardar contraseña" variante="secondary" limpiar>
      <Campos>
        <Campo etiqueta="Contraseña nueva" name="contrasena" type="password" autoComplete="new-password" required
          minLength={MINIMO_CONTRASENA} ayuda={`Al menos ${MINIMO_CONTRASENA} caracteres. Probá con una frase única de varias palabras.`} />
        <Campo etiqueta="Repetila" name="repetir" type="password" autoComplete="new-password" required />
      </Campos>
    </FormAccion>
  );
}

export function FormContacto({ contacto }: { contacto: string | null }) {
  return (
    <FormAccion accion={guardarContacto}>
      <Campo
        etiqueta="Tu contacto"
        name="contacto"
        defaultValue={contacto ?? ""}
        placeholder="WhatsApp 11 5555-5555 · @mitaller"
        ayuda="Va debajo del nombre del taller en cada presupuesto."
      />
    </FormAccion>
  );
}

export function FormLogo({ urlLogo }: { urlLogo: string | null }) {
  return (
    <div className="flex flex-col gap-4">
      {urlLogo ? (
        <div className="flex flex-wrap items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada y temporal de Storage */}
          <img src={urlLogo} alt="Logo del taller" className="max-h-16 max-w-[180px] rounded-md bg-white object-contain p-2" />
          <BotonAccion accion={quitarLogo} confirmar="¿Quitar el logo? Los presupuestos van a salir con el nombre del taller.">
            Quitar logo
          </BotonAccion>
        </div>
      ) : null}
      <FormAccion accion={subirLogo} textoBoton={urlLogo ? "Cambiar logo" : "Subir logo"} variante="secondary" limpiar>
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="campo-logo" className="text-[13px] font-medium text-ink-muted">
            Imagen del logo
          </label>
          <input
            id="campo-logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg"
            className="text-sm text-ink-muted file:mr-3 file:rounded-full file:border file:border-line-strong file:bg-surface-sunken file:px-3.5 file:py-1.5 file:text-[13px] file:font-semibold file:text-ink"
          />
          <p className="m-0 text-xs text-ink-subtle">PNG o JPG de hasta 1 MB. Con fondo transparente o blanco queda mejor.</p>
        </div>
      </FormAccion>
    </div>
  );
}
