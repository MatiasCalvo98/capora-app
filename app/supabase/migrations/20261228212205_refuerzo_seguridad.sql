-- Sprint 9.1. Sin escrituras en cuentas, talleres ni contratos.
set local lock_timeout = '4s';

-- Estos disparadores sólo utilizan objetos calificados y funciones de pg_catalog.
-- Se mantienen sus identidades y los bindings de los triggers ya instalados.
alter function public.proteger_plan() set search_path = '';
alter function public.crear_taller_inicial() set search_path = '';
alter function public.numerar_presupuesto() set search_path = '';
revoke execute on function public.proteger_plan(), public.crear_taller_inicial(),
  public.numerar_presupuesto() from public, anon, authenticated;

-- El manejador de DDL de Supabase no está presente en todas las instalaciones.
do $$
begin
  if exists (select 1 from pg_catalog.pg_proc
    where oid=pg_catalog.to_regprocedure('public.rls_auto_enable()')
      and prorettype='pg_catalog.event_trigger'::regtype) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- Las 15 políticas iniciales se aplicaban a PUBLIC. Las otras diez que usan
-- es_miembro ya son exclusivas de authenticated. No se cambian los predicados.
alter policy "miembros ven su taller" on public.talleres to authenticated;
alter policy "miembros editan su taller" on public.talleres to authenticated;
do $$
declare tabla text;
begin
  foreach tabla in array array[
    'impresoras','canales','insumos','insumo_precios','clientes','productos',
    'receta_lineas','producto_precios','presupuestos','presupuesto_items',
    'pedidos','pedido_items','fallas'
  ] loop
    execute format('alter policy "miembros del taller" on public.%I to authenticated', tabla);
  end loop;
end $$;

-- El usuario puede leer su propia membresía con RLS; esa tabla no depende de
-- es_miembro. Se conserva el control explícito de suspensión también para las
-- llamadas internas desde funciones con privilegios de propietario.
alter function public.es_miembro(uuid) security invoker;
revoke execute on function public.es_miembro(uuid) from public, anon;
grant execute on function public.es_miembro(uuid) to authenticated;
