-- 7A + medición 7B. Sin administradores por defecto ni credenciales en la aplicación.
set local lock_timeout='4s';
create schema operacion;
revoke all on schema operacion from public,anon,authenticated;
grant usage on schema operacion to anon,authenticated;

create table operacion.administradores (
 usuario uuid primary key references auth.users on delete cascade,
 alta timestamptz not null default now()
);
create table operacion.suspensiones (
 usuario uuid primary key references auth.users on delete cascade, fecha timestamptz not null default now()
);
create table operacion.historial (
 id bigint generated always as identity primary key, administrador uuid not null, usuario uuid,
 taller uuid, fecha timestamptz not null default now(), accion text not null, motivo text not null,
 anterior timestamptz, nuevo timestamptz, solicitud uuid not null unique
);
create index historial_usuario on operacion.historial(usuario,fecha desc);
create index historial_taller on operacion.historial(taller,fecha desc);
create index historial_fecha on operacion.historial(fecha desc);

create function operacion.hoy() returns date language sql stable set search_path='' as $$
 select (now() at time zone 'America/Argentina/Buenos_Aires')::date
$$;
create table operacion.eventos (
 fecha timestamptz not null default now(), dia date not null default operacion.hoy(),
 tipo text not null check(tipo in ('visita','cotizacion','continuar','actividad','producto','presupuesto','pedido','pago','publicacion','conexion','calculadora','archivo')),
 usuario uuid references auth.users on delete cascade, taller uuid references public.talleres on delete cascade,
 sesion uuid, origen text, medio text, campana text,
 check (sesion is not null or usuario is not null or taller is not null)
);
-- Eventos de uso únicos por día argentino. Las cantidades de ventas salen de las tablas de negocio.
create unique index eventos_visitante on operacion.eventos(sesion,tipo,dia) where sesion is not null;
create unique index eventos_cuenta on operacion.eventos(usuario,tipo,dia) where usuario is not null;
create index eventos_dia on operacion.eventos(dia,tipo);
create index eventos_taller on operacion.eventos(taller,fecha desc);
create index eventos_actividad_usuario on operacion.eventos(usuario,fecha desc) where usuario is not null;
create unique index eventos_sin_cuenta on operacion.eventos(taller,tipo,dia) where usuario is null and taller is not null;
create table operacion.atribucion(
 usuario uuid primary key references auth.users on delete cascade,
 sesion uuid unique not null, origen text, medio text, campana text
);
alter table operacion.administradores enable row level security;
alter table operacion.historial enable row level security;
alter table operacion.suspensiones enable row level security;
alter table operacion.eventos enable row level security;
alter table operacion.atribucion enable row level security;
revoke all on all tables in schema operacion from public,anon,authenticated;

