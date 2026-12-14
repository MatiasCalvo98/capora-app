-- Capora · precios por multiplicador
-- La app ahora fija precios como "costo de impresión × multiplicador" (×2 a ×5).
-- margen_objetivo y margen_piso se siguen guardando como proporción: multiplicador = 1 / (1 − margen).
--   ×3 → 0,6667 · ×2 → 0,5
-- Nuevos talleres arrancan en ×3 de objetivo y ×2 de mínimo.

alter table public.talleres
  alter column margen_objetivo set default 0.6667,
  alter column margen_piso set default 0.5;

-- Talleres que nunca cambiaron los valores de antes (30% / 15%) pasan a ×3 / ×2.
update public.talleres
set margen_objetivo = 0.6667, margen_piso = 0.5
where margen_objetivo = 0.30 and margen_piso = 0.15;

comment on column public.talleres.margen_objetivo is 'Multiplicador objetivo guardado como margen: 1 − 1/multiplicador (×3 = 0,6667).';
comment on column public.talleres.margen_piso is 'Multiplicador mínimo guardado como margen: 1 − 1/multiplicador (×2 = 0,5).';
