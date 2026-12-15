-- Sprint 2. Una conversión por presupuesto. Sin descuentos de inventario.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

alter table public.pedidos
  add column numero integer,
  add column descuento_pct numeric(5,4) not null default 0 check (descuento_pct between 0 and 1),
  add column sena_centavos bigint not null default 0 check (sena_centavos >= 0),
  add column canal_historico jsonb,
  add column finalizado_at timestamptz;
with anteriores as (
  select id, row_number() over(partition by taller_id order by created_at,id) n from public.pedidos
)
update public.pedidos p set numero=a.n from anteriores a where a.id=p.id;
alter table public.pedidos alter column numero set not null,
  add unique (taller_id,numero), add unique (presupuesto_id);
alter table public.pedido_items
  add column orden integer not null default 0,
  add column costo_impresion_centavos bigint not null default 0,
  add column costo_insumos_centavos bigint not null default 0;
create index pedidos_entregas on public.pedidos(taller_id,estado,entrega_fecha);
create index pedidos_cliente on public.pedidos(cliente_id);
create index pedido_items_pedido on public.pedido_items(pedido_id);

create table public.cobros (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete restrict,
  clave uuid not null,
  fecha date not null,
  monto_centavos bigint not null check(monto_centavos > 0),
  medio text not null check(medio in ('transferencia','efectivo','mercado_pago','tarjeta','otro')),
  concepto text not null check(concepto in ('sena','parcial','saldo','total')),
  created_at timestamptz not null default now(),
  anulado_at timestamptz,
  motivo_anulacion text,
  unique(pedido_id,clave),
  check ((anulado_at is null and motivo_anulacion is null) or
         (anulado_at is not null and nullif(trim(motivo_anulacion),'') is not null))
);
alter table public.cobros enable row level security;
create policy "cobros del taller" on public.cobros for select to authenticated
  using (exists(select 1 from public.pedidos p where p.id=pedido_id and public.es_miembro(p.taller_id)));

-- El acumulado anterior se conserva. No inventamos un medio ni una fecha de pago.
-- El único escritor de estas tres tablas es la función privada con controles de pertenencia.
revoke all on public.pedidos,public.pedido_items,public.cobros from public,anon,authenticated;
grant select on public.pedidos,public.pedido_items,public.cobros to authenticated;
create schema if not exists capora_privada;
revoke all on schema capora_privada from public,anon;
grant usage on schema capora_privada to authenticated;

-- Tomar el mismo bloqueo que la aceptación, también al modificar una línea.
create function capora_privada.proteger_acuerdo() returns trigger
language plpgsql security invoker set search_path='' as $$
declare referencia uuid;
begin
  if tg_table_name='presupuestos' then
    referencia:=old.id;
  else
    if tg_op='UPDATE' and new.presupuesto_id<>old.presupuesto_id then
      raise exception 'No se puede trasladar un ítem.' using errcode='P2001';
    end if;
    referencia:=case when tg_op='DELETE' then old.presupuesto_id else new.presupuesto_id end;
    perform 1 from public.presupuestos where id=referencia for update;
  end if;
  if exists(select 1 from public.pedidos where presupuesto_id=referencia) then
    raise exception 'El presupuesto ya tiene un pedido.' using errcode='P2001';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
create trigger proteger_acuerdo before update or delete on public.presupuestos
  for each row execute function capora_privada.proteger_acuerdo();
create trigger proteger_linea before insert or update or delete on public.presupuesto_items
  for each row execute function capora_privada.proteger_acuerdo();

