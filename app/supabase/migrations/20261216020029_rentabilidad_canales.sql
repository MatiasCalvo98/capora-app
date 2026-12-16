-- Rentabilidad. Las tarifas de los presupuestos y resultados son históricas.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

alter table public.canales add column extras jsonb;
create function capora_privada.validar_canal() returns trigger
language plpgsql security invoker set search_path='' as $$
declare e jsonb:=new.extras; t jsonb; k text; anterior numeric:=0;
begin
  if e is null then return new; end if;
  if jsonb_typeof(e->'tramos') is distinct from 'array' or jsonb_array_length(e->'tramos')>3 then
    raise exception 'Tramos inválidos' using errcode='23514';
  end if;
  foreach k in array array['financiacionPct','publicidadPct','envio','otros'] loop
    if jsonb_typeof(e->k) is distinct from 'number' or (e->>k)::numeric not between 0 and 1e10 then
      raise exception 'Cargo inválido' using errcode='23514';
    end if;
  end loop;
  if new.comision_pct+new.iibb_pct+(e->>'financiacionPct')::numeric+(e->>'publicidadPct')::numeric>=1 then
    raise exception 'Tasa inválida' using errcode='23514';
  end if;
  for t in select value from jsonb_array_elements(e->'tramos') loop
    if jsonb_typeof(t->'desde') is distinct from 'number' or jsonb_typeof(t->'cargo') is distinct from 'number'
      or (t->>'desde')::numeric<=anterior or (t->>'desde')::numeric>1e10 or (t->>'cargo')::numeric not between 0 and 1e10 then
      raise exception 'Revisá los tramos' using errcode='23514';
    end if;
    anterior:=(t->>'desde')::numeric;
  end loop;
  return new;
end; $$;
create trigger validar_canal before insert or update on public.canales
  for each row execute function capora_privada.validar_canal();

create or replace function public.registrar_canal_presupuesto()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.canal_id is not distinct from old.canal_id then
    new.canal_historico := old.canal_historico;
  elsif new.canal_id is null then
    new.canal_historico := null;
  else
    select jsonb_build_object('id', c.id, 'nombre', c.nombre, 'comisionPct', c.comision_pct,
      'cargoFijo', c.cargo_fijo_centavos / 100.0, 'iibbPct', c.iibb_pct, 'extras', c.extras)
      into new.canal_historico from public.canales c
      where c.taller_id = new.taller_id and c.id = new.canal_id and c.activo and c.comision_pct + c.iibb_pct < 1;
    if not found then raise exception 'Canal inválido' using errcode = '23514'; end if;
  end if;
  return new;
end;
$$;

alter table public.presupuesto_items add column reserva_centavos bigint
  check (reserva_centavos between 0 and costo_impresion_centavos);
alter table public.pedidos add column reserva_centavos bigint;
create function capora_privada.reserva_pedido() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  select case when bool_and(reserva_centavos is not null or costo_impresion_centavos=0)
    then round(sum(coalesce(reserva_centavos,0)*cantidad)) end into new.reserva_centavos
    from public.presupuesto_items where presupuesto_id=new.presupuesto_id;
  return new;
end; $$;
create trigger reserva_pedido before insert on public.pedidos
  for each row execute function capora_privada.reserva_pedido();

