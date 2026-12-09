-- Capora · modelo de datos inicial
-- Plata en centavos (bigint). Proporciones como numeric 0..1 (0.15 = 15%).
-- Cada fila pertenece a un taller; Row Level Security deja ver solo los talleres de los que sos miembro.

create extension if not exists "pgcrypto";

-- ───────────── Talleres y miembros ─────────────
create table public.talleres (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  margen_objetivo numeric(5,4) not null default 0.30 check (margen_objetivo between 0 and 0.95),
  margen_piso numeric(5,4) not null default 0.15 check (margen_piso between 0 and 0.95),
  precio_kwh_centavos bigint not null default 0 check (precio_kwh_centavos >= 0),
  hora_trabajo_centavos bigint not null default 0 check (hora_trabajo_centavos >= 0),
  reserva_fallas numeric(5,4) not null default 0.05 check (reserva_fallas between 0 and 1),
  created_at timestamptz not null default now()
);

create type public.rol_taller as enum ('duenio', 'miembro');

create table public.taller_miembros (
  taller_id uuid not null references public.talleres(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rol public.rol_taller not null default 'duenio',
  created_at timestamptz not null default now(),
  primary key (taller_id, user_id)
);

create or replace function public.es_miembro(t uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.taller_miembros m where m.taller_id = t and m.user_id = auth.uid());
$$;

-- ───────────── Impresoras ─────────────
create table public.impresoras (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  nombre text not null,
  modelo text,
  -- Amortización por hora: precio de compra / horas de vida útil esperadas.
  amortizacion_hora_centavos bigint not null default 0 check (amortizacion_hora_centavos >= 0),
  consumo_watts integer not null default 0 check (consumo_watts >= 0),
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Insumos y su historial de precios ─────────────
create type public.tipo_insumo as enum ('filamento', 'insumo', 'packaging');
create type public.unidad_insumo as enum ('g', 'u', 'ml');

create table public.insumos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  tipo public.tipo_insumo not null,
  nombre text not null,
  material text,            -- PLA, PETG, TPU… (filamentos)
  color_hex text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  unidad public.unidad_insumo not null,
  presentacion numeric(12,3) not null check (presentacion > 0), -- ej. 1000 g por bobina, 50 u por bolsa
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Cada precio nuevo es una fila: así se puede comparar el costo de hoy con el de cuando se cotizó.
create table public.insumo_precios (
  id uuid primary key default gen_random_uuid(),
  insumo_id uuid not null references public.insumos(id) on delete cascade,
  precio_presentacion_centavos bigint not null check (precio_presentacion_centavos >= 0),
  vigente_desde timestamptz not null default now(),
  fuente text,              -- "Compra", "Lista del proveedor", etc.
  created_at timestamptz not null default now()
);
create index insumo_precios_vigente on public.insumo_precios (insumo_id, vigente_desde desc);

create view public.insumo_precio_actual with (security_invoker = true) as
select distinct on (p.insumo_id)
  p.insumo_id,
  p.precio_presentacion_centavos,
  p.vigente_desde,
  p.precio_presentacion_centavos / i.presentacion as precio_unidad_centavos
from public.insumo_precios p
join public.insumos i on i.id = p.insumo_id
order by p.insumo_id, p.vigente_desde desc;

-- ───────────── Productos y recetas ─────────────
create table public.productos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  nombre text not null,
  descripcion text,
  impresora_id uuid references public.impresoras(id) on delete set null,
  unidades_por_placa integer not null default 1 check (unidades_por_placa > 0),
  minutos_impresion integer not null default 0 check (minutos_impresion >= 0), -- por placa
  minutos_trabajo integer not null default 0 check (minutos_trabajo >= 0),     -- postproceso por placa
  reserva_fallas numeric(5,4),          -- null = la del taller
  archivo_3mf_path text,                -- ruta en Supabase Storage
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.receta_lineas (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id) on delete restrict,
  cantidad numeric(12,3) not null check (cantidad > 0), -- gramos o unidades por placa
  orden integer not null default 0
);

-- ───────────── Canales de venta y precios ─────────────
create table public.canales (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  nombre text not null,                  -- "Mercado Libre · Clásica", "Venta directa", "Mayorista"
  comision_pct numeric(5,4) not null default 0 check (comision_pct between 0 and 1),
  cargo_fijo_centavos bigint not null default 0 check (cargo_fijo_centavos >= 0),
  iibb_pct numeric(5,4) not null default 0 check (iibb_pct between 0 and 1),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.producto_precios (
  producto_id uuid not null references public.productos(id) on delete cascade,
  canal_id uuid not null references public.canales(id) on delete cascade,
  precio_centavos bigint not null check (precio_centavos >= 0),
  actualizado_at timestamptz not null default now(),
  primary key (producto_id, canal_id)
);

-- ───────────── Clientes, presupuestos y pedidos ─────────────
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  nombre text not null,
  contacto text,
  origen text,                           -- Instagram, ML, recomendación…
  notas text,
  created_at timestamptz not null default now()
);

create type public.estado_presupuesto as enum ('borrador', 'enviado', 'aceptado', 'rechazado', 'vencido');

create table public.presupuestos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  numero integer not null,
  cliente_id uuid references public.clientes(id) on delete set null,
  canal_id uuid references public.canales(id) on delete set null,
  estado public.estado_presupuesto not null default 'borrador',
  valido_hasta date,
  descuento_pct numeric(5,4) not null default 0 check (descuento_pct between 0 and 1),
  sena_pct numeric(5,4) not null default 0.5 check (sena_pct between 0 and 1),
  notas text,
  created_at timestamptz not null default now(),
  unique (taller_id, numero)
);

