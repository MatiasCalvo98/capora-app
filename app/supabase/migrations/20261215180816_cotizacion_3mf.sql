-- Sprint 1. Importes manuales por tanda, precio directo pactado y referencias del laminador.
set local lock_timeout = '3s';
set local statement_timeout = '20s';

alter table public.productos
  add column extra_placa_centavos bigint not null default 0 check (extra_placa_centavos >= 0),
  add column precio_kwh_centavos bigint check (precio_kwh_centavos >= 0),
  add column directo_centavos bigint check (directo_centavos >= 0);
alter table public.receta_lineas add column indice_filamento integer check (indice_filamento > 0);
alter table public.presupuestos add column canal_historico jsonb;

-- Conservamos las políticas de membresía y además exigimos igualdad de taller,
-- incluso si el usuario tiene acceso a ambos. También cubre la edición manual.
create policy "impresora del producto" on public.productos as restrictive for all
  using (true) with check (impresora_id is null or exists (
    select 1 from public.impresoras i where i.id = impresora_id and i.taller_id = productos.taller_id));
create policy "insumo de la receta" on public.receta_lineas as restrictive for all
  using (true) with check (exists (
    select 1 from public.productos p join public.insumos i on i.taller_id = p.taller_id
    where p.id = producto_id and i.id = insumo_id));
create policy "canal del producto" on public.producto_precios as restrictive for all
  using (true) with check (exists (
    select 1 from public.productos p join public.canales c on c.taller_id = p.taller_id
    where p.id = producto_id and c.id = canal_id));
create policy "referencias del presupuesto" on public.presupuestos as restrictive for all
  using (true) with check (
    (canal_id is null or exists (select 1 from public.canales c where c.id = canal_id and c.taller_id = presupuestos.taller_id))
    and (cliente_id is null or exists (select 1 from public.clientes c where c.id = cliente_id and c.taller_id = presupuestos.taller_id)));
create policy "producto del presupuesto" on public.presupuesto_items as restrictive for all
  using (true) with check (producto_id is null or exists (
    select 1 from public.presupuestos b join public.productos p on p.taller_id = b.taller_id
    where b.id = presupuesto_id and p.id = producto_id));

create function public.mantener_taller() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if old.taller_id is distinct from new.taller_id then
    raise exception 'No se puede cambiar de taller.' using errcode = '23514';
  end if;
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['productos','impresoras','insumos','canales','clientes','presupuestos'] loop
    execute format('create trigger mantener_taller before update of taller_id on public.%I for each row execute function public.mantener_taller()', t);
  end loop;
end;
$$;

