# Capora · Guía de trabajo

Abrí la raíz de capora-app. La aplicación Next.js está en [app](app/). Para cambios dentro de esa carpeta, leé también [app/AGENTS.md](app/AGENTS.md) y la guía de Next instalada correspondiente a la tarea.

## Para retomar el desarrollo

1. Revisá `git status --short --branch` y `git log -1 --oneline`. Conservá los cambios locales de quien está trabajando. Para el primer sprint se creó `codex/cotizacion-3mf` desde `a1d7c5d`.
2. Leé [el objetivo del producto](PRODUCT.md) y [el sprint actual](ROADMAP.md). Para la calculadora, empezá por [las reglas de negocio](BUSINESS_RULES.md) y [el mapa de archivos](ARCHITECTURE.md).
3. Reproducí el caso antes de modificarlo. Para cotización, seguí una misma receta desde el archivo hasta el producto reabierto. Compará los importes por unidad con precios de insumos constantes.
4. Entregá cambios acotados en una rama. Indicá las pruebas ejecutadas, qué quedó sin verificar y si hace falta una migración. Mantené el merge a main y los cambios de producción separados de la revisión.

## Entorno local

Desde la raíz, ejecutá `cd app`. En una copia nueva usá `npm ci`. Para el servidor, configurá `.env.local` a partir de [la plantilla](app/.env.example) con un proyecto de desarrollo. Conservá la configuración existente. Las pruebas de las funciones puras funcionan sin credenciales.

| Comando desde app | Para qué sirve |
| --- | --- |
| `npm run dev` | Abrir la aplicación en la URL que indique Next |
| `npm test` | Ejecutar Vitest |
| `npm run lint` | Revisar código con ESLint |
| `npm run build` | Comprobar la compilación de producción |

## Convenciones

- Usá español rioplatense y los formatos de pesos, porcentajes y duración de la app. Conservá los componentes y temas existentes.
- Reutilizá las funciones puras de costos. Separá los datos del laminador de las elecciones comerciales del taller.
- Validá las entradas del servidor y la pertenencia de los registros al taller. Conservá el aislamiento entre talleres. No subas credenciales, archivos de clientes ni datos personales.
- Para cambios de cálculo, agregá pruebas con resultados numéricos explícitos. Para cambios visuales, revisá móvil, escritorio y ambos temas. Si el cambio toca persistencia, probá guardar, volver a abrir y cancelar o fallar una operación en un entorno de desarrollo.

[Planes propuestos](PLANS.md) · [Historial](CHANGELOG.md)
