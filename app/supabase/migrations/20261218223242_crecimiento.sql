-- Sprint 7B. Las sesiones se agrupan en la base, nunca se exportan al panel.
set local lock_timeout='4s';
alter table operacion.eventos add column anuncio text;

create or replace function operacion.medir(d jsonb) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=(d->>'sesion')::uuid; k text:=d->>'tipo'; t uuid;
begin
 if length(d::text)>520 or k is null then return; end if;
 if k in ('visita','cotizacion','continuar') and s is not null then
   if exists(select from operacion.eventos where sesion=s and tipo=k and dia=operacion.hoy())
      or not operacion.admitir() then return; end if;
   insert into operacion.eventos(tipo,sesion,origen,medio,campana,anuncio) values
    (k,s,operacion.etiqueta(d->>'origen'),operacion.etiqueta(d->>'medio'),operacion.etiqueta(d->>'campana'),operacion.etiqueta(d->>'anuncio'))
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


-- El importe diario es el total de la variante. Historial inmutable para correcciones.
create table operacion.inversiones (
 id bigint generated always as identity primary key,
 solicitud uuid not null unique, operador uuid not null,
 fecha timestamptz not null default now(), dia date not null,
 origen text not null, medio text not null, campana text not null, anuncio text not null,
 pesos int not null check(pesos between 0 and 1000000000)
);
alter table operacion.inversiones enable row level security;
revoke all on operacion.inversiones from public,anon,authenticated;
create index inversion_dia on operacion.inversiones(dia,origen,medio,campana,anuncio,id desc);

create function operacion.crecimiento(d jsonb) returns jsonb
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
 'historial',coalesce(hoy-(select min(dia) from operacion.eventos),0),
 'gastos',(select coalesce(jsonb_agg(g order by dia desc),'[]') from (
    select distinct on(dia,origen,medio,campana,anuncio) dia,origen,medio,campana,anuncio,pesos
      from operacion.inversiones where dia>=inicio
      order by dia,origen,medio,campana,anuncio,id desc) g),
 'talleres',(with
 titulares as (
   select distinct on(m.taller_id) m.taller_id t,u.id usuario,u.email_confirmed_at alta
   from public.taller_miembros m join auth.users u on u.id=m.user_id
   where m.rol='duenio' and u.email_confirmed_at is not null
   order by m.taller_id,m.created_at,u.id
 ),
 usos as (
   select e.taller t,e.tipo,min(e.fecha) primera,array_agg(distinct hoy-e.dia) filter(where e.dia>=hoy-179) dias
   from operacion.eventos e where e.taller is not null and e.tipo<>'pago' group by e.taller,e.tipo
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
    from operacion.eventos e where e.tipo='visita' and e.dia>=inicio-n-1
    order by e.sesion,e.fecha
   ), recorridos as (
    select v.dia<inicio anterior,coalesce(v.origen,'directo') origen,coalesce(v.medio,'') medio,
      coalesce(v.campana,'') campana,coalesce(v.anuncio,'') anuncio,
      v.fecha visita,c.fecha cotizacion,u.email_confirmed_at alta,h.producto,b.presupuesto,o.pedido,
      h.publicacion,h.conexion,h.activacion,p.pago,p.ingreso,p.pago_posterior
    from visitas v
    left join lateral (select min(e.fecha) fecha from operacion.eventos e
      where e.sesion=v.sesion and e.tipo='cotizacion' and e.fecha between v.fecha and v.fecha+interval '24 hours') c on true
    left join operacion.atribucion a on a.sesion=v.sesion
    left join auth.users u on u.id=a.usuario and u.email_confirmed_at between v.fecha and v.fecha+interval '24 hours'
    left join lateral (select taller_id t from public.taller_miembros
      where user_id=u.id and rol='duenio' order by created_at,taller_id limit 1) m on true
    left join lateral (
      select min(fecha) filter(where tipo='producto') producto,min(fecha) filter(where tipo='publicacion') publicacion,
       min(fecha) filter(where tipo='conexion') conexion,
       min(fecha) filter(where tipo in ('producto','presupuesto','pedido','publicacion','conexion')) activacion
      from operacion.eventos where taller=m.t and fecha>=u.email_confirmed_at
    ) h on true
    left join lateral (
      select min(fecha) presupuesto from operacion.eventos
      where taller=m.t and tipo='presupuesto' and fecha>=h.producto
    ) b on true
    left join lateral (
      select min(fecha) pedido from operacion.eventos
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
create function public.crecimiento_admin(d jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select operacion.crecimiento(d)
$$;
revoke all on function public.crecimiento_admin(jsonb),operacion.crecimiento(jsonb) from public,anon,authenticated;
grant execute on function public.crecimiento_admin(jsonb),operacion.crecimiento(jsonb) to authenticated;
notify pgrst,'reload schema';
