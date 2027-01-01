-- Estado reemplazable. El historial y la facturación nunca dependen de esta tabla.
set local lock_timeout='4s';
create unlogged table operacion.presencia (
 sesion uuid primary key,
 usuario uuid references auth.users on delete cascade,
 taller uuid references public.talleres on delete cascade,
 seccion text not null check(seccion in ('portada','cotizar','ingresar','registro','inicio','calculadora','catalogo','tienda','clientes','presupuestos','pedidos','produccion','insumos','rentabilidad','plan','ajustes','empezar')),
 origen text, campana text, anuncio text, pais text, lat smallint, lon smallint,
 desde timestamptz not null default now(), visto timestamptz not null default now(),
 accion timestamptz not null default now(),
 check ((usuario is null)=(taller is null))
);
create index presencia_visto on operacion.presencia(visto);
create index presencia_usuario on operacion.presencia(usuario,visto desc) where usuario is not null;
create index presencia_taller on operacion.presencia(taller) where taller is not null;
create index contratos_iniciados on capora_privada.contratos(creado) where contrato is not null and estado='pendiente';
create index cuotas_recientes on capora_privada.cuotas(fecha) where not reintegro;
create index eventos_recientes on operacion.eventos(fecha desc);
alter table operacion.presencia enable row level security;
revoke all on operacion.presencia from public,anon,authenticated,service_role;

-- Solo la ruta interna puede suministrar la identidad validada. No aceptar un taller del cliente.
create function operacion.pulso(d jsonb) returns void language plpgsql security definer set search_path='' as $$
declare
 u uuid:=(d->>'usuario')::uuid; s uuid:=(d->>'sesion')::uuid; t uuid;
 pagina text:=d->>'seccion'; pais text:=d->>'pais';
begin
 if u is not null then
   select taller_id into t from public.taller_miembros where user_id=u order by created_at,taller_id limit 1;
   if t is null or exists(select from operacion.suspensiones where usuario=u) then return; end if;
 elsif pagina not in ('portada','cotizar','ingresar','registro') then return;
 end if;
 -- Liberar filas vencidas en lotes acotados, incluso en instalaciones sin pg_cron.
 delete from operacion.presencia where sesion in (
   select sesion from operacion.presencia where visto<now()-interval '24 hours' order by visto limit 50 for update skip locked
 );
 insert into operacion.presencia as p(sesion,usuario,taller,seccion,origen,campana,anuncio,pais,lat,lon,accion)
 values(s,u,t,pagina,operacion.etiqueta(d->>'origen'),operacion.etiqueta(d->>'campana'),operacion.etiqueta(d->>'anuncio'),
   case when pais ~ '^[A-Z]{2}$' then pais end,(d->>'lat')::smallint,(d->>'lon')::smallint,
   now()-make_interval(secs=>least(600,greatest(0,(d->>'inactivo')::int))))
 on conflict(sesion) do update set
   usuario=u,taller=t,seccion=pagina,visto=now(),
   desde=case when p.seccion<>pagina or p.usuario is distinct from u or p.visto<now()-interval '75 seconds' then now() else p.desde end,
   accion=case when p.usuario is distinct from u then excluded.accion else greatest(p.accion,excluded.accion) end,
   origen=excluded.origen,campana=excluded.campana,anuncio=excluded.anuncio,
   pais=excluded.pais,lat=excluded.lat,lon=excluded.lon;
end $$;

create function public.pulso_capora(d jsonb) returns void language sql security invoker set search_path='' as $$
 select operacion.pulso(d)
$$;
revoke all on function operacion.pulso(jsonb),public.pulso_capora(jsonb) from public,anon,authenticated;
grant usage on schema operacion to service_role;
grant execute on function operacion.pulso(jsonb),public.pulso_capora(jsonb) to service_role;

