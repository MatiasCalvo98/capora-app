-- Exclusivo del Postgres de QA en loopback, fuera de las migraciones.
-- Ejecutar en una sola transacción. No modifica impresoras, pedidos ni datos de otros talleres.
begin;
do $$
begin
 if inet_server_addr() is distinct from '127.0.0.1'::inet or inet_server_port() is distinct from 55659
   then raise exception 'Solo se permite la instancia de prueba local'; end if;
end $$;
create or replace function public.simular_plan_5b(t uuid,accion text) returns void language plpgsql security definer set search_path='' as $$
declare r uuid:=gen_random_uuid(); c text:='preview-'||r; actual jsonb; precio int;
begin
 if inet_server_addr() is distinct from '127.0.0.1'::inet or inet_server_port() is distinct from 55659 then raise insufficient_privilege; end if;
 if not exists(select from auth.users u join public.taller_miembros m on m.user_id=u.id where u.id=auth.uid() and m.taller_id=t and m.rol='duenio' and u.email='preview-sprint5b@capora.example') then raise insufficient_privilege; end if;
 actual:=capora_privada.facturacion(t,'{"accion":"actual"}');
 if accion in ('pro','pendiente','rechazo') then
  if actual->>'estado'='pendiente' then
    precio:=(actual->>'precio')::int;
    c:=actual->>'contrato';
  else
    precio:=capora_privada.precio(t);
    perform capora_privada.facturacion(t,jsonb_build_object('accion','reservar','referencia',r,'precio',precio));
    perform capora_privada.facturacion(t,jsonb_build_object('accion','asociar','referencia',r,'contrato',c));
  end if;
  if accion='pro' then
    perform capora_privada.facturacion(t,jsonb_build_object('accion','pago','contrato',c,'pago',c,'precio',precio));
  end if;
 elsif accion in ('sexta','regular') then
  c:=actual->>'contrato';
  if c not like 'preview-%' or actual->>'estado'<>'activo' or actual->>'precio'<>'11900' then raise insufficient_privilege; end if;
  for i in ((actual->>'cuotas')::int+1)..6 loop
    perform capora_privada.facturacion(t,jsonb_build_object('accion','pago','contrato',c,'pago',c||'-'||i,'precio',11900));
  end loop;
  perform capora_privada.facturacion(t,jsonb_build_object('accion','cancelar','contrato',c));
  update capora_privada.cuotas q set fecha=now()-make_interval(months=>case when accion='regular' then 7 else 6 end-s.n::int)
   from (select pago,row_number() over(order by pago) n from capora_privada.cuotas where referencia=(actual->>'referencia')::uuid) s
   where q.pago=s.pago;
  update capora_privada.suscripciones set prueba=now()-interval '7 months',
    hasta=case when accion='regular' then now()-interval '1 day' else now()+interval '1 month' end where taller_id=t;
 elsif accion='cancelar' then
  perform capora_privada.facturacion(t,jsonb_build_object('accion','cancelar','contrato',actual->>'contrato'));
 elsif accion in ('maker','prueba','ultimos') then
  delete from capora_privada.cuotas q using capora_privada.contratos c where q.referencia=c.referencia and c.taller_id=t and c.contrato like 'preview-%' and q.pago like 'preview-%';
  update capora_privada.contratos set estado='fallido',solicitud=null where taller_id=t and contrato like 'preview-%';
  update capora_privada.suscripciones set prueba=case when accion='prueba' then now() when accion='ultimos' then now()-interval '12 days' else now()-interval '15 days' end,hasta=null,cortesia=null,fundador=false where taller_id=t;
 else raise insufficient_privilege;end if;
end $$;
revoke all on function public.simular_plan_5b(uuid,text) from public,anon;
grant execute on function public.simular_plan_5b(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
