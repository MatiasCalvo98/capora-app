# Capora Admin · Operación y verificación

## En vivo

1. Aplicar [la migración de presencia](migrations/20270101184714_presencia_en_vivo.sql) en una base aislada con las migraciones anteriores. Mantener privado el esquema `operacion`. No se habilitan canales Realtime, extensiones ni tareas programadas. La ruta de escritura reutiliza la clave privada del servidor de Atención y la sesión validada. Nunca exponer esa clave al navegador.
2. Abrir `/admin#vivo` con una cuenta administradora y segundo factor. Una cuenta común debe quedar fuera. En una preview local configurada se puede usar **Abrir En vivo** desde `/ingresar`. La geografía real depende de los encabezados de Vercel. En local las visitas propias se muestran sin ubicación.
3. En otro navegador visitar `/cotizar?utm_source=meta&utm_campaign=taller&utm_content=catalogo`. Verificar la campaña y que dos pestañas del mismo navegador se cuenten una vez. Iniciar sesión, revisar Usuarios, dejar la pestaña visible sin interacción dos minutos y volver a interactuar. Ocultarla y esperar hasta 90 segundos para ver la desconexión. Repetir con DNT o GPC activado y comprobar que no se emitan señales.
4. Probar los filtros y el sonido opcional. El primer tono confirma la activación. Las siguientes alertas corresponden a confirmaciones de cuenta y cuotas registradas después de la primera lectura. La lista muestra hasta 40 movimientos de los últimos 15 minutos. Combina la apertura de la sección actual con primeros hitos diarios, confirmaciones y cobros. Los contratos pendientes recientes son una aproximación al inicio del pago. Las cuotas reintegradas dejan de contar.
5. Probar pausa, pérdida de red y recuperación. Si falta la migración o falla la consulta, el panel debe indicar la interrupción. El uso del taller y los cobros son independientes de la presencia.

### Consumo y privacidad

Una pestaña visible envía una señal cada 30 segundos y al entrar o volver a una sección. La vista En vivo consulta cada 15 segundos y Usuarios cada 30, solo con la pestaña visible. Son unas 120 señales por hora por pestaña continua y 240 lecturas por hora de panel, más las navegaciones y actualizaciones manuales. Al crecer el tráfico, revisar consumo de base, transferencia y solicitudes del servidor antes de cambiar los intervalos.

Cada sesión guarda solo la última señal. Se cuentan sesiones anónimas y cuentas únicas durante 75 segundos. El mapa y las campañas excluyen inactivos. El mapa usa una grilla de dos grados y no guarda IP ni GPS. Se omiten rutas con identificadores, formularios y datos de clientes. La consulta del directorio cubre las últimas 24 horas y la limpieza ocurre con nuevas señales en lotes de hasta 50 filas vencidas. La tabla es descartable y puede vaciarse ante una recuperación de PostgreSQL. Las métricas históricas se consultan en Crecimiento.

## Alta y baja de operadores

Aplicar [la migración](migrations/20261218132436_administracion.sql) después de tienda en una base aislada. No crea operadores. Mantener `operacion` fuera de los esquemas expuestos en la API. Habilitar TOTP en Auth. La aplicación usa la sesión del usuario y la clave publicable.

1. Verificar con el responsable el UUID de su cuenta confirmada. La propiedad del taller, el plan y los metadatos de usuario no otorgan permisos.
2. Con acceso SQL de mantenimiento, ejecutar únicamente la operación necesaria, reemplazando el marcador por el UUID que se acaba de verificar.

```sql
-- Alta
insert into operacion.administradores(usuario)
select id from auth.users
where id = '<UUID_VERIFICADO>'::uuid and email_confirmed_at is not null;
```

3. En la sesión del operador abrir `/admin`. Si todavía no tiene un autenticador, elegir **Configurar por primera vez**, escanear el QR en privado y verificar el código. Completar este paso durante el alta. Si se interrumpe, revocar el permiso hasta poder completarlo.
4. Para quitar el permiso, ejecutar la baja. Si se perdió el segundo factor, primero quitar el permiso, revisar las sesiones de Auth y recuperar la cuenta antes de repetir el alta.

```sql
-- Baja
delete from operacion.administradores where usuario = '<UUID_VERIFICADO>'::uuid;
```

Cada consulta y cada acción en la base valida el permiso actual, la suspensión y el nivel AAL2 del token y de la sesión vigente en Auth. El panel no permite designar administradores ni suspender a otro operador. El ingreso de demostración requiere el simulador con un servidor de desarrollo local. La excepción al segundo factor para la cuenta ficticia vive únicamente en la base descartable de la preview. No copiar esa base a otro entorno.

