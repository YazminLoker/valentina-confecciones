# Puesta en marcha de la base compartida

Estado: implementación preparada y probada localmente; falta crear Supabase y publicar la API. El EXE 1.0.3 anterior sigue siendo LOCAL. No conecta dos computadoras. El EXE que contiene VERIFICACION en su nombre solo comprueba el empaquetado y usa una dirección inválida intencionalmente: no entregarlo al cliente.

## Arquitectura

PC 1 / PC 2 → HTTPS → API Node → PostgreSQL de Supabase.

Se conserva React, la navegación y electronAPI. Electron guarda el token de sesión en memoria y envía operaciones a la API. No contiene contraseñas de PostgreSQL, service role keys ni claves administrativas. El esquema `valentina` es privado, con RLS y sin acceso público. El backend usa el rol limitado `valentina_api`; valida usuarios activos y permisos en cada petición. Esta es una base por empresa: no compartir el mismo proyecto entre clientes comerciales distintos.

Las contraseñas existentes se conservan como hashes scrypt. La autenticación está implementada por el backend, no por Supabase Auth. No habilitar un registro público ni copiar una service role key al escritorio.

Cada registro editable tiene `_version`. Si otra PC cambió ese registro, el guardado se rechaza y no pisa el cambio reciente. Las escrituras se serializan mediante un bloqueo transaccional de PostgreSQL, adecuado al tamaño de este sistema. Las ventas y su detalle, cliente, stock y registro de idempotencia se confirman juntos o se revierten juntos. El stock se controla para productos del catálogo con ID; las prendas de la lista de precios (`lista:`) no tienen inventario propio y no descuentan un producto distinto por su nombre.

La actualización consulta una revisión central cada 4 segundos y al recuperar foco. Los formularios abiertos conservan su versión original. Si hay conflicto, cerrar el formulario y abrirlo otra vez; no volver a guardar datos viejos sobre el nuevo registro. Los errores de conexión no se confirman como guardados, no cierran la aplicación y no activan una base SQLite alternativa. Reintentar el mismo guardado reutiliza su identificador. Las sesiones expiran a las 12 horas y vuelven a pedir ingreso.

## 1. Crear Supabase

1. Crear una cuenta en https://supabase.com/dashboard y un proyecto exclusivo para Valentina Confecciones. Guardar la contraseña del proyecto fuera del repositorio.
2. Abrir SQL Editor y ejecutar **todo** `server/schema.sql`.
3. Ejecutar **todo** `server/runtime-role.sql`. Crea el rol de aplicación sin privilegios administrativos y las políticas RLS del esquema privado.
4. Asignar al rol una contraseña larga y única. Puede hacerse desde una sesión administrativa de psql con `\password valentina_api`. Alternativamente, ejecutar SOLO en SQL Editor, reemplazando el marcador: `ALTER ROLE valentina_api WITH PASSWORD 'REEMPLAZAR_POR_UNA_CLAVE_LARGA_Y_UNICA';`. No guardar la consulta con la contraseña real en el proyecto local.
5. En Connect, copiar los datos del **Session pooler**, puerto 5432. La API es un servidor persistente. Para este rol, el usuario del pooler es `valentina_api.REFERENCIA_DEL_PROYECTO`; usar el host que indique Supabase. La contraseña es la del rol, no la del usuario `postgres`. Si se usa conexión directa, el usuario es `valentina_api` y el host debe ser accesible desde el servidor.
6. Descargar el certificado raíz de la base desde la configuración de conexión de Supabase. La API verifica TLS; no desactivar la comprobación del certificado. No exponer el esquema `valentina` en la Data API. La aplicación no necesita las claves anon/publishable/service_role.

## 2. Elegir los datos iniciales (una sola alternativa)

**A. Conservar la base SQLite actual:** NO ejecutar `server/seed.sql`. Seguir el apartado de migración de abajo. Se conservan precios, usuarios, ventas y demás datos de esa base.

**B. Empezar el cliente sin ventas de prueba:** ejecutar todo `server/seed.sql` en SQL Editor, una sola vez. Carga los precios iniciales y opciones, sin ventas, clientes ni contraseñas de prueba. Luego crear el administrador según el apartado 4.

No ejecutar el sembrado de precios en cada inicio ni después de importar una base. La API no hace ninguna importación automática al arrancar.

## 3. Variables del servidor

Instalar Node.js 22 o posterior y, en la carpeta principal del proyecto, ejecutar:

```powershell
npm ci --prefix server
Copy-Item server/.env.example server/.env
```

Editar `server/.env` SOLO en esta computadora. Completar:

```dotenv
DATABASE_URL=postgresql://valentina_api.REFERENCIA:CONTRASENA_CODIFICADA@HOST_DEL_SESSION_POOLER:5432/postgres
PGSSLROOTCERT=C:/ruta/al/certificado-supabase.crt
PORT=3001
NODE_ENV=production
ALLOW_LOCAL_DATABASE=0
```

