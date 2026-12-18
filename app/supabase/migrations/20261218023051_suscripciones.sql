-- Sprint 5B. El plan manual anterior permanece como cortesía. La prueba se concede una vez.
set local lock_timeout='4s';
create table capora_privada.suscripciones (
 taller_id uuid primary key references public.talleres on delete cascade,
 -- NULL indica beta. Los 14 días empiezan recién al asignar la fecha de inicio.
 prueba timestamptz,
 hasta timestamptz, cortesia timestamptz,
 invitacion uuid unique not null default gen_random_uuid(),
 referido uuid references capora_privada.suscripciones on delete set null,
 credito int not null default 0 check(credito>=0),
 fundador boolean not null default false,
 check(referido is distinct from taller_id)
);
create table capora_privada.uso_plan (
 taller_id uuid references public.talleres on delete cascade,
 mes date, recurso text, operacion uuid, primary key(taller_id,mes,recurso,operacion)
);
create table capora_privada.contratos (
 referencia uuid primary key, taller_id uuid not null references public.talleres,
 contrato text unique, precio int not null check(precio in (11900,15900)),
 creado timestamptz not null default now(), estado text not null default 'pendiente'
    check(estado in ('pendiente','activo','cancelado','pausado','fallido'))
);
create unique index un_contrato on capora_privada.contratos(taller_id) where estado not in ('cancelado','fallido');
create index contratos_taller on capora_privada.contratos(taller_id,creado desc);
create table capora_privada.cuotas (
 pago text primary key, referencia uuid not null references capora_privada.contratos,
 fecha timestamptz not null default now(), reintegro boolean not null default false
);
create index cuotas_contrato on capora_privada.cuotas(referencia);
alter table capora_privada.suscripciones enable row level security;
alter table capora_privada.uso_plan enable row level security;
alter table capora_privada.contratos enable row level security;
alter table capora_privada.cuotas enable row level security;
revoke all on capora_privada.suscripciones,capora_privada.uso_plan,capora_privada.contratos,capora_privada.cuotas from public,anon,authenticated;

-- Serializar altas de talleres durante la carga inicial.
lock table public.talleres in share row exclusive mode;
insert into capora_privada.suscripciones(taller_id) select id from public.talleres;
create function capora_privada.iniciar_plan() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into capora_privada.suscripciones(taller_id) values(new.id);
 return new;
end $$;
create trigger iniciar_plan after insert on public.talleres for each row execute function capora_privada.iniciar_plan();

create function capora_privada.mes_ar() returns date language sql stable set search_path='' as $$
 select date_trunc('month',now() at time zone 'America/Argentina/Buenos_Aires')::date
