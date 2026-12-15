-- Inventario opcional. Una presentación o un precio no implican existencias.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create table public.existencias (
  insumo_id uuid primary key references public.insumos(id) on delete restrict,
  taller_id uuid not null references public.talleres(id),
  fisico numeric(15,3) not null check (fisico>=0),
  minimo numeric(15,3) not null check (minimo>=0)
);
create index existencias_taller on public.existencias(taller_id);

create table public.reservas_stock (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id),
  pedido_id uuid not null references public.pedidos(id),
  insumo_id uuid not null references public.existencias(insumo_id),
  cantidad numeric(15,3) not null check (cantidad>0),
  activa boolean not null default true,
  creada_at timestamptz not null default now(),
  liberada_at timestamptz,
  unique(pedido_id,insumo_id)
);
create index reservas_insumo on public.reservas_stock(insumo_id);
create index reservas_taller on public.reservas_stock(taller_id,activa);

alter table public.presupuesto_items add column materiales jsonb not null default '[]',
  add column por_tanda jsonb not null default '[]',
  add column rendimiento integer not null default 1 check (rendimiento>0);
alter table public.pedidos add column consumo_at timestamptz;
alter table public.fallas
  alter column gramos_perdidos type numeric(15,3),
  add column pedido_id uuid references public.pedidos(id),
  add column costo_centavos bigint,
  add column reimprimir boolean;
create index fallas_pedido on public.fallas(pedido_id);
create index fallas_taller_fecha on public.fallas(taller_id,ocurrio_at);

create table public.movimientos_stock (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id),
  insumo_id uuid not null references public.existencias(insumo_id),
  pedido_id uuid references public.pedidos(id),
  falla_id uuid references public.fallas(id),
  tipo text not null check(tipo in ('alta','compra','ajuste','falla','consumo')),
  cantidad numeric(15,3) not null,
  costo_centavos bigint,
  motivo text,
  fecha_at timestamptz not null default now()
);
create index movimientos_taller on public.movimientos_stock(taller_id,fecha_at);
create index movimientos_insumo on public.movimientos_stock(insumo_id);
create index movimientos_pedido on public.movimientos_stock(pedido_id);
create index movimientos_falla on public.movimientos_stock(falla_id);

create table capora_privada.operaciones_stock (
  taller_id uuid not null references public.talleres(id),
  clave uuid not null,
  datos jsonb not null,
  primary key(taller_id,clave)
);
revoke all on capora_privada.operaciones_stock from public,anon,authenticated;
alter table capora_privada.operaciones_stock enable row level security;

do $$
declare tabla text;
begin
  foreach tabla in array array['existencias','reservas_stock','movimientos_stock','fallas'] loop
    execute format('alter table public.%I enable row level security',tabla);
    execute format('revoke all on public.%I from public,anon,authenticated',tabla);
    execute format('grant select on public.%I to authenticated',tabla);
    if tabla<>'fallas' then
      execute format('create policy "inventario del taller" on public.%I for select to authenticated using (public.es_miembro(taller_id))',tabla);
    end if;
  end loop;
end; $$;

-- Evitar reinterpretar gramos como unidades o esconder una reserva pendiente.
create function capora_privada.proteger_insumo() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if exists(select 1 from public.existencias where insumo_id=old.id) and
    ((new.taller_id,new.unidad,new.tipo) is distinct from (old.taller_id,old.unidad,old.tipo)
      or (not new.activo and old.activo and
        (exists(select 1 from public.existencias where insumo_id=old.id and fisico>0)
         or exists(select 1 from public.reservas_stock where insumo_id=old.id and activa)))) then
    raise exception 'Insumo con inventario' using errcode='P3005';
  end if;
  return new;
end; $$;
create trigger proteger_insumo before update on public.insumos for each row execute function capora_privada.proteger_insumo();

