"use client";

import { useState } from "react";
import { ElegirMultiplicador } from "@/components/app/elegir-multiplicador";
import { OTRO_MODELO, SelectorModelo } from "@/components/app/selector-modelo";
import { buscarModelo, KWH_PROMEDIO } from "@/lib/impresoras";
import { formatARS } from "@/lib/format";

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
  guardarMultiplicadores,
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
        defaultValue={numParaCampo(impresora?.amortizacionHora)}
        ayuda="Costo de repuestos ÷ vida útil en horas. Ej.: $200.000 ÷ 4.320 h = $46/h."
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
    <FormAccion
      accion={editarImpresora.bind(null, impresora.id)}
      variante="secondary"
      pie={
        <BotonAccion accion={quitarImpresora.bind(null, impresora.id)} confirmar={`¿Quitar ${impresora.nombre}? Los productos que la usan quedan sin impresora.`}>
          Quitar
        </BotonAccion>
      }
    >
      <CamposImpresora impresora={impresora} />
    </FormAccion>
  );
}

function CamposCanal({ canal }: { canal?: CanalVenta }) {
  return (
    <Campos>
      <Campo etiqueta="Nombre" name="nombre" defaultValue={canal?.nombre} placeholder="Mercado Libre · Premium" />
      <Campo etiqueta="Comisión" name="comision" numerico sufijo="%" defaultValue={pctParaCampo(canal?.comisionPct ?? null)} ayuda="Sobre el precio de venta." />
      <Campo etiqueta="Cargo fijo por venta" name="cargo_fijo" numerico prefijo="$" defaultValue={numParaCampo(canal?.cargoFijo)} />
      <Campo etiqueta="Ingresos Brutos" name="iibb" numerico sufijo="%" defaultValue={pctParaCampo(canal?.iibbPct ?? null)} ayuda="Retención o percepción." />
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
    <FormAccion
      accion={editarCanal.bind(null, canal.id)}
      variante="secondary"
      pie={
        <BotonAccion accion={quitarCanal.bind(null, canal.id)} confirmar={`¿Quitar ${canal.nombre}?`}>
          Quitar
        </BotonAccion>
      }
    >
      <CamposCanal canal={canal} />
    </FormAccion>
  );
}

export function CanalesTipicos() {
  return <BotonAccion accion={cargarCanalesTipicos} className="text-sm text-ink">Cargar Venta directa, Mercado Libre y Mercado Pago</BotonAccion>;
}

export function FormContrasena() {
  return (
    <FormAccion accion={cambiarContrasena} textoBoton="Guardar contraseña" variante="secondary" limpiar>
      <Campos>
        <Campo etiqueta="Contraseña nueva" name="contrasena" type="password" autoComplete="new-password" ayuda="Al menos 8 caracteres." />
        <Campo etiqueta="Repetila" name="repetir" type="password" autoComplete="new-password" />
      </Campos>
    </FormAccion>
  );
}
