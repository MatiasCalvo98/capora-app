-- Preparar el esquema no inicia las pruebas. La apertura es explícita, atómica y única.
set local lock_timeout='4s';
create table capora_privada.lanzamiento (
 unico boolean primary key default true check(unico), fecha timestamptz not null default now()
);
create table capora_privada.internos (taller uuid primary key references public.talleres on delete cascade);
alter table capora_privada.lanzamiento enable row level security;
alter table capora_privada.internos enable row level security;
revoke all on capora_privada.lanzamiento,capora_privada.internos from public,anon,authenticated,service_role;

create function capora_privada.abrir_comercial(internos uuid[]) returns void
language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(527005);
 lock table capora_privada.suscripciones in share row exclusive mode;
 insert into capora_privada.lanzamiento default values;
 if internos is null or exists(select from unnest(internos) i where
    not exists(select from public.talleres where id=i and plan='pro')
    or exists(select from capora_privada.contratos c where c.taller_id=i and c.estado not in ('cancelado','fallido'))
    or exists(select from capora_privada.cuotas q join capora_privada.contratos c using(referencia)
      where c.taller_id=i and not q.reintegro)) then raise exception 'Revisar talleres internos'; end if;
 insert into capora_privada.internos select unnest(internos);
 update capora_privada.suscripciones set fundador=false where taller_id=any(internos) and fundador;
 alter table capora_privada.suscripciones alter column prueba set default now();
 update capora_privada.suscripciones s set prueba=now() where prueba is null
   and not exists(select from public.talleres t where t.id=s.taller_id and t.plan='pro');
end $$;
revoke all on function capora_privada.abrir_comercial(uuid[]) from public,anon,authenticated,service_role;

-- El mismo conteo alimenta la portada y la reserva transaccional.
create function capora_privada.disponibles() returns int language sql stable set search_path='' as $$
 select greatest(0,100-(select count(*) from capora_privada.suscripciones where fundador)
   -(select count(*) from capora_privada.contratos where precio=11900 and estado='pendiente'))::int
$$;
create or replace function capora_privada.precio(t uuid) returns int language sql set search_path='' as $$
 select case when capora_privada.disponibles()>0 and not exists(
 select from capora_privada.cuotas q join capora_privada.contratos c using(referencia) where c.taller_id=t)
 then 11900 else 15900 end
$$;
create function oferta.cupos() returns int language sql stable security definer set search_path='' as $$
 select capora_privada.disponibles() where exists(select from capora_privada.lanzamiento)
$$;
create function public.cupos() returns int language sql stable security invoker set search_path='' as $$ select oferta.cupos() $$;
revoke all on function capora_privada.disponibles(),oferta.cupos(),public.cupos() from public,anon,authenticated;
grant execute on function oferta.cupos(),public.cupos() to anon,authenticated;

-- Respetar acuerdos anteriores y extender a diez días la garantía comercial nueva.
alter table capora_privada.contratos drop constraint contratos_garantia_dias_check,
 add constraint contratos_garantia_dias_check check(garantia_dias in (7,10,30)),
 alter column garantia_dias set default 10;
