import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { analizarProducto } from "./calculo-producto";
import { cotizar } from "./cotizacion";
import { prepararProducto } from "./guardar-cotizacion";
import type { Insumo, Taller } from "./datos/tipos";
import { aPesos } from "./numeros";
import { abrir3mf, datosDePlacas } from "./tresmf";
import { strToU8, zipSync } from "fflate";

// PostgreSQL local y efímero. Solo se simulan las funciones propias de Supabase Auth y Storage.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const db = new PGlite({ extensions: { pgcrypto } });
const taller: Taller = { id: id(1), nombre: "Uno", reservaFallas: 0.05, precioKwh: 100, horaTrabajo: 6000,
  multObjetivo: 3, multMinimo: 2, plan: "gratis", contacto: null, logoPath: null };
const impresoras = [{ id: id(3), nombre: "A1", modelo: null, consumoWatts: 100, amortizacionHora: 390 }];
const canales = [{ id: id(4), nombre: "Canal", comisionPct: 0.15, cargoFijo: 100, iibbPct: 0.03 }];
const insumos: Insumo[] = [18, 30].map((precioUnidad, n) => ({
  id: id(n + 5), nombre: "PLA", tipo: "filamento", unidad: "g", precioUnidad, activo: true,
  presentacion: 1000, precios: [], variacion: null, material: "PLA", colorHex: null,
}));
const entrada = {
  nombre: "Soportes", impresoraId: id(3), minutosImpresion: 120, minutosTrabajo: 12, unidadesPorPlaca: 4,
  precioKwh: 100, extraPlaca: 400, reservaFallas: 0.05, mult: 3, costo: { impresion: 1155, insumos: 100 },
  precios: [{ canalId: id(4), precio: 4600 }],
  lineas: [{ insumoId: id(5), cantidad: 100, indice: 1 }, { insumoId: id(6), cantidad: 20, indice: 2 }],
};
const preparar = (datos: unknown) => prepararProducto(datos, taller, impresoras, insumos, canales);
const guardar = (d: unknown) => db.query("select public.guardar_cotizacion($1,$2)", [id(1), JSON.stringify(d)]);
const presupuestar = (cantidad: number) => db.query("select public.crear_presupuesto($1,$2)", [id(1), JSON.stringify({
  cliente: "Cliente de prueba", canal_id: id(4), descuento_pct: 0.1, sena_pct: 0.5,
  item: { descripcion: "Soportes", precio: 460000, cantidad, impresion: 115500, insumos: 10000 },
})]);

beforeAll(async () => {
  await db.exec(`
    create role authenticated;
    create role anon;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select '${id(99)}'::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{"role":"authenticated"}'::jsonb $$;
    create schema storage;
    create table storage.buckets (id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects (bucket_id text,name text);
    create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
  `);
  for (const f of readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    if (f.endsWith("_cotizacion_3mf.sql")) {
      await db.exec(`
        insert into talleres(id,nombre) values ('${id(90)}','Anterior');
        insert into productos(taller_id,nombre,minutos_impresion) values ('${id(90)}','Previo',150);
        insert into presupuestos(taller_id,descuento_pct) values ('${id(90)}',0.1);
      `);
    }
    await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
  }
  await db.exec(`
    insert into auth.users values ('${id(99)}');
    insert into talleres(id,nombre) values ('${id(1)}','Uno'), ('${id(2)}','Dos'), ('${id(9)}','Ajeno');
    insert into taller_miembros(taller_id,user_id) values ('${id(1)}','${id(99)}'), ('${id(2)}','${id(99)}');
    insert into impresoras(id,taller_id,nombre,consumo_watts,amortizacion_hora_centavos) values ('${id(3)}','${id(1)}','A1',100,39000);
    insert into canales(id,taller_id,nombre,comision_pct,iibb_pct,cargo_fijo_centavos) values ('${id(4)}','${id(1)}','Canal',0.15,0.03,10000);
    insert into insumos(id,taller_id,nombre,tipo,unidad,presentacion) values
      ('${id(5)}','${id(1)}','PLA','filamento','g',1000), ('${id(6)}','${id(1)}','PLA 2','filamento','g',1000),
      ('${id(7)}','${id(2)}','Otra','filamento','g',1000);
    insert into insumo_precios(insumo_id,precio_presentacion_centavos) values
      ('${id(5)}',1800000), ('${id(6)}',3000000), ('${id(7)}',2000000);
    grant usage on schema public,auth to authenticated;
    grant select,insert,update,delete on all tables in schema public to authenticated;
    set role authenticated;
  `);
}, 30000);
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec("delete from presupuestos; delete from clientes; delete from productos; update canales set comision_pct=0.15;");
});

