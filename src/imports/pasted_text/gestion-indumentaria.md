Diseña una aplicación web de gestión comercial y financiera para una empresa de indumentaria.

El objetivo es reemplazar las planillas Excel que utiliza actualmente la empresa por un sistema web moderno, claro, profesional y fácil de usar.

IMPORTANTE:
La interfaz debe estar inspirada en la estructura y la información de las planillas Excel proporcionadas como referencia, pero NO debe copiar literalmente su diseño. Transformar la lógica de las planillas en una experiencia de software profesional.

La aplicación debe estar pensada para escritorio principalmente, pero debe ser responsive.

ESTILO VISUAL:
- Diseño moderno, profesional y minimalista.
- Orientado a una empresa de indumentaria.
- Interfaz limpia y fácil de utilizar.
- Utilizar tarjetas, tablas, gráficos y filtros.
- Mantener una estética elegante y corporativa.
- Usar una paleta clara con tonos neutros y un color principal lavanda/lila inspirado en las planillas actuales.
- Fondos blancos o gris muy claro.
- Bordes suaves y sombras sutiles.
- Tipografía moderna y muy legible.
- Los estados de ventas y movimientos financieros deben utilizar colores visuales fácilmente reconocibles.
- Evitar una interfaz excesivamente cargada.

ESTRUCTURA GENERAL:

Crear un Dashboard principal con un sidebar de navegación lateral.

MENÚ PRINCIPAL:

1. Dashboard
2. Productos
3. Ventas
4. Clientes / Empresas
5. Ingresos y Egresos
6. Reportes
7. Configuración

Agregar en la parte superior:
- Nombre de la empresa
- Usuario actualmente conectado
- Notificaciones
- Buscador global
- Fecha actual

--------------------------------------------------
1. DASHBOARD
--------------------------------------------------

Crear un dashboard financiero y comercial.

En la parte superior mostrar tarjetas con indicadores:

- Ingresos del período
- Egresos del período
- Ganancia / Resultado
- Ventas realizadas
- Ventas pendientes de cobro
- Total adeudado por clientes
- Productos vendidos
- Anticipos recibidos

Agregar filtros globales:

- Hoy
- Esta semana
- Este mes
- Este año
- Rango personalizado

Los filtros deben actualizar todos los gráficos y métricas automáticamente.

GRÁFICOS:

1. Gráfico de Ingresos vs Egresos
   - Gráfico de líneas o barras.
   - Permitir visualizar por día, semana o mes.

2. Evolución de ventas
   - Mostrar cantidad y monto de ventas.

3. Distribución de ingresos por tipo de venta.

4. Ventas por cliente / empresa.

5. Productos más vendidos.

6. Estado de las ventas:
   - Pagada
   - Pendiente
   - Parcialmente pagada
   - Cancelada
   - Despachada / Pendiente de despacho

7. Gráfico de métodos de pago.

8. Gráfico de categorías de egresos.

Mostrar también una sección de "Resumen del período".

Ejemplo:

INGRESOS
$ XX.XXX.XXX

EGRESOS
$ XX.XXX.XXX

RESULTADO
$ XX.XXX.XXX

PENDIENTE DE COBRO
$ XX.XXX.XXX

--------------------------------------------------
2. PRODUCTOS
--------------------------------------------------

Crear una sección para administrar el catálogo de productos de indumentaria.

Mostrar una tabla con:

- Código / SKU
- Producto
- Categoría
- Descripción
- Precio sin IVA
- IVA
- Precio con IVA
- Stock
- Estado
- Última actualización

Agregar botón:

"+ Nuevo producto"

Formulario para crear o editar un producto:

- Código / SKU
- Nombre del producto
- Categoría
- Descripción
- Precio base / precio sin IVA
- Porcentaje de IVA
- Precio final con IVA
- Stock
- Estado
- Imagen del producto opcional

IMPORTANTE:

El sistema debe calcular automáticamente el precio con IVA a partir del precio sin IVA y el porcentaje de IVA.