create or replace function capora_privada.primera_compra(t uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('diasGarantia',coalesce(primera.garantia_dias,10),
   'primerPago',primera.fecha is not null,
   'garantia',coalesce(primera.fecha+make_interval(days=>primera.garantia_dias)>now() and not primera.reintegro,false))
 from (values (1)) base(n)
 left join lateral (
   select q.fecha,c.garantia_dias,q.reintegro from capora_privada.cuotas q
   join capora_privada.contratos c using(referencia)
   where c.taller_id=t order by q.fecha,c.creado,q.pago limit 1
 ) primera on true
$$;

-- Mantener las fichas, el historial de cobros y la auditoría. Excluir del embudo
-- también las visitas anónimas que se hayan atribuido a un titular interno.
create view operacion.eventos_comerciales with (security_invoker=true) as
 select e.* from operacion.eventos e where not exists (
 select from capora_privada.internos i left join public.taller_miembros m on m.taller_id=i.taller and m.rol='duenio'
 where e.taller=i.taller or e.usuario=m.user_id or exists(
   select from operacion.atribucion a where a.sesion=e.sesion and a.usuario=m.user_id));
revoke all on operacion.eventos_comerciales from public,anon,authenticated;
create or replace function operacion.resumen(n int) returns jsonb language plpgsql set search_path='' as $$
declare hoy date:=operacion.hoy(); inicio date:=hoy+1-n;
 desde timestamptz:=inicio::timestamp at time zone 'America/Argentina/Buenos_Aires';
begin
 return jsonb_build_object(
 'fecha',now(),'usuarios',(select count(*) from auth.users),
 'altas',(select count(*) from auth.users where created_at>=desde),
 'talleres',(select count(*) from public.talleres),
 'uso',(select jsonb_build_object('hoy',count(distinct usuario) filter(where dia=hoy),
    'semana',count(distinct usuario) filter(where dia>=hoy-6),'mes',count(distinct usuario) filter(where dia>=hoy-29),
    'usuarios',count(distinct usuario) filter(where dia>=inicio),'talleres',count(distinct taller) filter(where dia>=inicio))
    from operacion.eventos_comerciales where dia>=least(inicio,hoy-29) and tipo<>'pago' and usuario is not null),
 'serie',(with altas as (select (created_at at time zone 'America/Argentina/Buenos_Aires')::date dia,count(*) altas
    from auth.users where created_at>=desde group by 1),
    uso as (select dia,count(distinct usuario) activos,count(*) filter(where tipo='visita') visitas
    from operacion.eventos_comerciales where dia>=inicio and tipo<>'pago' group by dia)
    select jsonb_agg(jsonb_build_object('dia',dia,'altas',coalesce(altas,0),'activos',coalesce(activos,0),'visitas',coalesce(visitas,0)) order by dia)
    from (select inicio+i dia from generate_series(0,n-1) i) d left join altas using(dia) left join uso using(dia)),
 'planes',(select coalesce(jsonb_object_agg(plan,cantidad),'{}') from (select plan,count(*) cantidad from operacion.talleres group by plan) p),
 'tiendas',(select count(*) from vidriera.tiendas where activa),
 'publicados',(select count(*) from vidriera.tiendas v cross join lateral vidriera.visibles(v.taller,capora_privada.pro(v.taller)) where activa),
 'productos',(select count(*) from public.productos where activo),
 'conexiones',(select count(*) from public.equipos_connect where vinculado),
 'presupuestos',(select count(*) from public.presupuestos where created_at>=desde),
 'pedidos',(select count(*) from public.pedidos where created_at>=desde),
 'facturacion',(select jsonb_build_object('mrr',coalesce(sum(precio) filter(where recurrente),0),
   'pagas',count(*) filter(where recurrente),'canceladas',count(*) filter(where estado='cancelado'),
   'pausadas',count(*) filter(where estado='pausado'),'pendientes',count(*) filter(where estado='pendiente'),
   'fundadores',count(*) filter(where fundador),'referidos',count(*) filter(where referido)) from (
    select *,coalesce(plan='Pago' and estado='activo' and exists(select from capora_privada.cuotas q
      join capora_privada.contratos c using(referencia) where c.taller_id=t.id and c.estado='activo' and not q.reintegro),false) recurrente
    from operacion.talleres t where not exists(select from capora_privada.internos i where i.taller=t.id)) f),
 'bajas',(with base as (select distinct on(taller) taller,estado from operacion.renovaciones
    where fecha<desde order by taller,fecha desc,id desc)
    select jsonb_build_object('base',count(*),'perdidos',count(*) filter(where t.estado is distinct from 'activo'))
    from base b join operacion.talleres t on t.id=b.taller where b.estado='activo' and not exists(select from capora_privada.internos i where i.taller=t.id)),
 'fallidos',(select count(*) from capora_privada.contratos where estado='fallido' and creado>=desde and not exists(select from capora_privada.internos i where i.taller=taller_id)),
 'pagos',(select jsonb_build_object('neto',coalesce(sum(c.precio) filter(where not q.reintegro),0),
    'cantidad',count(*) filter(where not q.reintegro),'reintegros',count(*) filter(where q.reintegro))
    from capora_privada.cuotas q join capora_privada.contratos c using(referencia) where q.fecha>=desde and not exists(select from capora_privada.internos i where i.taller=c.taller_id)),
 'eventos',(select coalesce(jsonb_object_agg(tipo,cantidad),'{}') from
    (select tipo,count(distinct coalesce(sesion,usuario,taller)) cantidad from operacion.eventos_comerciales where dia>=inicio group by tipo) x),
 'primeros',(select coalesce(jsonb_object_agg(tipo,cantidad),'{}') from (
    select tipo,count(*) cantidad from (select tipo,usuario from operacion.eventos_comerciales where usuario is not null
    group by tipo,usuario having min(dia)>=inicio) f group by tipo) x),
 'campanas',(select coalesce(jsonb_agg(x),'[]') from (
    select coalesce(e.origen,'directo') origen,e.medio,e.campana,count(distinct e.sesion) visitas,
    count(distinct c.sesion) cotizaciones,count(distinct a.usuario) altas
    from operacion.eventos_comerciales e left join operacion.atribucion a on a.sesion=e.sesion
    left join operacion.eventos c on c.sesion=e.sesion and c.tipo='cotizacion' and c.dia>=inicio
    where e.dia>=inicio and e.tipo='visita' group by 1,2,3 order by visitas desc limit 20) x)
 );
end $$;
create or replace function operacion.crecimiento(d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 hoy date:=operacion.hoy(); n int; inicio date; fecha_gasto date;
begin
 if operacion.acceso() is distinct from 'admin' then raise insufficient_privilege; end if;
 if d->>'accion'='inversion' then
   fecha_gasto:=(d->>'dia')::date;
   if fecha_gasto is null or fecha_gasto not between hoy-89 and hoy
      or operacion.etiqueta(d->>'origen') is null or operacion.etiqueta(d->>'campana') is null
      or operacion.etiqueta(d->>'medio') is null or operacion.etiqueta(d->>'anuncio') is null
      or (d->>'pesos') !~ '^[0-9]{1,10}$' then raise exception 'Revisá la inversión'; end if;
   insert into operacion.inversiones(solicitud,operador,dia,origen,medio,campana,anuncio,pesos)
   values((d->>'solicitud')::uuid,auth.uid(),fecha_gasto,lower(d->>'origen'),lower(d->>'medio'),
          lower(d->>'campana'),lower(d->>'anuncio'),(d->>'pesos')::int)
   on conflict(solicitud) do nothing;
   return 'true';
 end if;
 n:=(d->>'dias')::int;
 if n is null or n not in (7,30,90) then raise exception 'Período inválido'; end if;
 inicio:=hoy+1-n;
 return jsonb_build_object('hoy',hoy,'dias',n,
 'historial',coalesce(hoy-(select min(dia) from operacion.eventos_comerciales),0),
 'gastos',(select coalesce(jsonb_agg(g order by dia desc),'[]') from (
    select distinct on(dia,origen,medio,campana,anuncio) dia,origen,medio,campana,anuncio,pesos
      from operacion.inversiones where dia>=inicio
      order by dia,origen,medio,campana,anuncio,id desc) g),
 'talleres',(with
 titulares as (
   select distinct on(m.taller_id) m.taller_id t,u.id usuario,u.email_confirmed_at alta
   from public.taller_miembros m join auth.users u on u.id=m.user_id
   where not exists(select from capora_privada.internos i where i.taller=m.taller_id) and m.rol='duenio' and u.email_confirmed_at is not null
   order by m.taller_id,m.created_at,u.id
 ),
 usos as (
   select e.taller t,e.tipo,min(e.fecha) primera,array_agg(distinct hoy-e.dia) filter(where e.dia>=hoy-179) dias
   from operacion.eventos_comerciales e where e.taller is not null and e.tipo<>'pago' group by e.taller,e.tipo
 ),
 recetas as (
   select p.taller_id t from public.presupuestos p join public.presupuesto_items i on i.presupuesto_id=p.id
   join public.productos a on a.id=i.producto_id and a.taller_id=p.taller_id
   where p.created_at>=inicio::timestamp at time zone 'America/Argentina/Buenos_Aires'
   union
   select p.taller_id from public.pedidos p join public.pedido_items i on i.pedido_id=p.id
   join public.productos a on a.id=i.producto_id and a.taller_id=p.taller_id
   where p.created_at>=inicio::timestamp at time zone 'America/Argentina/Buenos_Aires'
 )
 select coalesce(jsonb_agg(w order by alta desc),'[]') from (
   select a.id,a.nombre,a.plan,b.alta,hoy-(b.alta at time zone 'America/Argentina/Buenos_Aires')::date edad,
   r.t is not null reutiliza,
   coalesce((select jsonb_object_agg(tipo,coalesce(dias,'{}'::int[])) from usos where t=a.id),'{}') uso,
   coalesce((select jsonb_object_agg(tipo,primera) from usos where t=a.id),'{}') primeras,
   (select min(q.fecha) from capora_privada.cuotas q join capora_privada.contratos c using(referencia)
     where c.taller_id=a.id and not q.reintegro) pago,
   exists(select from jsonb_each_text(capora_privada.usos(a.id)) x
     where x.value::int>0 and x.value::int>=0.8*(capora_privada.limites()->>x.key)::int) limite
   from titulares b join operacion.talleres a on a.id=b.t left join recetas r on r.t=a.id
 ) w)) || (
   with visitas as (
    select distinct on(e.sesion) e.sesion,e.dia,e.fecha,e.origen,e.medio,e.campana,e.anuncio
    from operacion.eventos_comerciales e where e.tipo='visita' and e.dia>=inicio-n-1
    order by e.sesion,e.fecha
   ), recorridos as (
    select v.dia<inicio anterior,coalesce(v.origen,'directo') origen,coalesce(v.medio,'') medio,
      coalesce(v.campana,'') campana,coalesce(v.anuncio,'') anuncio,
      v.fecha visita,c.fecha cotizacion,u.email_confirmed_at alta,h.producto,b.presupuesto,o.pedido,
      h.publicacion,h.conexion,h.activacion,p.pago,p.ingreso,p.pago_posterior
    from visitas v
    left join lateral (select min(e.fecha) fecha from operacion.eventos_comerciales e
      where e.sesion=v.sesion and e.tipo='cotizacion' and e.fecha between v.fecha and v.fecha+interval '24 hours') c on true
    left join operacion.atribucion a on a.sesion=v.sesion
    left join auth.users u on u.id=a.usuario and u.email_confirmed_at between v.fecha and v.fecha+interval '24 hours'
    left join lateral (select taller_id t from public.taller_miembros
      where user_id=u.id and rol='duenio' order by created_at,taller_id limit 1) m on true
    left join lateral (
      select min(fecha) filter(where tipo='producto') producto,min(fecha) filter(where tipo='publicacion') publicacion,
       min(fecha) filter(where tipo='conexion') conexion,
       min(fecha) filter(where tipo in ('producto','presupuesto','pedido','publicacion','conexion')) activacion
      from operacion.eventos_comerciales where taller=m.t and fecha>=u.email_confirmed_at
    ) h on true
    left join lateral (
      select min(fecha) presupuesto from operacion.eventos_comerciales
      where taller=m.t and tipo='presupuesto' and fecha>=h.producto
    ) b on true
    left join lateral (
      select min(fecha) pedido from operacion.eventos_comerciales
      where taller=m.t and tipo='pedido' and fecha>=b.presupuesto
    ) o on true
    left join lateral (
      select min(q.fecha) pago,sum(k.precio) ingreso,min(q.fecha) filter(where q.fecha>=o.pedido) pago_posterior
      from capora_privada.cuotas q
      join capora_privada.contratos k using(referencia)
      where k.taller_id=m.t and q.fecha>=u.email_confirmed_at and not q.reintegro
    ) p on true
    where v.dia>=inicio-n
   )
   select jsonb_build_object('minutosPublicos',(
    select round(percentile_cont(0.5) within group(order by extract(epoch from cotizacion-visita)/60))
    from recorridos where not anterior and cotizacion is not null
   ),'campanas',(select coalesce(jsonb_agg(g),'[]') from (
    select anterior,origen,medio,campana,anuncio,count(*) visitas,count(cotizacion) cotizaciones,
     count(alta) altas,count(activacion) activados,count(publicacion) tiendas,count(conexion) conectados,
     count(pago) pagos,coalesce(sum(ingreso),0) ingreso,
     count(*) filter(where alta>=cotizacion) registrados,
     count(*) filter(where alta>=cotizacion and producto>=alta) productos,
     count(*) filter(where alta>=cotizacion and presupuesto>=producto) presupuestos,
     count(*) filter(where alta>=cotizacion and presupuesto>=producto and pedido>=presupuesto) pedidos,
     count(*) filter(where alta>=cotizacion and presupuesto>=producto and pedido>=presupuesto and pago_posterior>=pedido) pro
    from recorridos group by anterior,origen,medio,campana,anuncio
   ) g))
 );
end $$;

-- Un pedido público no cambia una suscripción. El operador verifica la identidad
-- con el titular por el canal registrado antes de procesarlo.
create table operacion.solicitudes (
 codigo uuid primary key default gen_random_uuid(), fecha timestamptz not null default now(),
 tipo text not null check(tipo in ('baja','arrepentimiento')),
 correo text not null check(length(correo) between 3 and 254),
 resuelta timestamptz, operador uuid references auth.users on delete set null
);
create index solicitudes_abiertas on operacion.solicitudes(fecha) where resuelta is null;
alter table operacion.solicitudes enable row level security;
revoke all on operacion.solicitudes from public,anon,authenticated,service_role;
create function operacion.solicitar(tipo_pedido text,email text) returns uuid
language plpgsql security definer set search_path='' as $$
declare codigo_nuevo uuid;
begin
 perform pg_advisory_xact_lock(527009);
 if (select count(*) from operacion.solicitudes where fecha>now()-interval '1 minute')>=60 or
    (select count(*) from operacion.solicitudes where correo=email and fecha>now()-interval '1 hour')>=6
 then raise exception 'Demasiadas solicitudes'; end if;
 insert into operacion.solicitudes(tipo,correo) values(tipo_pedido,email) returning codigo into codigo_nuevo;
 return codigo_nuevo;
end $$;
create function public.solicitar_plan(tipo_pedido text,email text) returns uuid language sql security invoker set search_path='' as $$
 select operacion.solicitar(tipo_pedido,email)
$$;
grant usage on schema operacion to service_role;
revoke all on function operacion.solicitar(text,text),public.solicitar_plan(text,text) from public,anon,authenticated;
grant execute on function operacion.solicitar(text,text),public.solicitar_plan(text,text) to service_role;

create function operacion.atencion(resolver uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if operacion.acceso() is distinct from 'admin' then raise insufficient_privilege; end if;
 if resolver is not null then
   update operacion.solicitudes set resuelta=now(),operador=auth.uid() where codigo=resolver and resuelta is null;
 end if;
 return coalesce((select jsonb_agg(x order by fecha) from (
   select codigo,fecha,tipo,correo from operacion.solicitudes where resuelta is null order by fecha limit 100
 ) x),'[]'::jsonb);
end $$;
create function public.atencion_admin(resolver uuid) returns jsonb language sql security invoker set search_path='' as $$
 select operacion.atencion(resolver)
$$;
revoke all on function operacion.atencion(uuid),public.atencion_admin(uuid) from public,anon;
grant execute on function operacion.atencion(uuid),public.atencion_admin(uuid) to authenticated;

-- Avisos operativos de la prueba, sin datos de recetas ni mensajes comerciales de terceros.
alter table capora_privada.suscripciones add column avisos boolean not null default true;
create or replace function capora_privada.mi_plan(p_taller uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(p_taller) then raise insufficient_privilege; end if;
 return capora_privada.datos_plan(p_taller)||capora_privada.primera_compra(p_taller)||
 jsonb_build_object('avisos',(select avisos from capora_privada.suscripciones where taller_id=p_taller));
end $$;
create function capora_privada.avisos(t uuid,recibir boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(t) or not exists(select from public.taller_miembros where taller_id=t and rol='duenio' and user_id=auth.uid()) then raise insufficient_privilege; end if;
 update capora_privada.suscripciones set avisos=recibir where taller_id=t;
end $$;
create function public.avisos_plan(t uuid,recibir boolean) returns void language sql security invoker set search_path='' as $$
 select capora_privada.avisos(t,recibir)
$$;
revoke all on function capora_privada.avisos(uuid,boolean),public.avisos_plan(uuid,boolean) from public,anon;
grant execute on function capora_privada.avisos(uuid,boolean),public.avisos_plan(uuid,boolean) to authenticated;

create table capora_privada.envios (
 id uuid primary key default gen_random_uuid(), taller uuid not null references public.talleres on delete cascade,
 etapa text not null, tomado timestamptz not null default now(), enviado timestamptz, unique(taller,etapa)
);
alter table capora_privada.envios enable row level security;
revoke all on capora_privada.envios from public,anon,authenticated,service_role;
create function capora_privada.correos(confirmar uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare lote jsonb;
begin
 if confirmar is not null then
   update capora_privada.envios set enviado=now() where id=confirmar and enviado is null;
   return '[]'::jsonb;
 end if;
 with candidatos as (
  select s.taller_id t,duenio.email,
   case when now()<s.prueba+interval '2 days' then 'bienvenida'
        when now()>=s.prueba+interval '14 days' then 'maker'
        when now()>=s.prueba+interval '12 days' then 'vencimiento' end etapa
  from capora_privada.suscripciones s join public.talleres a on a.id=s.taller_id
  join lateral (select u.email from public.taller_miembros m join auth.users u on u.id=m.user_id
    where m.taller_id=s.taller_id and m.rol='duenio' and u.email_confirmed_at is not null and u.email is not null
    and m.taller_id=(select tm.taller_id from public.taller_miembros tm
      where tm.user_id=u.id order by tm.created_at,tm.taller_id limit 1)
    and not exists(select from operacion.suspensiones b where b.usuario=u.id)
    order by m.created_at,u.id limit 1) duenio on true
  where exists(select from capora_privada.lanzamiento) and s.avisos and s.prueba<=now()
   and s.prueba>now()-interval '16 days' and a.plan<>'pro' and s.cortesia is null and s.hasta is null
   and not exists(select from capora_privada.internos i where i.taller=a.id)
   and not exists(select from capora_privada.contratos c where c.taller_id=a.id and c.estado<>'fallido')
 ), elegidos as (
  select c.* from candidatos c left join capora_privada.envios e on e.taller=c.t and e.etapa=c.etapa
  where c.etapa is not null and e.enviado is null and (e.tomado is null or e.tomado<now()-interval '15 minutes')
  order by e.tomado nulls first,c.t limit 20
 ), tomados as (
  insert into capora_privada.envios as e(taller,etapa) select t,etapa from elegidos
  on conflict(taller,etapa) do update set tomado=now() where e.enviado is null and e.tomado<now()-interval '15 minutes'
  returning id,taller,etapa
 )
 select jsonb_agg(jsonb_build_object('id',t.id,'etapa',t.etapa,'email',c.email)) into lote
 from tomados t join elegidos c on c.t=t.taller and c.etapa=t.etapa;
 return coalesce(lote,'[]'::jsonb);
end $$;
create function public.correos_plan(confirmar uuid) returns jsonb language sql security invoker set search_path='' as $$
 select capora_privada.correos(confirmar)
$$;
revoke all on function capora_privada.correos(uuid),public.correos_plan(uuid) from public,anon,authenticated;
grant execute on function capora_privada.correos(uuid),public.correos_plan(uuid) to service_role;
notify pgrst,'reload schema';