-- Conservar la reserva de una cotización directa en la misma transacción.
create or replace function public.crear_presupuesto(p_taller uuid,p_datos jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
  cliente uuid:=(p_datos->>'cliente_id')::uuid;
  presupuesto uuid:=(p_datos->>'editar_id')::uuid;
  nombre_cliente text:=nullif(trim(p_datos->>'cliente'),'');
  contacto_cliente text:=nullif(trim(p_datos->>'contacto'),'');
  item jsonb:=p_datos->'item';
begin
  if public.es_miembro(p_taller) is not true then raise insufficient_privilege; end if;
  if cliente is not null then
    if not exists(select 1 from public.clientes where taller_id=p_taller and id=cliente)
      then raise insufficient_privilege; end if;
  elsif nombre_cliente is not null then
    if length(nombre_cliente)>160 or length(contacto_cliente)>200 then
      raise exception 'Cliente inválido' using errcode='23514'; end if;
    insert into public.clientes(taller_id,nombre,contacto) values(p_taller,nombre_cliente,contacto_cliente) returning id into cliente;
  end if;
  if presupuesto is not null then
    update public.presupuestos set cliente_id=cliente, canal_id=(p_datos->>'canal_id')::uuid,
      valido_hasta=(p_datos->>'valido_hasta')::date, descuento_pct=(p_datos->>'descuento_pct')::numeric,
      sena_pct=(p_datos->>'sena_pct')::numeric, notas=p_datos->>'notas'
      where taller_id=p_taller and id=presupuesto;
    if not found then raise insufficient_privilege; end if;
    return presupuesto;
  end if;
  insert into public.presupuestos(taller_id,cliente_id,canal_id,valido_hasta,descuento_pct,sena_pct,notas)
    values (p_taller,cliente,(p_datos->>'canal_id')::uuid,(p_datos->>'valido_hasta')::date,
      (p_datos->>'descuento_pct')::numeric,(p_datos->>'sena_pct')::numeric,p_datos->>'notas')
    returning id into presupuesto;
  if item is not null and item <> 'null'::jsonb then
    if coalesce(length(trim(item->>'descripcion')),0) not between 1 and 200
      or (item->>'precio')::bigint <= 0 then raise exception 'Ítem inválido' using errcode='23514'; end if;
    insert into public.presupuesto_items(presupuesto_id,descripcion,cantidad,precio_unitario_centavos,
      costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos,reserva_centavos,materiales)
      values(presupuesto,trim(item->>'descripcion'),(item->>'cantidad')::integer,(item->>'precio')::bigint,
        (item->>'impresion')::bigint + (item->>'insumos')::bigint,(item->>'impresion')::bigint,(item->>'insumos')::bigint,(item->>'reserva')::bigint,coalesce(item->'materiales','[]'::jsonb));
  end if;
  return presupuesto;
end;
$$;


create table public.pedido_resultados (
  pedido_id uuid primary key references public.pedidos(id) on delete cascade,
  taller_id uuid not null references public.talleres(id),
  materiales_centavos bigint not null check(materiales_centavos between 0 and 1000000000000),
  minutos int not null check(minutos between 0 and 525600),
  manual int not null check(manual between 0 and 525600),
  impresora_id uuid,
  energia_hora numeric not null,
  desgaste_hora bigint not null,
  trabajo_hora bigint not null,
  cargos jsonb not null check(jsonb_typeof(cargos)='object'),
  check(minutos=0 or impresora_id is not null)
);
create index resultados_taller on public.pedido_resultados(taller_id);
create index resultados_impresora on public.pedido_resultados(impresora_id);

-- El identificador de máquina se conserva aun si se elimina de Ajustes.
create function capora_privada.tarifas_resultado() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.pedidos p where p.id=new.pedido_id and p.taller_id=new.taller_id)
    or (tg_op='UPDATE' and (new.taller_id,new.pedido_id) is distinct from (old.taller_id,old.pedido_id))
    then raise insufficient_privilege; end if;
  if exists(select 1 from jsonb_each(new.cargos) where key not in
    ('comision','iibb','cargoFijo','financiacion','publicidad','otros','envio')
    or jsonb_typeof(value)<>'number' or value::numeric not between 0 and 1e10) then
    raise exception 'Cargos inválidos' using errcode='23514'; end if;
  if tg_op='UPDATE' then new.trabajo_hora:=old.trabajo_hora;
  else select hora_trabajo_centavos into strict new.trabajo_hora from public.talleres where id=new.taller_id;
  end if;
  if tg_op='UPDATE' and old.impresora_id is not distinct from new.impresora_id then
    new.energia_hora:=old.energia_hora;
    new.desgaste_hora:=old.desgaste_hora;
  elsif new.impresora_id is null then
    new.energia_hora:=0; new.desgaste_hora:=0;
  else
    select t.precio_kwh_centavos*i.consumo_watts/1000.0, i.amortizacion_hora_centavos
      into new.energia_hora,new.desgaste_hora from public.impresoras i join public.talleres t on t.id=i.taller_id
      where i.taller_id=new.taller_id and i.id=new.impresora_id and i.activa;
    if not found then raise insufficient_privilege; end if;
  end if;
  return new;
end; $$;
create trigger tarifas_resultado before insert or update on public.pedido_resultados
  for each row execute function capora_privada.tarifas_resultado();

create table public.gastos_taller (
  id uuid primary key,
  taller_id uuid not null references public.talleres(id),
  categoria text not null check(categoria in ('Alquiler','Internet','Software','Publicidad','Mantenimiento','Herramientas','Administración','Otro')),
  detalle text not null check(length(trim(detalle)) between 1 and 120),
  monto_centavos bigint not null check(monto_centavos between 1 and 1000000000000),
  fecha date not null check(fecha between '2000-01-01' and '2100-12-31'),
  mensual boolean not null,
  hasta date check(hasta is null or (mensual and hasta between fecha and '2100-12-31')),
  anulado boolean not null default false
);
create index gastos_taller_fecha on public.gastos_taller(taller_id,fecha);

alter table public.gastos_taller enable row level security;
alter table public.pedido_resultados enable row level security;
revoke all on public.gastos_taller, public.pedido_resultados from public,anon,authenticated;
grant select, insert on public.gastos_taller, public.pedido_resultados to authenticated;
grant update(hasta,anulado) on public.gastos_taller to authenticated;
grant update(materiales_centavos,minutos,manual,impresora_id,cargos) on public.pedido_resultados to authenticated;
create policy "gastos propios" on public.gastos_taller for all to authenticated
  using(public.es_miembro(taller_id)) with check(public.es_miembro(taller_id));
create policy "resultados propios" on public.pedido_resultados for all to authenticated
  using(public.es_miembro(taller_id)) with check(public.es_miembro(taller_id));
revoke execute on function capora_privada.validar_canal(),capora_privada.reserva_pedido(),
  capora_privada.tarifas_resultado() from public,anon,authenticated;
