import { useCloudRevision } from './components/CloudStatus'
import { useSession } from './components/AuthGate'
import { useState, useRef, useEffect, useMemo } from 'react'
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  ArrowUpDown,
  BarChart3,
  Settings,
  Bell,
  Search,
  ChevronDown,
  LogOut,
  AlertTriangle,
  Clock,
  DollarSign,
  PackageX,
  TrendingDown,
  CheckCircle,
  X
} from 'lucide-react'

import logo from '@/imports/Logo_Valentina_Confecciones.png'

import type {
  Section,
  Product,
  Client,
  Sale,
  FinanceEntry
} from './types'


import Dashboard from './components/Dashboard'
import UsersSettings from './components/UsersSettings'
import Products from './components/Products'
import Sales from './components/Sales'
import Clients from './components/Clients'
import Finance from './components/Finance'
import Reports from './components/Reports'

// ─────────────────────────────────────────────────────────────
// MENÚ
// ─────────────────────────────────────────────────────────────

const NAV_ITEMS: {
  key: Section
  label: string
  icon: React.ComponentType<{
    size?: number
    color?: string
  }>
}[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard
  },
  {
    key: 'products',
    label: 'Productos',
    icon: Package
  },
  {
    key: 'sales',
    label: 'Ventas',
    icon: ShoppingCart
  },
  {
    key: 'clients',
    label: 'Clientes / Empresas',
    icon: Users
  },
  {
    key: 'finance',
    label: 'Ingresos y Egresos',
    icon: ArrowUpDown
  },
  {
    key: 'reports',
    label: 'Reportes',
    icon: BarChart3
  },
  {
    key: 'config',
    label: 'Configuración',
    icon: Settings
  }
]

// ─────────────────────────────────────────────────────────────
// FORMATOS
// ─────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0
  }).format(n)

const today =
  new Date().toLocaleDateString(
    'es-AR',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }
  )

// ─────────────────────────────────────────────────────────────
// NOTIFICACIONES
// ─────────────────────────────────────────────────────────────

type Notif = {
  id: string

  type:
    | 'danger'
    | 'warning'
    | 'info'
    | 'success'

  icon: React.ComponentType<{
    size?: number
    color?: string
  }>

  title: string
  detail: string

  section?: Section
}

function useNotifications(
  products: Product[],
  sales: Sale[],
  finance: FinanceEntry[]
) {
  return useMemo<Notif[]>(() => {
    const notifs: Notif[] = []

    // ─────────────────────────────────────
    // SIN STOCK
    // ─────────────────────────────────────

    const outOfStock =
      products.filter(
        p => p.stock === 0
      )

    outOfStock.forEach(
      product => {
        notifs.push({
          id:
            `no-stock-${product.id}`,

          type:
            'danger',

          icon:
            PackageX,

          title:
            'Sin stock',

          detail:
            `${product.name} no tiene unidades disponibles.`,

          section:
            'products'
        })
      }
    )

    // ─────────────────────────────────────
    // STOCK BAJO
    // ─────────────────────────────────────

    const lowStock =
      products.filter(
        p =>
          p.stock > 0 &&
          p.stock < 10
      )

    lowStock.forEach(
      product => {
        notifs.push({
          id:
            `low-stock-${product.id}`,

          type:
            'warning',

          icon:
            AlertTriangle,

          title:
            'Stock bajo',

          detail:
            `${product.name} tiene solo ${product.stock} unidad${product.stock > 1 ? 'es' : ''}.`,

          section:
            'products'
        })
      }
    )

    // ─────────────────────────────────────
    // VENTAS PENDIENTES
    // ─────────────────────────────────────

    const pendientes =
      sales.filter(
        sale =>
          sale.status ===
          'Pendiente'
      )

    if (
      pendientes.length >
      0
    ) {
      const total =
        pendientes.reduce(
          (acc, sale) =>
            acc +
            sale.debt,
          0
        )

      notifs.push({
        id:
          'ventas-pendientes',

        type:
          'warning',

        icon:
          Clock,

        title:
          `${pendientes.length} venta${pendientes.length > 1 ? 's' : ''} sin cobrar`,

        detail:
          `Deuda total pendiente: ${fmt(total)}.`,

        section:
          'sales'
      })
    }

    // ─────────────────────────────────────
    // VENTAS PARCIALES
    // ─────────────────────────────────────

    const parciales =
      sales.filter(
        sale =>
          sale.status ===
          'Parcial'
      )

    if (
      parciales.length >
      0
    ) {
      const totalDeuda =
        parciales.reduce(
          (acc, sale) =>
            acc +
            sale.debt,
          0
        )

      notifs.push({
        id:
          'ventas-parciales',

        type:
          'warning',

        icon:
          DollarSign,

        title:
          `${parciales.length} venta${parciales.length > 1 ? 's' : ''} parcialmente pagadas`,

        detail:
          `Saldo pendiente: ${fmt(totalDeuda)}.`,

        section:
          'sales'
      })
    }

    // ─────────────────────────────────────
    // DESPACHOS PENDIENTES
    // ─────────────────────────────────────

    const sinDespachar =
      sales.filter(
        sale =>
          sale.dispatch ===
            'Pendiente' &&
          sale.status !==
            'Cancelada'
      )

    if (
      sinDespachar.length >
      0
    ) {
      notifs.push({
        id:
          'despachos-pendientes',

        type:
          'info',

        icon:
          Package,

        title:
          `${sinDespachar.length} despacho${sinDespachar.length > 1 ? 's' : ''} pendiente${sinDespachar.length > 1 ? 's' : ''}`,

        detail:
          sinDespachar
            .map(
              sale =>
                sale.clientName
            )
            .join(', '),

        section:
          'sales'
      })
    }

    // ─────────────────────────────────────
    // RESULTADO NEGATIVO
    // ─────────────────────────────────────

    const totalIngresos =
      finance
        .filter(
          entry =>
            entry.type ===
            'Ingreso'
        )
        .reduce(
          (acc, entry) =>
            acc +
            entry.amount,
          0
        )

    const totalEgresos =
      finance
        .filter(
          entry =>
            entry.type ===
            'Egreso'
        )
        .reduce(
          (acc, entry) =>
            acc +
            entry.amount,
          0
        )

    if (
      totalEgresos >
      totalIngresos
    ) {
      notifs.push({
        id:
          'resultado-negativo',

        type:
          'danger',

        icon:
          TrendingDown,

        title:
          'Resultado negativo',

        detail:
          `Los egresos (${fmt(totalEgresos)}) superan los ingresos (${fmt(totalIngresos)}) del período.`,

        section:
          'reports'
      })
    }

    // ─────────────────────────────────────
    // CLIENTE CON MAYOR DEUDA
    // ─────────────────────────────────────

    const clientesConDeuda =
      sales
        .filter(
          sale =>
            sale.debt > 0 &&
            sale.status !==
              'Cancelada'
        )
        .reduce<
          Record<
            string,
            {
              name: string
              debt: number
            }
          >
        >(
          (
            acc,
            sale
          ) => {
            const key =
              sale.clientId ||
              sale.clientName

            if (
              !acc[key]
            ) {
              acc[key] = {
                name:
                  sale.clientName,

                debt:
                  0
              }
            }

            acc[key].debt +=
              sale.debt

            return acc
          },
          {}
        )

    const topDeudor =
      Object
        .values(
          clientesConDeuda
        )
        .sort(
          (a, b) =>
            b.debt -
            a.debt
        )[0]

    if (
      topDeudor
    ) {
      notifs.push({
        id:
          'top-deudor',

        type:
          'info',

        icon:
          Users,

        title:
          'Mayor deuda de cliente',

        detail:
          `${topDeudor.name} adeuda ${fmt(topDeudor.debt)}.`,

        section:
          'clients'
      })
    }

    // ─────────────────────────────────────
    // TODO OK
    // ─────────────────────────────────────

    if (
      notifs.filter(
        notif =>
          notif.type ===
          'danger'
      ).length === 0
    ) {
      notifs.push({
        id:
          'ok',

        type:
          'success',

        icon:
          CheckCircle,

        title:
          'Sin alertas críticas',

        detail:
          'Todo en orden por el momento.'
      })
    }

    return notifs
  }, [
    products,
    sales,
    finance
  ])
}