Ejemplo:

Precio sin IVA: $100.000
IVA: 21%
Precio con IVA: $121.000

También debe permitir modificar el precio sin IVA y recalcular automáticamente el precio final.

Agregar funcionalidad de actualización masiva de precios.

Crear una pantalla llamada:

"Actualización de precios"

Permitir:
- Seleccionar varios productos
- Aumentar precios por porcentaje
- Disminuir precios por porcentaje
- Modificar precios individualmente
- Aplicar actualización masiva
- Ver una previsualización antes de confirmar
- Mostrar precio anterior y nuevo precio

Ejemplo:

Producto | Precio anterior | % actualización | Precio nuevo

Agregar historial de cambios de precios.

--------------------------------------------------
3. VENTAS
--------------------------------------------------

Crear una pantalla principal de ventas.

Mostrar una tabla con los siguientes campos:

- Fecha
- Contacto
- Cliente / Empresa
- Cantidad
- Detalle
- Tipo de venta
- N° de FC
- Monto
- Anticipo
- Deuda
- Estado
- Despacho
- Acciones

Agregar filtros:

- Fecha desde / hasta
- Cliente / empresa
- Tipo de venta
- Estado
- Despacho
- Rango de monto
- Número de factura

Agregar búsqueda por:
- Cliente
- Empresa
- Contacto
- N° de factura
- Producto

Botón:

"+ Registrar venta"

--------------------------------------------------
4. REGISTRAR VENTA
--------------------------------------------------

Crear un formulario completo para registrar una venta.

Campos:

INFORMACIÓN DE LA VENTA

- Fecha
- Cliente / Empresa
- Contacto
- Tipo de venta
- N° de factura
- Observaciones

PRODUCTOS

Permitir agregar múltiples productos a una misma venta.

Cada producto debe mostrar:

- Producto
- Código
- Cantidad
- Precio unitario sin IVA
- IVA
- Precio unitario con IVA
- Subtotal

Calcular automáticamente:

- Subtotal
- IVA
- Total
- Anticipo
- Deuda

La fórmula debe ser:

Deuda = Total - Anticipo

Agregar selección de método de pago.

Agregar estado:

- Pendiente
- Parcialmente pagada
- Pagada
- Cancelada

Agregar estado de despacho:

- Pendiente
- Preparando
- Despachado
- Entregado

Mostrar un resumen visual de la venta antes de guardar.

Botones:

- Guardar venta
- Guardar y registrar pago
- Cancelar

--------------------------------------------------
5. DETALLE DE VENTA
--------------------------------------------------

Al seleccionar una venta, mostrar una pantalla de detalle.

Mostrar:

Número de venta / factura
Fecha
Cliente / Empresa
Contacto
Estado
Estado de despacho

Detalle de productos:

Producto | Cantidad | Precio | Subtotal

Resumen financiero:

Subtotal
IVA
Total
Anticipo
Deuda
Estado de pago

Agregar timeline:

Venta registrada
Anticipo recibido
Pago completado
Preparación
Despacho
Entrega

Permitir:
- Editar venta
- Registrar nuevo pago
- Cambiar estado
- Cambiar estado de despacho
- Imprimir / descargar comprobante

--------------------------------------------------
6. CLIENTES / EMPRESAS
--------------------------------------------------

Crear módulo de clientes y empresas.

Tabla:

- Nombre / Razón social
- Contacto
- Teléfono
- Email
- CUIT
- Cantidad de ventas
- Total comprado
- Deuda actual
- Estado

Crear perfil individual del cliente.

Mostrar:

- Información de contacto
- Historial de ventas
- Total comprado
- Total pagado
- Total adeudado
- Última compra

Agregar gráficos pequeños de evolución de compras.

--------------------------------------------------
7. INGRESOS Y EGRESOS
--------------------------------------------------

Crear módulo para registrar movimientos financieros.

Separar:

INGRESOS
EGRESOS

Crear tabla:

- Fecha
- Concepto
- Tipo
- Categoría
- Medio de pago
- Monto
- Observaciones

