-- Sprint 6A. Sólo se expone la proyección comercial. Ningún acceso directo a tablas.
set local lock_timeout='4s';
create schema vidriera;
revoke all on schema vidriera from public,anon,authenticated;
grant usage on schema vidriera to anon,authenticated;

create table vidriera.tiendas(
 taller uuid primary key references public.talleres on delete cascade,
 slug text not null unique check(slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
 activa boolean not null, perfil jsonb not null check(length(perfil::text)<5000)
);
create table vidriera.fichas(
 producto uuid primary key references public.productos on delete cascade,
 taller uuid not null references vidriera.tiendas on delete cascade,
 publicada boolean not null, creada timestamptz not null default now(),
 costo bigint not null check(costo>=0), datos jsonb not null check(length(datos::text)<8000)
);
create index por_tienda on vidriera.fichas(taller,creada,producto);
create table vidriera.fotos(
 id uuid primary key default gen_random_uuid(), taller uuid not null references public.talleres on delete cascade,
 privada boolean not null, creada timestamptz not null default now(),
 imagen bytea not null check(octet_length(imagen) between 20 and 240000 and
 substring(imagen from 1 for 4)='RIFF'::bytea and substring(imagen from 9 for 4)='WEBP'::bytea)
);
create index fotos_taller on vidriera.fotos(taller,creada);
create table vidriera.consultas(
 id uuid primary key default gen_random_uuid(), taller uuid not null references vidriera.tiendas on delete cascade,
 creada timestamptz not null default now(), nombre text not null check(length(trim(nombre)) between 2 and 100),
 telefono text not null check(telefono ~ '^[0-9]{8,15}$'), mensaje text not null check(length(mensaje)<=1200),
 items jsonb not null, referencia uuid references vidriera.fotos,
 cerrada boolean not null default false, pedido uuid unique references public.pedidos on delete set null
);
create index bandeja on vidriera.consultas(taller,creada desc);
create index adjuntos_tienda on vidriera.consultas(referencia) where referencia is not null;
create table vidriera.metricas(
 taller uuid references vidriera.tiendas on delete cascade, clave text, cantidad bigint not null default 1,
 primary key(taller,clave)
);
alter table vidriera.tiendas enable row level security;
alter table vidriera.fichas enable row level security;
alter table vidriera.fotos enable row level security;
alter table vidriera.consultas enable row level security;
alter table vidriera.metricas enable row level security;
revoke all on all tables in schema vidriera from public,anon,authenticated;

-- Al bajar de plan se conservan los borradores y las fotos originales.
create function vidriera.visibles(t uuid,pro boolean) returns setof jsonb
language sql stable set search_path='' as $$
 select (f.datos - array['promo','vence','desde','descuento','fotos','id','publicada','costo']) ||
 jsonb_build_object('id',f.producto,'fotos',coalesce((select jsonb_agg(v order by n)
 from jsonb_array_elements(f.datos->'fotos') with ordinality as a(v,n)
 where n<=case when pro then 8 else 2 end),'[]'),
 'promo',case when pro and coalesce(nullif(f.datos->>'vence','')::date,'infinity') >=
 (now() at time zone 'America/Argentina/Buenos_Aires')::date then f.datos->'promo' end,
 'desde',case when pro then f.datos->'desde' end,'descuento',case when pro then f.datos->'descuento' end)
 from vidriera.fichas f join public.productos p on p.id=f.producto and p.taller_id=f.taller and p.activo
 where f.taller=t and f.publicada order by f.creada,f.producto limit case when not pro then 5 end
$$;

create function vidriera.ver(ruta text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s vidriera.tiendas; pro boolean;
begin
 select * into s from vidriera.tiendas where slug=ruta and activa;
 if not found then return null; end if;
 pro:=capora_privada.pro(s.taller);
 return (s.perfil-array['color','portada','sinMarca']) || jsonb_build_object('slug',s.slug,'pro',pro,
 'color',case when pro then s.perfil->'color' end,'portada',case when pro then s.perfil->'portada' end,
 'sinMarca',pro and (s.perfil->>'sinMarca')::boolean,
 'productos',coalesce((select jsonb_agg(v) from vidriera.visibles(s.taller,pro) v),'[]'));
end $$;

create function vidriera.foto(clave uuid) returns text language plpgsql stable security definer set search_path='' as $$
declare t uuid; privada boolean; s vidriera.tiendas; pro boolean;
begin
 select f.taller,f.privada into t,privada from vidriera.fotos f where f.id=clave;
 if not found then return null; end if;
 if auth.uid() is null or public.es_miembro(t) is not true then
   if privada then return null; end if;
   select * into s from vidriera.tiendas where taller=t and activa;
   if not found then return null; end if;
   pro:=capora_privada.pro(t);
   if not (coalesce(s.perfil->>'logo','')=clave::text or (pro and coalesce(s.perfil->>'portada','')=clave::text)
     or exists(select from vidriera.visibles(t,pro) v where (v->'fotos') ? clave::text)) then return null; end if;
 end if;
 return (select encode(imagen,'base64') from vidriera.fotos where id=clave);
end $$;

-- Conversión transaccional. Las recetas y las reservas usan los triggers habituales.
create function vidriera.convertir(t uuid,d jsonb) returns uuid language plpgsql set search_path='' as $$
declare c vidriera.consultas; item jsonb; b uuid; p uuid; precio bigint; total bigint:=0; i int:=0; costo jsonb;
begin
 select * into c from vidriera.consultas where taller=t and id=(d->>'id')::uuid for update;
 if not found then raise insufficient_privilege; end if;
 if c.pedido is not null then return c.pedido; end if;
 if c.cerrada or not capora_privada.pro(t) then raise insufficient_privilege; end if;
 b:=public.crear_presupuesto(t,jsonb_build_object('cliente',c.nombre,'contacto',c.telefono,'descuento_pct',0,
 'sena_pct',0,'notas',left('Tienda · '||c.mensaje,1000)));
 for item in select * from jsonb_array_elements(c.items) loop
   precio:=coalesce((item->>'precio')::bigint,(d->'precios'->>i)::bigint);
   costo:=d->'costos'->(item->>'id');
   if item->>'id' is null then costo:=jsonb_build_object('impresion',d->>'costo','insumos',0,'reserva',0); end if;
   if precio is null or precio not between 1 and 100000000000 or costo->>'impresion' is null then
     raise exception 'Revisá precios y recetas' using errcode='P6003'; end if;
   insert into public.presupuesto_items(presupuesto_id,producto_id,descripcion,cantidad,precio_unitario_centavos,
    costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos,reserva_centavos,orden)
   values (b,(item->>'id')::uuid,left(item->>'nombre',200),(item->>'cantidad')::int,precio,
    (costo->>'impresion')::bigint+(costo->>'insumos')::bigint,(costo->>'impresion')::bigint,
    (costo->>'insumos')::bigint,(costo->>'reserva')::bigint,i);
   total:=total+precio*(item->>'cantidad')::int;
   i:=i+1;
 end loop;
 update public.presupuestos set estado='enviado' where id=b;
 p:=public.operar_pedido(t,jsonb_build_object('accion','aceptar','presupuesto',b,'total',total,'entrega',d->>'entrega'));
 update vidriera.consultas set pedido=p,cerrada=true where id=c.id;
 return p;
end $$;
create function vidriera.gestion(t uuid,d jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text:=d->>'accion'; pro boolean; clave uuid; x jsonb:=d->'datos'; ids text[]; enviar boolean;
begin
 if auth.uid() is null or public.es_miembro(t) is not true then raise insufficient_privilege; end if;
 pro:=capora_privada.pro(t);
 if a='leer' then
  return jsonb_build_object(
   'perfil',(select perfil||jsonb_build_object('slug',slug,'activa',activa) from vidriera.tiendas where taller=t),
   'fichas',coalesce((select jsonb_agg(datos||jsonb_build_object('id',producto,'publicada',publicada,'costo',costo))
    from vidriera.fichas where taller=t),'[]'),
   'visibles',coalesce((select jsonb_agg(v->'id') from vidriera.visibles(t,pro) v),'[]'),
   'consultas',coalesce((select jsonb_agg(to_jsonb(c)-'taller' order by c.cerrada,c.creada desc,c.id) from
     (select * from vidriera.consultas where taller=t order by cerrada,creada desc,id limit 30 offset greatest(0,(d->>'pagina')::int)*30) c),'[]'),
   'pendientes',(select count(*) from vidriera.consultas where taller=t and not cerrada),
   'total',(select count(*) from vidriera.consultas where taller=t),
   'pedidos',(select count(pedido) from vidriera.consultas where taller=t),
   'metricas',coalesce((select jsonb_object_agg(clave_m,cant) from
   (select m.clave clave_m,m.cantidad cant from vidriera.metricas m where taller=t and (pro or m.clave in ('visita','whatsapp'))) q),'{}'));
 end if;
 if a='convertir' then return to_jsonb(vidriera.convertir(t,d)); end if;
 if a='cerrar' then
   update vidriera.consultas set cerrada=(d->>'cerrada')::boolean where taller=t and id=(d->>'id')::uuid and pedido is null;
   if not found then raise insufficient_privilege; end if;
   return 'true';
 end if;
 if not exists(select from public.taller_miembros where taller_id=t and user_id=auth.uid() and rol='duenio')
 then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(t::text,61));
 if a='foto' then
   if (select count(*) from vidriera.fotos where taller=t and not privada and creada>now()-interval '1 hour')>=120
     then raise exception 'Demasiadas fotos'; end if;
   delete from vidriera.fotos f where f.taller=t and not privada and creada<now()-interval '1 day'
   and not exists(select from vidriera.tiendas s where s.taller=t and f.id::text in (s.perfil->>'portada',s.perfil->>'logo'))
   and not exists(select from vidriera.fichas h where h.taller=t and (h.datos->'fotos') ? f.id::text);
   insert into vidriera.fotos(taller,privada,imagen) values(t,false,decode(d->>'imagen','base64')) returning id into clave;
   return to_jsonb(clave);
 end if;
 if a='perfil' then
   if jsonb_typeof(x) is distinct from 'object' then raise exception 'Perfil inválido'; end if;
   ids:=array[x->>'logo',x->>'portada'];
   if not pro then
     -- Guardar cambios de contacto en Maker sin borrar el diseño de Pro.
     x:=x||coalesce((select jsonb_build_object('sinMarca',perfil->'sinMarca','portada',perfil->'portada','color',perfil->'color')
       from vidriera.tiendas where taller=t),jsonb_build_object('sinMarca',false,'portada',null,'color',null));
   end if;
   if coalesce(x->>'telefono','') !~ '^[0-9]{8,15}$' or coalesce(length(trim(x->>'nombre')),0) not between 2 and 80
    then raise exception 'Perfil inválido'; end if;
   insert into vidriera.tiendas values(t,d->>'slug',(d->>'activa')::boolean,x)
   on conflict(taller) do update set slug=excluded.slug,activa=excluded.activa,perfil=excluded.perfil;
 elsif a='ficha' then
   if jsonb_typeof(x->'fotos') is distinct from 'array' or jsonb_typeof(x->'colores') is distinct from 'array'
     or jsonb_typeof(x->'tamanos') is distinct from 'array' then raise exception 'Opciones inválidas'; end if;
   clave:=(d->>'id')::uuid;
   if not exists(select from public.productos where id=clave and taller_id=t and activo) then raise insufficient_privilege; end if;
   ids:=array(select jsonb_array_elements_text(x->'fotos'));
   enviar:=(d->>'publicada')::boolean;
   if (cardinality(ids)>(case when pro then 8 else 2 end) and not exists(
     select from vidriera.fichas where taller=t and producto=clave and datos->'fotos'=x->'fotos')) or (not pro and enviar and
     (select count(*) from vidriera.visibles(t,false) v where v->>'id'<>clave::text)>=5)
   then raise exception 'Límite de publicaciones o fotos de Maker' using errcode='P6001'; end if;
   if not pro then x:=x-array['promo','descuento','desde','vence']; end if;
   if (x->>'descuento' is null)<>(x->>'desde' is null) or
    (x->>'precio' is null and (x->>'promo' is not null or x->>'descuento' is not null)) then
    raise exception 'Promoción inválida'; end if;
   if coalesce(length(trim(x->>'nombre')),0) not between 1 and 90 or
    (x->>'precio')::bigint not between 1 and 100000000000 or (x->>'promo')::bigint not between 1 and (x->>'precio')::bigint-1
    or (x->>'descuento')::int not between 1 and 90 or (x->>'desde')::int not between 2 and 999 or
    coalesce(x->>'estado','') not in ('inmediata','pedido','consultar','agotado')
    then raise exception 'Ficha inválida'; end if;
   perform nullif(x->>'vence','')::date;
   insert into vidriera.fichas(producto,taller,publicada,costo,datos) values(clave,t,enviar,(d->>'costo')::bigint,x)
   on conflict(producto) do update set publicada=excluded.publicada,costo=excluded.costo,datos=excluded.datos;
 else raise insufficient_privilege; end if;
 if exists(select from unnest(ids) i where i is not null and not exists(
  select from vidriera.fotos f where f.id=i::uuid and f.taller=t and not f.privada)) then raise insufficient_privilege; end if;
 return 'true';
end $$;
-- Nunca aceptar el importe del visitante. Congelar el precio vigente o exigir una cotización.
create function vidriera.recibir(ruta text,d jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare t uuid; a text:=d->>'accion'; r uuid; tienda jsonb; f jsonb; item jsonb; lista jsonb:='[]';
 n int; precio bigint; etiqueta text; tel text:=d->>'telefono'; k text; opcion text;
begin
 select taller into t from vidriera.tiendas where slug=ruta and activa;
 if not found then return false; end if;
 if a in ('visita','whatsapp','vista') then
   k:=a;
   if a='vista' then
    if not exists(select from vidriera.visibles(t,capora_privada.pro(t)) v where v->>'id'=d->>'id') then return false; end if;
    k:=d->>'id';
   end if;
   insert into vidriera.metricas(taller,clave) values(t,k) on conflict(taller,clave)
     do update set cantidad=vidriera.metricas.cantidad+1;
   return true;
 end if;
 if a is distinct from 'consulta' or coalesce(d->>'sitio','')<>'' or coalesce(length(d::text),0)>350000 or jsonb_typeof(d->'items') is distinct from 'array'
 then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(t::text,62));
 if (select count(*) from vidriera.consultas where taller=t and creada>now()-interval '10 minutes')>=50
 or (select count(*) from vidriera.consultas where taller=t and telefono=tel and creada>now()-interval '10 minutes')>=4
 then raise exception 'Demasiados envíos' using errcode='P6002'; end if;
 tienda:=vidriera.ver(ruta);
 if tienda is null or jsonb_array_length(d->'items')>(case when (tienda->>'pro')::boolean then 20 else 1 end)
 then return false; end if;
 if jsonb_array_length(d->'items')=0 then
   n:=(d->>'cantidad')::int;
   if coalesce(n,0) not between 1 and 999 or coalesce(length(trim(d->>'mensaje')),0)<5 then return false; end if;
   lista:=jsonb_build_array(jsonb_build_object('nombre','A medida · '||left(d->>'mensaje',160),'cantidad',n,'precio',null));
 end if;
 for item in select * from jsonb_array_elements(d->'items') loop
   select v into f from jsonb_array_elements(tienda->'productos') v where v->>'id'=item->>'id';
   n:=(item->>'cantidad')::int;
   if f is null or f->>'estado'='agotado' or coalesce(n,0) not between 1 and 999 then return false; end if;
   etiqueta:=f->>'nombre';
   foreach opcion in array array['colores','tamanos'] loop
    if jsonb_array_length(f->opcion)>0 then
     if not coalesce((f->opcion) ? (item->>opcion),false) then return false; end if;
     etiqueta:=etiqueta||' · '||(item->>opcion);
    end if;
   end loop;
   if coalesce(item->>'detalle','')<>'' then
     if coalesce(f->>'personalizacion','')='' or length(item->>'detalle')>80 then return false; end if;
     etiqueta:=etiqueta||' · '||(item->>'detalle');
   end if;
   precio:=coalesce(f->>'promo',f->>'precio')::bigint;
   if precio is not null and n>=(f->>'desde')::int then precio:=greatest(1,round(precio*(100-(f->>'descuento')::int)/100.0)); end if;
   if precio is distinct from (item->>'precio')::bigint then return false; end if;
   lista:=lista||jsonb_build_object('id',f->>'id','nombre',etiqueta,'cantidad',n,'precio',precio);
 end loop;
 if d->>'imagen' is not null then
   -- Las referencias anónimas no pueden agotar el espacio para fotos del dueño.
   if (select count(*) from vidriera.fotos where taller=t and privada and creada>now()-interval '24 hours')>=50
     then raise exception 'Límite de adjuntos' using errcode='P6004'; end if;
   insert into vidriera.fotos(taller,privada,imagen) values(t,true,decode(d->>'imagen','base64')) returning id into r;
 end if;
 insert into vidriera.consultas(taller,nombre,telefono,mensaje,items,referencia)
 values(t,d->>'nombre',tel,d->>'mensaje',lista,r);
 return true;
end $$;

revoke all on all functions in schema vidriera from public,anon,authenticated;
create function public.tienda_ver(ruta text) returns jsonb
language sql security invoker set search_path='' as $$ select vidriera.ver(ruta) $$;
revoke all on function public.tienda_ver(text) from public,anon,authenticated;
grant execute on function public.tienda_ver(text),vidriera.ver(text) to anon,authenticated;
create function public.tienda_foto(clave uuid) returns text
language sql security invoker set search_path='' as $$ select vidriera.foto(clave) $$;
revoke all on function public.tienda_foto(uuid) from public,anon,authenticated;
grant execute on function public.tienda_foto(uuid),vidriera.foto(uuid) to anon,authenticated;
create function public.tienda_recibir(ruta text,d jsonb) returns boolean
language sql security invoker set search_path='' as $$ select vidriera.recibir(ruta,d) $$;
revoke all on function public.tienda_recibir(text,jsonb) from public,anon,authenticated;
grant execute on function public.tienda_recibir(text,jsonb),vidriera.recibir(text,jsonb) to anon,authenticated;
create function public.tienda_gestion(t uuid,d jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select vidriera.gestion(t,d) $$;
revoke all on function public.tienda_gestion(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.tienda_gestion(uuid,jsonb),vidriera.gestion(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