-- Congelar el consumo de la línea en la fecha del presupuesto. Un producto
-- de catálogo requiere tandas completas. La calculadora envía una tanda.
create function capora_privada.materiales_presupuesto() returns trigger
language plpgsql security invoker set search_path='' as $$
declare taller uuid;
begin
  select taller_id into taller from public.presupuestos where id=new.presupuesto_id;
  if taller is null or not public.es_miembro(taller) then raise insufficient_privilege; end if;
  if tg_op='UPDATE' and new.producto_id is not distinct from old.producto_id then
    new.por_tanda:=old.por_tanda;
    new.rendimiento:=old.rendimiento;
  elsif new.producto_id is not null then
    select coalesce(jsonb_agg(jsonb_build_object('insumo',r.insumo_id,'cantidad',r.cantidad))
      filter (where r.insumo_id is not null),'[]'::jsonb),p.unidades_por_placa into new.por_tanda,new.rendimiento
      from public.productos p left join public.receta_lineas r on r.producto_id=p.id
      where p.id=new.producto_id and p.taller_id=taller group by p.id;
    if not found then raise insufficient_privilege; end if;
  else
    new.por_tanda:=new.materiales;
    new.rendimiento:=ceil(new.cantidad);
  end if;
  if jsonb_typeof(new.por_tanda) is distinct from 'array' or new.rendimiento<=0 then
    raise exception 'Tanda inválida' using errcode='P3001';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('insumo',x.insumo,'cantidad',x.cantidad*ceil(new.cantidad/new.rendimiento))),'[]')
    into new.materiales from jsonb_to_recordset(new.por_tanda) x(insumo uuid,cantidad numeric);
  if jsonb_typeof(new.materiales)<>'array' or jsonb_array_length(new.materiales)>500 or exists(
    select 1 from jsonb_to_recordset(new.materiales) x(insumo uuid,cantidad numeric)
    left join public.insumos i on i.id=x.insumo and i.taller_id=taller
    where i.id is null or x.cantidad is null or x.cantidad<=0 or x.cantidad>=1e12 or x.cantidad<>round(x.cantidad,3)
  ) then raise exception 'Material inválido' using errcode='P3001'; end if;
  return new;
end; $$;
create trigger guardar_materiales before insert or update of producto_id,cantidad,materiales,por_tanda,rendimiento on public.presupuesto_items
  for each row execute function capora_privada.materiales_presupuesto();

-- La aceptación está bloqueada por presupuesto. Solo se reserva lo que el
-- taller controla y se permite comprometer más material del que queda.
create function capora_privada.reservar_pedido() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  insert into public.reservas_stock(taller_id,pedido_id,insumo_id,cantidad)
    select new.taller_id,new.id,e.insumo_id,sum(x.cantidad)
    from public.presupuesto_items b
    cross join lateral jsonb_to_recordset(b.materiales) x(insumo uuid,cantidad numeric)
    join public.existencias e on e.insumo_id=x.insumo and e.taller_id=new.taller_id
    join public.insumos i on i.id=e.insumo_id and i.activo
    where b.presupuesto_id=new.presupuesto_id group by e.insumo_id;
  return new;
end; $$;
create trigger reservar_pedido after insert on public.pedidos for each row execute function capora_privada.reservar_pedido();

create function capora_privada.cerrar_reservas() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if old.consumo_at is not null and new.estado in ('por_imprimir','imprimiendo') then
    raise exception 'Consumo confirmado' using errcode='P3004';
  end if;
  if new.estado in ('para_entregar','entregado') and new.consumo_at is null
     and exists(select 1 from public.reservas_stock where pedido_id=new.id and activa) then
    raise exception 'Confirmá los consumos' using errcode='P3003';
  end if;
  if new.estado='cancelado' or new.consumo_at is not null then
    update public.reservas_stock set activa=false,liberada_at=now() where pedido_id=new.id and activa;
  end if;
  return new;
end; $$;
create trigger cerrar_reservas before update of estado on public.pedidos
  for each row execute function capora_privada.cerrar_reservas();

