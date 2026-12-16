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
  item: { descripcion: "Soportes", precio: 460000, cantidad, reserva: 5500, impresion: 115500, insumos: 10000 },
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
    if (f.endsWith("_pedidos_clientes_cobros.sql")) {
      await db.exec(`
        grant select,insert,update,delete on all tables in schema public to authenticated;
        insert into pedidos(taller_id,total_centavos,cobrado_centavos) values ('${id(90)}', 150000, 50000);
      `);
    }
    await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    if (f.endsWith("_pedidos_clientes_cobros.sql")) {
      expect((await db.query("select numero, total_centavos::int, cobrado_centavos::int from pedidos")).rows)
        .toEqual([{ numero: 1, total_centavos: 150000, cobrado_centavos: 50000 }]);
      expect((await db.query("select id from cobros")).rows).toHaveLength(0);
    }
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
    set role authenticated;
  `);
}, 30000);
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec("reset role; truncate pedidos, existencias, capora_privada.operaciones_stock cascade; delete from insumo_precios where fuente='Compra'; set role authenticated; delete from presupuestos; delete from clientes; delete from productos; update canales set comision_pct=0.15;");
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

const operar = async (datos: object, taller = id(1)) => {
  const r = await db.query<{ pedido: string }>("select public.operar_pedido($1,$2) as pedido", [taller, JSON.stringify(datos)]);
  return r.rows[0].pedido;
};
const enviar = async () => {
  const r = await presupuestar(4);
  const presupuesto = (r.rows[0] as { crear_presupuesto: string }).crear_presupuesto;
  await db.query("update presupuestos set estado='enviado' where id=$1", [presupuesto]);
  return { accion: "aceptar", presupuesto, entrega: "2026-12-19", total: 1656000 };
};
const pago = (pedido: string, clave = id(51), monto = 828000) => ({
  accion: "cobrar", pedido, clave, monto, fecha: "2026-01-02", medio: "transferencia", concepto: "sena",
});

it("acepta una vez, conserva el acuerdo y separa la seña de los cobros reales", async () => {
  const datos = await enviar();
  const [a, b] = await Promise.all([operar(datos), operar(datos)]);
  expect(a).toBe(b);
  expect((await db.query("select total_centavos::int, cobrado_centavos::int, sena_centavos::int, estado from pedidos")).rows)
    .toEqual([{ total_centavos: 1656000, cobrado_centavos: 0, sena_centavos: 828000, estado: "por_imprimir" }]);
  expect((await db.query("select cantidad::int, precio_unitario_centavos::int, costo_unitario_centavos::int from pedido_items")).rows)
    .toEqual([{ cantidad: 4, precio_unitario_centavos: 460000, costo_unitario_centavos: 125500 }]);
  await expect(db.query("update presupuestos set descuento_pct=0")).rejects.toThrow();
  await expect(db.query("delete from presupuestos")).rejects.toThrow();
  await expect(db.query("update presupuesto_items set cantidad=5")).rejects.toThrow();
  await expect(db.query("delete from presupuesto_items")).rejects.toThrow();
  await db.query("update canales set comision_pct=0.25");
  expect((await db.query("select canal_historico from pedidos")).rows[0]).toMatchObject({ canal_historico: { comisionPct: 0.15 } });
  await Promise.all([operar(pago(a)), operar(pago(a))]);
  for (const estado of ["imprimiendo", "para_entregar"]) await operar({ accion: "estado", pedido: a, estado });
  await expect(operar({ accion: "estado", pedido: a, estado: "entregado" })).rejects.toThrow();
  await operar({ accion: "estado", pedido: a, estado: "entregado", confirmar: true });
  expect((await db.query("select cobrado_centavos::int, estado from pedidos")).rows[0]).toEqual({ cobrado_centavos: 828000, estado: "entregado" });
  const intentos = await Promise.allSettled([operar(pago(a, id(52))), operar(pago(a, id(53)))]);
  expect(intentos.filter(i => i.status === "fulfilled")).toHaveLength(1);
  expect((await db.query("select cobrado_centavos::int from pedidos")).rows[0]).toEqual({ cobrado_centavos: 1656000 });
  expect((await db.query<{id: string}>("select id from cobros")).rows).toHaveLength(2);
});

it("revierte una aceptación fallida, impide cobros inválidos y conserva las anulaciones", async () => {
  const datos = await enviar();
  await expect(operar({ ...datos, total: 1700000 })).rejects.toThrow();
  expect((await db.query("select estado from presupuestos")).rows[0]).toEqual({ estado: "enviado" });
  const pedido = await operar(datos);
  await expect(operar(pago(pedido), id(2))).rejects.toThrow();
  await expect(operar(pago(pedido), id(9))).rejects.toThrow();
  await expect(operar(pago(pedido, id(52), 0))).rejects.toThrow();
  await expect(operar(pago(pedido, id(53), 1656001))).rejects.toThrow();
  await operar(pago(pedido, id(51), 1656000));
  await expect(operar(pago(pedido))).rejects.toThrow();
  await operar({ accion: "editar", pedido, entrega: "2026-12-23", notas: "Retira" });
  await operar({ accion: "estado", pedido, estado: "cancelado", confirmar: true });
  expect((await db.query("select estado, cobrado_centavos::int, notas from pedidos")).rows[0])
    .toEqual({ estado: "cancelado", cobrado_centavos: 1656000, notas: "Retira" });
  const anular = { accion: "anular", pedido, cobro: (await db.query<{id: string}>("select id from cobros")).rows[0].id };
  await expect(operar(anular)).rejects.toThrow();
  await operar({ ...anular, motivo: "Carga incorrecta" });
  await expect(operar(pago(pedido, id(54)))).rejects.toThrow();
  expect((await db.query("select cobrado_centavos::int from pedidos")).rows[0]).toEqual({ cobrado_centavos: 0 });
  expect((await db.query("select motivo_anulacion from cobros")).rows).toEqual([{ motivo_anulacion: "Carga incorrecta" }]);
});

it("rechaza mutaciones directas, presupuestos vacíos y cruces de taller", async () => {
  await db.exec("insert into presupuestos(taller_id,estado) select id,'enviado' from talleres where nombre='Uno'");
  const presupuesto = (await db.query<{id: string}>("select id from presupuestos")).rows[0].id;
  const datos = { accion: "aceptar", presupuesto, total: 0 };
  await expect(operar(datos)).rejects.toThrow();
  await expect(operar(datos, id(2))).rejects.toThrow();
  await expect(db.query("update pedidos set cobrado_centavos=0")).rejects.toThrow();
  await expect(db.query("delete from cobros")).rejects.toThrow();
  expect((await db.query("select id from pedidos")).rows).toHaveLength(0);
});

it("distingue clientes homónimos por id y no modifica contactos al presupuestar", async () => {
  await db.exec(`insert into clientes(id,taller_id,nombre,contacto) values
    ('${id(60)}','${id(1)}','Paz','111'), ('${id(61)}','${id(1)}','Paz','222'), ('${id(62)}','${id(2)}','Paz','333')`);
  const nuevo = (cliente_id: string) => db.query("select public.crear_presupuesto($1,$2)", [id(1),
    JSON.stringify({ cliente_id, descuento_pct: 0, sena_pct: 0.5 })]);
  await nuevo(id(61));
  await expect(nuevo(id(62))).rejects.toThrow();
  expect((await db.query("select cliente_id from presupuestos")).rows).toEqual([{ cliente_id: id(61) }]);
});

it("convierte un presupuesto ya aceptado con fracciones, sin asignar un cliente inventado", async () => {
  const r = await db.query<{ id: string }>("insert into presupuestos(taller_id,estado,sena_pct) values ($1,'aceptado',1) returning id", [id(1)]);
  const presupuesto = r.rows[0].id;
  await db.query(`insert into presupuesto_items(presupuesto_id,descripcion,cantidad,precio_unitario_centavos,costo_unitario_centavos)
    values($1,'Pieza',0.125,1004,0)`, [presupuesto]);
  const pedido = await operar({ accion: "aceptar", presupuesto, total: 126 });
  expect((await db.query("select total_centavos::int, sena_centavos::int, cliente_id from pedidos where id=$1",[pedido])).rows[0])
    .toEqual({ total_centavos: 126, sena_centavos: 100, cliente_id: null });
  await operar({ ...pago(pedido,id(70),126), concepto:"total" });
  expect((await db.query("select estado, cobrado_centavos::int from pedidos")).rows[0])
    .toEqual({ estado:"por_imprimir", cobrado_centavos: 126 });
  await expect(operar({accion:"estado",pedido,estado:"cancelado"})).rejects.toThrow();
});

it("revierte la creación de un cliente si otra sesión ya convirtió el presupuesto", async () => {
  const datos = await enviar();
  const pedido = await operar(datos);
  await expect(db.query("select public.crear_presupuesto($1,$2)",[id(1),JSON.stringify({
    editar_id: datos.presupuesto, cliente:"Cliente nuevo", descuento_pct:0, sena_pct:0.5,
  })])).rejects.toThrow();
  expect((await db.query("select nombre from clientes")).rows).toEqual([{ nombre:"Cliente de prueba" }]);
  await expect(db.query("insert into presupuesto_items(presupuesto_id,descripcion,cantidad,precio_unitario_centavos,costo_unitario_centavos) values($1,'Otro',1,1,0)",[datos.presupuesto])).rejects.toThrow();
  await expect(operar({accion:"editar",pedido,notas:"Otra cuenta"},id(2))).rejects.toThrow();
  expect((await db.query("select has_function_privilege('anon','public.operar_pedido(uuid,jsonb)','execute') permitido")).rows[0]).toEqual({permitido:false});
});

const stock = (datos: object, taller = id(1)) =>
  db.query("select public.operar_inventario($1,$2)", [taller, JSON.stringify(datos)]);
const alta = (fisico = 1000, insumo = id(5)) => stock({ accion:"alta", insumo, cantidad:fisico, minimo:100, clave:insumo });
const balance = async () => (await db.query(`select fisico::float,
  coalesce((select sum(cantidad) from reservas_stock where activa and insumo_id=e.insumo_id),0)::float reservado
  from existencias e order by insumo_id`)).rows;
const materiales = (cantidad: number, insumo = id(5)) => [{ insumo, cantidad }];
const pedidoConMaterial = async (cantidad = 300) => {
  const b = await db.query<{id:string}>("select public.crear_presupuesto($1,$2) id", [id(1),JSON.stringify({
    descuento_pct:0.1, sena_pct:0.5, item:{descripcion:"Pieza", cantidad:4, precio:460000, impresion:115500,
      insumos:10000, materiales:materiales(cantidad)} })]);
  const presupuesto = b.rows[0].id;
  await db.query("update presupuestos set estado='enviado' where id=$1",[presupuesto]);
  const datos = {accion:"aceptar", presupuesto, total:1656000};
  const pedido = await operar(datos);
  expect(await operar(datos)).toBe(pedido);
  return pedido;
};

it("reserva 300 g, registra 80 g de falla y descuenta solo una vez la impresión exitosa", async () => {
  await db.query("update talleres set precio_kwh_centavos=10000 where id=$1",[id(1)]);
  await alta();
  const pedido = await pedidoConMaterial();
  expect(await balance()).toEqual([{fisico:1000,reservado:300}]);
  const falla = { accion:"falla", pedido, clave:id(71), materiales:materiales(80), minutos:60, impresora:id(3), motivo:"Adherencia", reimprimir:true };
  await Promise.all([stock(falla),stock(falla)]);
  expect(await balance()).toEqual([{fisico:920,reservado:300}]);
  expect((await db.query("select gramos_perdidos::float, costo_centavos::int, reimprimir from fallas")).rows)
    .toEqual([{gramos_perdidos:80,costo_centavos:184000,reimprimir:true}]);
  await expect(stock({...falla, minutos:90})).rejects.toThrow();
  await expect(operar({accion:"estado",pedido,estado:"para_entregar"})).rejects.toThrow();
  const terminar = { accion:"consumo", pedido, clave:id(72), materiales:materiales(300) };
  await Promise.all([stock(terminar),stock(terminar)]);
  await expect(stock({...terminar,clave:id(73)})).rejects.toThrow();
  expect(await balance()).toEqual([{fisico:620,reservado:0}]);
  expect((await db.query("select estado,total_centavos::int from pedidos")).rows).toEqual([{estado:"para_entregar",total_centavos:1656000}]);
  await operar({accion:"estado",pedido,estado:"cancelado",confirmar:true});
  expect(await balance()).toEqual([{fisico:620,reservado:0}]);
});

it("permite faltantes, repone y libera al cancelar sin devolver la merma", async () => {
  await alta(50);
  const pedido = await pedidoConMaterial();
  expect(await balance()).toEqual([{fisico:50,reservado:300}]);
  await expect(stock({accion:"consumo",pedido,clave:id(71),materiales:materiales(300)})).rejects.toThrow();
  const compra = {accion:"compra",clave:id(73),insumo:id(5),cantidad:500,precio:2000000};
  await stock(compra);
  await stock(compra);
  await stock({accion:"falla",pedido,clave:id(72),materiales:materiales(60),minutos:0,motivo:"Corte",reimprimir:false});
  await operar({accion:"estado",pedido,estado:"cancelado",confirmar:true});
  expect(await balance()).toEqual([{fisico:490,reservado:0}]);
  expect((await db.query("select count(*)::int n from insumo_precios where fuente='Compra'")).rows).toEqual([{n:1}]);
});

it("congela la receta al presupuestar, redondea tandas y revierte consumos parciales", async () => {
  await alta();
  await alta(80,id(6));
  const prod = (await db.query<{id:string}>("insert into productos(taller_id,nombre,unidades_por_placa) values($1,'Placa',4) returning id",[id(1)])).rows[0].id;
  await db.query("insert into receta_lineas(producto_id,insumo_id,cantidad) values($1,$2,100),($1,$3,20),($1,$2,5)",[prod,id(5),id(6)]);
  const datos=await enviar();
  await db.query("update presupuesto_items set producto_id=$1,cantidad=5 where presupuesto_id=$2",[prod,datos.presupuesto]);
  await db.query("update receta_lineas set cantidad=200 where producto_id=$1",[prod]);
  const pedido=await operar({...datos,total:2070000});
  expect(await balance()).toEqual([{fisico:1000,reservado:210},{fisico:80,reservado:40}]);
  const gasto={accion:"consumo",pedido,clave:id(74),materiales:[...materiales(201.125),...materiales(81,id(6))]};
  await expect(stock(gasto)).rejects.toThrow();
  expect(await balance()).toEqual([{fisico:1000,reservado:210},{fisico:80,reservado:40}]);
  await stock({...gasto,materiales:[...materiales(201.125),...materiales(39,id(6))]});
  expect(await balance()).toEqual([{fisico:798.875,reservado:0},{fisico:41,reservado:0}]);
});

it("exige membresía y motivo, impide escrituras directas y no inventa stock", async () => {
  await pedidoConMaterial();
  expect(await balance()).toEqual([]);
  await expect(alta(50,id(7))).rejects.toThrow();
  await alta();
  const ajuste={accion:"ajuste",insumo:id(5),clave:id(74),cantidad:-20.5};
  await expect(stock(ajuste)).rejects.toThrow();
  await expect(stock({...ajuste,motivo:"Pesaje"},id(9))).rejects.toThrow();
  await expect(db.query("update existencias set fisico=0")).rejects.toThrow();
  await expect(db.query("update insumos set unidad='ml' where id=$1",[id(5)])).rejects.toThrow();
  await stock({...ajuste,motivo:"Pesaje"});
  expect(await balance()).toEqual([{fisico:979.5,reservado:0}]);
});

it("recalcula tandas de la calculadora al cambiar cantidad, sin alterar la receta original", async () => {
  await alta(1000);
  const b=await db.query<{id:string}>("select public.crear_presupuesto($1,$2) id",[id(1),JSON.stringify({
    descuento_pct:0, sena_pct:0, item:{descripcion:"Lote", cantidad:4, precio:100, impresion:50, insumos:0,
      materiales:[...materiales(80.125),...materiales(20)]},
  })]);
  const presupuesto=b.rows[0].id;
  for (const cantidad of [9,2,5]) await db.query("update presupuesto_items set cantidad=$1 where presupuesto_id=$2",[cantidad,presupuesto]);
  expect(await balance()).toEqual([{fisico:1000,reservado:0}]);
  await db.query("update presupuestos set estado='enviado' where id=$1",[presupuesto]);
  await operar({accion:"aceptar",presupuesto,total:500});
  expect(await balance()).toEqual([{fisico:1000,reservado:200.25}]);
});

it("aísla inventarios aun con doble membresía y bloquea el rol anónimo", async () => {
  await alta();
  await stock({accion:"alta",insumo:id(7),cantidad:900,minimo:0,clave:id(7)},id(2));
  const pedido=await pedidoConMaterial();
  const base={accion:"falla",pedido,clave:id(77),motivo:"Corte",reimprimir:true,minutos:0};
  await expect(stock({...base,materiales:materiales(2,id(7))})).rejects.toThrow();
  await expect(stock({...base,materiales:materiales(2)},id(2))).rejects.toThrow();
  await expect(stock({...base,materiales:materiales(2),impresora:id(7)})).rejects.toThrow();
  await expect(stock({...base,materiales:[...materiales(2),...materiales(2)]})).rejects.toThrow();
  await expect(stock({...base,materiales:materiales(-3)})).rejects.toThrow();
  await expect(stock({...base,materiales:materiales(1001)})).rejects.toThrow();
  expect((await db.query("select id from fallas")).rows).toHaveLength(0);
  expect(await balance()).toEqual([{fisico:1000,reservado:300},{fisico:900,reservado:0}]);
  expect((await db.query("select has_function_privilege('anon','public.operar_inventario(uuid,jsonb)','execute') permitido")).rows).toEqual([{permitido:false}]);
  await db.exec("reset role; delete from taller_miembros where taller_id='"+id(2)+"'; set role authenticated;");
  try {
    expect(await balance()).toEqual([{fisico:1000,reservado:300}]);
    expect((await db.query("select id from movimientos_stock")).rows).toHaveLength(1);
  } finally {
    await db.exec("reset role; insert into taller_miembros(taller_id,user_id) values ('"+id(2)+"','"+id(99)+"'); set role authenticated;");
  }
});

it("exige confirmar los materiales y permite sustituir una bobina sin descontar la original", async () => {
  await alta();
  await alta(500,id(6));
  const pedido=await pedidoConMaterial();
  const fin={accion:"consumo",pedido,clave:id(79)};
  await expect(stock({...fin,materiales:materiales(240,id(6))})).rejects.toThrow();
  await stock({...fin,materiales:[...materiales(0),...materiales(240,id(6))]});
  expect(await balance()).toEqual([{fisico:1000,reservado:0},{fisico:260,reservado:0}]);
  await expect(operar({accion:"estado",pedido,estado:"imprimiendo"})).rejects.toThrow();
  await operar({accion:"estado",pedido,estado:"entregado",confirmar:true});
  expect(await balance()).toEqual([{fisico:1000,reservado:0},{fisico:260,reservado:0}]);
});

it("congela la reserva, los tramos y las tarifas aunque después cambie el taller",async()=>{
  const extras={publicidadPct:0.02,financiacionPct:0.03,envio:100,otros:0,tramos:[{desde:4000,cargo:50}]};
  await db.query("update canales set extras=$1",[JSON.stringify(extras)]);
  const datos=await enviar();
  await db.exec("update canales set extras=null; update talleres set precio_kwh_centavos=10000,hora_trabajo_centavos=600000");
  const pedido=await operar(datos);
  expect((await db.query("select reserva_centavos::int,canal_historico from pedidos")).rows[0])
    .toMatchObject({reserva_centavos:22000,canal_historico:{extras}});
  const insertar=(t:string)=>db.query(`insert into pedido_resultados
    (pedido_id,taller_id,materiales_centavos,minutos,manual,impresora_id,cargos)
    values($1,$2,280000,120,12,$3,'{"envio":1000}')`,[pedido,t,id(3)]);
  await expect(insertar(id(2))).rejects.toThrow();
  await insertar(id(1));
  await db.exec("update talleres set precio_kwh_centavos=0,hora_trabajo_centavos=0; update pedido_resultados set manual=10");
  expect((await db.query("select energia_hora::int,trabajo_hora::int,desgaste_hora::int,manual from pedido_resultados")).rows)
    .toEqual([{energia_hora:1000,trabajo_hora:600000,desgaste_hora:39000,manual:10}]);
  await expect(db.exec("update pedido_resultados set trabajo_hora=0")).rejects.toThrow();
  await expect(db.query("update canales set extras=$1",[JSON.stringify({...extras,publicidadPct:0.9})])).rejects.toThrow();
});
it("impide duplicar, borrar o cargar gastos de un taller ajeno",async()=>{
  const insertar=(t:string)=>db.query(`insert into gastos_taller(id,taller_id,categoria,detalle,monto_centavos,fecha,mensual)
    values($1,$2,'Software','Diseño',50000,'2026-11-01',true)`,[id(75),t]);
  await expect(insertar(id(9))).rejects.toThrow();
  await insertar(id(1));
  await expect(insertar(id(1))).rejects.toThrow();
  await expect(db.exec("delete from gastos_taller")).rejects.toThrow();
  await expect(db.exec("update gastos_taller set hasta='2026-10-01'")).rejects.toThrow();
  await db.exec("update gastos_taller set hasta='2026-12-01'");
});

it("permite un gasto puntual sin fecha de fin y evita convertirlo en una serie", async () => {
  await db.query(`insert into gastos_taller(id,taller_id,categoria,detalle,monto_centavos,fecha,mensual)
    values($1,$2,'Herramientas','Calibre',10000,'2026-12-15',false)`,[id(76),id(1)]);
  await expect(db.query("update gastos_taller set hasta='2026-12-16' where id=$1",[id(76)]))
    .rejects.toMatchObject({code:"23514"});
  const {rows}=await db.query("select monto_centavos::int,hasta,anulado from gastos_taller where id=$1",[id(76)]);
  expect(rows).toEqual([{monto_centavos:10000,hasta:null,anulado:false}]);
});
