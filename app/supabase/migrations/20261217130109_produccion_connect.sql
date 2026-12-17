-- Cada equipo emite lecturas, nunca órdenes. Solo el taller asigna pedidos y confirma consumos.
set local lock_timeout='4s';
create table public.equipos_connect (
  impresora_id uuid primary key references public.impresoras(id),
  taller_id uuid not null references public.talleres(id),
  vinculado boolean not null default false,
  trabajo uuid, estado text, recibido timestamptz,
  porcentaje int check(porcentaje between 0 and 100), minutos int check(minutos between 0 and 1000000),
  capa int, capas int, alerta text check(length(alerta)<=300)
);
create index equipos_taller on public.equipos_connect(taller_id);
create table capora_privada.claves_connect (
  impresora_id uuid primary key references public.equipos_connect(impresora_id),
  codigo bytea unique, vence timestamptz, token bytea unique
);
alter table capora_privada.claves_connect enable row level security;
revoke all on capora_privada.claves_connect from public,anon,authenticated;

create table public.impresiones (
  id uuid primary key, taller_id uuid not null references public.talleres(id),
  impresora_id uuid not null references public.impresoras(id),
  inicio timestamptz not null, recibido timestamptz not null, fin timestamptz,
  estado text not null, porcentaje int, minutos int, capa int, capas int, alerta text,
  segundos numeric not null default 0 check(segundos between 0 and 31536000),
  watts numeric not null, kwh bigint not null, desgaste bigint not null,
  pedido_id uuid references public.pedidos(id), nombre text not null default '' check(length(nombre)<=120),
  destino text not null default 'libre' check(destino in ('libre','pedido','stock','prueba','personal','regalo','mantenimiento')),
  unidades integer not null default 1 check(unidades between 1 and 1000000),
  estimados int check(estimados between 1 and 525600),
  insumo_id uuid references public.insumos(id), gramos numeric(12,3) check(gramos>0),
  material bigint, confirmado boolean not null default false, motivo text check(length(motivo)<=300),
  excluida boolean not null default false,
  constraint exclusion_independiente check(not excluida or (pedido_id is null and fin is not null)),
  check((destino='pedido')=(pedido_id is not null))
);
create index impresiones_taller on public.impresiones(taller_id,inicio desc);
create index impresiones_pedido on public.impresiones(pedido_id);
create unique index impresion_activa on public.impresiones(impresora_id) where fin is null;
create index impresion_insumo on public.impresiones(insumo_id);
create table public.eventos_impresion (
 id bigint generated always as identity primary key, taller_id uuid not null references public.talleres(id),
 impresion_id uuid not null references public.impresiones(id), momento timestamptz not null,
 estado text not null, porcentaje int, alerta text, unique(impresion_id,momento)
);
create index eventos_taller on public.eventos_impresion(taller_id,momento desc);
create table public.tandas (
 id uuid primary key default gen_random_uuid(), taller_id uuid not null references public.talleres(id),
 impresora_id uuid not null references public.impresoras(id), pedido_id uuid references public.pedidos(id),
 impresion_id uuid unique references public.impresiones(id),
 nombre text not null check(length(trim(nombre)) between 1 and 120),
 unidades int not null check(unidades between 1 and 1000000),
 prioridad int not null check(prioridad between 1 and 3),
 estimados int not null check(estimados between 1 and 525600),
 fecha date, creada timestamptz not null default clock_timestamp()
);
create index tandas_taller on public.tandas(taller_id,creada);
create index tandas_pedido on public.tandas(pedido_id);
create index tandas_maquina on public.tandas(impresora_id);
do $$ declare tabla text; begin
 foreach tabla in array array['equipos_connect','impresiones','eventos_impresion','tandas'] loop
   execute format('alter table public.%I enable row level security',tabla);
   execute format('revoke all on public.%I from public,anon,authenticated',tabla);
   execute format('grant select on public.%I to authenticated',tabla);
   execute format('create policy taller_lectura on public.%I for select to authenticated using (public.es_miembro(taller_id))',tabla);
 end loop;
end $$;

