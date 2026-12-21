-- Solo el servidor puede tomar trabajo. No sostener bloqueos mientras responde Mercado Pago.
set local lock_timeout='4s';
alter table capora_privada.contratos add column ultima_revision timestamptz;
create index contratos_por_revisar on capora_privada.contratos(ultima_revision nulls first,creado)
 where contrato is not null and estado in ('pendiente','activo');

create function capora_privada.tomar_revisiones(p_taller uuid) returns jsonb
language sql security definer set search_path='' as $$
 with candidatos as (
   select c.referencia from capora_privada.contratos c
   join capora_privada.suscripciones s using(taller_id)
   where c.contrato is not null and c.estado in ('pendiente','activo')
     and (p_taller is null or c.taller_id=p_taller)
     and (c.ultima_revision is null or c.ultima_revision < now() -
       case when p_taller is null then interval '10 minutes' else interval '8 seconds' end)
     and (c.estado='pendiente' or s.hasta is null or s.hasta<=now()+interval '2 days'
       or (c.precio=11900 and (select count(*) from capora_privada.cuotas q where q.referencia=c.referencia)>=6))
   order by c.ultima_revision nulls first,c.creado
   limit 5 for update of c skip locked
 ), tomados as (
   update capora_privada.contratos c set ultima_revision=now()
   from candidatos b where c.referencia=b.referencia
   returning c.contrato,c.referencia,c.precio
 )
 select coalesce(jsonb_agg(jsonb_build_object(
   'contrato',t.contrato,'referencia',t.referencia,'precio',t.precio,
   'pagos',array(select pago from capora_privada.cuotas q where q.referencia=t.referencia)
 )), '[]'::jsonb) from tomados t
$$;
create function public.tomar_revisiones(p_taller uuid) returns jsonb
language sql security invoker set search_path='' as $$
 select capora_privada.tomar_revisiones(p_taller)
$$;
revoke all on function capora_privada.tomar_revisiones(uuid), public.tomar_revisiones(uuid)
 from public,anon,authenticated;
do $$ begin
 if exists(select from pg_roles where rolname='service_role') then
   grant usage on schema capora_privada to service_role;
   grant execute on function capora_privada.tomar_revisiones(uuid), public.tomar_revisiones(uuid) to service_role;
 end if;
end $$;
notify pgrst,'reload schema';