it("mantiene los datos de la versión anterior y deja sin inventar las tarifas históricas", async () => {
  await db.exec("reset role");
  try {
    const previos = await db.query(`select minutos_impresion, extra_placa_centavos::int, precio_kwh_centavos, directo_centavos,
      numero, descuento_pct::float, canal_historico from productos join presupuestos using (taller_id)
      where taller_id=$1`, [id(90)]);
    expect(previos.rows).toEqual([{ minutos_impresion: 150, extra_placa_centavos: 0, precio_kwh_centavos: null,
      directo_centavos: null, numero: 1, descuento_pct: 0.1, canal_historico: null }]);
  } finally {
    await db.exec("set role authenticated");
  }
});

it("solo habilita las dos funciones de guardado para usuarios autenticados y exige membresía", async () => {
  const permisos = await db.query(`select proname, has_function_privilege('anon',oid,'execute') as anonimo,
    has_function_privilege('authenticated',oid,'execute') as usuario from pg_proc
    where pronamespace='public'::regnamespace and proname in ('guardar_cotizacion','crear_presupuesto') order by proname`);
  expect(permisos.rows).toEqual(["crear_presupuesto", "guardar_cotizacion"].map(proname => ({ proname, anonimo: false, usuario: true })));
  await expect(db.query("select public.crear_presupuesto($1,'{}')", [id(9)])).rejects.toMatchObject({code: "42501"});
  await expect(db.query("select public.guardar_cotizacion($1,'{}')", [id(9)])).rejects.toMatchObject({code: "42501"});
});

it("valida datos del servidor, precios vencidos y cantidades", () => {
  for (const cambio of [{ unidadesPorPlaca: 1.5 }, { minutosImpresion: 0 }, { reservaFallas: -0.01 },
    { lineas: [] }, { impresoraId: id(33) }, { precios: [] }, { extraPlaca: 500 }]) {
    expect(preparar({ ...entrada, ...cambio }).error).toBeTruthy();
  }
});

