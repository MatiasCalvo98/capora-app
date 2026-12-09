# Capora · base técnica

## El stack

| Parte | Elección | Por qué |
| --- | --- | --- |
| App web | **Next.js 16** (App Router) + **TypeScript** | Un solo proyecto para la app y la web pública; Vercel la publica sin configuración. |
| Estilos | **Tailwind CSS 4** con los tokens de Capora | Los colores, radios y sombras del sistema de diseño son variables CSS: `bg-surface`, `text-ink-muted`, `glass`, `solid`. Cambiar `data-theme` entre `noche` y `dia` cambia todo. |
| Componentes | Propios (`src/components/ui`) + **class-variance-authority** | Botón, etiqueta de margen, tarjeta de número y aviso, iguales al sistema de diseño. Cuando hagan falta diálogos o menús accesibles, se suman con **shadcn/ui** (Radix) y se visten con los tokens. |
| Motion | **Motion** (`motion/react`, ex Framer Motion) | Resortes físicos e interrumpibles: las capas que se "imprimen" al entrar y el indicador de la navegación que se desliza. Respeta "reducir movimiento". |
| Íconos | **Lucide** con trazo 1.75 | Línea fina y geométrica, como pide el manual. |
| Formularios | **React Hook Form** + **Zod** | Validación con mensajes en español y tipos compartidos con la base. |
| Base de datos y login | **Supabase** (Postgres + Auth + Storage) | Login, base relacional y archivos (los 3MF) en un solo servicio. Seguridad por filas: cada taller ve solo lo suyo. |
| Publicación | **Vercel** | Cada cambio en GitHub genera una vista previa; `main` va a producción. |
| Pruebas | **Vitest** | El cálculo de costos y márgenes es el corazón del producto: tiene pruebas propias. |

## Estructura

```
Capora/
├─ app/                         ← la aplicación (Next.js)
│  ├─ src/app/(app)/            ← pantallas con navegación: Inicio, Catálogo, Presupuestos, Pedidos, Insumos, Ajustes
│  ├─ src/components/ui/        ← componentes del sistema de diseño
│  ├─ src/components/app/       ← navegación, capas, encabezados
│  ├─ src/lib/costos.ts         ← motor de costos y márgenes (con pruebas en costos.test.ts)
│  ├─ src/lib/format.ts         ← $412.300 · 34% · 3 h 20 min
│  ├─ src/lib/supabase/         ← clientes de Supabase (navegador y servidor)
│  ├─ src/proxy.ts              ← refresca la sesión de Supabase (en Next 16 "middleware" se llama "proxy")
│  └─ supabase/migrations/      ← modelo de datos en SQL
└─ diseno/                      ← canvas y sistema de diseño
```

## Cómo correrla

```
cd app
npm install
npm run dev     # http://localhost:3000
npm test        # pruebas del motor de costos
npm run build   # compila como en producción
```

Hasta que exista el proyecto de Supabase, la app corre con datos de ejemplo (`src/lib/demo.ts`), pero los márgenes, el precio sugerido y la ganancia por hora ya salen de `src/lib/costos.ts`.

## Modelo de datos

`app/supabase/migrations/20261209120000_modelo_inicial.sql`:

- **talleres** y **taller_miembros**: al registrarse, cada usuario recibe su taller (margen objetivo 30%, piso 15%, reserva por fallas 5%).
- **impresoras**: amortización por hora y consumo.
- **insumos** + **insumo_precios**: cada precio nuevo es una fila con fecha. La vista `insumo_precio_actual` da el precio de hoy; el historial permite mostrar "al cotizarlo costaba $1.890, hoy $2.150".
- **productos** + **receta_lineas**: unidades por placa, minutos de impresión y de trabajo, archivo 3MF.
- **canales** + **producto_precios**: comisión, cargo fijo e IIBB por canal; un precio por producto y canal.
- **clientes**, **presupuestos** + **presupuesto_items**, **pedidos** + **pedido_items**: los ítems guardan el costo del momento.
- **fallas**: gramos y minutos perdidos, para calcular la reserva real.

Plata en centavos (`bigint`), proporciones como `0.15`. Todas las tablas tienen Row Level Security.

## Lo que falta para ponerla online

Estos pasos son tuyos porque crean cuentas y claves:

1. Crear el proyecto en **supabase.com** (región São Paulo, la más cercana). Copiar la URL y la clave `anon` en `app/.env.local` (ver `app/.env.example`).
2. Correr la migración en el **SQL Editor** de Supabase (o con la CLI de Supabase).
3. Crear un repositorio en **GitHub** y subir la carpeta.
4. Importar el repositorio en **vercel.com**, con *Root Directory* = `app` y las dos variables de entorno.

## Próximo paso técnico

La **prueba del 3MF**: leer gramos por filamento y tiempo de impresión desde archivos reales de Bambu Studio y Orca. Hacen falta 2 o 3 archivos `.3mf` tuyos, idealmente uno exportado laminado ("Export plate sliced file") y otro sin laminar.
