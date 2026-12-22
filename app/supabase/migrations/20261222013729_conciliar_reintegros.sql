-- La baja de una suscripción no impide que se devuelva una cuota ya cobrada.
-- Cola independiente de los contratos por acreditar. No modifica el plan.
set local lock_timeout='4s';
alter table capora_privada.cuotas add column revision_reintegro timestamptz;
create index cuotas_por_conciliar on capora_privada.cuotas
  (revision_reintegro nulls first, fecha desc, pago) where not reintegro;

create function capora_privada.consultar_cuotas(p_pago text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ids text[];
begin
  if p_pago is null then
    -- El cron rota las cuotas en lotes. Los avisos no esperan esta ventana.
    with lote as (
      select q.pago from capora_privada.cuotas q
      where not q.reintegro
        and (q.revision_reintegro is null or q.revision_reintegro < now()-interval '10 minutes')
      order by q.revision_reintegro nulls first, q.fecha desc, q.pago
      limit 5 for update skip locked
    ), tomadas as (
      update capora_privada.cuotas q set revision_reintegro=now()
      from lote where q.pago=lote.pago returning q.pago
    )
    select array_agg(pago) into ids from tomadas;
  else
    ids:=array[p_pago];
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'pago',q.pago,'reintegro',q.reintegro,'referencia',c.referencia,
    'contrato',c.contrato,'precio',c.precio))
    from capora_privada.cuotas q join capora_privada.contratos c using(referencia)
    where q.pago=any(ids) and c.contrato is not null),'[]'::jsonb);
end $$;

create function public.consultar_cuotas(p_pago text) returns jsonb
language sql security invoker set search_path='' as $$
  select capora_privada.consultar_cuotas(p_pago)
$$;
revoke all on function capora_privada.consultar_cuotas(text), public.consultar_cuotas(text)
  from public,anon,authenticated;
grant execute on function capora_privada.consultar_cuotas(text), public.consultar_cuotas(text)
  to service_role;
notify pgrst,'reload schema';