create function operacion.en_vivo(ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare limite timestamptz:=now()-interval '75 seconds'; reciente timestamptz:=now()-interval '15 minutes';
begin
 if operacion.acceso() is distinct from 'admin' then raise insufficient_privilege; end if;
 if ids is not null then
   if cardinality(ids)>10 then raise invalid_parameter_value; end if;
   return (select coalesce(jsonb_object_agg(usuario,jsonb_build_object('fecha',ultima,'estado',
     case when ultima<limite then 'desconectado' when accion<now()-interval '2 minutes' then 'inactivo' else 'en linea' end)),'{}')
     from (select usuario,max(visto) ultima,max(accion) filter(where visto>=limite) accion from operacion.presencia p
       where usuario=any(ids) and visto>=now()-interval '24 hours'
         and not exists(select from operacion.suspensiones where usuario=p.usuario) group by usuario) c);
 end if;
 return (
 with visitas as materialized (
   select distinct on (usuario,case when usuario is null then sesion end)
    p.*,accion<now()-interval '2 minutes' as inactivo
   from operacion.presencia p where visto>=limite and not exists(select from operacion.suspensiones where usuario=p.usuario)
   order by usuario,case when usuario is null then sesion end,accion desc,visto desc
 ), activas as materialized (select * from visitas where not inactivo),
 pagos as materialized (
   select taller_id,creado from capora_privada.contratos
    where creado>=reciente and contrato is not null and estado='pendiente'
 ), sucesos as (
   select desde fecha,'vista_'||seccion tipo,taller from visitas
   union all select fecha,tipo,taller from operacion.eventos where fecha>=reciente
     and tipo in ('producto','presupuesto','pedido','publicacion','archivo','conexion','cotizacion','calculadora')
   union all select q.fecha,'pago',c.taller_id from capora_privada.cuotas q
     join capora_privada.contratos c using(referencia) where q.fecha>=reciente and not q.reintegro
   union all select email_confirmed_at,'alta',null::uuid from auth.users where email_confirmed_at>=reciente
   union all select creado,'checkout',taller_id from pagos
 ), ultimos as (
   select s.fecha,s.tipo,t.nombre from sucesos s left join public.talleres t on s.taller=t.id
   where s.fecha>=reciente order by s.fecha desc,s.tipo limit 40
 )
 select jsonb_build_object(
 'fecha',now(),
 'conectados',(select count(*) from visitas),
 'inactivos',(select count(*) from visitas where inactivo),
 'visitantes',(select count(*) from activas where usuario is null),
 'talleres',(select count(distinct taller) from activas),
 'checkout',(select count(distinct taller_id) from pagos),
 'altas',(select count(*) from sucesos where tipo='alta'),
 'pagos',(select count(*) from sucesos where tipo='pago'),
 'ultimaAlta',(select max(fecha) from sucesos where tipo='alta'),
 'ultimoPago',(select max(fecha) from sucesos where tipo='pago'),
 'secciones',(select coalesce(jsonb_object_agg(seccion,n),'{}') from (select seccion,count(*) n from activas group by seccion) r),
 'mapa',(select coalesce(jsonb_agg(r),'[]') from (select pais,lat,lon,count(*) n from activas group by pais,lat,lon order by n desc,pais,lat,lon) r),
 'fuentes',(select coalesce(jsonb_agg(r),'[]') from (select origen,campana,anuncio,count(*) n from activas group by origen,campana,anuncio order by n desc,origen,campana,anuncio limit 12) r),
 'actividad',(select coalesce(jsonb_agg(r order by fecha desc,tipo),'[]') from ultimos r)
 ));
end $$;
create function public.en_vivo_admin(ids uuid[] default null) returns jsonb language sql stable security invoker set search_path='' as $$
 select operacion.en_vivo(ids)
$$;
revoke all on function operacion.en_vivo(uuid[]),public.en_vivo_admin(uuid[]) from public,anon,authenticated;
grant execute on function operacion.en_vivo(uuid[]),public.en_vivo_admin(uuid[]) to authenticated;
notify pgrst,'reload schema';