Codificar los caracteres especiales de la contraseña dentro de la URL (por ejemplo, `@` como `%40`). No agregar `sslmode=disable` ni desactivar TLS. `DATABASE_URL` nunca va en `.env` de la raíz ni usa el prefijo `VITE_`. El `.env` de la raíz solo contiene la configuración pública del escritorio.

## 4. Administrador

Si la base migrada ya tiene un administrador activo con contraseña, ingresar con sus credenciales existentes. Si no tiene ninguno, completar temporalmente en `server/.env`:

```dotenv
ADMIN_NAME=Nombre del administrador
ADMIN_EMAIL=correo@empresa.com
ADMIN_PASSWORD=ELEGIR_UNA_CONTRASENA_REAL_DE_AL_MENOS_8_CARACTERES
```

Ejecutar desde la carpeta principal:

```powershell
node --env-file=server/.env server/bootstrap-admin.cjs
```

Quitar después `ADMIN_PASSWORD` del archivo. Este comando rechaza reemplazar un administrador ya habilitado. Los demás usuarios se crean o modifican desde Configuración → Usuarios. Los usuarios inactivos no pueden operar.

## 5. Migrar SQLite, sin duplicar registros

Cerrar todas las aplicaciones locales antes de la exportación definitiva. Mantener una copia de seguridad y no volver a cargar datos en SQLite después del cambio a la base central.

Desde la carpeta principal:

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
& .\node_modules\electron\dist\electron.exe scripts/export-sqlite.cjs "$env:APPDATA\valentina-confecciones-desktop\valentina-confecciones.db" "backups\cliente.migration.json"
Remove-Item Env:ELECTRON_RUN_AS_NODE
node --env-file=server/.env server/import-sqlite.cjs backups/cliente.migration.json --dry-run
node --env-file=server/.env server/import-sqlite.cjs backups/cliente.migration.json
```

Crear la carpeta `backups` antes si no existe. El exportador no sobrescribe archivos existentes: usar otro nombre para una nueva exportación. Lee SQLite en una transacción de solo lectura y verifica integridad. El primer comando de importación valida y revierte, sin dejar datos. El segundo importa en una única transacción y verifica conteos; el destino debe estar vacío y con `schema.sql` ya aplicado. Una huella persistente impide importar el mismo archivo por segunda vez. Nunca se ejecuta desde el inicio de la aplicación.

Todos los registros originales se archivan en `migration_source_rows`, también las tablas antiguas desconocidas. Las columnas heredadas adicionales quedan en `legacy_extra`. Los campos con nombres antiguos se mapean sin descartar su valor original. Los IDs y secuencias se conservan. El stock importado se conserva exactamente como estaba; después se aplican los cambios de nuevas ventas o diferencias al editar las anteriores. No se vuelven a descontar todas las ventas históricas.

La exportación contiene datos personales y hashes de contraseñas: guardarla en un lugar privado. Está excluida del repositorio y del EXE.

## 6. Publicar la API (ejemplo con Render)

Se necesita un backend accesible por HTTPS, además de Supabase. La configuración está preparada para Docker; no se publicó ningún servicio automáticamente.

1. Subir el código a un repositorio privado, excluyendo `.env`, `backups`, `release` y exportaciones. No subir la base SQLite.
2. En Render, crear un Web Service desde ese repositorio. Usar **Root Directory: `server`**, runtime Docker, Dockerfile `Dockerfile` relativo a esa carpeta. Para el cliente, elegir un servicio que no se suspenda por inactividad; revisar las condiciones del plan antes de contratarlo.
3. Agregar como variables secretas `DATABASE_URL`, `NODE_ENV=production` y `ALLOW_LOCAL_DATABASE=0`. Render aporta `PORT`; el programa lo utiliza. No agregar credenciales como argumentos de construcción de Docker.
4. Agregar el certificado como Secret File, por ejemplo `supabase-root.crt`. Configurar `PGSSLROOTCERT=/etc/secrets/supabase-root.crt`.
5. Configurar Health Check Path `/health`. Desplegar. Abrir `https://DIRECCION-DEL-SERVICIO/health`: debe mostrar `{"ok":true}`.
6. Guardar la URL HTTPS pública. Es lo único que tendrá el instalador para encontrar el servidor.

Alternativamente se puede ejecutar el contenedor en otro proveedor que entregue HTTPS y variables secretas. No se necesita disco persistente para la API: PostgreSQL guarda los datos.

## 7. Probar primero en esta computadora

Para probar contra el backend local conectado al proyecto Supabase:

```powershell
node --env-file=server/.env server/index.cjs
```

En otra terminal, copiar `.env.example` a `.env` y completar:

```dotenv
VALENTINA_DATA_MODE=cloud
VALENTINA_API_URL=http://127.0.0.1:3001
```

Ejecutar `npm run dev`. Reiniciar Electron completo después de cambiar estas variables. El HTTP local está permitido solo en desarrollo; el instalador exige HTTPS. Para probar directamente contra el servicio publicado, usar su URL HTTPS en `VALENTINA_API_URL`.