// ─────────────────────────────────────────────────────────────
// ESTILOS DE NOTIFICACIONES
// ─────────────────────────────────────────────────────────────

const TYPE_STYLE: Record<
  Notif['type'],
  {
    bg: string
    border: string
    icon: string
    badge: string
  }
> = {
  danger: {
    bg:
      '#FEF2F2',
    border:
      '#FECACA',
    icon:
      '#EF4444',
    badge:
      '#EF4444'
  },

  warning: {
    bg:
      '#FFFBEB',
    border:
      '#FDE68A',
    icon:
      '#F59E0B',
    badge:
      '#F59E0B'
  },

  info: {
    bg:
      '#EFF6FF',
    border:
      '#BFDBFE',
    icon:
      '#3B82F6',
    badge:
      '#3B82F6'
  },

  success: {
    bg:
      '#F0FDF4',
    border:
      '#BBF7D0',
    icon:
      '#22C55E',
    badge:
      '#22C55E'
  }
}

// ═══════════════════════════════════════════════════════════════
// APP
// ═══════════════════════════════════════════════════════════════

export default function App() {
  const cloudRevision = useCloudRevision()
  const session = useSession()
  const [optionsRevision, setOptionsRevision] = useState(0)
  useEffect(() => {
    const refresh = () => setOptionsRevision(r => r + 1)
    window.addEventListener('shared-options-changed', refresh)
    return () => window.removeEventListener('shared-options-changed', refresh)
  }, [])


  const [company, setCompany] = useState<Company>({
  nombre: 'Valentina Confecciones',
  cuit: '',
  direccion: '',
  telefono: '',
  logo: ''
})

  const [
    section,
    setSection
  ] =
    useState<Section>(
      'dashboard'
    )


  useEffect(() => {
  let mounted = true

  async function cargarEmpresa() {
    if (section === 'config') return
    try {
      const empresaDB =
        await window.electronAPI.empresa.obtener()

      if (!mounted) {
        return
      }

      setCompany({
        _version: empresaDB._version,
        nombre:
          empresaDB.nombre ||
          'Valentina Confecciones',

        cuit:
          empresaDB.cuit || '',

        direccion:
          empresaDB.direccion || '',

        telefono:
          empresaDB.telefono || '',

        logo:
          empresaDB.logo || ''
      })
    } catch (error) {
      console.error(
        'Error cargando datos de la empresa:',
        error
      )
    }
  }

  cargarEmpresa()

  return () => {
    mounted = false
  }
}, [cloudRevision, section])

  // ───────────────────────────────────────────────────────────
  // PRODUCTOS AHORA VIENEN DE SQLITE
  // ───────────────────────────────────────────────────────────

  const [
    products,
    setProducts
  ] =
    useState<Product[]>(
      []
    )

  // Por ahora estos siguen usando data.ts.
  // Después también los pasamos a SQLite.

  const [
    clients,
    setClients
  ] =
    useState<Client[]>(
      []
    )

    const [
    sales,
    setSales
  ] =
    useState<Sale[]>(
      []
    )

  const [
    finance,
    setFinance
  ] =
    useState<
      FinanceEntry[]
    >(
      []
    )

  const [
    notifOpen,
    setNotifOpen
  ] =
    useState(false)

  const [
    dismissed,
    setDismissed
  ] =
    useState<
      Set<string>
    >(
      new Set()
    )

  const notifRef =
    useRef<HTMLDivElement>(
      null
    )



  // ═══════════════════════════════════════════════════════════
  // CARGAR PRODUCTOS DESDE SQLITE
  // ═══════════════════════════════════════════════════════════

  useEffect(() => {
    let mounted =
      true

    async function cargarProductos() {
      try {
        if (
          !window
            .electronAPI
            ?.productos
        ) {
          console.error(
            'electronAPI.productos no está disponible. Revisá preload.cjs.'
          )

          return
        }

        const productosDB =
          await window
            .electronAPI
            .productos
            .obtener()

        if (!mounted) {
          return
        }

        const productosFormateados:
          Product[] =
          productosDB.map(
            producto => ({
              description: producto.descripcion || '',
              _version: producto._version,
              id:
                String(
                  producto.id
                ),

              name:
                producto.nombre ||
                '',

              category:
                producto.categoria ||
                '',

              material:
                producto.material ||
                '',

              color:
                producto.color ||
                '',

              priceBase:
                Number(
                  producto
                    .precio_sin_iva
                ) || 0,

              ivaPercent:
                Number(
                  producto
                    .iva_porcentaje
                ) || 21,

              priceFinal:
                Number(
                  producto
                    .precio_con_iva
                ) || 0,

              stock:
                Number(
                  producto.stock
                ) || 0,

              updatedAt:
                producto.updated_at
                  ? String(
                      producto
                        .updated_at
                    ).slice(
                      0,
                      10
                    )
                  : new Date()
                      .toISOString()
                      .split(
                        'T'
                      )[0]
            })
          )

        setProducts(
          productosFormateados
        )

        console.log(
          'Productos cargados desde SQLite:',
          productosFormateados
        )
      } catch (
        error
      ) {
        console.error(
          'Error cargando productos desde SQLite:',
          error
        )
      }
    }

    cargarProductos()

    return () => {
      mounted =
        false
    }
  }, [cloudRevision])

  // ═══════════════════════════════════════════════════════════
  // CARGAR INGRESOS Y EGRESOS DESDE SQLITE
  // ═══════════════════════════════════════════════════════════

  useEffect(() => {
    let mounted =
      true

    async function cargarMovimientos() {
      try {
        const movimientosDB =
          await window
            .electronAPI
            .movimientos
            .obtener()

        if (!mounted) {
          return
        }

        const movimientosFormateados:
          FinanceEntry[] =
          movimientosDB.map(
            movimiento => ({
              _version: movimiento._version,
              saleId: movimiento.venta_id == null ? undefined : String(movimiento.venta_id),
              id:
                String(
                  movimiento.id
                ),

              date:
                movimiento.fecha
                  ? String(
                      movimiento.fecha
                    ).slice(
                      0,
                      10
                    )
                  : '',

              concept:
                movimiento.concepto ||
                '',

              type:
                movimiento.tipo ===
                  'Egreso'
                  ? 'Egreso'
                  : 'Ingreso',

              category:
                movimiento.categoria ||
                '',

              payMethod:
                movimiento.metodo_pago ||
                '',

              amount:
                Number(
                  movimiento.monto
                ) || 0,

              notes:
                movimiento.descripcion ||
                ''
            })
          )

        setFinance(
          movimientosFormateados
        )
      } catch (error) {
        console.error(
          'Error cargando ingresos y egresos desde SQLite:',
          error
        )
      }
    }

    cargarMovimientos()

    return () => {
      mounted =
        false
    }
  }, [optionsRevision, sales, cloudRevision])

  // ═══════════════════════════════════════════════════════════
  // CARGAR CLIENTES DESDE SQLITE
  // ═══════════════════════════════════════════════════════════

  useEffect(() => {
    let mounted =
      true

    async function cargarClientes() {
      try {
        const clientesDB =
          await window
            .electronAPI
            .clientes
            .obtener()

        if (!mounted) {
          return
        }

        const clientesFormateados:
          Client[] =
          clientesDB.map(
            cliente => ({
              _version: cliente._version,
              id:
                String(
                  cliente.id
                ),

              name:
                cliente.nombre ||
                '',

              contact:
                cliente.empresa ||
                '',

              phone:
                cliente.telefono ||
                '',

              email:
                cliente.email ||
                '',

              cuit:
                cliente.cuit ||
                '',
              
              province:
                cliente.provincia ||
                '',

              salesCount:
                Number(
                  cliente.ventas_count
                ) || 0,

              totalBought:
                Number(
                  cliente.total_comprado
                ) || 0,

              totalDebt:
                Number(
                  cliente.deuda_total
                ) || 0,

            })
          )

        setClients(
          clientesFormateados
        )
      } catch (error) {
        console.error(
          'Error cargando clientes desde SQLite:',
          error
        )
      }
    }

    cargarClientes()

    return () => {
      mounted =
        false
    }
  }, [sales, cloudRevision])

  // ═══════════════════════════════════════════════════════════
  // CARGAR VENTAS DESDE SQLITE
  // ═══════════════════════════════════════════════════════════

  useEffect(() => {
    let mounted =
      true

    async function cargarVentas() {
      try {
        if (
          !window
            .electronAPI
            ?.ventas
        ) {
          console.error(
            'electronAPI.ventas no está disponible. Revisá preload.cjs.'
          )

          return
        }

        const ventasDB =
          await window
            .electronAPI
            .ventas
            .obtener()

        if (!mounted) {
          return
        }

        const ventasFormateadas:
          Sale[] =
          ventasDB.map(
            venta => ({
              _version: venta._version,
              id:
                String(
                  venta.id
                ),

              date:
                venta.fecha
                  ? String(
                      venta.fecha
                    ).slice(
                      0,
                      10
                    )
                  : '',

              clientId:
                venta.cliente_id == null
                  ? ''
                  : String(
                      venta.cliente_id
                    ),

              clientName:
                venta.cliente_nombre ||
                '',

              contact:
                venta.nombre_empresa ||
                '',

              seller:
                venta.vendedor ||
                '',

              type:
                venta.tipo_venta ||
                '',

              invoiceNo:
                venta.numero_factura ||
                '',

              items:
                Array.isArray(
                  venta.items
                )
                  ? venta.items.map(
                      (item: any) => ({
                        productId:
                          item.producto_id == null
                            ? ''
                            : String(
                                item.producto_id
                              ),

                        productName:
                          item.producto_nombre ||
                          '',

                        category:
                          item.categoria ||
                          '',

                        material:
                          item.material ||
                          '',

                        color:
                          item.color ||
                          '',

                        personalizationType:
                          item.tipo_personalizacion ||
                          'Sin personalización',

                        placement:
                          item.ubicacion_personalizacion ||
                          'Corazón',

                        extraLogos:
                          Number(
                            item.logos_extra
                          ) || 0,

                        garmentPrice:
                          Number(
                            item.precio_prenda
                          ) || 0,

                        personalizationPrice:
                          Number(
                            item.precio_personalizacion
                          ) || 0,

                        extraLogosPrice:
                          Number(
                            item.precio_logos_extra
                          ) || 0,

                        qty:
                          Number(
                            item.cantidad
                          ) || 1,

                        unitPriceBase:
                          Number(
                            item.precio_unitario_sin_iva
                          ) || 0,

                        ivaPercent:
                          Number(
                            item.iva_porcentaje
                          ) || 0,

                        unitPriceFinal:
                          Number(
                            item.precio_unitario_final
                          ) || 0,

                        subtotal:
                          Number(
                            item.subtotal
                          ) || 0
                      })
                    )
                  : [],

              subtotal:
                Number(
                  venta.subtotal
                ) || 0,

              iva:
                Number(
                  venta.iva
                ) || 0,

              total:
                Number(
                  venta.total
                ) || 0,

              advance:
                Number(
                  venta.anticipo
                ) || 0,

              debt:
                Number(
                  venta.deuda
                ) || 0,

              status:
                (venta.estado ||
                  'Pendiente') as Sale['status'],

              dispatch:
                (venta.estado_despacho ||
                  'Pendiente') as Sale['dispatch'],

              shippingMethod:
                venta.metodo_despacho ||
                '',

              payMethod:
                venta.metodo_pago ||
                '',

              notes:
                venta.observaciones ||
                ''
            })
          )

        setSales(
          ventasFormateadas
        )

        console.log(
          'Ventas cargadas desde SQLite:',
          ventasFormateadas
        )
      } catch (
        error
      ) {
        console.error(
          'Error cargando ventas desde SQLite:',
          error
        )
      }
    }

    cargarVentas()

    return () => {
      mounted =
        false
    }
  }, [optionsRevision, cloudRevision])

  // ═══════════════════════════════════════════════════════════
  // NOTIFICACIONES
  // ═══════════════════════════════════════════════════════════

  const allNotifs =
    useNotifications(
      products,
      sales,
      finance
    )

  const visibleNotifs =
    allNotifs.filter(
      notif =>
        !dismissed.has(
          notif.id
        )
    )

  const urgentCount =
    visibleNotifs.filter(
      notif =>
        notif.type ===
          'danger' ||
        notif.type ===
          'warning'
    ).length

  // ───────────────────────────────────────────────────────────
  // CERRAR PANEL DE NOTIFICACIONES
  // ───────────────────────────────────────────────────────────

  useEffect(() => {
    function handleClick(
      e: MouseEvent
    ) {
      if (
        notifRef.current &&
        !notifRef.current.contains(
          e.target as Node
        )
      ) {
        setNotifOpen(
          false
        )
      }
    }

    document.addEventListener(
      'mousedown',
      handleClick
    )

    return () =>
      document.removeEventListener(
        'mousedown',
        handleClick
      )
  }, [])

  function dismiss(
    id: string
  ) {
    setDismissed(
      current =>
        new Set([
          ...current,
          id
        ])
    )
  }

  function navigate(
    target?: Section
  ) {
    if (
      target
    ) {
      setSection(
        target
      )

      setNotifOpen(
        false
      )
    }
  }

  // ═══════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════

  return (
    <div
      style={{
        display:
          'flex',

        height:
          '100vh',

        background:
          '#F7F6FB',

        overflow:
          'hidden',

        fontFamily:
          "'Inter', sans-serif"
      }}
    >

      {/* ═══════════════════════════════════════════════════════
          SIDEBAR
      ═══════════════════════════════════════════════════════ */}

      <aside
        style={{
          width:
            240,

          minWidth:
            240,

          background:
            '#FFFFFF',

          borderRight:
            '1px solid #E5E0F5',

          display:
            'flex',

          flexDirection:
            'column',

          height:
            '100vh',

          flexShrink:
            0
        }}
      >

        {/* LOGO */}

        <div
          style={{
            padding:
              '18px 20px 16px',

            borderBottom:
              '1px solid #F0EAF8'
          }}
        >

          <div
            style={{
              display:
                'flex',

              alignItems:
                'center',

              gap:
                10
            }}
          >

            <img
              src={company.logo || logo}
              alt={company.nombre}


              style={{
                width:
                  40,

                height:
                  40,

                objectFit:
                  'contain',

                flexShrink:
                  0
              }}
            />

            <div>

              <p
                style={{
                  color:
                    '#1E1535',

                  fontSize:
                    13,

                  fontWeight:
                    700,

                  lineHeight:
                    1.2
                }}
              >
                {company.nombre}
              </p>

            </div>

          </div>

        </div>

        {/* NAVEGACIÓN */}

        <nav
          style={{
            flex:
              1,

            padding:
              '16px 12px',

            overflowY:
              'auto'
          }}
        >

          <p
            style={{
              color:
                '#C4B5FD',

              fontSize:
                9,

              fontWeight:
                700,

              letterSpacing:
                '0.08em',

              padding:
                '0 8px',

              marginBottom:
                8,

              textTransform:
                'uppercase'
            }}
          >
            Menú principal
          </p>

          {NAV_ITEMS.map(
            item => {
              const active =
                section ===
                item.key

              return (
                <button
                  key={
                    item.key
                  }

                  onClick={() =>
                    setSection(
                      item.key
                    )
                  }

                  style={{
                    width:
                      '100%',

                    display:
                      'flex',

                    alignItems:
                      'center',

                    gap:
                      10,

                    padding:
                      '9px 10px',

                    borderRadius:
                      9,

                    marginBottom:
                      2,

                    background:
                      active
                        ? '#EDE9FE'
                        : 'transparent',

                    color:
                      active
                        ? '#6D28D9'
                        : '#6B5E8E',

                    border:
                      'none',

                    cursor:
                      'pointer',

                    textAlign:
                      'left',

                    fontWeight:
                      active
                        ? 600
                        : 400,

                    fontSize:
                      13,

                    transition:
                      'all 0.1s'
                  }}
                >

                  <item.icon
                    size={
                      16
                    }

                    color={
                      active
                        ? '#8B5CF6'
                        : '#9B8EBB'
                    }
                  />

                  {
                    item.label
                  }

                  {active && (
                    <div
                      style={{
                        marginLeft:
                          'auto',

                        width:
                          5,

                        height:
                          5,

                        borderRadius:
                          '50%',

                        background:
                          '#8B5CF6'
                      }}
                    />
                  )}

                </button>
              )
            }
          )}

        </nav>

        {/* USUARIO */}

        <div
          style={{
            padding:
              '14px 16px',

            borderTop:
              '1px solid #F0EAF8'
          }}
        >

          <div
            style={{
              display:
                'flex',

              alignItems:
                'center',

              gap:
                8
            }}
          >

            <div
              style={{
                width:
                  32,

                height:
                  32,

                borderRadius:
                  '50%',

                background:
                  'linear-gradient(135deg, #8B5CF6, #A78BFA)',

                display:
                  'flex',

                alignItems:
                  'center',

                justifyContent:
                  'center',

                flexShrink:
                  0
              }}
            >
              <span
                style={{
                  color:
                    '#FFFFFF',

                  fontSize:
                    12,

                  fontWeight:
                    700
                }}
              >
                {session.user.nombre.split(/\s+/).map(n => n[0]).slice(0,2).join('')}
              </span>
            </div>

            <div
              style={{
                flex:
                  1,

                minWidth:
                  0
              }}
            >

              <p
                style={{
                  color:
                    '#1E1535',

                  fontSize:
                    12,

                  fontWeight:
                    600
                }}
              >
                <button title="Cambiar mi contraseña" onClick={session.account}>{session.user.nombre}</button>
              </p>

              <p
                style={{
                  color:
                    '#9B8EBB',

                  fontSize:
                    10
                }}
              >
                {session.user.rol === 'administrador' ? 'Administrador' : 'Operador'}
              </p>

            </div>

            <button title="Cerrar sesión" aria-label="Cerrar sesión" onClick={session.logout}
              style={{
                color:
                  '#9B8EBB',

                background:
                  'none',

                border:
                  'none',

                cursor:
                  'pointer',

                padding:
                  4
              }}
            >
              <LogOut
                size={
                  14
                }
              />
            </button>

          </div>

        </div>

      </aside>

      {/* ═══════════════════════════════════════════════════════
          CONTENIDO PRINCIPAL
      ═══════════════════════════════════════════════════════ */}

      <div
        style={{
          flex:
            1,

          display:
            'flex',

          flexDirection:
            'column',

          overflow:
            'hidden'
        }}
      >

        {/* TOPBAR */}

        <header
          style={{
            height:
              60,

            background:
              '#FFFFFF',

            borderBottom:
              '1px solid #E5E0F5',

            display:
              'flex',

            alignItems:
              'center',

            padding:
              '0 24px',

            gap:
              16,

            flexShrink:
              0
          }}
        >

          {/* TÍTULO */}

          <div
            style={{
              flex:
                1
            }}
          >

            <h1
              style={{
                color:
                  '#1E1535',

                fontSize:
                  15,

                fontWeight:
                  700,

                margin:
                  0
              }}
            >
              {
                NAV_ITEMS.find(
                  item =>
                    item.key ===
                    section
                )?.label
              }
            </h1>

            <p
              style={{
                color:
                  '#9B8EBB',

                fontSize:
                  11,

                margin:
                  0,

                textTransform:
                  'capitalize'
              }}
            >
              {
                today
              }
            </p>

          </div>

          {/* BUSCADOR */}

          <div
            style={{
              display:
                'flex',

              alignItems:
                'center',

              gap:
                8,

              background:
                '#F7F6FB',

              border:
                '1px solid #E5E0F5',

              borderRadius:
                8,

              padding:
                '6px 12px',

              width:
                220
            }}
          >

            <Search
              size={
                13
              }

              style={{
                color:
                  '#9B8EBB',

                flexShrink:
                  0
              }}
            />

            <input
              placeholder="Buscar..."

              style={{
                background:
                  'transparent',

                border:
                  'none',

                outline:
                  'none',

                fontSize:
                  12,

                color:
                  '#1E1535',

                width:
                  '100%'
              }}
            />

          </div>

          {/* NOTIFICACIONES */}

          <div
            ref={
              notifRef
            }

            style={{
              position:
                'relative'
            }}
          >

            <button
              onClick={() =>
                setNotifOpen(
                  current =>
                    !current
                )
              }

              style={{
                background:
                  notifOpen
                    ? '#EDE9FE'
                    : '#F7F6FB',

                border:
                  `1px solid ${
                    notifOpen
                      ? '#DDD6FE'
                      : '#E5E0F5'
                  }`,

                borderRadius:
                  8,

                padding:
                  '7px 10px',

                cursor:
                  'pointer',

                display:
                  'flex',

                alignItems:
                  'center',

                transition:
                  'all 0.15s'
              }}
            >

              <Bell
                size={
                  15
                }

                style={{
                  color:
                    notifOpen
                      ? '#8B5CF6'
                      : '#6B5E8E'
                }}
              />

            </button>

            {urgentCount >
              0 && (
              <span
                style={{
                  position:
                    'absolute',

                  top:
                    -5,

                  right:
                    -5,

                  background:
                    '#EF4444',

                  color:
                    '#FFFFFF',

                  borderRadius:
                    '50%',

                  minWidth:
                    18,

                  height:
                    18,

                  fontSize:
                    9,

                  fontWeight:
                    800,

                  display:
                    'flex',

                  alignItems:
                    'center',

                  justifyContent:
                    'center',

                  padding:
                    '0 3px',

                  border:
                    '2px solid #FFFFFF'
                }}
              >
                {
                  urgentCount
                }
              </span>
            )}

            {/* DROPDOWN */}

            {notifOpen && (
              <div
                style={{
                  position:
                    'absolute',

                  top:
                    'calc(100% + 10px)',

                  right:
                    0,

                  width:
                    380,

                  background:
                    '#FFFFFF',

                  border:
                    '1px solid #E5E0F5',

                  borderRadius:
                    14,

                  boxShadow:
                    '0 8px 32px rgba(139,92,246,0.12)',

                  zIndex:
                    100,

                  overflow:
                    'hidden'
                }}
              >

                {/* HEADER */}

                <div
                  style={{
                    padding:
                      '14px 18px 12px',

                    borderBottom:
                      '1px solid #F0EAF8',

                    display:
                      'flex',

                    alignItems:
                      'center',

                    justifyContent:
                      'space-between'
                  }}
                >

                  <div>

                    <p
                      style={{
                        color:
                          '#1E1535',

                        fontSize:
                          14,

                        fontWeight:
                          700,

                        margin:
                          0
                      }}
                    >
                      Notificaciones
                    </p>

                    <p
                      style={{
                        color:
                          '#9B8EBB',

                        fontSize:
                          11,

                        margin:
                          '2px 0 0'
                      }}
                    >
                      {
                        visibleNotifs.length
                      }{' '}
                      alerta
                      {
                        visibleNotifs.length !==
                        1
                          ? 's'
                          : ''
                      }{' '}
                      activa
                      {
                        visibleNotifs.length !==
                        1
                          ? 's'
                          : ''
                      }
                    </p>

                  </div>

                  {dismissed.size >
                    0 && (
                    <button
                      onClick={() =>
                        setDismissed(
                          new Set()
                        )
                      }

                      style={{
                        color:
                          '#8B5CF6',

                        fontSize:
                          11,

                        fontWeight:
                          600,

                        background:
                          'none',

                        border:
                          'none',

                        cursor:
                          'pointer'
                      }}
                    >
                      Restaurar
                    </button>
                  )}

                </div>

                {/* LISTA */}

                <div
                  style={{
                    maxHeight:
                      440,

                    overflowY:
                      'auto'
                  }}
                >

                  {visibleNotifs.length ===
                  0 ? (
                    <div
                      style={{
                        padding:
                          32,

                        textAlign:
                          'center'
                      }}
                    >

                      <CheckCircle
                        size={
                          32
                        }

                        color="#22C55E"

                        style={{
                          margin:
                            '0 auto 10px'
                        }}
                      />

                      <p
                        style={{
                          color:
                            '#1E1535',

                          fontWeight:
                            600,

                          fontSize:
                            14,

                          margin:
                            '0 0 4px'
                        }}
                      >
                        Todo en orden
                      </p>

                      <p
                        style={{
                          color:
                            '#9B8EBB',

                          fontSize:
                            12,

                          margin:
                            0
                        }}
                      >
                        No tenés alertas pendientes.
                      </p>

                    </div>
                  ) : (
                    visibleNotifs.map(
                      notif => {
                        const style =
                          TYPE_STYLE[
                            notif.type
                          ]

                        return (
                          <div
                            key={
                              notif.id
                            }

                            style={{
                              display:
                                'flex',

                              gap:
                                12,

                              padding:
                                '12px 18px',

                              borderBottom:
                                '1px solid #F7F6FB',

                              background:
                                '#FFFFFF',

                              cursor:
                                notif.section
                                  ? 'pointer'
                                  : 'default',

                              transition:
                                'background 0.1s'
                            }}

                            onClick={() =>
                              navigate(
                                notif.section
                              )
                            }
                          >

                            {/* ICONO */}

                            <div
                              style={{
                                width:
                                  34,

                                height:
                                  34,

                                borderRadius:
                                  9,

                                flexShrink:
                                  0,

                                background:
                                  style.bg,

                                border:
                                  `1px solid ${style.border}`,

                                display:
                                  'flex',

                                alignItems:
                                  'center',

                                justifyContent:
                                  'center'
                              }}
                            >

                              <notif.icon
                                size={
                                  15
                                }

                                color={
                                  style.icon
                                }
                              />

                            </div>

                            {/* TEXTO */}

                            <div
                              style={{
                                flex:
                                  1,

                                minWidth:
                                  0
                              }}
                            >

                              <p
                                style={{
                                  color:
                                    '#1E1535',

                                  fontSize:
                                    13,

                                  fontWeight:
                                    600,

                                  margin:
                                    '0 0 2px',

                                  lineHeight:
                                    1.3
                                }}
                              >
                                {
                                  notif.title
                                }
                              </p>

                              <p
                                style={{
                                  color:
                                    '#6B5E8E',

                                  fontSize:
                                    11,

                                  margin:
                                    0,

                                  lineHeight:
                                    1.4
                                }}
                              >
                                {
                                  notif.detail
                                }
                              </p>

                              {notif.section && (
                                <p
                                  style={{
                                    color:
                                      '#8B5CF6',

                                    fontSize:
                                      10,

                                    fontWeight:
                                      600,

                                    margin:
                                      '4px 0 0',

                                    textTransform:
                                      'uppercase',

                                    letterSpacing:
                                      '0.04em'
                                  }}
                                >
                                  Ver →
                                </p>
                              )}

                            </div>

                            {/* CERRAR */}

                            <button
                              onClick={e => {
                                e.stopPropagation()

                                dismiss(
                                  notif.id
                                )
                              }}

                              style={{
                                color:
                                  '#C4B5FD',

                                background:
                                  'none',

                                border:
                                  'none',

                                cursor:
                                  'pointer',

                                padding:
                                  '2px 0',

                                flexShrink:
                                  0,

                                alignSelf:
                                  'flex-start'
                              }}
                            >
                              <X
                                size={
                                  13
                                }
                              />
                            </button>

                          </div>
                        )
                      }
                    )
                  )}

                </div>

                {/* FOOTER */}

                {visibleNotifs.length >
                  0 && (
                  <div
                    style={{
                      padding:
                        '10px 18px',

                      borderTop:
                        '1px solid #F0EAF8',

                      display:
                        'flex',

                      justifyContent:
                        'flex-end'
                    }}
                  >

                    <button
                      onClick={() =>
                        setDismissed(
                          new Set(
                            allNotifs.map(
                              notif =>
                                notif.id
                            )
                          )
                        )
                      }

                      style={{
                        color:
                          '#9B8EBB',

                        fontSize:
                          11,

                        fontWeight:
                          600,

                        background:
                          'none',

                        border:
                          'none',

                        cursor:
                          'pointer'
                      }}
                    >
                      Marcar todas como leídas
                    </button>

                  </div>
                )}

              </div>
            )}

          </div>

          {/* EMPRESA */}

          <div
            style={{
              display:
                'flex',

              alignItems:
                'center',

              gap:
                6,

              background:
                '#EDE9FE',

              borderRadius:
                8,

              padding:
                '6px 12px',

              cursor:
                'pointer'
            }}
          >

            <span
              style={{
                color:
                  '#6D28D9',

                fontSize:
                  12,

                fontWeight:
                  600
              }}
            >
              {company.nombre}
            </span>

            <ChevronDown
              size={
                12
              }

              style={{
                color:
                  '#8B5CF6'
              }}
            />

          </div>

        </header>

        {/* ═══════════════════════════════════════════════════════
            CONTENIDO
        ═══════════════════════════════════════════════════════ */}

        <main
          style={{
            flex:
              1,

            overflow:
              'hidden'
          }}
        >

          {section ===
            'dashboard' && (
            <Dashboard
              sales={
                sales
              }

              finance={
                finance
              }
            />
          )}

          {section ===
            'products' && (
            <Products
              products={
                products
              }

              setProducts={
                setProducts
              }
            />
          )}

          {section ===
            'sales' && (
            <Sales
              sales={
                sales
              }

              setSales={
                setSales
              }

              products={
                products
              }

              clients={
                clients
              }
            />
          )}

          {section ===
            'clients' && (
            <Clients
              setSales={setSales}
              clients={
                clients
              }

              setClients={
                setClients
              }

              sales={
                sales
              }
            />
          )}

          {section ===
            'finance' && (
            <Finance
              finance={
                finance
              }

              setFinance={
                setFinance
              }
            />
          )}

          {section ===
            'reports' && (
            <Reports
              sales={
                sales
              }

              finance={
                finance
              }

              clients={
                clients
              }
            />
          )}

          

          {section === 'config' && (
            <ConfigSection
              company={company}
              setCompany={setCompany}
            />
          )}

        </main>

      </div>

    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// CONFIGURACIÓN
// ═══════════════════════════════════════════════════════════════

type Company = Awaited<ReturnType<Window['electronAPI']['empresa']['obtener']>>

interface ConfigSectionProps {
  company: Company
  setCompany: React.Dispatch<React.SetStateAction<Company>>
}

function ConfigSection({ company, setCompany }: ConfigSectionProps) {
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')

  async function guardarEmpresa() {
    setSaving(true)
    setSaveMessage('')
    setSaveError('')
    try {
      const data = { ...company, nombre: company.nombre.trim() || 'Valentina Confecciones', cuit: company.cuit.trim(), direccion: company.direccion.trim(), telefono: company.telefono.trim() }
      const result = await window.electronAPI.empresa.guardar(data)
      if (!result.success) throw new Error('No se pudieron guardar los datos.')
      setCompany({...data, _version: result._version})
      setSaveMessage('Datos de la empresa guardados correctamente.')
    } catch (error) {
      setSaveError('No se pudieron guardar los datos. Intentá nuevamente.')
      console.error('Error guardando empresa:', error)
    } finally {
      setSaving(false)
    }
  }

  const [view, setView] = useState<
    'menu' | 'empresa' | 'usuarios'
  >('menu')

  if (view === 'empresa') {
  const handleLogoChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) return

    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCompany(previous => ({ ...previous, logo: String(reader.result) }))
      }
    }

    reader.readAsDataURL(file)
  }

  return (
    <div className="p-6 overflow-y-auto h-full">
      <button
        onClick={() => setView('menu')}
        style={{
          color: '#7C3AED',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          fontSize: 13,
          marginBottom: 18
        }}
      >
        ← Volver a Configuración
      </button>

      <h2
        style={{
          color: '#1E1535',
          fontSize: 20,
          fontWeight: 700,
          marginBottom: 20
        }}
      >
        Datos de la empresa
      </h2>

      <fieldset disabled={saving}
        style={{
          background: '#FFFFFF',
          border: '1px solid #E5E0F5',
          borderRadius: 12,
          padding: 24,
          maxWidth: 750
        }}
      >
        <div
          style={{
            marginBottom: 24
          }}
        >
          <label
            style={{
              display: 'block',
              fontSize: 12,
              color: '#6B5E8E',
              marginBottom: 8
            }}
          >
            Logo de la empresa
          </label>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20
            }}
          >
            <div
              style={{
                width: 100,
                height: 100,
                borderRadius: 12,
                border: '1px solid #E5E0F5',
                background: '#F9F8FC',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden'
              }}
            >
              <img
                src={company.logo || logo}
                alt={company.nombre}
                style={{
                  maxWidth: '90%',
                  maxHeight: '90%',
                  objectFit: 'contain'
                }}
              />
            </div>

            <div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
              />

              <p
                style={{
                  color: '#9B8EBB',
                  fontSize: 11,
                  marginTop: 8
                }}
              >
                PNG, JPG o WEBP
              </p>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16
          }}
        >
          <div>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                color: '#6B5E8E',
                marginBottom: 6
              }}
            >
              Nombre de la empresa
            </label>

            <input
              value={company.nombre}
              onChange={e => setCompany(previous => ({ ...previous, nombre: e.target.value }))}
              style={{
                width: '100%',
                border: '1px solid #DDD6FE',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 13,
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                color: '#6B5E8E',
                marginBottom: 6
              }}
            >
              CUIT
            </label>

            <input
              value={company.cuit}
              onChange={e => setCompany(previous => ({ ...previous, cuit: e.target.value }))}
              placeholder="XX-XXXXXXXX-X"
              style={{
                width: '100%',
                border: '1px solid #DDD6FE',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 13,
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                color: '#6B5E8E',
                marginBottom: 6
              }}
            >
              Dirección
            </label>

            <input
              value={company.direccion}
              onChange={e => setCompany(previous => ({ ...previous, direccion: e.target.value }))}
              placeholder="Dirección"
              style={{
                width: '100%',
                border: '1px solid #DDD6FE',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 13,
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                color: '#6B5E8E',
                marginBottom: 6
              }}
            >
              Teléfono
            </label>

            <input
              value={company.telefono}
              onChange={e => setCompany(previous => ({ ...previous, telefono: e.target.value }))}
              placeholder="Teléfono"
              style={{
                width: '100%',
                border: '1px solid #DDD6FE',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 13,
                outline: 'none'
              }}
            />
          </div>
        </div>
        <button type="button" onClick={guardarEmpresa} disabled={saving}
          style={{ marginTop: 20, padding: '10px 18px', background: '#7C3AED', color: 'white', border: 0, borderRadius: 8, cursor: 'pointer' }}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
        {saveMessage && <p role="status">{saveMessage}</p>}
        {saveError && <p role="alert" style={{ color: '#B91C1C' }}>{saveError}</p>}
      </fieldset>
    </div>
  )
}
  if (view === 'usuarios') return <UsersSettings onBack={() => setView('menu')} />

  return (
    <div className="p-6 overflow-y-auto h-full">
      <h2
        style={{
          color: '#1E1535'
        }}
        className="text-xl font-bold mb-5"
      >
        Configuración
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            title: 'Datos de la empresa',
            desc: 'Nombre, CUIT, dirección, logo',
            icon: '🏢',
            view: 'empresa' as const
          },
          {
            title: 'Usuarios',
            desc: 'Gestionar usuarios del sistema',
            icon: '👥',
            view: 'usuarios' as const
          }
        ].map(item => (
          <button
            key={item.title}
            onClick={() => setView(item.view)}
            style={{
              background: '#FFFFFF',
              border: '1px solid #E5E0F5',
              borderRadius: 12,
              padding: 20,
              textAlign: 'left',
              cursor: 'pointer',
              transition: 'all 0.1s'
            }}
            className="hover:border-[#A78BFA]"
          >
            <span
              style={{
                fontSize: 24,
                display: 'block',
                marginBottom: 10
              }}
            >
              {item.icon}
            </span>

            <p
              style={{
                color: '#1E1535',
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 4
              }}
            >
              {item.title}
            </p>

            <p
              style={{
                color: '#9B8EBB',
                fontSize: 12
              }}
            >
              {item.desc}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}