it("recorre 3MF → cotización → transacción → catálogo", async () => {
  const archivo = new File([new Uint8Array(zipSync({
    "3D/3dmodel.model": strToU8("<model/>"),
    "Metadata/slice_info.config": strToU8(`<plate><metadata key="index" value="1"/><metadata key="prediction" value="7200"/>
      <metadata key="weight" value="120"/><filament id="1" used_g="100"/><filament id="2" used_g="20"/></plate>`),
  }))], "soportes.3mf");
  const d = datosDePlacas((await abrir3mf(archivo)).placas);
  const lineas = d.filamentos.map(({ indice, gramos }) => ({ indice, cantidad: gramos, insumoId: insumos[indice - 1].id }));
  const mapa = new Map(insumos.map((i) => [i.id, i]));
  const r = cotizar(entrada, lineas, mapa, impresoras[0], taller, canales, 3);
  expect(r.costo.porUnidad).toBe(1255);
  const payload = preparar({ ...entrada, lineas, minutosImpresion: d.minutos, costo: r.costo.unidad });
  expect(payload.datos).toMatchObject({ directoCentavos: 359500, extraCentavos: 40000, kwhCentavos: null, reservaFallas: null });
  await guardar(payload.datos);
  const { rows } = await db.query<{ id: string; cantidad: string; insumo_id: string; indice_filamento: number;
    precio_centavos: number; unidades_por_placa: number; minutos_impresion: number; minutos_trabajo: number;
    extra_placa_centavos: number; impresora_id: string }>(`
    select p.*, l.cantidad, l.insumo_id, l.indice_filamento, v.precio_centavos from productos p
    join receta_lineas l on l.producto_id=p.id join producto_precios v on v.producto_id=p.id order by l.orden`);
  expect(rows.map((l) => l.indice_filamento)).toEqual([1, 2]);
  const p = rows[0];
  const producto = {
    id: p.id, nombre: "Soportes", descripcion: null, activo: true, impresoraId: p.impresora_id, reservaFallas: null,
    unidadesPorPlaca: p.unidades_por_placa, minutosImpresion: p.minutos_impresion, minutosTrabajo: p.minutos_trabajo,
    extraPlaca: aPesos(p.extra_placa_centavos),
  };
  const reabierto = analizarProducto({ producto,
    lineas: rows.map((l, orden) => ({ id: String(orden), productoId: p.id, insumoId: l.insumo_id, cantidad: Number(l.cantidad), orden })),
    precios: [{ productoId: p.id, canalId: id(4), precio: aPesos(p.precio_centavos) }],
  }, { taller, canales, impresoras, insumos: mapa });
  expect(reabierto.costo).toEqual(r.costo);
  expect(reabierto.canales[0]).toMatchObject({ precio: 4600, porHora: 4834 });
});

it("guarda tarifas propias, una unidad y un extra sin crear insumos ficticios", async () => {
  const d = preparar(entrada).datos!;
  await guardar({ ...d, precioKwh: 200, kwhCentavos: 20000, reservaFallas: 0, unidadesPorPlaca: 1 });
  expect((await db.query("select precio_kwh_centavos::int, extra_placa_centavos::int, reserva_fallas::float, unidades_por_placa from productos")).rows[0])
    .toEqual({ precio_kwh_centavos: 20000, extra_placa_centavos: 40000, reserva_fallas: 0, unidades_por_placa: 1 });
  expect((await db.query("select id from insumos where taller_id=$1", [id(1)])).rows).toHaveLength(2);
});

it("revierte productos incompletos y rechaza cruces de taller aun con doble membresía", async () => {
  const d = preparar(entrada).datos!;
  await guardar(d);
  const antes = await db.query("select id from productos");
  await expect(guardar({ ...d, lineas: [...d.lineas, { insumoId: id(7), cantidad: 1 }] })).rejects.toThrow();
  await expect(guardar({ ...d, precios: [...d.precios, ...d.precios] })).rejects.toThrow();
  expect((await db.query("select id from productos")).rows).toEqual(antes.rows);
  expect((await db.query("select id from talleres where id=$1", [id(9)])).rows).toHaveLength(0);
  await expect(db.query("insert into receta_lineas(producto_id,insumo_id,cantidad) select id,$1,1 from productos", [id(7)])).rejects.toThrow();
});

it("revierte cliente y cabecera si falla el ítem, y conserva las tasas del presupuesto válido", async () => {
  await expect(presupuestar(0)).rejects.toThrow();
  expect((await db.query("select * from clientes")).rows).toHaveLength(0);
  expect((await db.query("select * from presupuestos")).rows).toHaveLength(0);
  await presupuestar(4);
  await db.exec("update canales set comision_pct=0.25; update presupuestos set estado='enviado';");
  expect((await db.query(`select canal_historico, cantidad::int, costo_unitario_centavos::int, precio_unitario_centavos::int
    from presupuestos p join presupuesto_items i on p.id=i.presupuesto_id`)).rows[0]).toMatchObject({
      canal_historico: { comisionPct: 0.15 }, cantidad: 4, costo_unitario_centavos: 125500, precio_unitario_centavos: 460000,
    });
});