## Alcance de las acciones

- La suspensión impide el acceso de la cuenta a los talleres, incluso con una sesión ya iniciada. Conserva membresías, publicaciones, telemetría independiente, contratos y datos. No cancela débitos ni revoca la cuenta en Auth.
- Una cortesía suma de 1 a 365 días desde el vencimiento más lejano o desde hoy. Retirarla conserva todos los demás derechos de acceso. Extender la prueba cambia su vencimiento efectivo según la regla existente de 14 días. El Sprint 8 inicia las pruebas pendientes.
- Guardar un motivo breve sin datos privados. El cambio y la auditoría se confirman juntos. Se conserva la fecha anterior y la nueva. Una misma solicitud se aplica una sola vez.
- La ficha muestra el tamaño de las imágenes de tienda y adjuntos. No representa el almacenamiento total del proyecto. Los contadores de cupo corresponden al mes argentino actual. Visitas, consultas y clics de tienda son acumulados.

## Lectura de los indicadores

Los cortes de 7, 30 y 90 días incluyen hoy en Argentina. Usuarios y talleres son totales actuales. Las altas salen de la creación de cuentas de Auth y pueden incluir cuentas pendientes de confirmación. Para altas confirmadas por cohorte ver [Producto](../../PRODUCT.md). El uso diario, semanal y mensual cuenta cuentas distintas que abrieron el taller o hicieron una operación medida. Los pagos automáticos no generan actividad. Los días previos a la instrumentación carecen de eventos. El historial de cada ficha muestra los últimos 15 registros por categoría.

- El MRR suma el precio de cada contrato activo con cuota sin reintegro y acceso pago vigente. ARR es MRR por doce. El promedio divide por talleres con pago recurrente. Las bajas comparan los contratos activos al comienzo del período con la renovación actual y requieren historial desde el comienzo. Las cuotas se agrupan por fecha de cobro y se descuentan los reintegros conocidos de esas cuotas.
- El lanzamiento cuenta talleres fundadores con pago confirmado. Las reservas pendientes también consumen cupo mientras estén abiertas.
- Las sesiones públicas tienen un UUID aleatorio de 24 horas. Las campañas aceptan letras ASCII, números, guiones y guiones bajos hasta 48 caracteres. No usar datos personales en etiquetas UTM. La atribución enlaza una sesión con una cuenta nueva, en el mismo navegador. Las campañas muestran hasta 20 fuentes. Los totales por etapa pueden incluir recorridos distintos.
- Las señales del navegador son opcionales. Los hitos en base se registran en la transacción de negocio. Se deduplican por cuenta o sesión, tipo y día. No se guardan nombres de clientes, IP, URL completa, archivos, tokens ni contenido de los presupuestos en eventos.
- Cada instancia admite hasta 30 solicitudes de medición por minuto por origen con una huella efímera. Si no hay cabecera de red de Vercel usa la sesión. La base admite hasta 300 eventos públicos nuevos por minuto y 12.000 por día en total, incluso por RPC. Los cupos se aplican exclusivamente a analítica y no bloquean las operaciones de un taller.
- La tarea diaria `capora-analitica-7a` consolida los eventos anteriores a 12 meses en totales por día y tipo y elimina la atribución vencida. Los contadores de límites se limpian a los dos días. Verificar la ejecución en Cron. En PostgreSQL sin pg_cron ejecutar `select operacion.consolidar()` desde mantenimiento. Primera vez se calcula sobre la ventana de detalle conservada. La auditoría administrativa se conserva por separado.

## Sprint 9.1 · Permisos y autenticación

La migración `refuerzo_seguridad` conserva los disparadores instalados. No los borres ni concedas permisos de ejecución al navegador. El disparador de eventos `rls_auto_enable` es específico del entorno de Supabase y puede faltar en una instalación local.

`public.es_miembro(uuid)` usa los permisos del invocador y comprueba tanto la identidad como la suspensión. Su lectura de `taller_miembros` depende de las políticas de esa tabla, que consultan directamente la identidad y el estado de la cuenta. No llames a `es_miembro` desde esas políticas porque se produciría recursión. Ninguna política de taller que use esta función debe aplicarse a visitantes. Los catálogos públicos mantienen sus funciones independientes.