-- Cada ítem guarda el costo del momento (snapshot) para comparar con el costo de reposición de hoy.
create table public.presupuesto_items (
  id uuid primary key default gen_random_uuid(),
  presupuesto_id uuid not null references public.presupuestos(id) on delete cascade,
  producto_id uuid references public.productos(id) on delete set null,
  descripcion text not null,
  cantidad numeric(12,3) not null check (cantidad > 0),
  precio_unitario_centavos bigint not null check (precio_unitario_centavos >= 0),
  costo_unitario_centavos bigint not null check (costo_unitario_centavos >= 0),
  orden integer not null default 0
);

create type public.estado_pedido as enum ('por_imprimir', 'imprimiendo', 'para_entregar', 'entregado', 'cancelado');

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  presupuesto_id uuid references public.presupuestos(id) on delete set null,
  cliente_id uuid references public.clientes(id) on delete set null,
  canal_id uuid references public.canales(id) on delete set null,
  estado public.estado_pedido not null default 'por_imprimir',
  entrega_fecha date,
  total_centavos bigint not null default 0 check (total_centavos >= 0),
  cobrado_centavos bigint not null default 0 check (cobrado_centavos >= 0),
  notas text,
  created_at timestamptz not null default now()
);

create table public.pedido_items (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  producto_id uuid references public.productos(id) on delete set null,
  descripcion text not null,
  cantidad numeric(12,3) not null check (cantidad > 0),
  precio_unitario_centavos bigint not null check (precio_unitario_centavos >= 0),
  costo_unitario_centavos bigint not null check (costo_unitario_centavos >= 0)
);

-- ───────────── Fallas de impresión ─────────────
create table public.fallas (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null references public.talleres(id) on delete cascade,
  producto_id uuid references public.productos(id) on delete set null,
  impresora_id uuid references public.impresoras(id) on delete set null,
  gramos_perdidos numeric(10,2) not null default 0 check (gramos_perdidos >= 0),
  minutos_perdidos integer not null default 0 check (minutos_perdidos >= 0),
  motivo text,
  ocurrio_at timestamptz not null default now()
);

-- ───────────── Row Level Security ─────────────
alter table public.talleres enable row level security;
alter table public.taller_miembros enable row level security;
alter table public.impresoras enable row level security;
alter table public.insumos enable row level security;
alter table public.insumo_precios enable row level security;
alter table public.productos enable row level security;
alter table public.receta_lineas enable row level security;
alter table public.canales enable row level security;
alter table public.producto_precios enable row level security;
alter table public.clientes enable row level security;
alter table public.presupuestos enable row level security;
alter table public.presupuesto_items enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;
alter table public.fallas enable row level security;

create policy "miembros ven su taller" on public.talleres for select using (public.es_miembro(id));
create policy "miembros editan su taller" on public.talleres for update using (public.es_miembro(id));
create policy "cada uno ve sus membresías" on public.taller_miembros for select using (user_id = auth.uid());

-- Tablas con taller_id directo
do $$
declare t text;
begin
  foreach t in array array['impresoras','insumos','productos','canales','clientes','presupuestos','pedidos','fallas'] loop
    execute format('create policy "miembros del taller" on public.%I for all using (public.es_miembro(taller_id)) with check (public.es_miembro(taller_id))', t);
  end loop;
end $$;

-- Tablas hijas: heredan el taller de su padre
create policy "miembros del taller" on public.insumo_precios for all
  using (public.es_miembro((select taller_id from public.insumos i where i.id = insumo_id)))
  with check (public.es_miembro((select taller_id from public.insumos i where i.id = insumo_id)));
create policy "miembros del taller" on public.receta_lineas for all
  using (public.es_miembro((select taller_id from public.productos p where p.id = producto_id)))
  with check (public.es_miembro((select taller_id from public.productos p where p.id = producto_id)));
create policy "miembros del taller" on public.producto_precios for all
  using (public.es_miembro((select taller_id from public.productos p where p.id = producto_id)))
  with check (public.es_miembro((select taller_id from public.productos p where p.id = producto_id)));
create policy "miembros del taller" on public.presupuesto_items for all
  using (public.es_miembro((select taller_id from public.presupuestos p where p.id = presupuesto_id)))
  with check (public.es_miembro((select taller_id from public.presupuestos p where p.id = presupuesto_id)));
create policy "miembros del taller" on public.pedido_items for all
  using (public.es_miembro((select taller_id from public.pedidos p where p.id = pedido_id)))
  with check (public.es_miembro((select taller_id from public.pedidos p where p.id = pedido_id)));

-- Al registrarse, cada usuario recibe su taller.
create or replace function public.crear_taller_inicial()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare nuevo uuid;
begin
  insert into public.talleres (nombre) values ('Mi taller') returning id into nuevo;
  insert into public.taller_miembros (taller_id, user_id, rol) values (nuevo, new.id, 'duenio');
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_taller_inicial();