-- Una única transacción. Las escrituras de las tablas hijas siguen sujetas a RLS.
create function public.guardar_cotizacion(p_taller uuid, p_datos jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  producto uuid;
  l jsonb;
  pos integer := 0;
  hay_filamento boolean := false;
  tipo public.tipo_insumo;
begin
  if public.es_miembro(p_taller) is not true then raise insufficient_privilege; end if;
  if coalesce(length(trim(p_datos->>'nombre')), 0) not between 1 and 200
    or jsonb_typeof(p_datos->'lineas') is distinct from 'array'
    or jsonb_typeof(p_datos->'precios') is distinct from 'array'
    or jsonb_array_length(p_datos->'lineas') not between 1 and 500
    or (p_datos->>'minutosImpresion')::integer <= 0
    or (p_datos->>'reservaFallas')::numeric not between 0 and 1
    or not exists (select 1 from public.impresoras where id = (p_datos->>'impresoraId')::uuid and taller_id = p_taller and activa)
  then raise exception 'Cotización inválida' using errcode = '23514'; end if;

  insert into public.productos(taller_id, nombre, impresora_id, unidades_por_placa, minutos_impresion,
    minutos_trabajo, reserva_fallas, precio_kwh_centavos, extra_placa_centavos, directo_centavos)
  values (p_taller, trim(p_datos->>'nombre'), (p_datos->>'impresoraId')::uuid, (p_datos->>'unidadesPorPlaca')::integer,
    (p_datos->>'minutosImpresion')::integer, (p_datos->>'minutosTrabajo')::integer, (p_datos->>'reservaFallas')::numeric,
    (p_datos->>'kwhCentavos')::bigint, (p_datos->>'extraCentavos')::bigint, (p_datos->>'directoCentavos')::bigint)
  returning id into producto;

  for l in select value from jsonb_array_elements(p_datos->'lineas') loop
    select i.tipo into tipo from public.insumos i where i.id = (l->>'insumoId')::uuid
      and i.taller_id = p_taller and i.activo and (i.tipo <> 'filamento' or i.unidad = 'g')
      and exists (select 1 from public.insumo_precios ip where ip.insumo_id = i.id);
    if not found or (l->>'indice' is not null and tipo <> 'filamento') then
      raise exception 'Revisá los materiales' using errcode = '23514';
    end if;
    hay_filamento := hay_filamento or tipo = 'filamento';
    insert into public.receta_lineas(producto_id, insumo_id, cantidad, orden, indice_filamento)
      values(producto, (l->>'insumoId')::uuid, (l->>'cantidad')::numeric, pos, (l->>'indice')::integer);
    pos := pos + 1;
  end loop;
  if not hay_filamento then raise exception 'Falta filamento' using errcode = '23514'; end if;

  for l in select value from jsonb_array_elements(p_datos->'precios') loop
    if not exists (select 1 from public.canales where id = (l->>'canalId')::uuid and taller_id = p_taller
      and activo and comision_pct + iibb_pct < 1) then raise exception 'Canal inválido' using errcode = '23514'; end if;
    insert into public.producto_precios(producto_id, canal_id, precio_centavos)
      values(producto, (l->>'canalId')::uuid, (l->>'centavos')::bigint);
  end loop;
  return producto;
end;
$$;
revoke execute on function public.guardar_cotizacion(uuid,jsonb) from public, anon;
grant execute on function public.guardar_cotizacion(uuid,jsonb) to authenticated;

-- Guardar las tasas al elegir canal. Los presupuestos previos conservan su comportamiento.
create function public.registrar_canal_presupuesto()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.canal_id is not distinct from old.canal_id then
    new.canal_historico := old.canal_historico;
  elsif new.canal_id is null then
    new.canal_historico := null;
  else
    select jsonb_build_object('id', c.id, 'nombre', c.nombre, 'comisionPct', c.comision_pct,
      'cargoFijo', c.cargo_fijo_centavos / 100.0, 'iibbPct', c.iibb_pct)
      into new.canal_historico from public.canales c
      where c.taller_id = new.taller_id and c.id = new.canal_id and c.activo and c.comision_pct + c.iibb_pct < 1;
    if not found then raise exception 'Canal inválido' using errcode = '23514'; end if;
  end if;
  return new;
end;
$$;
create trigger registrar_canal before insert or update on public.presupuestos
  for each row execute function public.registrar_canal_presupuesto();

-- Un error del ítem revierte también cliente, contacto y cabecera.
create function public.crear_presupuesto(p_taller uuid, p_datos jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  cliente uuid;
  presupuesto uuid;
  nombre_cliente text := nullif(trim(p_datos->>'cliente'), '');
  contacto_cliente text := nullif(trim(p_datos->>'contacto'), '');
  item jsonb := p_datos->'item';
begin
  if public.es_miembro(p_taller) is not true then raise insufficient_privilege; end if;
  if nombre_cliente is not null then
    select id into cliente from public.clientes where taller_id = p_taller and lower(nombre) = lower(nombre_cliente) limit 1;
    if cliente is null then
      insert into public.clientes(taller_id,nombre,contacto) values(p_taller,nombre_cliente,contacto_cliente) returning id into cliente;
    elsif contacto_cliente is not null then
      update public.clientes set contacto = contacto_cliente where id = cliente and taller_id = p_taller;
    end if;
  end if;

  insert into public.presupuestos(taller_id,cliente_id,canal_id,valido_hasta,descuento_pct,sena_pct,notas)
    values (p_taller,cliente,(p_datos->>'canal_id')::uuid,(p_datos->>'valido_hasta')::date,
      (p_datos->>'descuento_pct')::numeric,(p_datos->>'sena_pct')::numeric,p_datos->>'notas')
    returning id into presupuesto;

  if item is not null and item <> 'null'::jsonb then
    if coalesce(length(trim(item->>'descripcion')),0) not between 1 and 200
      or (item->>'precio')::bigint <= 0 then raise exception 'Ítem inválido' using errcode = '23514'; end if;
    insert into public.presupuesto_items(presupuesto_id,descripcion,cantidad,precio_unitario_centavos,
      costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos)
      values(presupuesto,trim(item->>'descripcion'),(item->>'cantidad')::integer,(item->>'precio')::bigint,
        (item->>'impresion')::bigint + (item->>'insumos')::bigint,(item->>'impresion')::bigint,(item->>'insumos')::bigint);
  end if;
  return presupuesto;
end;
$$;
revoke execute on function public.crear_presupuesto(uuid,jsonb) from public, anon;
grant execute on function public.crear_presupuesto(uuid,jsonb) to authenticated;

-- Los disparadores se ejecutan en la tabla. No necesitan una llamada directa desde la API.
revoke execute on function public.mantener_taller(), public.registrar_canal_presupuesto() from public, anon, authenticated;