-- Entrada sin sesión de usuario. El secreto solo permite enviar lecturas de una máquina.
create schema connect_privado;
revoke all on schema connect_privado from public,anon,authenticated;
create function connect_privado.telemetria(p_token text,p_codigo text,p_datos jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 m uuid; e public.equipos_connect; t uuid; fecha timestamptz;
 j uuid; s text; aviso text; activo boolean; seg numeric; datos_previos public.impresiones;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return false; end if;
 if p_codigo is not null then
   if p_codigo !~ '^[a-f0-9]{32}$' then return false; end if;
   update capora_privada.claves_connect set codigo=null,vence=null,token=sha256(convert_to(p_token,'UTF8'))
    where codigo=sha256(convert_to(p_codigo,'UTF8')) and vence>now() returning impresora_id into m;
   if not found then return false; end if;
   update public.equipos_connect set vinculado=true where impresora_id=m;
   return true;
 end if;
 select impresora_id into m from capora_privada.claves_connect
   where token=sha256(convert_to(p_token,'UTF8')) for share;
 if not found then return false; end if;
 select * into strict e from public.equipos_connect where impresora_id=m and vinculado for update;
 t:=e.taller_id;
 if not exists(select from public.impresoras where id=m and taller_id=t and activa) then return false; end if;
 fecha:=to_timestamp((p_datos->>'recibido')::bigint/1000.0);
 j:=(p_datos->>'trabajo')::uuid; s:=p_datos->>'estado'; aviso:=p_datos->>'alerta';
 activo:=s in ('Preparando','Laminando','En pausa','Imprimiendo');
 seg:=coalesce((p_datos->>'segundos')::numeric,0);
 if fecha is null or fecha>now()+interval '2 minutes' or s is null
    or (not activo and s not in ('Disponible','Finalizada','Falló la impresión','Interrumpida','Cancelada'))
    or (activo and j is null) or (not activo and s='Disponible' and j is not null)
    then raise exception 'Lectura incorrecta'; end if;
 if fecha<=e.recibido then return true; end if;
 -- Un monitor anterior puede seguir enviando FAILED sin código hasta la próxima placa.
 if j is null and e.estado='Cancelada' and s='Falló la impresión' and
    coalesce(aviso,'') in ('','La impresora informó una falla.') then
   s:='Cancelada'; aviso:=null;
 end if;
 if e.trabajo is distinct from j and e.trabajo is not null then
   update public.impresiones set estado='Interrumpida',fin=recibido
     where id=e.trabajo and taller_id=t and impresora_id=m and fin is null;
 end if;
 update public.equipos_connect set estado=s,trabajo=j,recibido=fecha,alerta=aviso,
  porcentaje=(p_datos->>'porcentaje')::int,minutos=case when activo then (p_datos->>'minutos')::int end,
  capa=(p_datos->>'capa')::int,capas=(p_datos->>'capas')::int
  where impresora_id=m returning * into e;
 if j is null then return true; end if;
 select * into datos_previos from public.impresiones where id=j and taller_id=t and impresora_id=m for update;
 if not found then
   if not activo then raise exception 'No hay placa activa'; end if;
   insert into public.impresiones(id,taller_id,impresora_id,inicio,recibido,estado,watts,kwh,desgaste,estimados)
     select j,t,m,fecha,fecha,s,i.consumo_watts,a.precio_kwh_centavos,i.amortizacion_hora_centavos,
       case when e.minutos between 1 and 525600 then e.minutos end
     from public.impresoras i join public.talleres a on a.id=i.taller_id where i.id=m and i.taller_id=t;
 elsif datos_previos.fin is not null then
   -- Un código tardío solo puede precisar el cierre. Conservar tiempos, material y vínculo.
   if s='Cancelada' and datos_previos.estado='Falló la impresión' and datos_previos.motivo is null
     and not exists(select from public.impresiones where impresora_id=m and inicio>datos_previos.inicio) then
     update public.impresiones set estado=s,alerta=aviso,minutos=null where id=j;
     insert into public.eventos_impresion(taller_id,impresion_id,momento,estado,porcentaje,alerta)
       values(t,j,fecha,s,datos_previos.porcentaje,aviso);
   elsif s<>'Cancelada' then raise exception 'Placa cerrada';
   end if;
   return true;
 end if;
 update public.impresiones set estado=s,recibido=fecha,fin=case when not activo then fecha end,
   porcentaje=e.porcentaje,minutos=e.minutos,capa=e.capa,capas=e.capas,alerta=aviso,segundos=seg
   where id=j and taller_id=t and impresora_id=m;
 if datos_previos.estado is distinct from s or datos_previos.alerta is distinct from aviso then
   insert into public.eventos_impresion(taller_id,impresion_id,momento,estado,porcentaje,alerta)
    values(t,j,fecha,s,e.porcentaje,aviso);
 end if;
 return true;
end $$;
create function public.telemetria(p_token text,p_codigo text,p_datos jsonb)
returns boolean language sql security invoker set search_path='' as $$
 select connect_privado.telemetria(p_token,p_codigo,p_datos);
$$;
grant usage on schema connect_privado to anon;
revoke execute on function public.telemetria(text,text,jsonb),connect_privado.telemetria(text,text,jsonb) from public,authenticated;
grant execute on function public.telemetria(text,text,jsonb),connect_privado.telemetria(text,text,jsonb) to anon;

create function capora_privada.producir(p_taller uuid,p jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare
 a text:=p->>'accion'; m uuid:=nullif(p->>'maquina','')::uuid;
 pedido uuid:=nullif(p->>'pedido','')::uuid; placa uuid:=nullif(p->>'placa','')::uuid;
 tanda uuid:=nullif(p->>'tanda','')::uuid;
 n text:=trim(coalesce(p->>'nombre','')); u int:=(p->>'unidades')::int;
 destino_op text:=p->>'destino'; g numeric:=nullif(p->>'gramos','')::numeric;
 ins uuid:=nullif(p->>'insumo','')::uuid; costo bigint;
 codigo_op text; actual public.impresiones; cola public.tandas;
 minutos_op int:=nullif(p->>'estimados','')::int; faltan int; rendimiento int;
begin
 if auth.uid() is null or public.es_miembro(p_taller) is not true then raise insufficient_privilege; end if;
 if a in ('codigo','revocar') then
   if not exists(select from public.taller_miembros where taller_id=p_taller and user_id=auth.uid() and rol='duenio')
     or not exists(select from public.impresoras where id=m and taller_id=p_taller and (activa or a='revocar'))
     then raise insufficient_privilege; end if;
   insert into public.equipos_connect(impresora_id,taller_id) values(m,p_taller) on conflict do nothing;
   if a='codigo' then
     codigo_op:=replace(gen_random_uuid()::text,'-','');
     insert into capora_privada.claves_connect(impresora_id,codigo,vence)
       values(m,sha256(convert_to(codigo_op,'UTF8')),now()+interval '10 minutes')
       on conflict(impresora_id) do update set codigo=excluded.codigo,vence=excluded.vence;
     return codigo_op;
   end if;
   delete from capora_privada.claves_connect where impresora_id=m;
   update public.equipos_connect set vinculado=false,recibido=null,trabajo=null,estado=null,alerta=null where impresora_id=m and taller_id=p_taller;
   update public.impresiones set estado='Interrumpida',fin=recibido where taller_id=p_taller and impresora_id=m and fin is null;
   return 'ok';
 end if;
 if a in ('editar','consumo','falla','destino','excluir','incluir','cancelada') then
   if a='cancelada' then
     -- Mismo orden de bloqueo que telemetría.
     perform 1 from public.equipos_connect where taller_id=p_taller and impresora_id=(
       select impresora_id from public.impresiones where id=placa and taller_id=p_taller) for update;
   end if;
   select * into actual from public.impresiones where id=placa and taller_id=p_taller for update;
   if not found then raise insufficient_privilege; end if;
   if a in ('excluir','incluir') then
     if actual.fin is null or actual.pedido_id is not null then raise exception 'Solo trabajos independientes cerrados'; end if;
     update public.impresiones set excluida=(a='excluir') where id=placa;
     return 'ok';
   elsif a='cancelada' then
     if actual.fin is null or actual.estado not in ('Falló la impresión','Interrumpida') or actual.motivo is not null
       then raise exception 'No se puede corregir esta placa'; end if;
     update public.impresiones set estado='Cancelada',minutos=null,alerta=null where id=placa;
     update public.equipos_connect set estado='Cancelada',alerta=null,minutos=null
       where impresora_id=actual.impresora_id and taller_id=p_taller and estado='Falló la impresión'
       and coalesce(alerta,'') in ('','La impresora informó una falla.','La impresora informó una falla. · Error 0300400C')
       and not exists(select from public.impresiones where impresora_id=actual.impresora_id and inicio>actual.inicio);
     insert into public.eventos_impresion(taller_id,impresion_id,momento,estado,porcentaje)
       values(p_taller,placa,clock_timestamp(),'Cancelada por el taller',actual.porcentaje);
     return 'ok';
   end if;
   if a='destino' and actual.confirmado and actual.pedido_id is null and destino_op<>'pedido' then
     update public.impresiones set destino=destino_op where id=placa;
     return 'ok';
   end if;
   if actual.confirmado then raise exception 'Ya confirmado'; end if;
   if a='consumo' then
     if actual.pedido_id is not null or actual.fin is null or actual.insumo_id is null or actual.gramos is null then raise exception 'Revisá el consumo'; end if;
     update public.existencias set fisico=fisico-actual.gramos where insumo_id=actual.insumo_id and taller_id=p_taller and fisico>=actual.gramos;
     if not found then raise exception 'Stock insuficiente' using errcode='P3002'; end if;
     insert into public.movimientos_stock(taller_id,insumo_id,tipo,cantidad,costo_centavos,motivo)
       values(p_taller,actual.insumo_id,'consumo',-actual.gramos,actual.material,'Impresión independiente · '||placa);
     update public.impresiones set confirmado=true where id=placa;
     return 'ok';
   elsif a='falla' then
     if actual.fin is null or actual.estado='Cancelada' or actual.motivo is not null or nullif(trim(p->>'motivo'),'') is null then raise exception 'Revisá el motivo'; end if;
     if actual.pedido_id is not null then
       perform capora_privada.operar_inventario(p_taller,jsonb_build_object('accion','falla','clave',placa,'pedido',actual.pedido_id,
         'minutos',round(actual.segundos/60),'impresora',actual.impresora_id,'motivo',p->>'motivo','reimprimir',true,
         'materiales',case when actual.insumo_id is null then '[]'::jsonb
           else jsonb_build_array(jsonb_build_object('insumo',actual.insumo_id,'cantidad',actual.gramos)) end));
     end if;
     update public.impresiones set motivo=p->>'motivo',estado='Falló la impresión',confirmado=pedido_id is not null where id=placa;
     insert into public.eventos_impresion(taller_id,impresion_id,momento,estado,porcentaje)
       values(p_taller,placa,clock_timestamp(),'Falla registrada',actual.porcentaje);
     return 'ok';
   end if;
   if tanda is not null then
     select * into cola from public.tandas where id=tanda and taller_id=p_taller and impresion_id is null and impresora_id=actual.impresora_id for update;
     if not found then raise exception 'Tanda no disponible'; end if;
     pedido:=cola.pedido_id; n:=cola.nombre; u:=cola.unidades; minutos_op:=cola.estimados;
     destino_op:=case when pedido is null then 'libre' else 'pedido' end;
   end if;
 end if;
 if pedido is not null and a in ('editar','planificar','reprogramar') then
   perform 1 from public.pedidos where id=pedido and taller_id=p_taller and estado in ('por_imprimir','imprimiendo') and consumo_at is null for update;
   if not found then raise insufficient_privilege; end if;
 end if;
 if a='editar' then
   if actual.excluida and pedido is not null then raise exception 'Placa excluida' using errcode='P5001'; end if;
   if (ins is null)<>(g is null) then raise exception 'Completá el material'; end if;
   if ins is not null then
     select round(g*(select b.precio_presentacion_centavos from public.insumo_precios b where b.insumo_id=i.id order by b.vigente_desde desc limit 1)/i.presentacion)
       into costo from public.insumos i where i.id=ins and i.taller_id=p_taller and i.unidad='g' and i.activo and i.tipo='filamento';
     if not found then raise insufficient_privilege; end if;
   end if;
   if actual.motivo is not null and pedido is not null then raise exception 'Falla ya registrada'; end if;
   if tanda is not null or pedido is distinct from actual.pedido_id then
     update public.tandas set impresion_id=null where impresion_id=placa and taller_id=p_taller;
   end if;
   if tanda is not null then update public.tandas set impresion_id=placa where id=tanda; end if;
   update public.impresiones set nombre=n,unidades=u,destino=destino_op,pedido_id=pedido,
     insumo_id=ins,gramos=g,material=costo,estimados=minutos_op where id=placa;
   if pedido is not null then update public.pedidos set estado='imprimiendo' where id=pedido and estado='por_imprimir'; end if;
 elsif a='reprogramar' then
   if not exists(select from public.impresoras where id=m and taller_id=p_taller and activa) then raise insufficient_privilege; end if;
   update public.tandas set nombre=n,unidades=u,estimados=minutos_op,impresora_id=m,pedido_id=pedido,
     prioridad=(p->>'prioridad')::int,fecha=nullif(p->>'fecha','')::date
     where id=tanda and taller_id=p_taller and impresion_id is null;
   if not found then raise insufficient_privilege; end if;
 elsif a='quitar' then
   delete from public.tandas where id=tanda and taller_id=p_taller and impresion_id is null;
   if not found then raise insufficient_privilege; end if;
 elsif a='planificar' then
   if not exists(select from public.impresoras where id=m and taller_id=p_taller and activa) then raise insufficient_privilege; end if;
   faltan:=u; rendimiento:=(p->>'rendimiento')::int;
   if u is null or u<1 or u>1000000 or rendimiento is null or rendimiento<1 or ceil(u::numeric/rendimiento)>200 then raise exception 'Revisá las tandas'; end if;
   while faltan>0 loop
     insert into public.tandas(taller_id,impresora_id,pedido_id,nombre,unidades,prioridad,estimados,fecha)
       values(p_taller,m,pedido,n,least(faltan,rendimiento),(p->>'prioridad')::int,minutos_op,nullif(p->>'fecha','')::date);
     faltan:=faltan-rendimiento;
   end loop;
 else raise exception 'Acción inválida';
 end if;
 return 'ok';
end $$;
create function public.producir(p_taller uuid,p jsonb) returns text language sql security invoker set search_path='' as $$
 select capora_privada.producir(p_taller,p);
$$;
revoke execute on function public.producir(uuid,jsonb),capora_privada.producir(uuid,jsonb) from public,anon;
grant execute on function public.producir(uuid,jsonb),capora_privada.producir(uuid,jsonb) to authenticated;