Categorías configurables.

Tomar como referencia las categorías existentes en las planillas:

INGRESOS:
- Pago cliente

EGRESOS:
- Gastos en servicios
- Gastos de oficina / operativos
- Campaña Meta
- Gastos personales
- Proveedor DTF
- Proveedor matrices
- Proveedor remieras y chombas
- Proveedor gorras
- Pago a proveedor
- Honorarios personal
- Tarjeta de crédito

Permitir agregar, editar y eliminar categorías desde Configuración.

MEDIOS DE PAGO:

- Mercado Pago
- Efectivo
- Tarjeta de débito
- Transferencia bancaria
- Débito bancario

Permitir agregar nuevos medios de pago.

--------------------------------------------------
8. REPORTES
--------------------------------------------------

Crear una sección de reportes con análisis financieros.

Filtros:

- Día
- Semana
- Mes
- Año
- Rango personalizado

Mostrar:

REPORTE DE INGRESOS

- Total ingresos
- Ingresos por día
- Ingresos por mes
- Ingresos por cliente
- Ingresos por tipo de venta
- Ingresos por medio de pago

REPORTE DE EGRESOS

- Total egresos
- Egresos por categoría
- Egresos por proveedor
- Egresos por medio de pago
- Evolución mensual

REPORTE DE RESULTADO

Ingresos - Egresos = Resultado

Mostrar gráficos:

- Ingresos vs Egresos
- Resultado mensual
- Distribución de egresos
- Distribución de ingresos
- Evolución de ventas

Permitir exportar reportes a:
- Excel
- PDF

--------------------------------------------------
9. INFORME ANUAL
--------------------------------------------------

Crear una pantalla similar conceptualmente al informe anual de Excel.

Mostrar:

"Informe anual"

Indicadores:

- Mes con mayor ingreso
- Mes con mayor gasto
- Mes con mayor ahorro / resultado
- Total ingresos
- Total egresos
- Resultado anual

Crear gráfico mensual:

ENERO
FEBRERO
MARZO
ABRIL
MAYO
JUNIO
JULIO
AGOSTO
SEPTIEMBRE
OCTUBRE
NOVIEMBRE
DICIEMBRE

Comparar:

INGRESOS
EGRESOS
RESULTADO

Agregar gráfico circular:

INGRESOS vs EGRESOS

Agregar posibilidad de seleccionar otro año.

--------------------------------------------------
10. INFORME MENSUAL
--------------------------------------------------

Crear una vista de informe mensual.

Selector:

MES: [Marzo ▼]
AÑO: [2026 ▼]

Mostrar:

- Total ingresos
- Total egresos
- Resultado
- Total ventas
- Total cobrado
- Total pendiente
- Total anticipos

Mostrar análisis por:

MEDIO DE PAGO

- Mercado Pago
- Efectivo
- Tarjeta de débito
- Transferencia bancaria
- Débito bancario

CATEGORÍA

- Pago cliente
- Gastos en servicios
- Gastos de oficina / operativos
- Campaña Meta
- Gastos personales
- Proveedores
- Honorarios
- Tarjeta de crédito

Agregar gráficos de barras y circulares.

--------------------------------------------------
11. CALENDARIO FINANCIERO
--------------------------------------------------

Agregar una vista calendario donde se puedan visualizar:

- Ventas
- Ingresos
- Egresos
- Pagos pendientes
- Vencimientos
- Despachos

Permitir seleccionar un día y visualizar los movimientos correspondientes.

--------------------------------------------------
12. CONFIGURACIÓN
--------------------------------------------------

Crear sección de configuración.

Opciones:

- Datos de la empresa
- Usuarios
- Roles y permisos
- Categorías
- Medios de pago
- Tipos de venta
- Estados de venta
- Estados de despacho
- IVA
- Configuración de precios
- Configuración de notificaciones

Roles:

ADMINISTRADOR
- Acceso completo

VENDEDOR
- Registrar ventas
- Consultar productos
- Consultar clientes
- Ver información necesaria para ventas

