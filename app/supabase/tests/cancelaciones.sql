-- Ejecutar en la base local de desarrollo con las migraciones aplicadas.
begin;
do $prueba$
declare
  usuario uuid := gen_random_uuid();
  otro uuid := gen_random_uuid();
  t uuid;
  m uuid;
  j uuid;
  codigo text;
  clave text := encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
  reloj bigint := floor(extract(epoch from now()) * 1000) - 60000;
  datos jsonb;
  cierre public.impresiones;
  tardia boolean;
begin
  insert into auth.users(id,email) values (usuario,usuario::text||'@example.com'), (otro,otro::text||'@example.com');
  select taller_id into strict t from public.taller_miembros where user_id=usuario;
  insert into public.impresoras(taller_id,nombre) values (t,'A1 simulada') returning id into m;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',usuario)::text,true);
  perform set_config('request.jwt.claim.sub',usuario::text,true);
  codigo:=public.producir(t,jsonb_build_object('accion','codigo','maquina',m));
  assert public.telemetria(clave,codigo,null);
  assert not public.telemetria(clave,codigo,null);

  foreach tardia in array array[false,true] loop
    j:=gen_random_uuid();
    reloj:=reloj+10000;
    datos:=jsonb_build_object('estado','Imprimiendo','trabajo',j,'recibido',reloj,'porcentaje',2,'segundos',0);
    assert public.telemetria(clave,null,datos);
    if tardia then
      assert public.telemetria(clave,null,datos||jsonb_build_object('estado','Falló la impresión','recibido',reloj+2000,'segundos',2));
    end if;
    datos:=datos||jsonb_build_object('estado','Cancelada','recibido',reloj+4000,'segundos',4);
    assert public.telemetria(clave,null,datos);
    assert public.telemetria(clave,null,datos);
    select * into strict cierre from public.impresiones where id=j;
    assert cierre.estado='Cancelada' and cierre.fin is not null and cierre.segundos=(case when tardia then 2 else 4 end);
    assert cierre.pedido_id is null and not cierre.confirmado;
    assert (select count(*)=1 from public.eventos_impresion where impresion_id=j and estado='Cancelada');
    perform public.producir(t,jsonb_build_object('accion','excluir','placa',j));
    assert (select excluida from public.impresiones where id=j);
    perform public.producir(t,jsonb_build_object('accion','incluir','placa',j));
    assert (select not excluida from public.impresiones where id=j);
    begin
      perform public.producir(t,jsonb_build_object('accion','falla','placa',j,'motivo','prueba'));
      assert false,'Una cancelación no admite merma por falla';
    exception when raise_exception then
      if sqlerrm <> 'Revisá el motivo' then raise; end if;
    end;
  end loop;
  assert not exists(select from public.movimientos_stock where taller_id=t);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',otro)::text,true);
  perform set_config('request.jwt.claim.sub',otro::text,true);
  begin
    perform public.producir(t,jsonb_build_object('accion','excluir','placa',j));
    assert false,'Se admitió la edición desde otro taller';
  exception when insufficient_privilege then null;
  end;
end $prueba$;
rollback;
