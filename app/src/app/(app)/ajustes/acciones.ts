"use server";

import { revalidatePath } from "next/cache";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { sesion } from "@/lib/datos/leer";
import { errorContrasena } from "@/lib/contrasena";
import { aCentavos, leerNumero, leerPorcentaje } from "@/lib/numeros";
import { margenDeMultiplicador } from "@/lib/costos";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const refrescar = () => revalidatePath("/", "layout");

export async function guardarTaller(_: Resultado, datos: FormData): Promise<Resultado> {
  const nombre = texto(datos.get("nombre"));
  const reserva = leerPorcentaje(datos.get("reserva_fallas"));
  const kwh = leerNumero(datos.get("precio_kwh"));
  const hora = leerNumero(datos.get("hora_trabajo"));

  if (!nombre) return fallo("Poné un nombre para el taller.");
  if (reserva == null || reserva < 0 || reserva > 1) return fallo("La reserva por fallas va de 0% a 100%.");
  if (kwh == null || kwh < 0) return fallo("Revisá el precio del kWh.");
  if (hora == null || hora < 0) return fallo("Revisá el valor de tu hora de trabajo.");

  const { supabase, tallerId } = await sesion();
  const { error } = await supabase
    .from("talleres")
    .update({
      nombre,
      reserva_fallas: reserva,
      precio_kwh_centavos: aCentavos(kwh),
      hora_trabajo_centavos: aCentavos(hora),
    })
    .eq("id", tallerId);
  if (error) return falloBase(error);
  refrescar();
  return exito("Guardado. El catálogo ya usa estos valores.");
}

export async function guardarMultiplicadores(_: Resultado, datos: FormData): Promise<Resultado> {
  const objetivo = leerNumero(datos.get("mult_objetivo"));
  const minimo = leerNumero(datos.get("mult_minimo"));
  if (objetivo == null || objetivo <= 1 || objetivo > 15) return fallo("El multiplicador va de ×1,1 a ×15.");
  if (minimo == null || minimo < 1 || minimo > objetivo) return fallo("El mínimo tiene que ser menor o igual a tu multiplicador.");

  const { supabase, tallerId } = await sesion();
  const { error } = await supabase
    .from("talleres")
    .update({
      margen_objetivo: Math.round(margenDeMultiplicador(objetivo) * 10000) / 10000,
      margen_piso: Math.round(margenDeMultiplicador(minimo) * 10000) / 10000,
    })
    .eq("id", tallerId);
  if (error) return falloBase(error);
  refrescar();
  return exito("Guardado. Los precios sugeridos ya usan este multiplicador.");
}

function leerImpresora(datos: FormData) {
  const nombre = texto(datos.get("nombre"));
  const desgaste = leerNumero(datos.get("amortizacion_hora") || "0");
  const watts = leerNumero(datos.get("consumo_watts") || "0");
  if (!nombre) return { error: "Poné un nombre para la impresora." } as const;
  if (desgaste == null || watts == null || !Number.isInteger(watts)) return { error: "Revisá el desgaste y el consumo en watts enteros." } as const;
  if (desgaste < 0 || watts < 0) return { error: "Los valores no pueden ser negativos." } as const;
  return {
    fila: { nombre, modelo: texto(datos.get("modelo")) || null, amortizacion_hora_centavos: aCentavos(desgaste), consumo_watts: Math.round(watts) },
  } as const;
}

export async function crearImpresora(_: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerImpresora(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase, tallerId } = await sesion();
  const { error } = await supabase.from("impresoras").insert({ ...r.fila, taller_id: tallerId });
  if (error) return falloBase(error);
  refrescar();
  return exito("Impresora agregada.");
}

export async function editarImpresora(id: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerImpresora(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase } = await sesion();
  const { error } = await supabase.from("impresoras").update(r.fila).eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  return exito();
}

export async function quitarImpresora(id: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("impresoras").delete().eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  return exito("Impresora quitada.");
}

function leerCanal(datos: FormData) {
  const nombre = texto(datos.get("nombre"));
  if (!nombre || nombre.length>120) return {error:"Revisá el nombre del canal."} as const;
  const numero = (k:string) => texto(datos.get(k)) ? leerNumero(datos.get(k)) ?? NaN : 0;
  const [comision,iibb,financiacion,publicidad,cargo,envio,otros] =
    ["comision","iibb","financiacion","publicidad","cargo_fijo","envio","otros"].map(numero);
  const valido = (n:number)=>n>=0 && n<=1e10 && Math.abs(n*100-Math.round(n*100))<0.001;
  if (![comision,iibb,financiacion,publicidad,cargo,envio,otros].every(valido))
    return {error:"Usá importes y porcentajes positivos con hasta dos decimales."} as const;
  if (Math.round((comision+iibb+financiacion+publicidad)*100)>=10000)
    return {error:"Los porcentajes del canal tienen que sumar menos del 100%."} as const;
  const tramos:{desde:number;cargo:number}[]=[];
  for(let i=0;i<3;i++){
    const desde=numero("desde"+i), fijo=numero("fijo"+i);
    if(!texto(datos.get("desde"+i)) && !texto(datos.get("fijo"+i))) continue;
    if(!valido(desde)||!valido(fijo)||!texto(datos.get("fijo"+i))||desde<=(tramos.at(-1)?.desde??0))
      return {error:"Completá cada tramo con un precio creciente y su cargo. Usá 0 para quitar el cargo."} as const;
    tramos.push({desde,cargo:fijo});
  }
  return {fila:{nombre,comision_pct:comision/100,cargo_fijo_centavos:aCentavos(cargo),iibb_pct:iibb/100,
    extras:{financiacionPct:financiacion/100,publicidadPct:publicidad/100,envio,otros,tramos}}} as const;
}