ADMINISTRATIVO
- Gestionar ventas
- Gestionar ingresos y egresos
- Consultar reportes

--------------------------------------------------
13. TIPOS DE VENTA
--------------------------------------------------

Crear una configuración para tipos de venta.

Ejemplos:

- Venta minorista
- Venta mayorista
- Venta a empresa
- Venta online
- Venta personalizada

Permitir agregar nuevos tipos.

--------------------------------------------------
14. EXPERIENCIA DE USUARIO
--------------------------------------------------

La aplicación debe reducir al mínimo la carga manual de información.

Cuando se seleccione un producto en una venta:

- Cargar automáticamente su precio actual.
- Calcular IVA automáticamente.
- Calcular subtotal.
- Actualizar el total de la venta.

Cuando se ingrese un anticipo:

Deuda = Total - Anticipo

Cuando se registre el pago completo:

Estado = PAGADA

Cuando una venta tenga una deuda:

Estado = PENDIENTE o PARCIALMENTE PAGADA

Los indicadores y gráficos deben actualizarse automáticamente después de registrar o modificar información.

Crear estados vacíos, estados de carga, mensajes de éxito y mensajes de error.

Ejemplo:

"Venta registrada correctamente"

"Producto actualizado correctamente"

"Precios actualizados correctamente"

--------------------------------------------------
15. DISEÑO DE TABLAS
--------------------------------------------------

Las tablas deben ser profesionales y permitir:

- Ordenar columnas
- Filtrar
- Buscar
- Paginar
- Ver detalle
- Editar
- Eliminar
- Exportar

Utilizar badges para estados.

Ejemplo:

PAGADA → verde
PENDIENTE → amarillo
PARCIAL → naranja
CANCELADA → rojo
DESPACHADA → azul

--------------------------------------------------
16. PANTALLAS A DISEÑAR
--------------------------------------------------

Crear prototipos de alta fidelidad para:

1. Login
2. Dashboard
3. Productos
4. Nuevo producto
5. Editar producto
6. Actualización masiva de precios
7. Historial de precios
8. Ventas
9. Nueva venta
10. Detalle de venta
11. Clientes / Empresas
12. Detalle de cliente
13. Ingresos
14. Egresos
15. Nuevo ingreso / egreso
16. Reportes
17. Informe mensual
18. Informe anual
19. Calendario
20. Configuración
21. Usuarios y permisos
22. Categorías
23. Medios de pago

Crear también modales para:

- Confirmar eliminación
- Registrar pago
- Actualizar precios
- Cambiar estado
- Confirmar despacho

--------------------------------------------------
17. NAVEGACIÓN Y PROTOTIPO
--------------------------------------------------

Crear un prototipo navegable.

El sidebar debe permitir navegar entre todas las secciones.

Los botones:
"Nuevo producto"
"Registrar venta"
"Nuevo cliente"
"Nuevo ingreso"
"Nuevo egreso"

deben abrir sus respectivos formularios.

Las filas de tablas deben poder abrir el detalle correspondiente.

Los filtros deben estar representados visualmente y mostrar cómo cambiarían los datos.

Crear una experiencia coherente de principio a fin.

--------------------------------------------------
OBJETIVO FINAL
--------------------------------------------------

El resultado debe parecer un sistema SaaS profesional de gestión comercial y financiera para una empresa de indumentaria, NO una planilla Excel.

Debe permitir que la empresa deje de depender de múltiples hojas de Excel y pueda:

- Gestionar productos
- Administrar precios
- Actualizar precios masivamente
- Gestionar IVA
- Registrar ventas
- Registrar clientes y empresas
- Registrar anticipos
- Controlar deudas
- Controlar despachos
- Registrar ingresos
- Registrar egresos
- Analizar ventas
- Analizar ingresos y egresos
- Consultar información por día, mes y año
- Generar informes
- Visualizar gráficos
- Exportar información

Priorizar claridad, rapidez de uso, automatización y visualización de información financiera.