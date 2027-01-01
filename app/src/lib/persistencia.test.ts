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
import { conciliar, cuotaRegistrada, reserva, verificarReintegro } from "./conciliacion";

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
    create role service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    -- En Supabase existe este manejador de eventos. Para probar su ACL basta la firma.
    create function public.rls_auto_enable() returns event_trigger language plpgsql security definer
      set search_path=pg_catalog as $$ begin return; end $$;
    create schema auth;
    create table auth.users (id uuid primary key,email text,created_at timestamptz default now(),last_sign_in_at timestamptz,raw_user_meta_data jsonb,email_confirmed_at timestamptz default now());
    create table auth.sessions(id uuid primary key,user_id uuid,aal text);
    create function auth.uid() returns uuid language sql stable as $$
      select case when current_setting('capora.actor',true)='visitante' then null
        else coalesce(nullif(current_setting('capora.actor',true),''),'${id(99)}')::uuid end
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('role',current_setting('role'),'aal',current_setting('capora.aal',true),'session_id','${id(74)}') $$;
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
  `);
  await verificarPiloto();
  await db.exec("select capora_privada.abrir_comercial('{}'::uuid[]); set role authenticated;");
}, 30000);

async function verificarPiloto(){
  await db.exec("begin");
  try {
    await db.exec("set local role authenticated");
    expect(await plan()).toMatchObject({estado:"beta",pro:true});
    await db.exec("reset role");
    expect((await db.query("select count(*)::int n from capora_privada.suscripciones where prueba is not null")).rows).toEqual([{n:0}]);
    await db.query("select capora_privada.iniciar_piloto($1,$2)",[id(99),id(1)]);
    expect(await plan()).toMatchObject({estado:"prueba",dias:14});
    expect(await plan(2)).toMatchObject({estado:"beta",pro:true});
    await db.exec("savepoint antes");
    await expect(db.query("select capora_privada.iniciar_piloto($1,$2)",[id(99),id(9)])).rejects.toThrow(/piloto/);
    await db.exec("rollback to antes");
    await expect(db.query("select capora_privada.iniciar_piloto($1,$2)",[id(99),id(1)])).rejects.toThrow(/piloto/);
    await db.exec("rollback to antes; set local role service_role");
    await expect(db.query("select public.facturacion($1,$2)",[id(2),{accion:"reservar",precio:11900,referencia:id(56)}])).rejects.toThrow(/precio/);
    await db.exec("rollback to antes;set local role service_role");
    const facturar=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    await facturar({accion:"reservar",precio:11900,referencia:id(56)});
    await facturar({accion:"asociar",referencia:id(56),contrato:"piloto"});
    await facturar({accion:"pago",precio:11900,contrato:"piloto",pago:"piloto1"});
    await db.exec("set local role authenticated");
    expect(await plan()).toMatchObject({estado:"activo",cuotas:1,primerPago:true,garantia:true});
    await db.exec("set local role service_role");
    await facturar({accion:"cancelar",contrato:"piloto"});
    await facturar({accion:"reintegrar",contrato:"piloto",pago:"piloto1"});
    await db.exec("set local role authenticated");
    expect(await plan()).toMatchObject({estado:"prueba",renovacion:"cancelado",garantia:false});
    expect(await plan(2)).toMatchObject({estado:"beta",renovacion:null,cuotas:0});
    await db.exec("reset role");
    expect((await db.query("select capora_privada.disponibles() n")).rows).toEqual([{n:99}]);
    await db.exec("savepoint denegado");
    await expect(db.query("select capora_privada.abrir_comercial(array[$1]::uuid[])",[id(1)])).rejects.toThrow(/internos/);
    await db.exec("rollback to denegado");
    await db.query("update talleres set plan='pro' where id in ($1,$2)",[id(1),id(9)]);
    await db.query("select capora_privada.abrir_comercial(array[$1,$2]::uuid[])",[id(1),id(9)]);
    expect((await db.query("select public.cupos() n")).rows).toEqual([{n:100}]);
    expect(await plan()).toMatchObject({estado:"cortesia",hasta:null,renovacion:"cancelado"});
    expect(await plan(2)).toMatchObject({estado:"prueba",dias:14});
    expect((await db.query("select operacion.resumen(7)->'pagos'->'reintegros' n")).rows).toEqual([{n:0}]);
    await db.exec("insert into talleres(nombre) values ('Alta')");
    expect((await db.query("select prueba is not null ok from capora_privada.suscripciones s join talleres t on s.taller_id=t.id where nombre='Alta'")).rows).toEqual([{ok:true}]);
    await expect(db.query("select capora_privada.abrir_comercial('{}')")).rejects.toThrow();
    await db.exec("rollback to antes");
    for(const rol of ["anon","authenticated","service_role"]){
      await db.exec("set local role "+rol);
      await expect(db.query("select capora_privada.iniciar_piloto($1,$2)",[id(99),id(2)])).rejects.toMatchObject({code:"42501"});
      await db.exec("rollback to antes");
    }
  } finally {await db.exec("rollback");}
}
afterAll(async () => { await db.close(); });

it("En vivo exige MFA, deduplica, diferencia inactividad y vence sin inflar los eventos", async () => {
  await db.exec("begin; reset role");
  const pulso=(n:number,usuario:string|null=null,inactivo=0)=>db.query("select public.pulso_capora($1)",[{
    sesion:id(n),usuario,seccion:usuario?"pedidos":"cotizar",origen:"meta",anuncio:"falla_a",inactivo,pais:"AR",lat:-34,lon:-58,
  }]);
  const ver=async(ids:string[]|null=null)=>(await db.query<{v:Record<string,unknown>}>("select public.en_vivo_admin($1) v",[ids])).rows[0].v;
  try{
    await db.exec(`insert into operacion.administradores(usuario) values ('${id(99)}');
      insert into auth.sessions values ('${id(74)}','${id(99)}','aal2') on conflict(id) do update set aal='aal2';
      set local role anon; savepoint denegado`);
    await expect(ver()).rejects.toThrow();
    await db.exec("rollback to denegado; set local role authenticated;set local capora.aal='aal1';savepoint limitado");
    await expect(ver()).rejects.toThrow();
    await db.exec("rollback to limitado");
    await expect(pulso(800)).rejects.toThrow();
    await db.exec("rollback to limitado");
    await expect(db.query("select * from operacion.presencia")).rejects.toThrow();
    await db.exec(`rollback to limitado; reset role; set local capora.aal='aal2';
      delete from operacion.administradores where usuario='${id(99)}';
      set local role authenticated; savepoint sinpermiso`);
    await expect(ver()).rejects.toThrow();
    await db.exec("rollback to limitado; set local role service_role");
    await pulso(800);await pulso(800);await pulso(801,id(99),140);await pulso(802,id(99),150);
    await db.exec("set local capora.aal='aal2';set local role authenticated");
    expect(await ver()).toMatchObject({conectados:2,visitantes:1,talleres:0,inactivos:1,secciones:{cotizar:1},fuentes:[{n:1,anuncio:"falla_a"}]});
    expect(await ver([id(99)])).toMatchObject({[id(99)]:{estado:"inactivo"}});
    expect(await ver()).toMatchObject({mapa:[{pais:"AR",lat:-34,lon:-58,n:1}]});
    await db.exec(`reset role; insert into capora_privada.contratos (referencia,taller_id,contrato,precio)
      values ('${id(808)}','${id(1)}','prueba-en-vivo',11900); set local role authenticated`);
    expect(await ver()).toMatchObject({checkout:1,pagos:0});
    await db.exec(`reset role; update capora_privada.contratos set estado='activo' where referencia='${id(808)}';
      insert into capora_privada.cuotas (pago,referencia) values ('prueba-en-vivo','${id(808)}'); set local role authenticated`);
    expect(await ver()).toMatchObject({checkout:0,pagos:1});
    await db.exec("reset role; update capora_privada.cuotas set reintegro=true where pago='prueba-en-vivo'; set local role authenticated");
    expect(await ver()).toMatchObject({pagos:0});
    await db.exec("set local role service_role");
    await pulso(800,id(99));
    await db.exec("set local role authenticated");
    expect(await ver()).toMatchObject({conectados:1,visitantes:0,talleres:1,inactivos:0,secciones:{pedidos:1}});
    expect(JSON.stringify(await ver())).not.toContain(id(99));
    await db.exec("reset role;update operacion.presencia set visto=now()-interval '80 seconds';set local role authenticated");
    expect(await ver()).toMatchObject({conectados:0});
    expect(await ver([id(99)])).toMatchObject({[id(99)]:{estado:"desconectado"}});
    await db.exec("reset role;update operacion.presencia set visto=now()-interval '25 hours';set local role service_role");
    await pulso(803);
    await db.exec("reset role");
    expect((await db.query("select count(*)::int n from operacion.presencia")).rows).toEqual([{n:1}]);
  }finally{await db.exec("rollback");}
});
beforeEach(async () => {
  await db.exec("reset role; truncate pedidos, existencias, capora_privada.operaciones_stock cascade; delete from insumo_precios where fuente='Compra'; set role authenticated; delete from presupuestos; delete from clientes; delete from productos; update canales set comision_pct=0.15;");
});

it("Meta reserva una sola alta y solo el primer pago consentido del taller",async()=>{
  await db.exec("begin; reset role");
  try {
    const rpc=async(accion:string,d:object={})=>(await db.query<{r:unknown}>(
      "select public.atribuir_meta($1,$2) r",[accion,JSON.stringify(d)])).rows[0].r;
    const usuario=id(597), permiso=id(598), referencia=id(599);
    await db.query("insert into auth.users(id) values($1)",[usuario]);
    await db.query(`insert into capora_privada.contratos(referencia,taller_id,contrato,precio)
      select $1,taller_id,'meta-qa',11900 from taller_miembros where user_id=$2`,[referencia,usuario]);
    for(const rol of ["anon","authenticated"]){
      expect((await db.query("select has_function_privilege($1,'public.atribuir_meta(text,jsonb)','execute') ok",[rol])).rows).toEqual([{ok:false}]);
    }
    await db.exec("set local role service_role");
    expect(await rpc("alta",{usuario})).toEqual({prueba:true});
    expect(await rpc("alta",{usuario})).toBeNull();
    const intento={usuario,permiso,referencia,datos:{fbp:"ficticio"}};
    expect(await rpc("inicio",{...intento,usuario:id(99)})).toBeNull();
    expect(await rpc("inicio",intento)).toBe(true);
    expect(await rpc("inicio",intento)).toBe(false);
    expect(await rpc("pendientes")).toEqual([]);
    await rpc("revocar",{permiso});
    await db.exec("reset role");
    await db.query("insert into capora_privada.cuotas(pago,referencia) values('qa-1',$1)",[referencia]);
    await db.exec("set local role service_role");
    expect(await rpc("pendientes")).toEqual([]);
    await rpc("inicio",intento);
    expect(await rpc("pendientes",{referencia})).toEqual([{referencia,precio:11900,datos:intento.datos,fecha:expect.any(Number)}]);
    expect(await rpc("pendientes")).toEqual([]);
    await rpc("enviado",{referencia});
    expect(await rpc("pendientes")).toEqual([]);
    await db.exec("reset role; update capora_privada.contratos set estado='cancelado' where contrato='meta-qa'");
    await db.query(`insert into capora_privada.contratos(referencia,taller_id,contrato,precio)
      select $1,taller_id,'meta-qa2',22000 from taller_miembros where user_id=$2`,[id(600),usuario]);
    await rpc("inicio",{...intento,referencia:id(600)});
    await db.query("insert into capora_privada.cuotas(pago,referencia) values('qa-2',$1)",[id(600)]);
    expect(await rpc("pendientes")).toEqual([]);
  } finally {await db.exec("rollback");}
});

it("reserva los disparadores para PostgreSQL y limita el control de membresía a la sesión", async () => {
  type Funcion={proname:string;prosecdef:boolean;proconfig:string[];visitante:boolean;cuenta:boolean};
  const r=await db.query<Funcion>(`select proname, prosecdef, proconfig,
    has_function_privilege('anon',p.oid,'execute') as visitante,
    has_function_privilege('authenticated',p.oid,'execute') as cuenta
    from pg_proc p where pronamespace='public'::regnamespace and proname in
    ('crear_taller_inicial','numerar_presupuesto','proteger_plan','rls_auto_enable','es_miembro')`);
  expect(r.rows).toHaveLength(5);
  for(const f of r.rows){
    expect(f.visitante,f.proname).toBe(false);
    expect(f.cuenta).toBe(f.proname==='es_miembro');
    if(f.proname==='es_miembro') expect(f.prosecdef).toBe(false);
    if(f.proname!=='rls_auto_enable') expect(f.proconfig).toContain('search_path=""');
  }
  const reglas=await db.query(`select count(*)::int total, count(*) filter(where roles='{authenticated}')::int restringidas
    from pg_policies where schemaname='public' and concat(qual,with_check) like '%es_miembro%'`);
  expect(reglas.rows).toEqual([{total:25,restringidas:25}]);
});

it("conserva el alta del dueño y la numeración sin permitir acceso entre talleres ni cambios de plan",async()=>{
  await db.exec("begin; reset role");
  try {
    // Un rol de Auth sin EXECUTE directo también dispara el alta de taller.
    await db.exec("create role auth_prueba; grant usage on schema auth to auth_prueba; grant insert on auth.users to auth_prueba; set role auth_prueba");
    await db.query("insert into auth.users(id) values($1)",[id(237)]);
    await db.exec(`set local capora.actor='${id(237)}'; set role authenticated`);
    const alta=await db.query<{taller_id:string;rol:string}>("select taller_id,rol from taller_miembros");
    expect(alta.rows).toHaveLength(1);
    expect(alta.rows[0].rol).toBe("duenio");
    const taller=alta.rows[0].taller_id;
    expect((await db.query("select es_miembro($1) propio, es_miembro($2) ajeno",[taller,id(1)])).rows)
      .toEqual([{propio:true,ajeno:false}]);
    expect((await db.query("update talleres set nombre='Mi taller nuevo' where id=$1 returning nombre",[taller])).rows)
      .toEqual([{nombre:"Mi taller nuevo"}]);
    expect((await db.query("update talleres set nombre='Ajeno' where id=$1 returning id",[id(1)])).rows).toHaveLength(0);
    for (const numero of [1,2]) {
      expect((await db.query("insert into presupuestos(taller_id) values($1) returning numero",[taller])).rows).toEqual([{numero}]);
    }
    await db.exec("savepoint plan");
    await expect(db.query("update talleres set plan='pro' where id=$1",[taller])).rejects.toThrow(/plan del taller/);
    await db.exec("rollback to plan; reset role; grant select on talleres,presupuestos to anon; set role anon; set local capora.actor='visitante'");
    expect((await db.query("select id from talleres")).rows).toHaveLength(0);
    expect((await db.query("select id from presupuestos")).rows).toHaveLength(0);
    await expect(db.query("select es_miembro($1)",[taller])).rejects.toMatchObject({code:"42501"});
  } finally {await db.exec("rollback");}
});

it("mantiene cerradas las tablas internas para visitantes y cuentas de taller",async()=>{
  const r=await db.query(`select count(*)::int n, count(*) filter(where not relrowsecurity or
    has_table_privilege('anon',c.oid,'select,insert,update,delete') or
    has_table_privilege('authenticated',c.oid,'select,insert,update,delete'))::int abiertas
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('operacion','vidriera','capora_privada') and relkind='r'`);
  expect(r.rows).toEqual([{n:27,abiertas:0}]);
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

const plan = async(n=1) => (await db.query<{f:Record<string,unknown>}>("select public.mi_plan($1) f",[id(n)])).rows[0].f;
it("da una prueba única a talleres de la beta y altas nuevas, sin débito al vencer",async()=>{
  await db.exec("begin");
  try{
    expect(await plan(2)).toMatchObject({estado:"prueba",pro:true,dias:14,renovacion:null,precio:11900});
    await db.exec("reset role");
    expect((await db.query("select capora_privada.pro($1) pro,prueba is not null iniciada from capora_privada.suscripciones where taller_id=$1",[id(90)])).rows).toEqual([{pro:true,iniciada:true}]);
    await db.query("update capora_privada.suscripciones set prueba=now()-interval '14 days' where taller_id=$1",[id(2)]);
    await db.exec("set role authenticated");
    expect(await plan(2)).toMatchObject({pro:false,estado:"maker",dias:0,renovacion:null,cuotas:0});
  }finally{await db.exec("rollback")}
});

it("protege los diez días del primer cobro y exige una nueva autorización tras seis cuotas",async()=>{
  await db.exec("begin;reset role");
  try{
    const f=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    await f({accion:"reservar",referencia:id(55),precio:11900});
    await f({accion:"asociar",referencia:id(55),contrato:"fundador"});
    const cobrar=(i:number)=>f({accion:"pago",contrato:"fundador",precio:11900,pago:"cuota"+i});
    await cobrar(1);
    expect(await plan()).toMatchObject({garantia:true,diasGarantia:10});
    await db.exec("update capora_privada.cuotas set fecha=now()-interval '10 days';savepoint plazo");
    expect(await plan()).toMatchObject({garantia:false});
    await expect(db.query("select public.beneficio($1,'garantia',null)",[id(1)])).rejects.toThrow(/plazo/);
    await db.exec("rollback to plazo");
    for(let i=2;i<=6;i++)await cobrar(i);
    await db.exec("savepoint sexta");
    await expect(cobrar(7)).rejects.toThrow(/conciliado/);
    await db.exec("rollback to sexta");
    await f({accion:"cancelar",contrato:"fundador"});
    expect(await plan()).toMatchObject({pro:true,estado:"cancelado",precio:22000,cuotas:6});
  }finally{await db.exec("rollback")}
});

it("aísla el plan, protege el pago y comparte una sola prueba entre miembros",async()=>{
  expect(await plan()).toMatchObject({estado:"prueba",pro:true,duenio:true});
  await expect(plan(9)).rejects.toThrow();
  await expect(db.query("select public.facturacion($1,$2)",[id(1),{}])).rejects.toThrow(/permission denied/);
  await expect(db.query("update capora_privada.suscripciones set hasta=now()")).rejects.toThrow();
});

it("al vencer vuelve a Maker, conserva historial y limita las altas y reintentos del mes",async()=>{
  await db.exec("begin; reset role; update capora_privada.suscripciones set prueba=now()-interval '15 days'; set role authenticated;");
  try {
    expect(await plan(2)).toMatchObject({estado:"maker",pro:false});
    for(let i=0;i<10;i++) await db.query("select public.registrar_3mf($1,$2)",[id(2),id(i)]);
    await db.query("select public.registrar_3mf($1,$2)",[id(2),id(1)]);
    expect(await plan(2)).toMatchObject({uso:{archivos:10}});
    await db.exec("savepoint limite");
    await expect(db.query("select public.registrar_3mf($1,$2)",[id(2),id(55)])).rejects.toThrow(/Maker/);
    await db.exec("rollback to limite");
    await db.query("insert into productos(taller_id,nombre) select $1,'Producto '||i from generate_series(1,15) i",[id(2)]);
    await db.exec("savepoint producto");
    await expect(db.query("insert into productos(taller_id,nombre) values($1,'Producto 16')",[id(2)])).rejects.toThrow(/Maker/);
    await db.exec("rollback to producto");
    expect(await plan(2)).toMatchObject({uso:{productos:15}});
    await db.query("insert into productos(taller_id,nombre) values($1,'Otro taller')",[id(1)]);
  } finally {await db.exec("rollback");}
});

it("recupera una cuota sin aviso, aísla talleres y no duplica el mes ante un webhook tardío",async()=>{
  await db.exec("begin;reset role");
  try {
    const tomar=async(t:string|null)=>reserva.array().parse((await db.query<{lote:unknown}>(
      "select public.tomar_revisiones($1) lote",[t])).rows[0].lote);
    const fact=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    await db.exec("set local role service_role");
    await fact({accion:"reservar",referencia:id(55),precio:11900});
    expect(await tomar(null)).toEqual([]);
    await fact({accion:"asociar",referencia:id(55),contrato:"mp1"});
    expect(await tomar(id(9))).toEqual([]);
    const [local]=await tomar(id(1));
    expect(local).toEqual({contrato:"mp1",referencia:id(55),precio:11900,pagos:[]});
    expect(await tomar(null)).toEqual([]);
    const cuota={id:25,preapproval_id:"mp1",status:"processed",payment:{id:44,status:"approved"},currency_id:"ARS",transaction_amount:11900};
    const api:Record<string,unknown>={
      "preapproval/mp1":{id:"mp1",external_reference:id(55),collector_id:1,payer_id:2,application_id:3,status:"authorized",
        auto_recurring:{transaction_amount:11900,frequency:1,frequency_type:"months",currency_id:"ARS"}},
      "authorized_payments/search?preapproval_id=mp1&limit=15&offset=0":{results:[cuota]},
      "authorized_payments/25":cuota,
      "v1/payments/44":{id:44,collector_id:1,payer:{id:2},external_reference:id(55),status:"approved",live_mode:false,
        transaction_amount:11900,currency_id:"ARS",transaction_amount_refunded:0},
    };
    const resultado=await conciliar(local,{vendedor:"1",aplicacion:"3",productivo:false},async ruta=>api[ruta]);
    if(resultado.estado!=="confirmado") throw Error("No se recuperó la cuota");
    const registrar={accion:"pago",contrato:local.contrato,pago:resultado.pago,precio:local.precio};
    await fact(registrar);
    await db.exec("reset role");
    const original=await plan();
    expect(original).toMatchObject({estado:"activo",cuotas:1,pro:true});
    await fact(registrar);
    expect(await plan()).toMatchObject({estado:"activo",cuotas:1,hasta:original.hasta});
    await db.exec("update capora_privada.contratos set ultima_revision=null");
    expect(await tomar(null)).toEqual([]);
    await db.exec("update capora_privada.suscripciones set hasta=now()");
    expect(await tomar(null)).toEqual([{...local,pagos:["44"]}]);
    for(const rol of ["anon","authenticated"]){
      await db.exec("savepoint permiso;set local role "+rol);
      await expect(tomar(null)).rejects.toThrow(/permission denied/);
      await db.exec("rollback to permiso");
    }
  } finally {await db.exec("rollback");}
});

it("recupera reintegros después de cancelar, sin duplicarlos ni alterar otro taller o la cortesía",async()=>{
  await db.exec("begin;reset role");
  try {
    const buscar=async(pago:string|null)=>cuotaRegistrada.array().parse((await db.query<{lote:unknown}>(
      "select public.consultar_cuotas($1) lote",[pago])).rows[0].lote);
    const fact=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    for(const rol of ["anon","authenticated"]){
      await db.exec("savepoint permiso;set local role "+rol);
      await expect(buscar(null)).rejects.toThrow(/permission denied/);
      await db.exec("rollback to permiso");
    }
    const otro=await plan(2);
    await db.exec("set local role service_role");
    await fact({accion:"reservar",referencia:id(55),precio:11900});
    await fact({accion:"asociar",referencia:id(55),contrato:"mp1"});
    await fact({accion:"pago",contrato:"mp1",pago:"44",precio:11900});
    await fact({accion:"cancelar",contrato:"mp1"});
    expect(await buscar("45")).toEqual([]);
    const lote=await buscar(null);
    expect(lote).toEqual([{contrato:"mp1",referencia:id(55),precio:11900,pago:"44",reintegro:false}]);
    expect(await buscar(null)).toEqual([]);
    expect(await buscar("44")).toEqual(lote);
    await db.exec("reset role; update capora_privada.cuotas set revision_reintegro=now()-interval '11 minutes'; set local role service_role");
    const [local]=await buscar(null);
    const api:Record<string,unknown>={
      "v1/payments/44":{id:44,external_reference:id(55),collector_id:1,payer:{id:2},live_mode:false,status:"refunded",
        currency_id:"ARS",transaction_amount:11900,transaction_amount_refunded:11900},
      "preapproval/mp1":{id:"mp1",external_reference:id(55),collector_id:1,payer_id:2,application_id:3,status:"cancelled",
        auto_recurring:{transaction_amount:11900,frequency:1,frequency_type:"months",currency_id:"ARS"}}
    };
    expect(await verificarReintegro(local,{vendedor:"1",aplicacion:"3",productivo:false},async ruta=>api[ruta])).toBe("reintegrado");
    const aplicar={accion:"reintegrar",contrato:local.contrato,pago:local.pago};
    await fact(aplicar);
    await fact(aplicar);
    expect(await buscar("44")).toEqual([{...local,reintegro:true}]);
    await db.exec("reset role;update capora_privada.cuotas set revision_reintegro=null");
    expect(await buscar(null)).toEqual([]);
    expect((await db.query("select hasta=now() as un_descuento from capora_privada.suscripciones where taller_id=$1",[id(1)])).rows)
      .toEqual([{un_descuento:true}]);
    expect(await plan()).toMatchObject({estado:"prueba",renovacion:"cancelado",garantia:false});
    await fact({accion:"cortesia",hasta:"2099-01-01T00:00:00Z"});
    const conCortesia=await plan();
    expect(conCortesia).toMatchObject({estado:"cortesia",pro:true,renovacion:"cancelado"});
    await fact(aplicar);
    expect(await plan()).toEqual(conCortesia);
    expect(await plan(2)).toEqual(otro);
  } finally {await db.exec("rollback");}
});

it("un pago repetido se acredita una vez y cancelar preserva el período abonado",async()=>{
  await db.exec("begin;reset role");
  try {
    const fact = (p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    await fact({accion:"reservar",referencia:id(55),precio:11900});
    await fact({accion:"asociar",referencia:id(55),contrato:"mp1"});
    const pago={accion:"pago",contrato:"mp1",pago:"p1",precio:11900};
    await fact(pago);
    const original=await plan();
    await fact(pago);
    const indicadores=async()=> (await db.query("select operacion.resumen(7) as r")).rows[0];
    expect(await indicadores()).toMatchObject({r:{facturacion:{mrr:11900,pagas:1},pagos:{cantidad:1,neto:11900}}});
    await fact({accion:"cancelar",contrato:"mp1"});
    expect(await indicadores()).toMatchObject({r:{facturacion:{mrr:0,pagas:0,canceladas:1},pagos:{neto:11900}}});
    expect(await plan()).toMatchObject({pro:true,estado:"cancelado",hasta:original.hasta,cuotas:1});
  } finally {await db.exec("rollback");}
});

it("Maker acepta presupuestos sin reservas automáticas y respeta el mes y las altas múltiples",async()=>{
  await db.exec("begin");
  try {
    await db.exec("reset role;update capora_privada.suscripciones set prueba=now()-interval '16 days';");
    await db.query("delete from capora_privada.uso_plan where taller_id=$1",[id(1)]);
    await db.query("insert into capora_privada.uso_plan values($1,capora_privada.mes_ar()-interval '1 month','archivos',gen_random_uuid())",[id(1)]);
    await db.exec("set role authenticated");
    expect(await plan()).toMatchObject({uso:{archivos:0}});
    await alta();
    await pedidoConMaterial(300);
    expect(await balance()).toEqual([{fisico:1000,reservado:0}]);
    expect(await plan()).toMatchObject({uso:{presupuestos:1,pedidos:1}});
    await db.query("insert into presupuestos(taller_id) select $1 from generate_series(1,9)",[id(1)]);
    await expect(db.query("insert into presupuestos(taller_id,created_at) values ($1,'2000-01-01')",[id(1)])).rejects.toThrow(/Maker/);
  }finally{await db.exec("rollback");}
});

it("no permite invitarse a uno mismo ni emitir cortesías desde un taller",async()=>{
  const propio=await plan();
  await expect(db.query("select public.beneficio($1,'invitar',$2)",[id(2),propio.invitacion])).rejects.toThrow();
  await expect(db.query("select public.beneficio($1,'cortesia',null)",[id(1)])).rejects.toThrow();
  await expect(db.query("select public.registrar_3mf($1,$2)",[id(9),id(1)])).rejects.toThrow();
});

it("espera los 30 días y da solo un mes a cada taller aunque se procese dos veces",async()=>{
  await db.exec("begin");
  try{
    await db.exec("reset role");
    await db.query("update capora_privada.suscripciones set referido=$1 where taller_id=$2",[id(9),id(1)]);
    const f=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    await f({accion:"reservar",referencia:id(55),precio:11900});
    await f({accion:"asociar",referencia:id(55),contrato:"mp2"});
    await f({accion:"pago",contrato:"mp2",pago:"p2",precio:11900});
    await f({accion:"premiar"});
    expect((await plan()).credito).toBe(0);
    await db.exec("update capora_privada.cuotas set fecha=now()-interval '31 days'");
    await f({accion:"premiar"});
    await f({accion:"premiar"});
    expect((await db.query("select count(*)::int n from capora_privada.suscripciones where credito=1")).rows).toEqual([{n:2}]);
    await f({accion:"cancelar",contrato:"mp2"});
    await db.exec("update capora_privada.suscripciones set hasta=now(),prueba=now()-interval '40 days';set role authenticated");
    await db.query("select public.beneficio($1,'canjear',null)",[id(1)]);
    expect(await plan()).toMatchObject({estado:"cortesia",credito:0,pro:true});
  }finally{await db.exec("rollback");}
});

it("impide duplicar contratos, cobrar otro importe o premiar una devolución",async()=>{
  await db.exec("begin;reset role");
  try{
    const f=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    await f({accion:"reservar",referencia:id(55),precio:11900});
    await db.exec("savepoint alta");
    await expect(f({accion:"reservar",referencia:id(56),precio:11900})).rejects.toThrow();
    await db.exec("rollback to alta");
    await f({accion:"asociar",referencia:id(55),contrato:"mp3"});
    await db.exec("savepoint importe");
    await expect(f({accion:"pago",contrato:"mp3",pago:"p3",precio:1})).rejects.toThrow();
    await db.exec("rollback to importe");
    await f({accion:"pago",contrato:"mp3",pago:"p3",precio:11900});
    await db.query("select public.beneficio($1,'garantia',null)",[id(1)]);
    expect(await plan()).toMatchObject({solicitud:true,cuotas:1});
    await f({accion:"reintegrar",contrato:"mp3",pago:"p3"});
    await f({accion:"reintegrar",contrato:"mp3",pago:"p3"});
    expect(await plan()).toMatchObject({estado:"prueba",garantia:false});
    expect((await db.query("select operacion.resumen(30) as r")).rows[0]).toMatchObject({
      r:{facturacion:{mrr:0,pagas:0},pagos:{neto:0,cantidad:0,reintegros:1}},
    });
  }finally{await db.exec("rollback");}
});

it("vencer Pro conserva la reserva del pedido abierto y la libera al cancelar",async()=>{
  await db.exec("begin");
  try{
    await alta();
    const pedido=await pedidoConMaterial();
    await db.exec("reset role;update capora_privada.suscripciones set prueba=now()-interval '16 days';set role authenticated");
    expect(await balance()).toEqual([{fisico:1000,reservado:300}]);
    await operar({accion:"estado",pedido,estado:"cancelado",confirmar:true});
    expect(await balance()).toEqual([{fisico:1000,reservado:0}]);
  }finally{await db.exec("rollback");}
});

it("un miembro consulta el uso pero no puede gestionar una invitación ni obtener el código del dueño",async()=>{
  await db.exec("begin");
  try{
    await db.exec("reset role;update taller_miembros set rol='miembro';set role authenticated");
    expect(await plan()).toMatchObject({duenio:false,invitacion:null});
    await expect(db.query("select public.beneficio($1,'garantia',null)",[id(1)])).rejects.toThrow();
  }finally{await db.exec("rollback");}
});

it("mantiene un contrato regular anterior y admite sus cuotas al precio pactado",async()=>{
  await db.exec("begin;reset role");
  try{
    await db.query("insert into capora_privada.contratos(referencia,taller_id,contrato,estado,precio) values($1,$2,'previo','activo',15900)",[id(56),id(1)]);
    expect(await plan()).toMatchObject({precio:15900,renovacion:"activo"});
    const pagar=(precio:number)=>db.query("select public.facturacion($1,$2)",[id(1),{accion:"pago",contrato:"previo",precio,pago:"previo1"}]);
    await db.exec("savepoint importe");
    await expect(pagar(22000)).rejects.toThrow();
    await db.exec("rollback to importe");
    await pagar(15900);
    expect(await plan()).toMatchObject({precio:15900,cuotas:1});
  }finally{await db.exec("rollback");}
});

it("aplica el límite fundador también con reservas pendientes y libera intentos fallidos",async()=>{
  await db.exec("begin;reset role");
  try{
    await db.exec("insert into talleres(nombre) select 'Fundador '||i from generate_series(1,99) i;update capora_privada.suscripciones set fundador=true where taller_id in(select id from talleres where nombre like 'Fundador %')");
    const f=(p:object)=>db.query("select public.facturacion($1,$2)",[id(1),p]);
    expect(await plan()).toMatchObject({precio:11900});
    await f({accion:"reservar",referencia:id(45),precio:11900});
    expect(await plan(2)).toMatchObject({precio:22000});
    await db.exec("set role anon");
    expect((await db.query("select public.cupos() n")).rows).toEqual([{n:0}]);
    expect((await db.query("select public.precio_nuevo() as precio")).rows).toEqual([{precio:22000}]);
    await db.exec("reset role");
    const reservar=(precio:number)=>db.query("select public.facturacion($1,$2)",[id(2),{accion:"reservar",referencia:id(46),precio}]);
    await db.exec("savepoint sin_cupos");
    await expect(reservar(15900)).rejects.toThrow(/precio vigente/);
    await db.exec("rollback to sin_cupos");
    await reservar(22000);
    expect(await plan(2)).toMatchObject({precio:22000,renovacion:"pendiente"});
    await db.exec("rollback to sin_cupos");
    await f({accion:"abandonar",referencia:id(45)});
    expect(await plan(2)).toMatchObject({precio:11900});
  }finally{await db.exec("rollback");}
});

// La tienda opera con los mismos roles que PostgREST.
async function gestion(d:object,t=1){
 return (await db.query<{r:unknown}>("select public.tienda_gestion($1,$2) r",[id(t),d])).rows[0].r;
}
const ver=async()=> (await db.query<{r:{productos:object[]}}>("select public.tienda_ver('forma') r")).rows[0].r;
const recibir=async(d:object)=>(await db.query<{r:boolean}>("select public.tienda_recibir('forma',$1) r",[d])).rows[0].r;
const perfil={accion:"perfil",slug:"forma",activa:true,datos:{nombre:"Forma",telefono:"1100000000"}};
const ficha={accion:"ficha",id:id(55),costo:1200,publicada:true,datos:{nombre:"Florero",estado:"pedido",fotos:[],
  colores:["Coral"],tamanos:[],precio:15000,promo:12000,desde:2,descuento:10}};
const solicitud={accion:"consulta",telefono:"1144444444",nombre:"Maia",mensaje:"",items:[{id:id(55),cantidad:2,colores:"Coral",precio:10800}]};
async function iniciarTienda(){
 await db.exec("begin;reset role; grant usage on schema public to anon; set role authenticated");
 await gestion(perfil);
 await db.query("insert into productos(taller_id,id,nombre) values($1,$2,'Receta interna')",[id(1),id(55)]);
 await gestion(ficha);
}

it("muestra sólo lo publicado, controla variantes, congela la promoción y convierte una sola vez",async()=>{
 try{
  await iniciarTienda();
  await db.exec("set role anon");
  const tienda=await ver();
  expect(tienda.productos).toHaveLength(1);
  expect(JSON.stringify(tienda)).not.toMatch(/costo|interna|taller/);
  for(const cambios of [{precio:1},{colores:"Azul"},{cantidad:0}])
    expect(await recibir({...solicitud,items:[{...solicitud.items[0],...cambios}]})).toBe(false);
  expect(await recibir(solicitud)).toBe(true);
  await db.exec("set role authenticated");
  await gestion({...ficha,publicada:false});
  expect((await ver()).productos).toHaveLength(0);
  const {consultas}=await gestion({accion:"leer"}) as {consultas:{id:string}[]};
  const convertir={accion:"convertir",id:consultas[0].id,costos:{[id(55)]:{impresion:1200,insumos:0,reserva:0}}};
  expect(await gestion(convertir)).toEqual(await gestion(convertir));
  expect((await db.query("select total_centavos::int as total from pedidos")).rows).toEqual([{total:21600}]);
  await gestion({...perfil,activa:false});
  expect(await ver()).toBeNull();
 }finally{await db.exec("rollback")}
});
it("Maker conserva sus publicaciones pero sólo muestra cinco, sin promos ni carrito",async()=>{
 try{
  await iniciarTienda();
  for(let i=56;i<=60;i++){
   await db.query("insert into productos(taller_id,id,nombre) values($1,$2,$3)",[id(1),id(i),"P"+i]);
   await gestion({...ficha,id:id(i)});
  }
  await db.exec("reset role;update capora_privada.suscripciones set prueba=now()-interval '20 days';set role authenticated");
  const tienda=await ver();
  expect(tienda.productos).toHaveLength(5);
  expect(tienda.productos[0]).toMatchObject({promo:null,desde:null});
  expect(await recibir({...solicitud,items:[...solicitud.items,...solicitud.items]})).toBe(false);
  await expect(gestion({...ficha,id:id(60)})).rejects.toThrow();
 }finally{await db.exec("rollback")}
});
it("el visitante no lee la bandeja y otro taller no puede editar la ficha",async()=>{
 try{
  await iniciarTienda();
  await db.exec("savepoint prueba;set role anon");
  await expect(gestion({accion:"leer"})).rejects.toThrow();
  await db.exec("rollback to prueba");
  await expect(gestion(ficha,2)).rejects.toThrow();
 }finally{await db.exec("rollback")}
});

it("mantiene el stock al consultar y reserva al confirmar, con reversión ante un error",async()=>{
 try{
  await iniciarTienda();
  await alta();
  await db.query("insert into receta_lineas(producto_id,insumo_id,cantidad) values ($1,$2,30)",[id(55),id(5)]);
  expect(await recibir(solicitud)).toBe(true);
  expect(await balance()).toEqual([{fisico:1000,reservado:0}]);
  const {consultas}=await gestion({accion:"leer"}) as {consultas:{id:string}[]};
  const datos={accion:"convertir",id:consultas[0].id};
  await db.exec("savepoint incompleto");
  await expect(gestion(datos)).rejects.toThrow();
  await db.exec("rollback to incompleto");
  expect((await db.query("select id from clientes")).rows).toHaveLength(0);
  const pedido=await gestion({...datos,costos:{[id(55)]:{impresion:1200,insumos:0,reserva:0}}});
  expect(await balance()).toEqual([{fisico:1000,reservado:60}]);
  await operar({accion:"estado",pedido,estado:"cancelado",confirmar:true});
  expect(await balance()).toEqual([{fisico:1000,reservado:0}]);
 }finally{await db.exec("rollback")}
});
it("no acepta promociones vencidas, productos archivados ni reenvíos masivos",async()=>{
 try{
  await iniciarTienda();
  await gestion({...ficha,datos:{...ficha.datos,vence:"2020-01-01"}});
  expect((await ver()).productos[0]).toMatchObject({promo:null});
  expect(await recibir(solicitud)).toBe(false);
  await db.query("update productos set activo=false where id=$1",[id(55)]);
  expect((await ver()).productos).toEqual([]);
  const medida={...solicitud,mensaje:"Pieza de muestra",cantidad:2,items:[]};
  for(let i=0;i<4;i++)expect(await recibir(medida)).toBe(true);
  const {consultas}=await gestion({accion:"leer"}) as {consultas:{id:string}[]};
  await gestion({accion:"convertir",id:consultas[0].id,costo:25000,precios:[97000]});
  expect((await db.query("select total_centavos::int total from pedidos")).rows).toEqual([{total:194000}]);
  await expect(recibir(medida)).rejects.toThrow();
 }finally{await db.exec("rollback")}
});

it("protege encargos y adjuntos entre dos titulares distintos y un visitante",async()=>{
 try{
  await iniciarTienda();
  await db.exec("reset role");
  await db.query("insert into auth.users values($1)",[id(98)]);
  await db.query("insert into taller_miembros(taller_id,user_id) values($1,$2)",[id(9),id(98)]);
  await db.exec("set role anon;set local capora.actor='visitante'");
  const imagen=Buffer.from("RIFF0000WEBP00000000").toString("base64");
  const datos={...solicitud,items:[],cantidad:1,mensaje:"Mi encargo privado",imagen};
  expect(await recibir({...datos,sitio:"spam"})).toBe(false);
  expect(await recibir(datos)).toBe(true);
  await db.exec(`set role authenticated;set local capora.actor='${id(99)}'`);
  const bandeja=await gestion({accion:"leer"}) as {consultas:{referencia:string}[]};
  const foto=async()=>(await db.query<{f:string}>("select public.tienda_foto($1) f",[bandeja.consultas[0].referencia])).rows[0].f;
  expect(await foto()).toBe(imagen);
  await db.exec(`set local capora.actor='${id(98)}'`);
  expect(await foto()).toBeNull();
  expect(await gestion({accion:"leer"},9)).toMatchObject({consultas:[]});
  expect(JSON.stringify(await ver())).not.toContain("Mi encargo privado");
  await db.exec("savepoint ajeno");
  await expect(gestion({accion:"leer"})).rejects.toThrow();
  await db.exec("rollback to ajeno;set role anon;set local capora.actor='visitante'");
  expect(await foto()).toBeNull();
 }finally{await db.exec("rollback")}
});

it("protege el panel incluso con llamadas directas y exige segundo factor", async () => {
  await expect(db.query("select public.panel_admin('{}')")).rejects.toThrow();
  await expect(db.query("select * from operacion.eventos")).rejects.toThrow();
  await expect(db.query("select operacion.cambiar('{}')")).rejects.toThrow();
  await db.exec("set role anon");
  await expect(db.query("select public.panel_admin('{}')")).rejects.toThrow();
  await db.exec(`reset role; insert into operacion.administradores values ('${id(99)}'); set role authenticated`);
  try {
    expect((await db.query("select public.estado_admin() rol")).rows).toEqual([{rol:"verificar"}]);
    await expect(db.query("select public.panel_admin('{}')")).rejects.toThrow();
    await db.exec("set capora.aal='aal2'");
    await expect(db.query("select public.panel_admin('{}')")).rejects.toThrow();
    await db.exec(`reset role; insert into auth.sessions values ('${id(74)}','${id(99)}','aal2'); set role authenticated`);
    const panel=async(d:unknown)=> (await db.query<{r:Record<string,unknown>}>("select public.panel_admin($1) r",[JSON.stringify(d)])).rows[0].r;
    expect((await panel({dias:7})).serie).toHaveLength(7);
    for(const vista of ["usuarios","talleres","auditoria"]) expect(await panel({vista})).toHaveProperty("filas");
    expect((await panel({vista:"detalle",taller:id(1)})).uso).toMatchObject({impresoras:1});
    const datos={solicitud:id(76),accion:"cortesia",motivo:"Regalo por soporte",taller:id(1),dias:15};
    await expect(panel({...datos,accion:"suspender",usuario:id(99)})).rejects.toThrow();
    await expect(panel({...datos,motivo:" "})).rejects.toThrow();
    await expect(panel({...datos,dias:-1})).rejects.toThrow();
    await panel(datos);
    await panel(datos);
    expect((await panel({vista:"detalle",taller:id(1)})).historial).toHaveLength(1);
    await panel({...datos,accion:"retirar",solicitud:id(77)});
    await db.exec(`reset role; insert into auth.users(id) values ('${id(87)}'); set role authenticated`);
    const propio=(await panel({vista:"detalle",usuario:id(87)})).talleres as {id:string}[];
    await panel({...datos,usuario:id(87),accion:"suspender",solicitud:id(78)});
    await db.exec(`set capora.actor='${id(87)}'`);
    expect((await db.query("select * from taller_miembros")).rows).toHaveLength(0);
    expect((await db.query("select * from talleres")).rows).toHaveLength(0);
    await expect(db.query("select capora_privada.mi_plan($1)",[propio[0].id])).rejects.toThrow();
    await expect(db.query("select capora_privada.beneficio($1,'invitar',null)",[propio[0].id])).rejects.toThrow();
    await db.exec(`set capora.actor='${id(99)}'`);
    await panel({...datos,usuario:id(87),accion:"reactivar",solicitud:id(79)});
    await db.exec(`set capora.actor='${id(87)}'`);
    expect((await db.query("select * from taller_miembros")).rows).toHaveLength(1);
    await expect(panel({})).rejects.toThrow();
  } finally {
    await db.exec(`reset role; set capora.actor='${id(99)}'; set capora.aal='aal1';
      delete from operacion.administradores; set role authenticated`);
  }
});

it("deduplica la adquisición, descarta PII y atribuye solo la primera visita",async()=>{
  await db.exec(`set capora.actor='visitante'; set role anon;
    select public.medir_capora('{"tipo":"visita","sesion":"${id(44)}","origen":"Meta","medio":"a@b.cc","campana":"11999888777"}');
    select public.medir_capora('{"tipo":"visita","sesion":"${id(44)}","origen":"otro"}');
    select public.medir_capora('{"tipo":"pago","sesion":"${id(44)}"}');
    set role authenticated; set capora.actor='${id(99)}';
    select public.medir_capora('{"tipo":"actividad","sesion":"${id(44)}"}'); reset role`);
  try {
    expect((await db.query("select tipo,origen,medio,campana from operacion.eventos where sesion=$1",[id(44)])).rows)
      .toEqual([{tipo:"visita",origen:"meta",medio:null,campana:null}]);
    expect((await db.query("select origen from operacion.atribucion where usuario=$1",[id(99)])).rows).toEqual([{origen:"meta"}]);
  } finally { await db.exec("set role authenticated"); }
});

it("limita sesiones anónimas nuevas incluso desde la RPC sin bloquear al taller",async()=>{
  await db.exec("begin; reset role");
  try{
    await db.exec(`
      delete from operacion.cupos;
      insert into operacion.cupos values(date_trunc('minute',now()),'minuto',299);
      set local capora.actor='visitante'; set role anon;
      select public.medir_capora('{"tipo":"visita","sesion":"${id(888)}"}');
      select public.medir_capora('{"tipo":"visita","sesion":"${id(889)}"}');
      reset role;
    `);
    expect((await db.query("select sesion from operacion.eventos where sesion in ($1,$2)",[id(888),id(889)])).rows)
      .toEqual([{sesion:id(888)}]);
    await db.exec(`update operacion.cupos set cantidad=case when periodo='dia' then 12000 else 0 end;
      select public.medir_capora('{"tipo":"visita","sesion":"${id(890)}"}');`);
    expect((await db.query("select sesion from operacion.eventos where sesion=$1",[id(890)])).rows).toHaveLength(0);
  }finally{await db.exec("rollback");}
});

it("consolida sólo lo vencido sin identificadores y permite repetir la limpieza",async()=>{
  await db.exec("begin; reset role");
  try{
    await db.exec(`
      insert into operacion.eventos(dia,tipo,sesion) values
        (operacion.hoy()-400,'visita','${id(881)}'),(operacion.hoy()-400,'visita','${id(882)}'),
        (operacion.hoy()-300,'visita','${id(883)}');
      update operacion.atribucion set fecha=now()-interval '13 months';
      select operacion.consolidar(); select operacion.consolidar();
    `);
    expect((await db.query("select tipo,total::int from operacion.historico")).rows).toEqual([{tipo:"visita",total:2}]);
    expect((await db.query("select sesion from operacion.eventos where sesion in ($1,$2,$3)",[id(881),id(882),id(883)])).rows).toEqual([{sesion:id(883)}]);
    expect((await db.query("select * from operacion.atribucion")).rows).toHaveLength(0);
  }finally{await db.exec("rollback");}
});

it("7B vincula una visita con alta confirmada, respeta el orden y protege la inversión",async()=>{
  const rpc=async(d:object)=>(await db.query<{r:import("./crecimiento").Medicion}>("select public.crecimiento_admin($1) r",[d])).rows[0].r;
  await expect(rpc({dias:7})).rejects.toThrow();
  await expect(db.query("select * from operacion.inversiones")).rejects.toThrow();
  await db.exec("begin; reset role");
  try{
    await db.exec(`
      insert into auth.sessions values ('${id(74)}','${id(99)}','aal2') on conflict do nothing;
      insert into operacion.administradores(usuario) values ('${id(99)}');
      insert into auth.users(id) values ('${id(908)}');
      insert into operacion.eventos(sesion,fecha,tipo,origen,anuncio) values
       ('${id(910)}',now()-interval '10 minutes','visita','test','pieza_a'),
       ('${id(910)}',now()-interval '5 minutes','cotizacion','test','pieza_a');
      insert into operacion.atribucion(usuario,sesion) values ('${id(908)}','${id(910)}');
      insert into operacion.eventos(usuario,taller,tipo,fecha)
       select user_id,taller_id,'presupuesto',now() from taller_miembros where user_id='${id(908)}';
      insert into operacion.eventos(usuario,taller,tipo,fecha)
       select user_id,taller_id,'producto',now()+interval '1 minute' from taller_miembros where user_id='${id(908)}';
      set local capora.aal='aal2'; set role authenticated`);
    const d=await rpc({dias:30});
    expect(d.campanas.find(c=>c.origen==="test")).toMatchObject({anuncio:"pieza_a",visitas:1,registrados:1,productos:1,presupuestos:0,activados:1});
    expect(d.minutosPublicos).toBe(5);
    await db.exec(`reset role; insert into operacion.eventos(usuario,taller,tipo,fecha,dia)
      select user_id,taller_id,'presupuesto',now()+interval '1 day',operacion.hoy()+1 from taller_miembros where user_id='${id(908)}';
      set role authenticated`);
    expect((await rpc({dias:30})).campanas.find(c=>c.origen==="test")?.presupuestos).toBe(1);
    // Sprint 8. Una visita, una venta y un solo ingreso aunque se reenvíe el webhook.
    await db.exec(`reset role;insert into operacion.eventos(usuario,taller,tipo,fecha,dia)
      select user_id,taller_id,'pedido',now()+interval '1 day',operacion.hoy()+1 from taller_miembros where user_id='${id(908)}'`);
    const cobro=(datos:object)=>db.query("select public.facturacion(taller_id,$2) from taller_miembros where user_id=$1",[id(908),datos]);
    await cobro({accion:"reservar",referencia:id(913),precio:11900});
    await cobro({accion:"asociar",referencia:id(913),contrato:"demo8"});
    const campana=async()=>{
      await db.exec("set role authenticated");
      const fila=(await rpc({dias:30})).campanas.find(c=>c.anuncio==="pieza_a");
      await db.exec("reset role");
      return fila;
    };
    expect(await campana()).toMatchObject({pagos:0,ingreso:0,pro:0});
    for(let intento=0;intento<2;intento++)await cobro({accion:"pago",contrato:"demo8",pago:"demo8",precio:11900});
    await db.exec("update capora_privada.cuotas set fecha=now()+interval '25 hours' where pago='demo8'");
    expect(await campana()).toMatchObject({pagos:1,ingreso:11900,pro:1,pedidos:1});
    await cobro({accion:"reintegrar",contrato:"demo8",pago:"demo8"});
    expect(await campana()).toMatchObject({pagos:0,ingreso:0,pro:0});
    await db.exec("set role authenticated");
    const gasto={accion:"inversion",dia:d.hoy,origen:"test",medio:"social",campana:"beta",anuncio:"pieza_a",pesos:12000,solicitud:id(911)};
    await rpc(gasto);await rpc(gasto);
    expect((await rpc({dias:30})).gastos).toHaveLength(1);
    await rpc({...gasto,pesos:9000,solicitud:id(912)});
    expect((await rpc({dias:7})).gastos).toMatchObject([{pesos:9000}]);
    await db.exec("savepoint invalido");
    await expect(rpc({...gasto,anuncio:"dato@privado",solicitud:id(913)})).rejects.toThrow();
    await db.exec("rollback to invalido;set local capora.aal='aal1'");
    await expect(rpc(gasto)).rejects.toThrow();
  }finally{await db.exec("rollback");}
});

it("separa la recepción de bajas de la gestión y nunca cancela por un pedido anónimo",async()=>{
  await db.exec("begin;set role service_role");
  try{
    const q=await db.query<{id:string}>("select public.solicitar_plan('baja','qa@example.test') id");
    expect(q.rows[0].id).toBeTruthy();
    await db.exec("set role authenticated;savepoint sinpermiso");
    await expect(db.query("select public.atencion_admin(null)")).rejects.toThrow();
    await db.exec("rollback to sinpermiso");
    expect(await plan()).toMatchObject({renovacion:null,estado:"prueba"});
    await db.exec(`reset role;insert into operacion.administradores(usuario) values ('${id(99)}');
      insert into auth.sessions values ('${id(74)}','${id(99)}','aal2') on conflict(id) do update set aal='aal2';
      set local capora.aal='aal2';set role authenticated`);
    expect((await db.query("select public.atencion_admin(null) r")).rows).toMatchObject([{r:[{tipo:"baja",codigo:q.rows[0].id}]}]);
    expect((await db.query("select public.atencion_admin($1) r",[q.rows[0].id])).rows).toEqual([{r:[]}]);
    await db.exec("set role anon; savepoint visitante");
    await expect(db.query("select public.solicitar_plan('baja','qa@example.test')")).rejects.toThrow();
    await db.exec("rollback to visitante");
    await expect(db.query("select public.correos_plan(null)")).rejects.toThrow();
  }finally{await db.exec("rollback")}
});
it("respeta preferencias, períodos y confirmaciones de correo",async()=>{
  await db.exec("begin;reset role");
  try{
    await db.query("update auth.users set email='qa@capora.example' where id=$1",[id(99)]);
    // El trigger de alta crea otro taller para el mismo usuario. Solo recibe avisos del primero.
    await db.query("update taller_miembros set created_at=now()-interval '1 day' where taller_id=$1",[id(1)]);
    const enviar=async()=> (await db.query<{l:{id:string;etapa:string}[]}>("select public.correos_plan(null) l")).rows[0].l;
    await db.exec("set role authenticated; savepoint ajeno");
    await expect(db.query("select public.avisos_plan($1,false)",[id(9)])).rejects.toThrow();
    await db.exec("rollback to ajeno");
    await db.query("select public.avisos_plan($1,false)",[id(2)]);
    expect(await plan(2)).toMatchObject({avisos:false});
    await db.exec("set role service_role");
    const lote=await enviar();
    expect(lote).toMatchObject([{etapa:"bienvenida"}]);
    expect(await enviar()).toEqual([]);
    await db.query("select public.correos_plan($1)",[lote[0].id]);
    await db.exec("reset role;update capora_privada.envios set tomado=now()-interval '1 day'");
    expect(await enviar()).toEqual([]);
    for(const [dias,etapa] of [[12,"vencimiento"],[15,"maker"]] as const){
      await db.query("update capora_privada.suscripciones set prueba=now()-make_interval(days=>$1) where taller_id=$2",[dias,id(1)]);
      expect(await enviar()).toMatchObject([{etapa}]);
    }
  }finally{await db.exec("rollback")}
});
