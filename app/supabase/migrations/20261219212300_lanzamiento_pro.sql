-- Sprint 8. Una prueba por taller, sin tocar cortesías ni períodos ya iniciados.
set local lock_timeout='4s';
alter table capora_privada.suscripciones alter column prueba set default now();
update capora_privada.suscripciones set prueba=now() where prueba is null;
alter table capora_privada.suscripciones alter column prueba set not null;

-- Las condiciones se fijan al reservar. Se respetan los contratos previos.
alter table capora_privada.contratos add column garantia_dias smallint not null default 30
 check(garantia_dias in (7,30));
alter table capora_privada.contratos alter column garantia_dias set default 7;

create function capora_privada.primera_compra(t uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('diasGarantia',coalesce(primera.garantia_dias,7),
   'primerPago',primera.fecha is not null,
   'garantia',coalesce(primera.fecha+make_interval(days=>primera.garantia_dias)>now() and not primera.reintegro,false))
 from (values (1)) base(n)
 left join lateral (
   select q.fecha,c.garantia_dias,q.reintegro from capora_privada.cuotas q
   join capora_privada.contratos c using(referencia)
   where c.taller_id=t order by q.fecha,c.creado,q.pago limit 1
 ) primera on true
$$;
revoke all on function capora_privada.primera_compra(uuid) from public,anon,authenticated;

create or replace function capora_privada.mi_plan(p_taller uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(p_taller) then raise insufficient_privilege; end if;
 return capora_privada.datos_plan(p_taller)||capora_privada.primera_compra(p_taller);
end $$;

create or replace function capora_privada.beneficio(t uuid,accion text,codigo uuid)
 returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.es_miembro(t) then raise insufficient_privilege; end if;
 if accion='garantia' and not (capora_privada.primera_compra(t)->>'garantia')::boolean then
   raise exception 'Garantía fuera de plazo';
 end if;
 perform capora_privada.aplicar_beneficio(t,accion,codigo);
end $$;

-- La página pública solo conoce el precio para un nuevo taller. La reserva
-- sigue validando el cupo bajo bloqueo en facturacion(), aun con dos compras simultáneas.
create schema oferta;
revoke all on schema oferta from public;
grant usage on schema oferta to anon,authenticated;
create function oferta.precio_nuevo() returns int language sql stable security definer set search_path='' as $$
 select capora_privada.precio(null::uuid)
$$;
create function public.precio_nuevo() returns int language sql stable security invoker set search_path='' as $$
 select oferta.precio_nuevo()
$$;
revoke all on function oferta.precio_nuevo(),public.precio_nuevo() from public;
grant execute on function oferta.precio_nuevo(),public.precio_nuevo() to anon,authenticated;
notify pgrst,'reload schema';