$$;
create function capora_privada.pro(t uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce((select a.plan='pro' or s.prueba is null or greatest(s.prueba+interval '14 days',s.hasta,s.cortesia)>now()
 from capora_privada.suscripciones s join public.talleres a on a.id=s.taller_id where s.taller_id=t),false)
$$;
create function capora_privada.mi_pro(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.es_miembro(t) and capora_privada.pro(t)
$$;
alter policy "logos: subir con plan Pro" on storage.objects with check (
 bucket_id='logos' and (storage.foldername(name))[1] in
 (select m.taller_id::text from public.taller_miembros m where m.user_id=auth.uid() and capora_privada.mi_pro(m.taller_id))
);

-- Contadores del mes argentino. La baja o eliminación posterior no restituye cupos de altas.
insert into capora_privada.uso_plan
select taller_id,capora_privada.mes_ar(),'presupuestos',id from public.presupuestos
where created_at>=capora_privada.mes_ar()::timestamp at time zone 'America/Argentina/Buenos_Aires'
union all select taller_id,capora_privada.mes_ar(),'pedidos',id from public.pedidos
where created_at>=capora_privada.mes_ar()::timestamp at time zone 'America/Argentina/Buenos_Aires';

create function capora_privada.usos(t uuid) returns jsonb language sql set search_path='' as $$
 select jsonb_build_object(
  'productos',(select count(*) from public.productos where taller_id=t and activo),
  'clientes',(select count(*) from public.clientes where taller_id=t),
  'impresoras',(select count(*) from public.impresoras where taller_id=t and activa),
  'conexiones',(select count(*) from public.equipos_connect where taller_id=t and vinculado),
  'archivos',count(*) filter(where recurso='archivos'),
  'presupuestos',count(*) filter(where recurso='presupuestos'),
  'pedidos',count(*) filter(where recurso='pedidos'))
 from capora_privada.uso_plan where taller_id=t and mes=capora_privada.mes_ar()
$$;
create function capora_privada.limites() returns jsonb language sql immutable set search_path='' as $$
 select '{"productos":15,"clientes":20,"impresoras":2,"conexiones":1,"archivos":10,"presupuestos":10,"pedidos":10}'::jsonb
$$;
create function capora_privada.contar(t uuid,r text,k uuid) returns void language plpgsql set search_path='' as $$
begin
 perform 1 from capora_privada.suscripciones where taller_id=t for update;
 if r in ('presupuestos','pedidos','archivos') then
   insert into capora_privada.uso_plan values(t,capora_privada.mes_ar(),r,k) on conflict do nothing;
   if not found then return; end if;
 end if;
 if not capora_privada.pro(t) and (capora_privada.usos(t)->>r)::int>(capora_privada.limites()->>r)::int then
   raise exception 'Llegaste al límite de % de Maker. Revisá Mi plan para continuar con Pro.',r using errcode='P5100';
 end if;
end $$;
create function capora_privada.controlar_alta() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='equipos_connect' then
   if new.vinculado and not old.vinculado then perform capora_privada.contar(new.taller_id,'conexiones',new.impresora_id); end if;
 elsif tg_table_name='tandas' then
   if not capora_privada.pro(new.taller_id) then raise exception 'Programar tandas requiere Pro. Revisá Mi plan.' using errcode='P5100'; end if;
 else
   perform capora_privada.contar(new.taller_id,tg_table_name,new.id);
 end if;
 return new;
end $$;
create trigger cupo after insert on public.productos for each row when(new.activo) execute function capora_privada.controlar_alta();
create trigger reactivar_cupo after update of activo on public.productos for each row when(new.activo and not old.activo) execute function capora_privada.controlar_alta();
create trigger cupo after insert on public.impresoras for each row when(new.activa) execute function capora_privada.controlar_alta();
create trigger reactivar_cupo after update of activa on public.impresoras for each row when(new.activa and not old.activa) execute function capora_privada.controlar_alta();
create trigger cupo after update of vinculado on public.equipos_connect for each row execute function capora_privada.controlar_alta();
create trigger cupo after insert on public.clientes for each row execute function capora_privada.controlar_alta();
create trigger cupo after insert on public.presupuestos for each row execute function capora_privada.controlar_alta();
create trigger cupo after insert on public.pedidos for each row execute function capora_privada.controlar_alta();
create trigger cupo after insert on public.tandas for each row execute function capora_privada.controlar_alta();

-- Conservar reservas previas y su liberación. Maker puede aceptar un trabajo sin crear reservas nuevas.
create function capora_privada.reserva_pro() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if capora_privada.pro(new.taller_id) then return new; end if;
 return null;
end $$;
create trigger solo_pro before insert on public.reservas_stock for each row execute function capora_privada.reserva_pro();

create function capora_privada.registrar_3mf(p_taller uuid,p_operacion uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(p_taller) then raise insufficient_privilege; end if;
 perform capora_privada.contar(p_taller,'archivos',p_operacion);
end $$;
create function public.registrar_3mf(p_taller uuid,p_operacion uuid) returns void language sql security invoker set search_path='' as $$
 select capora_privada.registrar_3mf(p_taller,p_operacion)
$$;

create function capora_privada.precio(t uuid) returns int language sql set search_path='' as $$
 select case when
 not exists(select from capora_privada.cuotas q join capora_privada.contratos c using(referencia) where c.taller_id=t)
 and (select count(*) from capora_privada.suscripciones where fundador)
   + (select count(*) from capora_privada.contratos where estado='pendiente' and precio=11900 )<100
 then 11900 else 15900 end
$$;
create function capora_privada.mi_plan(p_taller uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s capora_privada.suscripciones; c capora_privada.contratos; vence timestamptz; permanente boolean; propietario boolean;
begin
 select rol='duenio' into propietario from public.taller_miembros where user_id=auth.uid() and taller_id=p_taller;
 if not found then raise insufficient_privilege; end if;
 select * into s from capora_privada.suscripciones where taller_id=p_taller;
 select * into c from capora_privada.contratos where taller_id=p_taller and estado<>'fallido' order by creado desc limit 1;
 select plan='pro' into permanente from public.talleres where id=p_taller;
 vence:=greatest(s.prueba+interval '14 days',s.hasta,s.cortesia);
 return jsonb_build_object(
 'pro',capora_privada.pro(p_taller),'duenio',propietario,'hasta',case when not permanente then vence end,
 'estado',case when permanente then 'cortesia' when s.prueba is null then 'beta'
   when s.hasta>now() then case when c.estado='cancelado' then 'cancelado' else 'activo' end
   when s.cortesia>now() then 'cortesia' when vence>now() then 'prueba' else 'maker' end,
 'dias',greatest(0,ceil(extract(epoch from vence-now())/86400)),
 'renovacion',c.estado,'precio',case when c.estado in ('activo','pendiente','pausado') then c.precio else capora_privada.precio(p_taller) end,
 'cuotas',(select count(*) from capora_privada.cuotas where referencia=c.referencia),
 'solicitud',exists(select from capora_privada.contratos where taller_id=p_taller and solicitud is not null),
 'garantia',coalesce((select min(q.fecha)>now()-interval '30 days' and not bool_or(q.reintegro) from capora_privada.cuotas q join capora_privada.contratos b using(referencia) where b.taller_id=p_taller),false),
 'invitacion',case when propietario then s.invitacion end,'credito',s.credito,'referido',s.referido is not null,
 'uso',capora_privada.usos(p_taller),'limites',capora_privada.limites(),
 'mes',capora_privada.mes_ar(),'horas',(select round(coalesce(sum(segundos),0)/3600,1) from public.impresiones where taller_id=p_taller and inicio>=capora_privada.mes_ar()::timestamp at time zone 'America/Argentina/Buenos_Aires'),
 'pendiente',(select coalesce(sum(total_centavos-cobrado_centavos),0) from public.pedidos where taller_id=p_taller and estado='entregado'));
end $$;
create function public.mi_plan(p_taller uuid) returns jsonb language sql security invoker set search_path='' as $$
 select capora_privada.mi_plan(p_taller)
$$;

alter table capora_privada.contratos add column solicitud timestamptz;
alter table capora_privada.suscripciones add column premio boolean not null default false;

-- Una invitación antes del primer pago. El beneficio madura después de la garantía.
create function capora_privada.beneficio(t uuid,accion text,codigo uuid) returns void language plpgsql security definer set search_path='' as $$
declare otro uuid;
begin
 if not exists(select from public.taller_miembros where user_id=auth.uid() and taller_id=t and rol='duenio') then raise insufficient_privilege; end if;
 perform 1 from capora_privada.suscripciones where taller_id=t for update;
 if accion='invitar' then
   select taller_id into otro from capora_privada.suscripciones where invitacion=codigo;
   if otro is null or exists(select from public.taller_miembros a join public.taller_miembros b using(user_id)
      where a.taller_id=t and b.taller_id=otro)
     or exists(select from capora_privada.contratos where taller_id=t and estado<>'fallido')
     or exists(select from capora_privada.suscripciones where taller_id=t and referido is not null)
     then raise exception 'Invitación no válida'; end if;
   update capora_privada.suscripciones set referido=otro where taller_id=t;
 elsif accion='garantia' then
   update capora_privada.contratos set solicitud=coalesce(solicitud,now())
   where referencia=(select q.referencia from capora_privada.cuotas q join capora_privada.contratos c using(referencia)
     where c.taller_id=t order by q.fecha limit 1)
   and not exists(select from capora_privada.cuotas q where q.referencia=contratos.referencia and (q.reintegro or q.fecha<=now()-interval '30 days'));
   if not found then raise exception 'Garantía fuera de plazo'; end if;
 elsif accion='canjear' then
   update capora_privada.suscripciones set credito=credito-1,cortesia=now()+interval '1 month'
   where taller_id=t and credito>0 and not capora_privada.pro(t)
     and not exists(select from capora_privada.contratos where taller_id=t and estado not in ('cancelado','fallido'));
   if not found then raise exception 'El crédito se canjea al finalizar el plan vigente'; end if;
 else raise insufficient_privilege; end if;
end $$;
create function public.beneficio(t uuid,accion text,codigo uuid default null) returns void language sql security invoker set search_path='' as $$
 select capora_privada.beneficio(t,accion,codigo)
$$;
create function capora_privada.premiar() returns void language plpgsql security definer set search_path='' as $$
declare r record;
begin
 for r in select s.taller_id,s.referido from capora_privada.suscripciones s
   where not s.premio and s.referido is not null and exists(
     select from capora_privada.cuotas q join capora_privada.contratos c using(referencia)
     where c.taller_id=s.taller_id and q.fecha<=now()-interval '30 days' and not q.reintegro and c.solicitud is null
   ) order by s.taller_id for update skip locked
 loop
   update capora_privada.suscripciones set credito=credito+1,premio=premio or taller_id=r.taller_id
    where taller_id in (r.taller_id,r.referido);
 end loop;
end $$;

-- La referencia identifica el intento de checkout. Los montos son pesos enteros ARS.
-- Reservado al servidor de cobros. Nunca se concede Pro por volver del checkout.
create function capora_privada.facturacion(t uuid,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text:=p->>'accion'; c capora_privada.contratos; precio int:=(p->>'precio')::int;
begin
 if a='reservar' then
   perform pg_advisory_xact_lock(527005);
   perform 1 from capora_privada.suscripciones where taller_id=t for update;
   if not found or exists(select from capora_privada.suscripciones where taller_id=t and (prueba is null or greatest(hasta,cortesia)>now()))
     or exists(select from public.talleres where id=t and plan='pro')
     or precio is distinct from capora_privada.precio(t) then raise exception 'Revisá el precio vigente'; end if;
   insert into capora_privada.contratos(referencia,taller_id,precio) values((p->>'referencia')::uuid,t,precio) returning * into c;
 elsif a='actual' then
   select * into c from capora_privada.contratos where taller_id=t and estado not in ('cancelado','fallido');
 elsif a in ('asociar','abandonar') then
   update capora_privada.contratos set contrato=p->>'contrato',estado=case when a='abandonar' then 'fallido' else 'pendiente' end
   where referencia=(p->>'referencia')::uuid and taller_id=t and contrato is null and estado='pendiente' returning * into c;
   if not found then raise exception 'Intento desconocido'; end if;
 elsif a='premiar' then perform capora_privada.premiar();
 elsif a='cortesia' then
   update capora_privada.suscripciones set cortesia=(p->>'hasta')::timestamptz where taller_id=t;
   if not found then raise exception 'Taller desconocido'; end if;
 else
   select * into c from capora_privada.contratos where contrato=p->>'contrato' and (t is null or taller_id=t) for update;
   if not found then raise exception 'Contrato desconocido'; end if;
   if a='pago' then
     if exists(select from capora_privada.cuotas where pago=p->>'pago') then return jsonb_build_object('repetido',true,'cuotas',(select count(*) from capora_privada.cuotas where referencia=c.referencia)); end if;
     if c.precio is distinct from precio or c.estado in ('cancelado','fallido')
       or (precio=11900 and (select count(*) from capora_privada.cuotas where referencia=c.referencia)>=6) then raise exception 'Pago no conciliado'; end if;
     insert into capora_privada.cuotas(pago,referencia) values(p->>'pago',c.referencia);
     update capora_privada.contratos set estado='activo' where referencia=c.referencia;
     update capora_privada.suscripciones set hasta=greatest(hasta,now())+interval '1 month',fundador= fundador or precio=11900 where taller_id=c.taller_id;
   elsif a='cancelar' then
     update capora_privada.contratos set estado='cancelado' where referencia=c.referencia;
   elsif a='pausar' and c.estado<>'cancelado' then
     update capora_privada.contratos set estado='pausado' where referencia=c.referencia;
   elsif a='reintegrar' then
     update capora_privada.cuotas set reintegro=true where pago=p->>'pago' and referencia=c.referencia and not reintegro;
     if found then
       update capora_privada.suscripciones set hasta=hasta-interval '1 month' where taller_id=c.taller_id;
     end if;
   elsif a<>'consultar' then raise exception 'Operación desconocida'; end if;
 end if;
 return jsonb_build_object('contrato',c.contrato,'precio',c.precio,'referencia',c.referencia,'estado',c.estado,'cuotas',(select count(*) from capora_privada.cuotas where referencia=c.referencia));
end $$;
create function public.facturacion(p_taller uuid,p_datos jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select capora_privada.facturacion(p_taller,p_datos)
$$;

-- Los permisos son explícitos incluso si el proyecto tiene grants por defecto.
do $$
declare f text;
begin
 foreach f in array array['iniciar_plan()','mes_ar()','pro(uuid)','mi_pro(uuid)','usos(uuid)','limites()','contar(uuid,text,uuid)',
 'controlar_alta()','reserva_pro()','registrar_3mf(uuid,uuid)','precio(uuid)','mi_plan(uuid)','beneficio(uuid,text,uuid)','premiar()','facturacion(uuid,jsonb)']
 loop execute 'revoke all on function capora_privada.'||f||' from public,anon,authenticated'; end loop;
 if exists(select from pg_roles where rolname='service_role') then
   grant usage on schema capora_privada to service_role;
   grant execute on function capora_privada.facturacion(uuid,jsonb),public.facturacion(uuid,jsonb) to service_role;
 end if;
end $$;
revoke all on function public.mi_plan(uuid),public.registrar_3mf(uuid,uuid),public.beneficio(uuid,text,uuid),public.facturacion(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.mi_plan(uuid),public.registrar_3mf(uuid,uuid),public.beneficio(uuid,text,uuid),
 capora_privada.mi_plan(uuid),capora_privada.mi_pro(uuid),capora_privada.registrar_3mf(uuid,uuid),capora_privada.beneficio(uuid,text,uuid) to authenticated;
notify pgrst,'reload schema';

-- Administración interna por SQL, sin dar permisos de operador al navegador.
create view capora_privada.panel_planes with (security_invoker=true) as
 select s.taller_id,t.nombre,m.user_id as titular,capora_privada.pro(t.id) as pro,
        s.prueba+interval '14 days' as fin_prueba,s.hasta,s.cortesia,s.credito,s.fundador,
        c.estado,c.precio,c.creado,c.contrato,c.solicitud,
        (select count(*) from capora_privada.cuotas q where q.referencia=c.referencia and not q.reintegro) as cuotas
 from capora_privada.suscripciones s join public.talleres t on t.id=s.taller_id
 left join public.taller_miembros m on m.taller_id=t.id and m.rol='duenio'
 left join lateral (
   select * from capora_privada.contratos x where x.taller_id=t.id and x.estado<>'fallido' order by creado desc limit 1
 ) c on true;
revoke all on capora_privada.panel_planes from public,anon,authenticated;
create index referidos_plan on capora_privada.suscripciones(referido) where referido is not null;
-- Si el proyecto ya tiene pg_cron, los beneficios también maduran sin nuevos cobros.
do $$
begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('capora-referidos-5b','17 6 * * *','select capora_privada.premiar()');
 end if;
end $$;
