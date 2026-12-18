# Capora Admin · Operación y verificación

## Alta y baja de operadores

Aplicar [la migración](migrations/20261218130000_administracion.sql) después de tienda en una base aislada. No crea operadores. Mantener `operacion` fuera de los esquemas expuestos en la API. Habilitar TOTP en Auth. La aplicación usa la sesión del usuario y la clave publicable.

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
- Una cortesía suma de 1 a 365 días desde el vencimiento más lejano o desde hoy. Retirarla conserva todos los demás derechos de acceso. Extender la prueba cambia su vencimiento efectivo según la regla existente de 14 días. La beta sigue abierta hasta que se defina el inicio de las pruebas.
- Guardar un motivo breve sin datos privados. El cambio y la auditoría se confirman juntos. Se conserva la fecha anterior y la nueva. Una misma solicitud se aplica una sola vez.
- La ficha muestra el tamaño de las imágenes de tienda y adjuntos. No representa el almacenamiento total del proyecto. Los contadores de cupo corresponden al mes argentino actual. Visitas, consultas y clics de tienda son acumulados.

## Lectura de los indicadores

Los cortes de 7, 30 y 90 días incluyen hoy en Argentina. Usuarios y talleres son totales actuales. Las altas salen de la creación de cuentas de Auth y pueden incluir cuentas pendientes de confirmación. Para altas confirmadas por cohorte ver [Producto](../../PRODUCT.md). El uso diario, semanal y mensual cuenta cuentas distintas que abrieron el taller o hicieron una operación medida. Los pagos automáticos no generan actividad. Los días previos a la instrumentación carecen de eventos. El historial de cada ficha muestra los últimos 15 registros por categoría.

- El MRR suma el precio de cada contrato activo con cuota sin reintegro y acceso pago vigente. ARR es MRR por doce. El promedio divide por talleres con pago recurrente. Las bajas comparan los contratos activos al comienzo del período con la renovación actual y requieren historial desde el comienzo. Las cuotas se agrupan por fecha de cobro y se descuentan los reintegros conocidos de esas cuotas.
- El escenario de beta usa el precio mensual de lista de Pro para todos los talleres en beta. No presupone una conversión real.
- Las sesiones públicas tienen un UUID aleatorio de 24 horas. Las campañas aceptan letras ASCII, números, guiones y guiones bajos hasta 48 caracteres. No usar datos personales en etiquetas UTM. La atribución enlaza una sesión con una cuenta nueva, en el mismo navegador. Las campañas muestran hasta 20 fuentes. Los totales por etapa pueden incluir recorridos distintos.
- Las señales del navegador son opcionales. Los hitos en base se registran en la transacción de negocio. Se deduplican por cuenta o sesión, tipo y día. No se guardan nombres de clientes, IP, URL completa, archivos, tokens ni contenido de los presupuestos en eventos.
- Cada instancia admite hasta 30 solicitudes de medición por minuto por origen con una huella efímera. Si no hay cabecera de red de Vercel usa la sesión. La base admite hasta 300 eventos públicos nuevos por minuto y 12.000 por día en total, incluso por RPC. Los cupos se aplican exclusivamente a analítica y no bloquean las operaciones de un taller.
- La tarea diaria `capora-analitica-7a` consolida los eventos anteriores a 12 meses en totales por día y tipo y elimina la atribución vencida. Los contadores de límites se limpian a los dos días. Verificar la ejecución en Cron. En PostgreSQL sin pg_cron ejecutar `select operacion.consolidar()` desde mantenimiento. Primera vez se calcula sobre la ventana de detalle conservada. La auditoría administrativa se conserva por separado.

## Ensayo de aceptación

Ejecutar desde app `npm test`, `npm run lint` y `npm run build` con las variables de desarrollo. Verificar que un visitante, un dueño común y un operador sin segundo factor no accedan a los datos. Intentar la RPC directa, volver a abrir una ficha luego de guardar, cancelar un formulario, verificar la auditoría, revocar un permiso y repetir la lectura. Revisar ambos temas en móvil y escritorio. Probar la portada con `?utm_source=demo&utm_medium=social&utm_campaign=prueba`, personalizar una cotización y comprobar la deduplicación al recargar.