create function operacion.habilitado() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not exists(select from operacion.suspensiones where usuario=auth.uid())
$$;
-- Se conservan la identidad y la pertenencia. Suspender bloquea también las sesiones abiertas.
create or replace function public.es_miembro(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select operacion.habilitado() and exists(select from public.taller_miembros where taller_id=t and user_id=auth.uid())
$$;
create policy "cuenta habilitada" on public.taller_miembros as restrictive for all to authenticated
 using ((select operacion.habilitado())) with check ((select operacion.habilitado()));
-- El control vive también en los métodos privados invocables por authenticated.
alter function capora_privada.mi_plan(uuid) rename to datos_plan;
alter function capora_privada.beneficio(uuid,text,uuid) rename to aplicar_beneficio;
revoke all on function capora_privada.datos_plan(uuid),capora_privada.aplicar_beneficio(uuid,text,uuid) from public,anon,authenticated;
create function capora_privada.mi_plan(p_taller uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(p_taller) then raise insufficient_privilege; end if;
 return capora_privada.datos_plan(p_taller);
end $$;
create function capora_privada.beneficio(t uuid,accion text,codigo uuid)
 returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(t) then raise insufficient_privilege; end if;
 perform capora_privada.aplicar_beneficio(t,accion,codigo);
end $$;
revoke all on function capora_privada.mi_plan(uuid),capora_privada.beneficio(uuid,text,uuid) from public,anon,authenticated;
grant execute on function capora_privada.mi_plan(uuid),capora_privada.beneficio(uuid,text,uuid) to authenticated;

create function operacion.etiqueta(v text) returns text language sql immutable set search_path='' as $$
 select case when v ~ '^[a-zA-Z0-9_-]{1,48}$' and v !~ '[0-9]{8}' then lower(v) end
$$;

-- Límites compartidos entre instancias y llamadas directas. No se conservan IP.
create table operacion.cupos (
 ventana timestamptz, periodo text, cantidad int not null,
 primary key(ventana,periodo)
);
alter table operacion.cupos enable row level security;
create function operacion.admitir() returns boolean language plpgsql set search_path='' as $$
declare minuto timestamptz:=date_trunc('minute',now());
begin
 insert into operacion.cupos as c values (minuto,'minuto',1)
 on conflict(ventana,periodo) do update set cantidad=c.cantidad+1 where c.cantidad<300;
 if not found then return false; end if;
 insert into operacion.cupos as c values (operacion.hoy()::timestamp at time zone 'America/Argentina/Buenos_Aires','dia',1)
 on conflict(ventana,periodo) do update set cantidad=c.cantidad+1 where c.cantidad<12000;
 return found;
end $$;

-- Tras doce meses sólo quedan totales por día y tipo, sin etiquetas ni identificadores.
alter table operacion.atribucion add column fecha timestamptz not null default now();
create index atribucion_fecha on operacion.atribucion(fecha);
create table operacion.historico (
 dia date, tipo text, total bigint not null, primary key(dia,tipo)
);
alter table operacion.historico enable row level security;
create function operacion.consolidar() returns void language plpgsql set search_path='' as $$
declare limite date:=(operacion.hoy()-interval '12 months')::date;
begin
 with anteriores as (
   delete from operacion.eventos where dia<limite returning dia,tipo
 )
 insert into operacion.historico as h
 select dia,tipo,count(*) from anteriores group by dia,tipo
 on conflict(dia,tipo) do update set total=h.total+excluded.total;
 delete from operacion.atribucion where fecha<limite::timestamp at time zone 'America/Argentina/Buenos_Aires';
 delete from operacion.cupos where ventana<now()-interval '2 days';
end $$;
-- PostgreSQL de pruebas también puede ejecutar la consolidación manualmente.
do $$
begin
 if exists(select from pg_available_extensions where name='pg_cron') then
   create extension if not exists pg_cron;
   perform cron.schedule('capora-analitica-7a','24 6 * * *','select operacion.consolidar()');
 end if;
end $$;

create function operacion.medir(d jsonb) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=(d->>'sesion')::uuid; k text:=d->>'tipo'; t uuid;
begin
 if length(d::text)>520 or k is null then return; end if;
 if k in ('visita','cotizacion','continuar') and s is not null then
   if exists(select from operacion.eventos where sesion=s and tipo=k and dia=operacion.hoy())
      or not operacion.admitir() then return; end if;
   insert into operacion.eventos(tipo,sesion,origen,medio,campana) values
    (k,s,operacion.etiqueta(d->>'origen'),operacion.etiqueta(d->>'medio'),operacion.etiqueta(d->>'campana'))
    on conflict do nothing;
 elsif k in ('actividad','calculadora') and operacion.habilitado() then
   select taller_id into t from public.taller_miembros where user_id=u order by created_at,taller_id limit 1;
   if t is null then return; end if;
   if s is not null then
     insert into operacion.atribucion(usuario,sesion,origen,medio,campana)
     select u,s,e.origen,e.medio,e.campana from operacion.eventos e join auth.users a on a.id=u
     where e.sesion=s and e.tipo='visita' and e.fecha between a.created_at-interval '1 day' and a.created_at+interval '10 minutes'
       and a.created_at>=now()-interval '1 day' order by e.fecha limit 1 on conflict do nothing;
   end if;
   insert into operacion.eventos(tipo,usuario,taller) values(k,u,t) on conflict do nothing;
 end if;
end $$;

-- Sólo altas confirmadas. No se capturan importes de presupuestos ni datos de clientes.
create function operacion.hito() returns trigger language plpgsql security definer set search_path='' as $$
declare k text:=tg_argv[0]; t uuid; u uuid:=auth.uid();
begin
 if k='pago' then
   select taller_id into t from capora_privada.contratos where referencia=new.referencia;
   select user_id into u from public.taller_miembros where taller_id=t and rol='duenio' order by created_at limit 1;
 elsif k='publicacion' then t:=new.taller;
 else t:=new.taller_id; end if;
 if t is not null then
   insert into operacion.eventos(tipo,usuario,taller) values(k,u,t) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger medir_producto after insert on public.productos for each row execute function operacion.hito('producto');
create trigger medir_presupuesto after insert on public.presupuestos for each row execute function operacion.hito('presupuesto');
create trigger medir_pedido after insert on public.pedidos for each row execute function operacion.hito('pedido');
create trigger medir_cuota after insert on capora_privada.cuotas for each row execute function operacion.hito('pago');
create trigger medir_archivo after insert on capora_privada.uso_plan for each row when(new.recurso='archivos') execute function operacion.hito('archivo');
create trigger medir_ficha after insert or update of publicada on vidriera.fichas for each row when(new.publicada) execute function operacion.hito('publicacion');
create trigger medir_conexion after insert or update of vinculado on public.equipos_connect for each row when(new.vinculado) execute function operacion.hito('conexion');

create function operacion.segundo_factor() returns boolean language sql stable set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(
  select from auth.sessions s where s.user_id=auth.uid()
   and s.id=(auth.jwt()->>'session_id')::uuid and s.aal='aal2'
 )
$$;
create function operacion.acceso() returns text language sql stable security definer set search_path='' as $$
 select case when not operacion.habilitado() then 'suspendida'
  when not exists(select from operacion.administradores where usuario=auth.uid()) then 'denegado'
  when not operacion.segundo_factor() then 'verificar' else 'admin' end
$$;

create function operacion.cambiar(d jsonb) returns jsonb language plpgsql set search_path='' as $$
declare
 k text:=d->>'accion'; u uuid:=(d->>'usuario')::uuid; t uuid:=(d->>'taller')::uuid;
 clave uuid:=(d->>'solicitud')::uuid; razon text:=trim(d->>'motivo'); dias int:=(d->>'dias')::int;
 fecha timestamptz; previa timestamptz; s capora_privada.suscripciones;
begin
 if k is null or k not in ('suspender','reactivar','cortesia','extender','retirar') or clave is null
    or coalesce(length(razon),0) not between 5 and 240 then raise exception 'Datos inválidos'; end if;
 perform pg_advisory_xact_lock(hashtextextended(clave::text,71));
 if exists(select from operacion.historial where solicitud=clave) then return 'true'; end if;
 if k in ('suspender','reactivar') then
   if u is null or u=auth.uid() or exists(select from operacion.administradores where usuario=u)
     or not exists(select from auth.users where id=u) then raise insufficient_privilege; end if;
   t:=null;
   if k='suspender' then insert into operacion.suspensiones(usuario) values(u) returning suspensiones.fecha into fecha;
   else delete from operacion.suspensiones x where x.usuario=u returning x.fecha into previa;
    if not found then raise exception 'Ya está activa'; end if;
   end if;
 else
   u:=null;
   select * into s from capora_privada.suscripciones where taller_id=t for update;
   if not found or exists(select from public.talleres where id=t and plan='pro') then raise insufficient_privilege; end if;
   if k<>'retirar' and coalesce(dias,0) not between 1 and 365 then raise exception 'Plazo inválido'; end if;
   if k='extender' then
    if s.prueba is null or s.hasta>now() or s.cortesia>now() then raise exception 'No corresponde extender la prueba'; end if;
    previa:=s.prueba+interval '14 days';
    fecha:=greatest(previa,now())+make_interval(days=>dias);
    update capora_privada.suscripciones set prueba=fecha-interval '14 days' where taller_id=t;
   else
    previa:=s.cortesia;
    if k='cortesia' then
     fecha:=greatest(now(),s.hasta,s.cortesia,s.prueba+interval '14 days')+make_interval(days=>dias);
    elsif previa is null then raise exception 'Sin cortesía'; end if;
    update capora_privada.suscripciones set cortesia=fecha where taller_id=t;
   end if;
 end if;
 insert into operacion.historial(administrador,usuario,taller,fecha,accion,motivo,anterior,nuevo,solicitud)
 values(auth.uid(),u,t,now(),k,razon,previa,fecha,clave);
 return 'true';
end $$;

-- La fecha de alta del contrato no indica cuándo dejó de renovar.
create table operacion.renovaciones (
 id bigint generated always as identity primary key, taller uuid references public.talleres on delete cascade,
 fecha timestamptz not null default now(), estado text not null
);
alter table operacion.renovaciones enable row level security;
create index renovacion_fecha on operacion.renovaciones(taller,fecha desc,id desc);
create function operacion.renovacion() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (tg_op='INSERT' or old.estado is distinct from new.estado) and new.estado in ('activo','cancelado','pausado') then
   insert into operacion.renovaciones(taller,estado) values(new.taller_id,new.estado);
 end if;
 return new;
end $$;
create trigger historial_contrato after insert or update of estado on capora_privada.contratos
 for each row execute function operacion.renovacion();
insert into operacion.renovaciones(taller,estado) select taller_id,estado from capora_privada.contratos where estado='activo';

create view operacion.talleres with (security_invoker=true) as
 select t.id,t.nombre,t.created_at alta,s.fundador,s.credito,s.referido is not null referido,
 t.plan='pro' permanente,s.prueba is null beta,s.cortesia,s.hasta,s.prueba+interval '14 days' fin,
 case when t.plan='pro' then 'Cortesía' when s.prueba is null then 'Beta'
 when s.hasta>now() then 'Pago' when s.cortesia>now() then 'Cortesía'
 when s.prueba+interval '14 days'>now() then 'Prueba' else 'Maker' end plan,
 c.estado,c.precio,v.slug,v.activa publicada,
 (select max(e.fecha) from operacion.eventos e where e.taller=t.id and e.tipo<>'pago') ultima
 from public.talleres t join capora_privada.suscripciones s on s.taller_id=t.id
 left join vidriera.tiendas v on v.taller=t.id
 left join lateral (select * from capora_privada.contratos b where b.taller_id=t.id
 order by (estado not in ('cancelado','fallido')) desc,creado desc limit 1) c on true;
create view operacion.usuarios with (security_invoker=true) as
 select a.id,a.email,left(coalesce(nullif(trim(a.raw_user_meta_data->>'name'),''),split_part(a.email,'@',1),'Sin nombre'),80) nombre,
 a.created_at alta,a.last_sign_in_at ingreso,s.usuario is not null suspendida,op.usuario is not null operador,
 (select max(e.fecha) from operacion.eventos e where e.usuario=a.id and e.tipo<>'pago') ultima
 from auth.users a left join operacion.suspensiones s on s.usuario=a.id
 left join operacion.administradores op on op.usuario=a.id;
create view operacion.auditoria with (security_invoker=true) as
 select h.id,h.fecha,h.accion,h.motivo,h.anterior,h.nuevo,h.taller,h.usuario,
 coalesce(a.email,h.administrador::text) autor,coalesce(t.nombre,u.email,h.usuario::text,h.taller::text) destino
 from operacion.historial h left join auth.users a on a.id=h.administrador
 left join auth.users u on u.id=h.usuario left join public.talleres t on t.id=h.taller;

create function operacion.resumen(n int) returns jsonb language plpgsql set search_path='' as $$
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
    from operacion.eventos where dia>=least(inicio,hoy-29) and tipo<>'pago' and usuario is not null),
 'serie',(with altas as (select (created_at at time zone 'America/Argentina/Buenos_Aires')::date dia,count(*) altas
    from auth.users where created_at>=desde group by 1),
    uso as (select dia,count(distinct usuario) activos,count(*) filter(where tipo='visita') visitas
    from operacion.eventos where dia>=inicio and tipo<>'pago' group by dia)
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
    from operacion.talleres t) f),
 'bajas',(with base as (select distinct on(taller) taller,estado from operacion.renovaciones
    where fecha<desde order by taller,fecha desc,id desc)
    select jsonb_build_object('base',count(*),'perdidos',count(*) filter(where t.estado is distinct from 'activo'))
    from base b join operacion.talleres t on t.id=b.taller where b.estado='activo'),
 'fallidos',(select count(*) from capora_privada.contratos where estado='fallido' and creado>=desde),
 'pagos',(select jsonb_build_object('neto',coalesce(sum(c.precio) filter(where not q.reintegro),0),
    'cantidad',count(*) filter(where not q.reintegro),'reintegros',count(*) filter(where q.reintegro))
    from capora_privada.cuotas q join capora_privada.contratos c using(referencia) where q.fecha>=desde),
 'eventos',(select coalesce(jsonb_object_agg(tipo,cantidad),'{}') from
    (select tipo,count(distinct coalesce(sesion,usuario,taller)) cantidad from operacion.eventos where dia>=inicio group by tipo) x),
 'primeros',(select coalesce(jsonb_object_agg(tipo,cantidad),'{}') from (
    select tipo,count(*) cantidad from (select tipo,usuario from operacion.eventos where usuario is not null
    group by tipo,usuario having min(dia)>=inicio) f group by tipo) x),
 'campanas',(select coalesce(jsonb_agg(x),'[]') from (
    select coalesce(e.origen,'directo') origen,e.medio,e.campana,count(distinct e.sesion) visitas,
    count(distinct c.sesion) cotizaciones,count(distinct a.usuario) altas
    from operacion.eventos e left join operacion.atribucion a on a.sesion=e.sesion
    left join operacion.eventos c on c.sesion=e.sesion and c.tipo='cotizacion' and c.dia>=inicio
    where e.dia>=inicio and e.tipo='visita' group by 1,2,3 order by visitas desc limit 20) x)
 );