create function capora_privada.operar_pedido(p_taller uuid,p_datos jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  accion text:=p_datos->>'accion';
  b public.presupuestos;
  p public.pedidos;
  previo public.cobros;
  total bigint;
  monto bigint;
  destino public.estado_pedido;
  fecha date;
  clave_pago uuid;
  hoy date:=(now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if auth.uid() is null or public.es_miembro(p_taller) is not true then raise insufficient_privilege; end if;
  if accion='aceptar' then
    select * into b from public.presupuestos
      where id=(p_datos->>'presupuesto')::uuid and taller_id=p_taller for update;
    if not found then raise insufficient_privilege; end if;
    select * into p from public.pedidos where presupuesto_id=b.id and taller_id=p_taller;
    if found then return p.id; end if;
    if b.estado not in ('enviado','aceptado') then raise exception 'Estado inválido' using errcode='P2002'; end if;
    if (b.cliente_id is not null and not exists(select 1 from public.clientes where id=b.cliente_id and taller_id=p_taller))
      or (b.canal_id is not null and not exists(select 1 from public.canales where id=b.canal_id and taller_id=p_taller))
      or exists(select 1 from public.presupuesto_items i where i.presupuesto_id=b.id and i.producto_id is not null
        and not exists(select 1 from public.productos where id=i.producto_id and taller_id=p_taller))
      then raise insufficient_privilege; end if;
    select round(sum(i.cantidad*i.precio_unitario_centavos)*(1-b.descuento_pct))::bigint into total
      from public.presupuesto_items i where i.presupuesto_id=b.id;
    if total is null or total<=0 or total>9007199254740991 or total is distinct from (p_datos->>'total')::bigint
      then raise exception 'Revisá el total' using errcode='P2003'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_taller::text,2));
    update public.presupuestos set estado='aceptado' where id=b.id;
    insert into public.pedidos(taller_id,numero,presupuesto_id,cliente_id,canal_id,canal_historico,
      entrega_fecha,total_centavos,descuento_pct,sena_centavos,notas)
    values (p_taller,(select coalesce(max(numero),0)+1 from public.pedidos where taller_id=p_taller),
      b.id,b.cliente_id,b.canal_id,coalesce(b.canal_historico,
        (select jsonb_build_object('id',c.id,'nombre',c.nombre,'comisionPct',c.comision_pct,
          'cargoFijo',c.cargo_fijo_centavos/100.0,'iibbPct',c.iibb_pct) from public.canales c where c.id=b.canal_id)),
      (p_datos->>'entrega')::date,total,b.descuento_pct,least(total,round(total*b.sena_pct/100)*100),b.notas)
    returning * into p;
    insert into public.pedido_items(pedido_id,producto_id,descripcion,cantidad,precio_unitario_centavos,
      costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos,orden)
    select p.id,i.producto_id,i.descripcion,i.cantidad,i.precio_unitario_centavos,
      i.costo_unitario_centavos,i.costo_impresion_centavos,i.costo_insumos_centavos,i.orden
      from public.presupuesto_items i where i.presupuesto_id=b.id;
    return p.id;
  end if;

  select * into p from public.pedidos where id=(p_datos->>'pedido')::uuid and taller_id=p_taller for update;
  if not found then raise insufficient_privilege; end if;
  if accion='estado' then
    destino:=(p_datos->>'estado')::public.estado_pedido;
    if destino is null or p.estado in ('entregado','cancelado')
      or (destino in ('entregado','cancelado') and (p_datos->>'confirmar') is distinct from 'true')
      or (destino='entregado' and p.estado<>'para_entregar')
      then raise exception 'Cambio inválido' using errcode='P2002'; end if;
    update public.pedidos set estado=destino,
      finalizado_at=case when destino in ('entregado','cancelado') then now() end where id=p.id;
  elsif accion='editar' then
    if p.estado in ('entregado','cancelado') or length(p_datos->>'notas')>2000
      then raise exception 'Edición inválida' using errcode='P2002'; end if;
    update public.pedidos set entrega_fecha=(p_datos->>'entrega')::date,
      notas=nullif(trim(p_datos->>'notas'),'') where id=p.id;
  elsif accion='cobrar' then
    clave_pago:=(p_datos->>'clave')::uuid;
    fecha:=(p_datos->>'fecha')::date;
    monto:=(p_datos->>'monto')::bigint;
    select * into previo from public.cobros where pedido_id=p.id and clave=clave_pago;
    if found then
      if (previo.monto_centavos,previo.medio,previo.concepto,previo.fecha) is distinct from
         (monto,p_datos->>'medio',p_datos->>'concepto',fecha) then
        raise exception 'Movimiento diferente' using errcode='P2004';
      end if;
      return p.id;
    end if;
    if p.estado='cancelado' or monto is null or monto<=0 or monto>p.total_centavos-p.cobrado_centavos
      or fecha is null or fecha>hoy or (p_datos->>'concepto'='total' and monto<>p.total_centavos)
      or (p_datos->>'concepto'='saldo' and monto<>p.total_centavos-p.cobrado_centavos)
      then raise exception 'Revisá el cobro' using errcode='P2004'; end if;
    insert into public.cobros(pedido_id,clave,fecha,monto_centavos,medio,concepto)
      values(p.id,clave_pago,fecha,monto,p_datos->>'medio',p_datos->>'concepto');
    update public.pedidos set cobrado_centavos=cobrado_centavos+monto where id=p.id;
  elsif accion='anular' then
    if coalesce(length(trim(p_datos->>'motivo')),0) not between 1 and 300 then
      raise exception 'Falta motivo' using errcode='P2005'; end if;
    update public.cobros set anulado_at=now(),motivo_anulacion=trim(p_datos->>'motivo')
      where pedido_id=p.id and id=(p_datos->>'cobro')::uuid and anulado_at is null returning monto_centavos into monto;
    if not found then raise exception 'Cobro no disponible' using errcode='P2005'; end if;
    update public.pedidos set cobrado_centavos=cobrado_centavos-monto where id=p.id;
  else
    raise exception 'Acción inválida' using errcode='P2002';
  end if;
  return p.id;
end;
$$;
create function public.operar_pedido(p_taller uuid,p_datos jsonb) returns uuid
language sql security invoker set search_path='' as $$
  select capora_privada.operar_pedido(p_taller,p_datos);
$$;
revoke execute on function capora_privada.proteger_acuerdo() from public,anon,authenticated;
revoke execute on function capora_privada.operar_pedido(uuid,jsonb),public.operar_pedido(uuid,jsonb) from public,anon;
grant execute on function capora_privada.operar_pedido(uuid,jsonb),public.operar_pedido(uuid,jsonb) to authenticated;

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
      costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos)
      values(presupuesto,trim(item->>'descripcion'),(item->>'cantidad')::integer,(item->>'precio')::bigint,
        (item->>'impresion')::bigint + (item->>'insumos')::bigint,(item->>'impresion')::bigint,(item->>'insumos')::bigint);
  end if;
  return presupuesto;
end;
$$;
