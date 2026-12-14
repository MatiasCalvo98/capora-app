-- Capora · presupuestos en PDF, plan del taller y logo propio
-- Correr una vez en Supabase → SQL Editor.

-- ───────────── Plan y datos del taller ─────────────
alter table public.talleres
  add column if not exists plan text not null default 'gratis' check (plan in ('gratis', 'pro')),
  add column if not exists contacto text,
  add column if not exists logo_path text;

comment on column public.talleres.plan is 'gratis | pro. Solo se cambia desde el SQL Editor o el sistema de cobros, nunca desde la app.';
comment on column public.talleres.contacto is 'Lo que va en el encabezado del presupuesto: WhatsApp, Instagram, email.';
comment on column public.talleres.logo_path is 'Ruta del logo en el bucket "logos" (solo plan Pro).';

-- La app puede editar su taller, pero no su plan.
create or replace function public.proteger_plan()
returns trigger
language plpgsql
as $$
begin
  if new.plan is distinct from old.plan and coalesce(auth.jwt() ->> 'role', '') in ('authenticated', 'anon') then
    raise exception 'El plan del taller no se puede cambiar desde la app.';
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_plan on public.talleres;
create trigger proteger_plan
  before update on public.talleres
  for each row execute function public.proteger_plan();

-- ───────────── Presupuestos ─────────────
-- Número correlativo por taller (1, 2, 3…), asignado por la base.
create or replace function public.numerar_presupuesto()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.numero is null then
    perform pg_advisory_xact_lock(hashtext(new.taller_id::text));
    select coalesce(max(numero), 0) + 1 into new.numero from public.presupuestos where taller_id = new.taller_id;
  end if;
  return new;
end;
$$;

drop trigger if exists numerar_presupuesto on public.presupuestos;
create trigger numerar_presupuesto
  before insert on public.presupuestos
  for each row execute function public.numerar_presupuesto();

-- El costo de cada ítem separado en impresión e insumos, para calcular su multiplicador real.
alter table public.presupuesto_items
  add column if not exists costo_impresion_centavos bigint not null default 0 check (costo_impresion_centavos >= 0),
  add column if not exists costo_insumos_centavos bigint not null default 0 check (costo_insumos_centavos >= 0);

-- ───────────── Logos (Storage) ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 1048576, array['image/png', 'image/jpeg'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Cada logo vive en una carpeta con el id del taller: logos/<taller_id>/logo-123.png
drop policy if exists "logos: ver los de tu taller" on storage.objects;
create policy "logos: ver los de tu taller" on storage.objects for select to authenticated
  using (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] in (select m.taller_id::text from public.taller_miembros m where m.user_id = auth.uid())
  );

drop policy if exists "logos: subir con plan Pro" on storage.objects;
create policy "logos: subir con plan Pro" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] in (
      select m.taller_id::text
      from public.taller_miembros m
      join public.talleres t on t.id = m.taller_id
      where m.user_id = auth.uid() and t.plan = 'pro'
    )
  );

drop policy if exists "logos: borrar los de tu taller" on storage.objects;
create policy "logos: borrar los de tu taller" on storage.objects for delete to authenticated
  using (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] in (select m.taller_id::text from public.taller_miembros m where m.user_id = auth.uid())
  );

-- Para pasar un taller a Pro (a mano, hasta que haya cobros):
--   update public.talleres set plan = 'pro' where id = '<id del taller>';