end $$;

create function operacion.panel(d jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare n int; pagina int; vista text; buscar text; filtro text; t uuid; u uuid; inicio date;
begin
 if operacion.acceso() is distinct from 'admin' then raise insufficient_privilege; end if;
 if d ? 'accion' then return operacion.cambiar(d); end if;
 n:=coalesce((d->>'dias')::int,30);
 if n not in (7,30,90) then raise exception 'Período inválido'; end if;
 inicio:=operacion.hoy()+1-n;
 vista:=d->>'vista'; pagina:=greatest(0,least(coalesce((d->>'pagina')::int,0),1000000));
 buscar:=left(lower(coalesce(d->>'buscar','')),90); filtro:=coalesce(d->>'filtro','');
 if vista='usuarios' then
   return (with lista as (select u.* from operacion.usuarios u where
     strpos(lower(concat_ws(' ',u.nombre,u.email,u.id)),buscar)>0
     and (filtro='' or filtro='suspendida' and u.suspendida or filtro='habilitada' and not u.suspendida
      or filtro='operador' and u.operador))
    select jsonb_build_object('total',count(*),'filas',(select coalesce(jsonb_agg(f),'[]') from
      (select * from lista order by alta desc,id limit 10 offset pagina*10) f)) from lista);
 elsif vista='talleres' then
   return (with lista as (select a.* from operacion.talleres a where
    (strpos(lower(concat_ws(' ',a.nombre,a.slug,a.id)),buscar)>0 or exists(select from public.taller_miembros m join auth.users b
     on b.id=m.user_id where m.taller_id=a.id and strpos(lower(b.email),buscar)>0))
    and (filtro='' or filtro=a.plan or filtro=a.estado or filtro='tienda' and a.publicada
      or filtro='inactivo' and coalesce((a.ultima at time zone 'America/Argentina/Buenos_Aires')::date<inicio,true)))
    select jsonb_build_object('total',count(*),'filas',(select coalesce(jsonb_agg(f),'[]') from
      (select * from lista order by alta desc,id limit 10 offset pagina*10) f)) from lista);
 elsif vista='auditoria' then
   return (with lista as (select * from operacion.auditoria a where strpos(lower(concat_ws(' ',a.autor,a.destino,a.accion,a.motivo)),buscar)>0)
    select jsonb_build_object('total',count(*),'filas',(select coalesce(jsonb_agg(f),'[]') from
      (select * from lista order by id desc limit 10 offset pagina*10) f)) from lista);
 elsif vista='detalle' then
   t:=(d->>'taller')::uuid; u:=(d->>'usuario')::uuid;
   if (t is null)=(u is null) then raise exception 'Elegí una cuenta o taller'; end if;
   return jsonb_build_object(
    'usuario',(select to_jsonb(a) from operacion.usuarios a where id=u),
    'taller',(select to_jsonb(a) from operacion.talleres a where id=t),
    'miembros',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'nombre',a.email,'nota',m.rol)),'[]')
      from public.taller_miembros m join auth.users a on a.id=m.user_id where m.taller_id=t),
    'talleres',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'nombre',a.nombre,'nota',a.plan)),'[]')
      from public.taller_miembros m join operacion.talleres a on a.id=m.taller_id where m.user_id=u),
    'uso',case when t is not null then capora_privada.usos(t)||jsonb_build_object(
      'publicados',(select count(*) from vidriera.tiendas v cross join lateral vidriera.visibles(t,capora_privada.pro(t)) where v.taller=t and v.activa),
      'visitas',coalesce((select cantidad from vidriera.metricas where taller=t and clave='visita'),0),
      'whatsapp',coalesce((select cantidad from vidriera.metricas where taller=t and clave='whatsapp'),0),
      'consultas',(select count(*) from vidriera.consultas where taller=t),
      'bytes',(select coalesce(sum(octet_length(imagen)),0) from vidriera.fotos where taller=t),
      'referidos',(select count(*) from capora_privada.suscripciones where referido=t)) end,
    'dias',(select count(distinct dia) from operacion.eventos where (usuario=u or taller=t) and tipo<>'pago' and dia>=inicio),
    'origen',(select a.origen from operacion.atribucion a where a.usuario=u),
    'actividad',(select coalesce(jsonb_agg(x),'[]') from (select tipo,fecha from operacion.eventos
        where usuario=u or taller=t order by fecha desc limit 15) x),
    'historial',(select coalesce(jsonb_agg(x),'[]') from (select * from operacion.auditoria
        where usuario=u or taller=t order by id desc limit 15) x),
    'renovaciones',(select coalesce(jsonb_agg(x),'[]') from (select estado,fecha from operacion.renovaciones where taller=t order by id desc limit 15) x));
 end if;
 return operacion.resumen(n);
end $$;
create function public.estado_admin() returns text language sql stable security invoker set search_path='' as $$
 select operacion.acceso()
$$;
create function public.panel_admin(d jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select operacion.panel(d)
$$;
create function public.medir_capora(d jsonb) returns void language sql security invoker set search_path='' as $$
 select operacion.medir(d)
$$;
revoke all on all tables in schema operacion from public,anon,authenticated;
revoke all on all functions in schema operacion from public,anon,authenticated;
revoke all on function public.estado_admin(),public.panel_admin(jsonb),public.medir_capora(jsonb) from public,anon,authenticated;
grant execute on function operacion.habilitado(),operacion.acceso(),operacion.panel(jsonb),
 public.estado_admin(),public.panel_admin(jsonb) to authenticated;
grant execute on function operacion.medir(jsonb),public.medir_capora(jsonb) to anon,authenticated;
notify pgrst,'reload schema';
