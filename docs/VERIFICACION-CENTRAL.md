# Verificación de la versión centralizada

Fecha: 8 de septiembre de 2026.

## Comprobaciones realizadas

- TypeScript y compilación React/Vite: correctos.
- Cinco pruebas automatizadas del backend: correctas. Cubren dos sesiones, conflictos de edición, reintentos de ventas sin duplicación, stock transaccional, permisos, migración y restauración.
- Electron real: inicio de sesión, preload, IPC remoto, creación y consulta de productos correctos. En modo central no se inicializa SQLite.
- Migración de una copia de la base actual hacia PostgreSQL de prueba, con reversión al terminar: correcta. Se verificaron 23 tablas, incluidas 4 ventas, 4 detalles, 3 clientes, 2 productos, 1 movimiento y 2 usuarios. La base original no se modificó ni se subió a un servicio externo.
- Paquete de escritorio 2.0.0: los archivos empaquetados coinciden con el código revisado. No contiene bases de datos, exportaciones, archivos .env ni el backend. La configuración pública contiene únicamente modo y dirección de la API.

Las pruebas PostgreSQL se realizaron con PGlite y las de comunicación con una API HTTP local. Esto no sustituye la prueba final con Supabase y el servidor publicados.

## Pendiente para entregar al cliente

Crear Supabase, ejecutar el esquema y los permisos, elegir entre importar la base existente o cargar únicamente los precios iniciales, publicar la API y generar el instalador con su dirección HTTPS real. Seguir `BASE-COMPARTIDA.md`.

El instalador cuyo nombre contiene `VERIFICACION` usa una dirección inválida intencionalmente. Sirve para verificar el armado del EXE; no debe entregarse al cliente. El instalador 1.0.3 anterior utiliza una base local y tampoco sirve para compartir información entre computadoras.

Antes de la entrega, probar el instalador conectado en dos computadoras, verificar altas, cambios, permisos, interrupciones de conexión y respaldos. Mantener la base SQLite original como respaldo hasta confirmar la migración.