-- Un único escritor. La clave hace que un reintento idéntico no duplique
-- compras ni mermas. Pedido primero e insumos en orden fijo al descontar.
create function capora_privada.operar_inventario(p_taller uuid,p_datos jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  accion text:=p_datos->>'accion';
  clave_op uuid:=(p_datos->>'clave')::uuid;
  previo jsonb;
  insumo_op uuid:=(p_datos->>'insumo')::uuid;
  cant numeric:=(p_datos->>'cantidad')::numeric;
  minimo_op numeric:=(p_datos->>'minimo')::numeric;
  motivo_op text:=nullif(trim(p_datos->>'motivo'),'');
  precio bigint:=(p_datos->>'precio')::bigint;
  pedido uuid:=(p_datos->>'pedido')::uuid;
  lista jsonb:=p_datos->'materiales';
  maquina uuid:=(p_datos->>'impresora')::uuid;
  minutos integer:=coalesce((p_datos->>'minutos')::integer,0);
  falla uuid;
  costo numeric:=0;
  parcial numeric;
  gramos numeric:=0;
  linea record;
  material_unidad text;
  material_tipo text;
begin
  if auth.uid() is null or public.es_miembro(p_taller) is not true then raise insufficient_privilege; end if;
  if clave_op is null or length(motivo_op)>300 then raise exception 'Datos inválidos' using errcode='P3001'; end if;
  insert into capora_privada.operaciones_stock values(p_taller,clave_op,p_datos) on conflict do nothing;
  if not found then
    select datos into previo from capora_privada.operaciones_stock where taller_id=p_taller and clave=clave_op;
    if previo is distinct from p_datos then raise exception 'Operación diferente' using errcode='P3004'; end if;
    return clave_op;
  end if;

  if accion in ('alta','compra','ajuste','minimo') then
    perform 1 from public.insumos where id=insumo_op and taller_id=p_taller and activo for update;
    if not found then raise insufficient_privilege; end if;
    if (accion in ('alta','minimo') and (minimo_op is null or minimo_op<0 or minimo_op>=1e12 or minimo_op<>round(minimo_op,3)))
      or (accion<>'minimo' and (cant is null or abs(cant)>=1e12 or cant<>round(cant,3)))
      or (accion='alta' and cant<0)
      or (accion='ajuste' and (cant=0 or motivo_op is null))
      or (accion='compra' and (cant<=0 or precio<0)) then
      raise exception 'Revisá las cantidades' using errcode='P3001';
    end if;
    if accion='alta' then
      insert into public.existencias(insumo_id,taller_id,fisico,minimo) values(insumo_op,p_taller,cant,minimo_op);
    elsif accion='minimo' then
      update public.existencias set minimo=minimo_op where insumo_id=insumo_op and taller_id=p_taller;
      if not found then raise insufficient_privilege; end if;
      return clave_op;
    else
      update public.existencias set fisico=fisico+cant where insumo_id=insumo_op and taller_id=p_taller and fisico+cant>=0;
      if not found then raise exception 'Stock insuficiente' using errcode='P3002'; end if;
      if accion='compra' and precio is not null then
        insert into public.insumo_precios(insumo_id,precio_presentacion_centavos,fuente) values(insumo_op,precio,'Compra');
      end if;
    end if;
    insert into public.movimientos_stock(taller_id,insumo_id,tipo,cantidad,motivo)
      values(p_taller,insumo_op,accion,cant,motivo_op);
    return clave_op;
  end if;

  if accion is null or accion not in ('consumo','falla') or lista is null or jsonb_typeof(lista)<>'array'
    or jsonb_array_length(lista)>500 then raise exception 'Acción inválida' using errcode='P3001'; end if;
  perform 1 from public.pedidos where id=pedido and taller_id=p_taller
    and estado in ('por_imprimir','imprimiendo') and consumo_at is null for update;
  if not found then raise exception 'Revisá el pedido' using errcode='P3004'; end if;
  if (select count(distinct x.insumo) from jsonb_to_recordset(lista) x(insumo uuid))<>jsonb_array_length(lista)
    or exists(select 1 from jsonb_to_recordset(lista) x(cantidad numeric)
      where x.cantidad is null or x.cantidad<0 or x.cantidad>=1e12 or x.cantidad<>round(x.cantidad,3)) then
    raise exception 'Revisá los insumos' using errcode='P3001';
  end if;
  if accion='consumo' then
    if jsonb_array_length(lista)=0 or exists(select 1 from public.reservas_stock r
      where r.pedido_id=pedido and r.activa and not exists
        (select 1 from jsonb_to_recordset(lista) x(insumo uuid) where x.insumo=r.insumo_id)) then
      raise exception 'Faltan materiales' using errcode='P3003';
    end if;
  else
    if motivo_op is null or minutos<0 or minutos>525600 or jsonb_typeof(p_datos->'reimprimir') is distinct from 'boolean'
      or (minutos=0 and not exists(select 1 from jsonb_to_recordset(lista) x(cantidad numeric) where x.cantidad>0)) then
      raise exception 'Revisá la falla' using errcode='P3001';
    end if;
    if maquina is not null or minutos>0 then
      select (i.amortizacion_hora_centavos+i.consumo_watts*t.precio_kwh_centavos/1000.0)*minutos/60.0
        into costo from public.impresoras i join public.talleres t on t.id=i.taller_id
        where i.id=maquina and i.taller_id=p_taller and i.activa;
      if not found then raise insufficient_privilege; end if;
    end if;
    insert into public.fallas(taller_id,pedido_id,impresora_id,minutos_perdidos,motivo,reimprimir)
      values(p_taller,pedido,maquina,minutos,motivo_op,(p_datos->>'reimprimir')::boolean) returning id into falla;
  end if;

  for linea in select * from jsonb_to_recordset(lista) x(insumo uuid,cantidad numeric) order by insumo loop
    select i.unidad, i.tipo, (select p.precio_presentacion_centavos from public.insumo_precios p
      where p.insumo_id=i.id order by vigente_desde desc limit 1)*linea.cantidad/i.presentacion
      into strict material_unidad, material_tipo, parcial
      from public.insumos i where i.id=linea.insumo and i.taller_id=p_taller and i.activo for share;
    if linea.cantidad=0 then continue; end if;
    update public.existencias set fisico=fisico-linea.cantidad where insumo_id=linea.insumo
      and taller_id=p_taller and fisico>=linea.cantidad;
    if not found then raise exception 'Stock insuficiente' using errcode='P3002'; end if;
    if material_unidad='g' and material_tipo='filamento' then gramos:=gramos+linea.cantidad; end if;
    costo:=costo+parcial;
    insert into public.movimientos_stock(taller_id,insumo_id,pedido_id,falla_id,tipo,cantidad,costo_centavos,motivo)
      values(p_taller,linea.insumo,pedido,falla,accion,-linea.cantidad,round(parcial),motivo_op);
  end loop;
  if accion='falla' then
    update public.fallas set gramos_perdidos=gramos,costo_centavos=round(costo) where id=falla;
  else
    update public.pedidos set consumo_at=now(),estado='para_entregar' where id=pedido;
  end if;
  return clave_op;
end; $$;

create function public.operar_inventario(p_taller uuid,p_datos jsonb)
returns uuid language sql security invoker set search_path='' as $$
  select capora_privada.operar_inventario(p_taller,p_datos);
$$;
revoke execute on function public.operar_inventario(uuid,jsonb),capora_privada.operar_inventario(uuid,jsonb) from public,anon;
grant execute on function public.operar_inventario(uuid,jsonb),capora_privada.operar_inventario(uuid,jsonb) to authenticated;

-- Elegir el cliente por id. Escribir un nombre crea una ficha incluso si hay un homónimo.
-- Modificar el contacto de un cliente existente requiere editar su ficha.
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
      costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos,materiales)
      values(presupuesto,trim(item->>'descripcion'),(item->>'cantidad')::integer,(item->>'precio')::bigint,
        (item->>'impresion')::bigint + (item->>'insumos')::bigint,(item->>'impresion')::bigint,(item->>'insumos')::bigint,coalesce(item->'materiales','[]'::jsonb));
  end if;
  return presupuesto;
end;
$$;
