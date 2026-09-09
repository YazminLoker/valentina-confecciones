# Instalación de Valentina Confecciones 1.0.3

1. Copiar Valentina-Confecciones-Setup-1.0.3.exe a la computadora del cliente y ejecutarlo.
2. Abrir Valentina Confecciones desde el acceso directo.
3. En el primer inicio, crear la cuenta administradora con nombre, correo y contraseña (mínimo 8 caracteres).
4. En Configuración → Usuarios, crear las cuentas que necesite el cliente.

El instalador incluye la lista de precios inicial. No incluye ventas, clientes ni cuentas de prueba de la computadora de desarrollo.

## Datos y actualizaciones

Los datos se guardan por usuario de Windows en:
%APPDATA%\valentina-confecciones-desktop\valentina-confecciones.db

La base está separada de la carpeta del programa. Esta versión del instalador está configurada para conservarla al actualizar, reinstalar o desinstalar. Los precios y opciones editados no se reponen con sus valores iniciales al reiniciar. Las modificaciones y eliminaciones que una persona confirme dentro del sistema siguen funcionando.

Antes de modificar una base existente al iniciar, se crea una copia automática por día y versión en:
%APPDATA%\valentina-confecciones-desktop\copias-automaticas

Estas copias contienen los datos existentes al inicio; no son copias continuas de cada cambio del día. Al terminar la jornada, usar Crear copia de seguridad en Configuración y guardar el archivo en un pendrive o en otra computadora. La copia del mismo disco no protege contra rotura, robo o formateo del equipo.

Para actualizar: cerrar la aplicación, realizar una copia de seguridad e instalar la nueva versión con el mismo usuario de Windows. No borrar la carpeta de datos. En otra cuenta de Windows o computadora se debe restaurar una copia para acceder a los datos anteriores.

Restaurar una copia reemplaza los datos actuales por los de esa copia; hacerlo solo cuando corresponda. El sistema guarda una copia previa antes de restaurar y exige permisos de administrador.
