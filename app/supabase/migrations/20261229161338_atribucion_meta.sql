-- Atribución opcional, separada de la autenticación y de la transacción de cobro.
create table capora_privada.altas_meta (
 usuario uuid primary key references auth.users(id) on delete cascade,
 fecha timestamptz not null default now()
);
create table capora_privada.intentos_meta (
 referencia uuid primary key references capora_privada.contratos on delete cascade,
 permiso uuid not null, datos jsonb not null check(octet_length(datos::text)<=4096),
 vence timestamptz not null default now()+interval '48 hours',
 reservado timestamptz
);
alter table capora_privada.altas_meta enable row level security;
alter table capora_privada.intentos_meta enable row level security;
revoke all on capora_privada.altas_meta,capora_privada.intentos_meta from public,anon,authenticated;

-- Solo el backend puede confirmar altas, asociar intentos y retirar conversiones.
create function capora_privada.atribuir_meta(accion text, d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=(d->>'usuario')::uuid;
 r uuid:=(d->>'referencia')::uuid;
 permiso_id uuid:=(d->>'permiso')::uuid;
 resultado jsonb;
begin
 if accion='alta' then
   insert into capora_privada.altas_meta(usuario)
   select id from auth.users where id=u and email_confirmed_at between now()-interval '2 minutes' and now()
     and created_at>=now()-interval '1 day'
   on conflict do nothing;
   if not found then return null; end if;
   return jsonb_build_object('prueba',exists(
     select from public.taller_miembros m join capora_privada.suscripciones s using(taller_id)
     join public.talleres t on t.id=m.taller_id
     where m.user_id=u and m.rol='duenio' and s.prueba between now()-interval '1 day' and now()
       and s.cortesia is null and s.hasta is null and t.plan<>'pro'));
 elsif accion='revocar' then
   delete from capora_privada.intentos_meta where permiso=permiso_id;
 elsif accion='inicio' then
   if not exists(select from capora_privada.contratos c join public.taller_miembros m using(taller_id)
     where c.referencia=r and c.estado='pendiente' and c.contrato is not null
       and m.user_id=u and m.rol='duenio') then return null; end if;
   if permiso_id is null then
     delete from capora_privada.intentos_meta where referencia=r;
     return null;
   end if;
   insert into capora_privada.intentos_meta(referencia,permiso,datos)
   values(r,permiso_id,d->'datos') on conflict(referencia) do nothing;
   if not found then
     update capora_privada.intentos_meta set permiso=permiso_id,datos=d->'datos',vence=now()+interval '48 hours'
       where referencia=r;
     return 'false'::jsonb;
   end if;
   return 'true'::jsonb;
 elsif accion='enviado' then
   delete from capora_privada.intentos_meta where referencia=r;
 elsif accion='pendientes' then
   delete from capora_privada.intentos_meta where vence<=now();
   delete from capora_privada.altas_meta where fecha<now()-interval '1 day';
   -- La primera cuota del taller, incluso si cambia de contrato. No reenviar reintegros.
   with lote as (
     select i.referencia,c.precio,q.fecha
     from capora_privada.intentos_meta i join capora_privada.contratos c using(referencia)
     join lateral (
       select a.referencia,a.fecha,a.reintegro from capora_privada.cuotas a
       join capora_privada.contratos b using(referencia)
       where b.taller_id=c.taller_id order by a.fecha,a.pago limit 1
     ) q on q.referencia=i.referencia and not q.reintegro
     where (r is null or i.referencia=r) and (i.reservado is null or i.reservado<now()-interval '5 minutes')
     order by q.fecha limit 20 for update of i skip locked
   ), tomados as (
     update capora_privada.intentos_meta i set reservado=now() from lote l
     where i.referencia=l.referencia returning i.referencia,i.datos,l.precio, floor(extract(epoch from l.fecha))::bigint as fecha
   ) select coalesce(jsonb_agg(t),'[]') into resultado from tomados t;
   return resultado;
 end if;
 return null;
end $$;
create function public.atribuir_meta(accion text,d jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select capora_privada.atribuir_meta(accion,d) $$;
revoke all on function capora_privada.atribuir_meta(text,jsonb), public.atribuir_meta(text,jsonb) from public,anon,authenticated;
grant execute on function capora_privada.atribuir_meta(text,jsonb), public.atribuir_meta(text,jsonb) to service_role;