Ingresar con el administrador central. La indicación de conexión muestra un identificador corto de base compartida. En modo cloud no se crea ni abre la base SQLite para guardar operaciones. Para volver a usar la edición local, configurar explícitamente `VALENTINA_DATA_MODE=local`; ese modo no comparte información y no debe distribuirse como solución multi-PC.

Verificaciones automatizadas disponibles:

```powershell
npm test --prefix server
npx tsc --noEmit --ignoreDeprecations 5.0
npm run build
node server/check-electron.cjs
```

Las pruebas usan PostgreSQL local mediante PGlite y dos clientes HTTP independientes. La prueba de Electron utiliza una carpeta temporal, abre una ventana oculta y no usa la base real. Esto no sustituye la prueba final con Supabase y las dos computadoras del cliente.

## 8. Generar el EXE definitivo

Completar en `.env` de la raíz la URL HTTPS REAL de la API publicada y ejecutar:

```powershell
npm run electron:build:cloud
```

Resultado: `release/cloud-cliente-2.0.0/Valentina-Confecciones-Compartido-2.0.0.exe`.

El script rechaza una URL vacía, HTTP o con credenciales. Solo incorpora un `client-config.json` público con modo y URL. Los archivos de servidor, SQL, exportaciones, contraseñas, `.env` y bases de datos no se incluyen. Mantener el dominio de la API estable en futuras actualizaciones.

## 9. Instalar y probar dos computadoras

1. Instalar EXACTAMENTE el mismo EXE Compartido en PC 1 y PC 2. No usar el EXE LOCAL 1.0.3 ni el de VERIFICACION.
2. Ingresar con dos usuarios activos de la misma empresa. Ambas máquinas necesitan Internet.
3. Comprobar que ambas muestran el mismo identificador de base. Para comprobarlo completo, el backend devuelve `database_id` en `sync:estado`; la identificación completa está en el título del indicador al pasar el cursor. También puede consultarse en Supabase: `SELECT database_id,revision FROM valentina.api_clock;`.
4. En PC 1 crear un cliente de prueba. Verificar que aparezca en PC 2 en aproximadamente 4 segundos. Editarlo desde PC 2 y comprobar el cambio en PC 1.
5. Crear un producto con stock 5. Abrirlo para editar en las dos PCs. Guardar desde una y luego intentar guardar el formulario viejo desde la otra: debe rechazarlo, sin pisar la primera edición.
6. Registrar una venta de 2 unidades de ese producto. Comprobar el cliente vinculado, un solo ingreso, el detalle y stock 3 en ambas PCs. Cancelarla: debe retirarse el ingreso y volver el stock a 5.
7. Cortar Internet en una PC e intentar guardar: debe mostrar error, no éxito. Reconectar y reintentar el mismo guardado: comprobar que no quede duplicado.
8. Cerrar ambas aplicaciones y volver a abrirlas: los datos deben seguir presentes. Realizar esta validación antes de empezar a cargar datos reales del cliente.

## Respaldo y restauración central

La copia desde Configuración descarga un JSON de la base central y requiere administrador. No es una copia de la base SQLite de esa PC. Mantener también el respaldo de PostgreSQL que corresponda al plan de Supabase y una copia externa propia.

La restauración central se realiza de manera controlada sobre **un proyecto nuevo y vacío**, para no reemplazar datos mientras otras PCs escriben. El botón local de restauración no modifica la base remota; muestra esta indicación. Aplicar schema.sql y runtime-role.sql al nuevo destino, apuntar el `.env` administrativo temporalmente a ese destino y ejecutar:

```powershell
node --env-file=server/.env server/restore-backup.cjs RUTA-RESPALDO-CENTRAL.json --dry-run
node --env-file=server/.env server/restore-backup.cjs RUTA-RESPALDO-CENTRAL.json
```

Luego detener las escrituras, cambiar `DATABASE_URL` del backend al destino validado y reiniciar la API. Conservar el proyecto anterior. Las PCs mantienen la misma URL de API y vuelven a iniciar sesión. No sobrescribir un proyecto en uso.

## Archivos principales

Modificados: electron-main.cjs, preload.cjs, package.json, package-lock.json, .gitignore, src/electron.d.ts, src/types.ts, src/priceCatalog.ts, App y los componentes que cargan/editan datos. Se conservaron database.cjs, better-sqlite3 y la lógica local.

Nuevos: remote-client.cjs, CloudStatus.tsx, server/ (API, PostgreSQL, seguridad, SQL, importación, respaldo, Docker y pruebas), .env.example, server/.env.example, scripts/export-sqlite.cjs, scripts/build-cloud-installer.cjs y pruebas de Electron. Auditoría y esquema fuente: docs/AUDITORIA-CENTRALIZACION.md y server/schema-source.json. Copia previa del código: backups/antes-centralizacion-20260908.

Fuentes oficiales consultadas:
- https://supabase.com/docs/guides/database/secure-data
- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/database/psql
- https://node-postgres.com/features/ssl
- https://render.com/docs/docker
- https://render.com/docs/web-services
- https://render.com/docs/configure-environment-variables