export async function crearCanal(_: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerCanal(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase, tallerId } = await sesion();
  const { error } = await supabase.from("canales").insert({ ...r.fila, taller_id: tallerId });
  if (error) return falloBase(error);
  refrescar();
  return exito("Canal agregado.");
}

export async function editarCanal(id: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerCanal(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase,tallerId } = await sesion();
  const { error } = await supabase.from("canales").update(r.fila).eq("id", id).eq("taller_id",tallerId).select("id").single();
  if (error) return falloBase(error);
  refrescar();
  return exito();
}

/** Los canales se archivan para no perder los precios cargados. */
export async function quitarCanal(id: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("canales").update({ activo: false }).eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  return exito("Canal quitado.");
}

export async function cargarCanalesTipicos(): Promise<Resultado> {
  const { supabase, tallerId } = await sesion();
  const { error } = await supabase.from("canales").insert([
    { taller_id: tallerId, nombre: "Venta directa", comision_pct: 0, cargo_fijo_centavos: 0, iibb_pct: 0 },
    { taller_id: tallerId, nombre: "Mercado Libre · Clásica", comision_pct: 0.15, cargo_fijo_centavos: 110000, iibb_pct: 0.035 },
    { taller_id: tallerId, nombre: "Link de Mercado Pago", comision_pct: 0.0629, cargo_fijo_centavos: 0, iibb_pct: 0 },
  ]);
  if (error) return falloBase(error);
  refrescar();
  return exito("Canales cargados. Revisá las comisiones con tu cuenta.");
}

export async function cambiarContrasena(_: Resultado, datos: FormData): Promise<Resultado> {
  const nueva = String(datos.get("contrasena") ?? "");
  const repetida = String(datos.get("repetir") ?? "");
  const problema = errorContrasena(nueva);
  if (problema) return fallo(problema);
  if (nueva !== repetida) return fallo("Las dos contraseñas no coinciden.");
  const { supabase } = await sesion();
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) {
    if (error.code === "same_password") return fallo("Es la misma que ya tenías.");
    if (error.code === "weak_password") return fallo("Es muy fácil de adivinar. Probá con otra más larga.");
    if (error.code === "reauthentication_needed") return fallo("Supabase pide volver a entrar antes de cambiarla. Cerrá sesión y volvé a entrar.");
    return fallo("No se pudo cambiar. Probá de nuevo.");
  }
  return exito("Contraseña guardada. Ya podés entrar con ella.");
}

export async function guardarContacto(_: Resultado, datos: FormData): Promise<Resultado> {
  const contacto = texto(datos.get("contacto")).slice(0, 200) || null;
  const { supabase, tallerId } = await sesion();
  const { error } = await supabase.from("talleres").update({ contacto }).eq("id", tallerId);
  if (error) return falloBase(error);
  refrescar();
  return exito("Guardado. Sale en el encabezado de tus presupuestos.");
}

const TIPOS_LOGO: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg" };

/** Sube el logo del taller (solo plan Pro; Storage también lo controla). */
export async function subirLogo(_: Resultado, datos: FormData): Promise<Resultado> {
  const archivo = datos.get("logo");
  if (!(archivo instanceof File) || archivo.size === 0) return fallo("Elegí una imagen.");
  const extension = TIPOS_LOGO[archivo.type];
  if (!extension) return fallo("El logo tiene que ser PNG o JPG.");
  if (archivo.size > 1024 * 1024) return fallo("El logo tiene que pesar menos de 1 MB.");

  const { supabase, tallerId } = await sesion();
  const { data: taller, error: errorTaller } = await supabase.from("talleres").select("plan, logo_path").eq("id", tallerId).single();
  if (errorTaller) return falloBase(errorTaller);
  if (taller.plan !== "pro") return fallo("Tu propio logo es del plan Pro.");

  const ruta = `${tallerId}/logo-${Date.now()}.${extension}`;
  const { error } = await supabase.storage.from("logos").upload(ruta, archivo, { contentType: archivo.type });
  if (error) return fallo("No se pudo subir el logo. Probá de nuevo.");
  const { error: errorGuardar } = await supabase.from("talleres").update({ logo_path: ruta }).eq("id", tallerId);
  if (errorGuardar) return falloBase(errorGuardar);
  if (taller.logo_path) await supabase.storage.from("logos").remove([taller.logo_path]);
  refrescar();
  return exito("Listo: tus presupuestos ya salen con tu logo.");
}

export async function quitarLogo(): Promise<Resultado> {
  const { supabase, tallerId } = await sesion();
  const { data: taller } = await supabase.from("talleres").select("logo_path").eq("id", tallerId).single();
  const { error } = await supabase.from("talleres").update({ logo_path: null }).eq("id", tallerId);
  if (error) return falloBase(error);
  if (taller?.logo_path) await supabase.storage.from("logos").remove([taller.logo_path]);
  refrescar();
  return exito();
}
