-- Los contratos existentes mantienen su monto para cobros y reintegros.
set local lock_timeout='4s';
alter table capora_privada.contratos
  drop constraint contratos_precio_check,
  add constraint contratos_precio_check check (precio in (11900,15900,22000));

-- Sólo se cotizan los dos precios vigentes al reservar una nueva suscripción.
create or replace function capora_privada.precio(t uuid) returns int
language sql security invoker set search_path='' as $$
  select case when capora_privada.disponibles()>0 and not exists (
    select from capora_privada.cuotas q
    join capora_privada.contratos c using (referencia)
    where c.taller_id=t
  ) then 11900 else 22000 end
$$;