En las 24 tablas internas de `capora_privada`, `operacion` y `vidriera` se espera RLS sin políticas de acceso directo y sin permisos de lectura ni escritura para `anon` o `authenticated`. El aviso informativo es esperable. No agregues políticas permisivas para eliminarlo.

El mínimo de 15 caracteres se valida en la acción del servidor de Ajustes. No se aplica a claves anteriores ni cambia la configuración global de Supabase Auth. La protección nativa contra contraseñas filtradas continúa desactivada en Free. No se envían contraseñas a servicios externos de verificación. Para el panel se conservan el permiso explícito, la segunda verificación y la comprobación de la sesión en cada operación.

Antes de publicar, ejecutar las pruebas de persistencia y de cuenta. Verificar después los privilegios efectivos de los dos roles, las políticas de membresía, el estado de RLS, la protección de los administradores y los avisos del asesor de Supabase. La verificación en producción puede realizarse sin altas, cambios de claves ni cobros.

## Crecimiento · Sprint 7B

Aplicar [crecimiento](migrations/20261218223242_crecimiento.sql) después de administración. La función pública invoca el control de operador del 7A en cada lectura y escritura. No hay acceso directo a inversiones. Las sesiones públicas se agrupan en SQL y el panel recibe el detalle de uso por taller, sin datos de clientes. La interfaz permite revisar el resultado en **Admin → Crecimiento**.

- **Conversión** agrupa sesiones por la fecha de la primera visita. Para atribuir un alta se exige el mismo navegador, una cuenta vinculada y confirmación en las 24 horas siguientes a la visita. Pieza requiere cotización pública antes del alta y toma el primer hito registrado que respeta cada paso. Tienda y Connect admiten el alta sin pasar por la calculadora. Los resultados posteriores se asignan a la visita inicial. Una visita reciente todavía puede avanzar. El paso final de Pieza requiere un pago posterior al pedido. Los totales por anuncio incluyen también altas con pago directo y excluyen cuotas reintegradas.
- **Retención** agrupa los talleres por la confirmación del primer titular confirmado. Los días se cuentan desde esa fecha, en Argentina. D1, D7 y D30 miden actividad en el día indicado. S1 incluye los días 7 a 13, S2 los días 14 a 20 y así sucesivamente. Cada celda muestra el numerador y el denominador de las ventanas cerradas. Las medianas usan sólo recorridos que alcanzaron el hito. Los días sin instrumentación y los eventos opcionales bloqueados por el navegador limitan la cobertura.
- **Segmentos** se calculan al día de hoy con ventanas propias. Guardar un producto, presupuestar, registrar un pedido, publicar una ficha o vincular Connect cuentan como actividad de valor. El indicador principal cuenta talleres distintos con alguna de esas acciones en los últimos 7 días. Los segmentos pueden superponerse.
- **Marketing** compara la combinación de plataforma, medio, campaña y anuncio. Usar `utm_content` para distinguir variantes. El generador utiliza el dominio abierto. No compartir enlaces de localhost en campañas reales. El importe diario en pesos enteros se reemplaza al guardar otra vez para la misma variante y fecha. El historial queda en `operacion.inversiones`. La clave de solicitud evita duplicar reintentos. CAC publicitario divide la inversión por altas atribuidas con pago y ROAS divide los ingresos de esas altas, excluidas las cuotas reintegradas, por la inversión. No se conectan cuentas publicitarias ni se efectúan cobros.
- **Oportunidades** publica avisos dentro del panel. Los grupos requieren al menos tres talleres. La caída de conversión exige al menos 100 visitas y 10 casos de cada resultado por período, una baja relativa de 15 % y una diferencia superior a 1,96 errores estándar agrupados. Es una señal para revisar el tráfico, sin atribuir causas ni enviar mensajes.

Para validar, probar la medición pública con una sesión nueva y una variante propia. En Marketing, guardar una inversión, recargar, corregir el importe y cancelar un cambio. Comprobar la falta de acceso sin segundo factor. Para revisar D30 usar 90 días.

## Ensayo de aceptación

Ejecutar desde app `npm test`, `npm run lint` y `npm run build` con las variables de desarrollo. Verificar que un visitante, un dueño común y un operador sin segundo factor no accedan a los datos. Intentar la RPC directa, volver a abrir una ficha luego de guardar, cancelar un formulario, verificar la auditoría, revocar un permiso y repetir la lectura. Revisar ambos temas en móvil y escritorio. Probar la portada con `?utm_source=demo&utm_medium=social&utm_campaign=prueba`, personalizar una cotización y comprobar la deduplicación al recargar.
