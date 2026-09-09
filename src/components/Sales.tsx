import { useCloudRevision } from './CloudStatus'
import { useSession } from './AuthGate'
import SharedOptions, { useSharedOptions } from './SharedOptions'
import { useState, useMemo, useEffect, useRef } from 'react'
import {
  Plus,
  Search,
  Eye,
  Check,
  X,
  Edit2,
  AlertCircle
} from 'lucide-react'

import type {
  Sale,
  SaleItem,
  Product,
  Client,
  PersonalizationType,
  PersonalizationPlacement
} from '../types'

import { SALE_TYPES } from '../data'
import { StatusBadge, DispatchBadge } from './Dashboard'

import initialPrices from '../../data/precios-iniciales.json'
import CatalogSalePicker from './CatalogSalePicker'
import { readCatalogId, priceCatalogItem, moneyRound, type PriceCatalog } from '../priceCatalog'

// ─────────────────────────────────────────────────────────────
// FORMATOS
// ─────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(n)

type View = 'list' | 'form' | 'detail'

// ─────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────

interface Props {
  sales: Sale[]
  setSales: React.Dispatch<React.SetStateAction<Sale[]>>
  products: Product[]
  clients: Client[]
}

// ─────────────────────────────────────────────────────────────
// OPCIONES
// ─────────────────────────────────────────────────────────────



const SHIPPING_METHODS = [
  'BusPack',
  'Correo Argentino',
  'Vía Cargo',
  'Andreani',
  'Puerta a Puerta'
]

const PRODUCT_CATEGORIES = [
  'Gorras',
  'Pantalones',
  'Remeras',
  'Chombas',
  'Chalecos',
  'Camperas',
  'Buzos',
  'Coqueros',
  'Servicio Bordado',
  'Servicio DTF',
  'Metro de DTF'
]

const PRODUCT_MATERIALS = [
  'Algodón',
  'Piqué',
  'Gabardina',
  'Polar',
  'Matelasé',
  'Trucker',
  'Otro'
]

const PERSONALIZATION_TYPES: PersonalizationType[] = [
  'Sin personalización',
  'BORDADO',
  'DTF'
]

const PLACEMENTS: PersonalizationPlacement[] = [
  'Corazón',
  'Corazón + espalda',
  'Corazón + espalda + manga'
]

// ─────────────────────────────────────────────────────────────
// PRECIOS DE PERSONALIZACIÓN
// ─────────────────────────────────────────────────────────────

const PERSONALIZATION_PRICES = {
  BORDADO: {
    'Corazón': 2000,
    'Corazón + espalda': 4000,
    'Corazón + espalda + manga': 5500,
    extraLogo: 1000
  },

  DTF: {
    'Corazón': 1500,
    'Corazón + espalda': 3500,
    'Corazón + espalda + manga': 4800,
    extraLogo: 800
  }
}

// ─────────────────────────────────────────────────────────────
// VENTA VACÍA
// ─────────────────────────────────────────────────────────────

const EMPTY_SALE = {
  date: new Date().toISOString().split('T')[0],

  clientId: '',
  clientName: '',
  contact: '',

  seller: '',

  type: SALE_TYPES[0],
  invoiceNo: '',

  items: [] as SaleItem[],

  advance: 0,

  status: 'Pendiente' as Sale['status'],

  dispatch: 'Pendiente' as Sale['dispatch'],

  shippingMethod: SHIPPING_METHODS[0],

  payMethod: '',

  notes: ''
}

// ─────────────────────────────────────────────────────────────
// ITEM VACÍO
// ─────────────────────────────────────────────────────────────

function createEmptyItem(): SaleItem {
  return {
    productId: '',
    productName: '',

    category: PRODUCT_CATEGORIES[0],
    material: PRODUCT_MATERIALS[0],
    color: '',

    personalizationType: 'Sin personalización',
    placement: 'Corazón',

    extraLogos: 0,

    garmentPrice: 0,
    personalizationPrice: 0,
    extraLogosPrice: 0,

    qty: 1,

    unitPriceBase: 0,
    ivaPercent: 21,
    unitPriceFinal: 0,

    subtotal: 0
  }
}

// ═════════════════════════════════════════════════════════════
// COMPONENTE
// ═════════════════════════════════════════════════════════════

export default function Sales({
  sales,
  setSales,
  products,
  clients
}: Props) {
  const cloudRevision = useCloudRevision()
  const [editVersion, setEditVersion] = useState<number | undefined>()
  const { user: currentUser } = useSession()
  const { names: paymentMethods } = useSharedOptions('metodosPago')
  const [view, setView] = useState<View>('list')
  const [savingSale, setSavingSale] = useState(false)
  const savingSaleRef = useRef(false)
  const requestId = useRef(crypto.randomUUID())
  const [catalog, setCatalog] = useState<PriceCatalog | null>(null)
  useEffect(() => {
    if (view !== 'form') return
    let active = true
    if (!window.electronAPI?.listaPrecios) { setCatalog(initialPrices); return }
    window.electronAPI.listaPrecios.obtener().then(data => { if (active) setCatalog(data) }).catch(() => { if (active) setCatalog(null) })
    return () => { active = false }
  }, [view, cloudRevision])

  const [form, setForm] = useState({
    ...EMPTY_SALE
  })

  useEffect(() => {
    const changed = (event: Event) => {
      const { group, oldName, newName } = (event as CustomEvent).detail || {}
      if (group === 'metodosPago' && oldName) setForm(f => ({ ...f, payMethod: f.payMethod === oldName ? newName : f.payMethod }))
    }
    window.addEventListener('shared-options-changed', changed)
    return () => window.removeEventListener('shared-options-changed', changed)
  }, [])

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [viewingId, setViewingId] =
    useState<string | null>(null)

  const [search, setSearch] = useState('')

  const [filterStatus, setFilterStatus] =
    useState('')

  const [filterType, setFilterType] =
    useState('')

  const [successMsg, setSuccessMsg] =
    useState('')

  // ─────────────────────────────────────────────────────────────
  // FILTROS
  // ─────────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    let arr = sales

    if (search) {
      const term =
        search.toLowerCase()

      arr = arr.filter(
        sale =>
          sale.clientName
            .toLowerCase()
            .includes(term) ||

          (sale.contact || '')
            .toLowerCase()
            .includes(term) ||

          (sale.seller || '')
            .toLowerCase()
            .includes(term) ||

          sale.invoiceNo
            .toLowerCase()
            .includes(term) ||

          (sale.shippingMethod || '')
            .toLowerCase()
            .includes(term)
      )
    }

    if (filterStatus) {
      arr = arr.filter(
        sale =>
          sale.status ===
          filterStatus
      )
    }

    if (filterType) {
      arr = arr.filter(
        sale =>
          sale.type ===
          filterType
      )
    }

    return [...arr].sort(
      (a, b) =>
        b.date.localeCompare(
          a.date
        )
    )
  }, [
    sales,
    search,
    filterStatus,
    filterType
  ])

  // ─────────────────────────────────────────────────────────────
  // NUEVA VENTA
  // ─────────────────────────────────────────────────────────────

  function openCreate() {
    requestId.current = crypto.randomUUID()
    setForm({
      ...EMPTY_SALE,
      payMethod: paymentMethods[0] || '',
      seller: currentUser.nombre,

      date:
        new Date()
          .toISOString()
          .split('T')[0],

      items: []
    })

    setEditingId(null)
    setViewingId(null)

    setView('form')
  }

  // ─────────────────────────────────────────────────────────────
  // DETALLE
  // ─────────────────────────────────────────────────────────────

  function openDetail(id: string) {
    setViewingId(id)
    setView('detail')
  }

  // ─────────────────────────────────────────────────────────────
  // EDITAR VENTA
  // ─────────────────────────────────────────────────────────────

  function openEditSale(
    sale: Sale
  ) {
    requestId.current = crypto.randomUUID()
    setEditVersion(sale._version)
    setForm({
      date:
        sale.date,

      clientId:
        sale.clientId || '',

      clientName:
        sale.clientName || '',

      contact:
        sale.contact || '',

      seller:
        sale.seller || '',

      type:
        sale.type,

      invoiceNo:
        sale.invoiceNo || '',

      items:
        sale.items.map(
          item => ({
            ...item
          })
        ),

      advance:
        sale.advance,

      status:
        sale.status,

      dispatch:
        sale.dispatch,

      shippingMethod:
        sale.shippingMethod ||
        SHIPPING_METHODS[0],

      payMethod:
        sale.payMethod ||
        (paymentMethods[0] || ''),

      notes:
        sale.notes || ''
    })

    setEditingId(
      sale.id
    )

    setViewingId(
      sale.id
    )

    setView(
      'form'
    )
  }

  // ─────────────────────────────────────────────────────────────
  // BUSCAR PRECIO DE PRENDA
  // ─────────────────────────────────────────────────────────────

  function findProductPrice(
  category: string,
  material: string
) {
  return products.find(
    product =>
      (product.category || '')
        .toLowerCase()
        .trim() ===
        category.toLowerCase().trim() &&

      (product.material || '')
        .toLowerCase()
        .trim() ===
        material.toLowerCase().trim()
  )
}

  // ─────────────────────────────────────────────────────────────
  // RECALCULAR ITEM
  // ─────────────────────────────────────────────────────────────

  function calculateItem(
    item: SaleItem
  ): SaleItem {
    if (catalog && readCatalogId(item.productId)) return priceCatalogItem(item, catalog, form.type)
    const matchedProduct =
      findProductPrice(
        item.category,
        item.material
      )

    const garmentPrice =
      matchedProduct?.priceBase ||
      0

    const ivaPercent =
      matchedProduct?.ivaPercent ??
      21

    let personalizationPrice = 0
    let extraLogoUnitPrice = 0

    if (
      item.personalizationType ===
      'BORDADO'
    ) {
      personalizationPrice =
        PERSONALIZATION_PRICES
          .BORDADO[
          item.placement
        ]

      extraLogoUnitPrice =
        PERSONALIZATION_PRICES
          .BORDADO
          .extraLogo
    }

    if (
      item.personalizationType ===
      'DTF'
    ) {
      personalizationPrice =
        PERSONALIZATION_PRICES
          .DTF[
          item.placement
        ]

      extraLogoUnitPrice =
        PERSONALIZATION_PRICES
          .DTF
          .extraLogo
    }

    if (
      item.personalizationType ===
      'Sin personalización'
    ) {
      personalizationPrice =
        0

      extraLogoUnitPrice =
        0
    }

    const extraLogos =
      item.personalizationType ===
      'Sin personalización'
        ? 0
        : Math.max(
            0,
            item.extraLogos
          )

    const extraLogosPrice =
      extraLogos *
      extraLogoUnitPrice

    // PRIMER PRECIO:
    // prenda + personalización + extras

    const unitPriceBase =
      garmentPrice +
      personalizationPrice +
      extraLogosPrice

    const unitPriceFinal =
      moneyRound(
        unitPriceBase *
          (
            1 +
            ivaPercent /
              100
          )
      )

    const subtotal =
      moneyRound(
        item.qty *
          unitPriceFinal
      )

    return {
      ...item,

      productId:
        matchedProduct?.id ||
        '',

      productName:
        matchedProduct?.name ||
        `${item.category} ${item.material}`,

      garmentPrice,

      personalizationPrice,

      extraLogos,

      extraLogosPrice,

      unitPriceBase,

      ivaPercent,

      unitPriceFinal,

      subtotal
    }
  }

  // ─────────────────────────────────────────────────────────────
  // AGREGAR ITEM
  // ─────────────────────────────────────────────────────────────

  function addItem() {
    const empty =
      calculateItem(
        createEmptyItem()
      )

    setForm(
      current => ({
        ...current,

        items: [
          ...current.items,
          empty
        ]
      })
    )
  }

  // ─────────────────────────────────────────────────────────────
  // ACTUALIZAR ITEM
  // ─────────────────────────────────────────────────────────────

  function updateItem(
    index: number,
    field:
      keyof SaleItem,
    value:
      string | number
  ) {
    setForm(
      current => {
        const items =
          [...current.items]

        const updated: SaleItem = {
          ...items[index],

          [field]:
            value
        }

        /*
          Si cambia la personalización a
          "Sin personalización",
          borramos logos extra.
        */

        if (
          field ===
            'personalizationType' &&
          value ===
            'Sin personalización'
        ) {
          updated.extraLogos =
            0
        }

        items[index] =
          calculateItem(
            updated
          )

        return {
          ...current,
          items
        }
      }
    )
  }

  // ─────────────────────────────────────────────────────────────
  // ELIMINAR ITEM
  // ─────────────────────────────────────────────────────────────

  function removeItem(
    index: number
  ) {
    setForm(
      current => ({
        ...current,

        items:
          current.items.filter(
            (_, i) =>
              i !== index
          )
      })
    )
  }

  // ─────────────────────────────────────────────────────────────
  // TOTALES DE VENTA
  // ─────────────────────────────────────────────────────────────

  const subtotal =
    form.items.reduce(
      (acc, item) =>
        acc +
        item.subtotal /
          (
            1 +
            item.ivaPercent /
              100
          ),
      0
    )

  const iva =
    form.items.reduce(
      (acc, item) => {
        const sinIva =
          item.subtotal /
          (
            1 +
            item.ivaPercent /
              100
          )

        return (
          acc +
          (
            item.subtotal -
            sinIva
          )
        )
      },
      0
    )

  const total =
    form.items.reduce(
      (acc, item) =>
        acc +
        item.subtotal,
      0
    )

  const balance =
    total -
    form.advance

  // ─────────────────────────────────────────────────────────────
  // GUARDAR
  // ─────────────────────────────────────────────────────────────

  async function saveSale() {
    if (savingSaleRef.current) return
    if (!form.items.length) { window.alert('Agregá al menos un producto para guardar la venta.'); return }
    if (form.items.some(item => !Number.isFinite(item.qty) || item.qty <= 0 || !Number.isFinite(item.unitPriceBase) || item.unitPriceBase <= 0)) { window.alert('Revisá la cantidad y el precio de cada producto.'); return }
    const clientName = form.clientName.trim() || 'Consumidor final'
    if (form.items.some(item => readCatalogId(item.productId) && (!(item.qty > 0) || !(item.unitPriceBase > 0)))) {
      window.alert('Revisá la cantidad y los precios de la lista antes de guardar la venta.'); return
    }
    if (
      !window
        .electronAPI
        ?.ventas
    ) {
      window.alert('Para guardar ventas, abrí el sistema en la aplicación de escritorio.')

      return
    }

    const roundedSubtotal =
      moneyRound(
        subtotal
      )

    const roundedIva =
      moneyRound(
        iva
      )

    const roundedTotal =
      moneyRound(
        total
      )

    const roundedDebt =
      Math.max(
        0,
        moneyRound(
          balance
        )
      )

    const ventaDB = {
      _requestId: requestId.current,
      fecha:
        form.date,

      cliente_id:
        form.clientId ||
        '',

      cliente_nombre:
        clientName,

      nombre_empresa:
        form.contact.trim(),

      vendedor:
        form.seller.trim(),

      tipo_venta:
        form.type,

      numero_factura:
        form.invoiceNo.trim(),

      subtotal:
        roundedSubtotal,

      iva:
        roundedIva,

      total:
        roundedTotal,

      anticipo:
        Number(
          form.advance
        ) || 0,

      deuda:
        roundedDebt,

      estado:
        form.status,

      estado_despacho:
        form.dispatch,

      metodo_despacho:
        form.shippingMethod,

      metodo_pago:
        form.payMethod,

      observaciones:
        form.notes,

      items:
        form.items.map(
          item => ({
            producto_id:
              item.productId !== null &&
              item.productId !== undefined &&
              item.productId !== ''
                ? String(
                    item.productId
                  )
                : '',

            producto_nombre:
              item.productName,

            categoria:
              item.category,

            material:
              item.material,

            color:
              item.color,

            tipo_personalizacion:
              item.personalizationType,

            ubicacion_personalizacion:
              item.placement,

            logos_extra:
              item.extraLogos,

            precio_prenda:
              item.garmentPrice,

            precio_personalizacion:
              item.personalizationPrice,

            precio_logos_extra:
              item.extraLogosPrice,

            cantidad:
              item.qty,

            precio_unitario_sin_iva:
              item.unitPriceBase,

            iva_porcentaje:
              item.ivaPercent,

            precio_unitario_final:
              item.unitPriceFinal,

            subtotal:
              item.subtotal
          })
        )
    }

    savingSaleRef.current = true
    setSavingSale(true)
    try {
      let linkedClientId = form.clientId
      let savedId =
        editingId ||
        ''

      if (editingId) {
        const result =
          await window
            .electronAPI
            .ventas
            .actualizar({
              _version: editVersion,
              ...ventaDB,
              id:
                editingId
            })

        linkedClientId = result.cliente_id == null ? '' : String(result.cliente_id)
        if (
          !result?.success
        ) {
          throw new Error(
            'No se pudo actualizar la venta.'
          )
        }
      } else {
        const result =
          await window
            .electronAPI
            .ventas
            .crear(
              ventaDB
            )

        linkedClientId = result.cliente_id == null ? '' : String(result.cliente_id)
        if (
          !result?.success
        ) {
          throw new Error(
            'No se pudo registrar la venta.'
          )
        }

        savedId =
          String(
            result.id
          )
      }

      const sale: Sale = {
        id:
          savedId,

        date:
          form.date,

        clientId:
          linkedClientId,

        clientName:
          clientName,

        contact:
          form.contact.trim(),

        seller:
          form.seller.trim(),

        type:
          form.type,

        invoiceNo:
          form.invoiceNo.trim(),

        items:
          form.items,

        subtotal:
          roundedSubtotal,

        iva:
          roundedIva,

        total:
          roundedTotal,

        advance:
          Number(
            form.advance
          ) || 0,

        debt:
          roundedDebt,

        status:
          form.status,

        dispatch:
          form.dispatch,

        shippingMethod:
          form.shippingMethod,

        payMethod:
          form.payMethod,

        notes:
          form.notes
      }

      if (editingId) {
        setSales(
          current =>
            current.map(
              existing =>
                existing.id ===
                editingId
                  ? sale
                  : existing
            )
        )

        setSuccessMsg(
          'Venta actualizada correctamente'
        )
      } else {
        setSales(
          current => [
            sale,
            ...current
          ]
        )

        setSuccessMsg(
          'Venta registrada correctamente'
        )
      }

      setEditingId(
        null
      )

      setViewingId(
        null
      )

      setView(
        'list'
      )

      setTimeout(
        () =>
          setSuccessMsg(
            ''
          ),
        3000
      )
    } catch (
      error
    ) {
      console.error(
        'Error guardando la venta en SQLite:',
        error
      )

      window.alert(
        error instanceof Error
          ? error.message
          : 'Ocurrió un error al guardar la venta.'
      )
    } finally {
      savingSaleRef.current = false
      setSavingSale(false)
    }
  }

  const detailSale =
    sales.find(
      sale =>
        sale.id ===
        viewingId
    )

  // ═════════════════════════════════════════════════════════════
  // DETALLE DE VENTA
  // ═════════════════════════════════════════════════════════════

  if (
    view === 'detail' &&
    detailSale
  ) {
    return (
      <div className="p-6 overflow-y-auto h-full">

        {/* HEADER */}

        <div className="flex items-center gap-3 mb-6">

          <button
            onClick={() =>
              setView(
                'list'
              )
            }
            style={backButton}
          >
            ← Volver
          </button>

          <h2
            style={{
              color:
                '#1E1535'
            }}
            className="text-xl font-bold"
          >
            Detalle de venta
          </h2>

          <button
            onClick={() =>
              openEditSale(
                detailSale
              )
            }
            style={{
              marginLeft:
                'auto',

              background:
                '#8B5CF6',

              color:
                '#FFFFFF',

              border:
                'none',

              borderRadius:
                8,

              padding:
                '8px 16px',

              fontSize:
                13,

              fontWeight:
                600,

              cursor:
                'pointer',

              display:
                'flex',

              alignItems:
                'center',

              gap:
                6
            }}
          >
            <Edit2
              size={14}
            />

            Editar venta
          </button>

        </div>

        <div className="grid grid-cols-3 gap-4">

          {/* DATOS */}

          <div
            className="col-span-2"
            style={cardStyle}
          >

            <div className="flex justify-between items-start mb-4">

              <div>

                <p
                  style={{
                    color:
                      '#9B8EBB',

                    fontSize:
                      12
                  }}
                >
                  Factura
                </p>

                <p
                  style={{
                    color:
                      '#8B5CF6',

                    fontSize:
                      20,

                    fontWeight:
                      800,

                    fontFamily:
                      'monospace'
                  }}
                >
                  {detailSale.invoiceNo ||
                    '—'}
                </p>

              </div>

              <div className="flex gap-2">

                <StatusBadge
                  status={
                    detailSale.status
                  }
                />

                <DispatchBadge
                  status={
                    detailSale.dispatch
                  }
                />

              </div>

            </div>

            {/* INFORMACIÓN GENERAL */}

            <div
              className="grid grid-cols-3 gap-4 mb-6 pb-6"
              style={{
                borderBottom:
                  '1px solid #E5E0F5'
              }}
            >

              {[
                [
                  'Fecha',
                  detailSale.date
                ],

                [
                  'Cliente',
                  detailSale.clientName
                ],

                [
                  'Nombre Empresa',
                  detailSale.contact ||
                    '—'
                ],

                [
                  'Vendedor',
                  detailSale.seller ||
                    '—'
                ],

                [
                  'Tipo',
                  detailSale.type
                ],

                [
                  'Método de pago',
                  detailSale.payMethod
                ],

                [
                  'Despacho',
                  detailSale.shippingMethod ||
                    '—'
                ],

                [
                  'Estado de despacho',
                  detailSale.dispatch
                ],

                [
                  'Estado',
                  detailSale.status
                ]
              ].map(
                ([label, value]) => (
                  <div
                    key={
                      label
                    }
                  >

                    <p
                      style={{
                        color:
                          '#9B8EBB',

                        fontSize:
                          11,

                        marginBottom:
                          3
                      }}
                    >
                      {label}
                    </p>

                    <p
                      style={{
                        color:
                          '#1E1535',

                        fontSize:
                          13,

                        fontWeight:
                          500
                      }}
                    >
                      {value}
                    </p>

                  </div>
                )
              )}

            </div>

            {/* ITEMS */}

            <div
              style={{
                overflowX:
                  'auto'
              }}
            >

              <table
                className="w-full"
                style={{
                  minWidth:
                    1250
                }}
              >

                <thead
                  style={{
                    background:
                      '#F7F6FB'
                  }}
                >
                  <tr>

                    {[
                      'Categoría',
                      'Material',
                      'Color',
                      'Personalización',
                      'Aplicación',
                      'Logos extra',
                      'Cant.',
                      'Prenda',
                      'Personalización $',
                      'Extras',
                      'Precio c/IVA',
                      'Subtotal'
                    ].map(
                      header => (
                        <th
                          key={
                            header
                          }
                          style={
                            detailTh
                          }
                        >
                          {header}
                        </th>
                      )
                    )}

                  </tr>
                </thead>

                <tbody>

                  {detailSale.items.map(
                    (
                      item,
                      index
                    ) => (
                      <tr
                        key={
                          index
                        }
                        style={{
                          borderTop:
                            '1px solid #F5F3FF'
                        }}
                      >

                        <td style={detailCell}>
                          {item.category}
                        </td>

                        <td style={detailCell}>
                          {item.material}
                        </td>

                        <td style={detailCell}>
                          {item.color ||
                            '—'}
                        </td>

                        <td style={detailCell}>
                          {item.personalizationType}
                        </td>

                        <td style={detailCell}>
                          {item.personalizationType ===
                          'Sin personalización'
                            ? '—'
                            : item.placement}
                        </td>

                        <td style={detailCell}>
                          {item.personalizationType ===
                          'Sin personalización'
                            ? '—'
                            : item.extraLogos}
                        </td>

                        <td style={detailCell}>
                          {item.qty}
                        </td>

                        <td style={detailCell}>
                          {fmt(
                            item.garmentPrice
                          )}
                        </td>

                        <td style={detailCell}>
                          {fmt(
                            item.personalizationPrice
                          )}
                        </td>

                        <td style={detailCell}>
                          {fmt(
                            item.extraLogosPrice
                          )}
                        </td>

                        <td
                          style={{
                            ...detailCell,

                            color:
                              '#8B5CF6',

                            fontWeight:
                              700
                          }}
                        >
                          {fmt(
                            item.unitPriceFinal
                          )}
                        </td>

                        <td
                          style={{
                            ...detailCell,

                            color:
                              '#1E1535',

                            fontWeight:
                              700
                          }}
                        >
                          {fmt(
                            item.subtotal
                          )}
                        </td>

                      </tr>
                    )
                  )}

                </tbody>

              </table>

            </div>

            {/* OBSERVACIONES */}

            {detailSale.notes && (
              <div
                style={{
                  borderTop:
                    '1px solid #E5E0F5',

                  paddingTop:
                    14,

                  marginTop:
                    16
                }}
              >

                <p
                  style={{
                    color:
                      '#9B8EBB',

                    fontSize:
                      11,

                    fontWeight:
                      600,

                    marginBottom:
                      4
                  }}
                >
                  Observaciones
                </p>

                <p
                  style={{
                    color:
                      '#6B5E8E',

                    fontSize:
                      13
                  }}
                >
                  {
                    detailSale.notes
                  }
                </p>

              </div>
            )}

          </div>

          {/* RESUMEN */}

          <div
            style={{
              ...cardStyle,

              alignSelf:
                'start'
            }}
          >

            <h3
              style={{
                color:
                  '#1E1535',

                fontWeight:
                  700,

                marginBottom:
                  16,

                fontSize:
                  14
              }}
            >
              Resumen financiero
            </h3>

            {[
              [
                'Subtotal s/IVA',
                fmt(
                  detailSale.subtotal
                ),
                '#6B5E8E'
              ],

              [
                'IVA',
                fmt(
                  detailSale.iva
                ),
                '#6B5E8E'
              ],

              [
                'Total',
                fmt(
                  detailSale.total
                ),
                '#1E1535'
              ],

              [
                'Anticipo',
                fmt(
                  detailSale.advance
                ),
                '#8B5CF6'
              ],

              [
                'Saldo',
                fmt(
                  detailSale.debt
                ),

                detailSale.debt >
                0
                  ? '#EF4444'
                  : '#22C55E'
              ]
            ].map(
              ([
                label,
                value,
                color
              ]) => (
                <div
                  key={
                    label
                  }
                  style={{
                    display:
                      'flex',

                    justifyContent:
                      'space-between',

                    marginBottom:
                      10,

                    borderBottom:
                      label ===
                      'Total'
                        ? '2px solid #E5E0F5'
                        : 'none',

                    paddingBottom:
                      label ===
                      'Total'
                        ? 10
                        : 0
                  }}
                >

                  <span
                    style={{
                      color:
                        '#9B8EBB',

                      fontSize:
                        13
                    }}
                  >
                    {label}
                  </span>

                  <span
                    style={{
                      color,

                      fontSize:
                        13,

                      fontWeight:
                        700
                    }}
                  >
                    {value}
                  </span>

                </div>
              )
            )}

          </div>

        </div>

      </div>
    )
  }

  // ═════════════════════════════════════════════════════════════
  // FORMULARIO
  // ═════════════════════════════════════════════════════════════

  if (
    view === 'form'
  ) {
    return (
      <div className="p-6 overflow-y-auto h-full">

        {/* HEADER */}

        <div className="flex items-center gap-3 mb-6">

          <button
            onClick={() =>
              setView(
                editingId
                  ? 'detail'
                  : 'list'
              )
            }
            style={
              backButton
            }
          >
            ← Volver
          </button>

          <h2
            style={{
              color:
                '#1E1535'
            }}
            className="text-xl font-bold"
          >
            {editingId
              ? 'Editar venta'
              : 'Registrar venta'}
          </h2>

        </div>

        <div className="grid grid-cols-3 gap-4">

          {/* COLUMNA IZQUIERDA */}

          <div className="col-span-2 space-y-4">

            {/* INFORMACIÓN GENERAL */}

            <div style={cardStyle}>

              <p style={sectionTitle}>
                Información de la venta
              </p>

              <div className="grid grid-cols-2 gap-4">

                {/* FECHA */}

                <SField label="Fecha">

                  <input
                    type="date"

                    value={
                      form.date
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          date:
                            e.target.value
                        })
                      )
                    }

                    style={
                      inputStyle
                    }
                  />

                </SField>

                {/* CLIENTE */}

                <SField label="Cliente">

                  <input
                    list="clientes-sugeridos"

                    value={
                      form.clientName
                    }

                    onChange={e => {
                      const value = e.target.value
                      const matches = clients.filter(c => c.name.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase())
                      const match = matches.find(c => c.contact === form.contact) || (matches.length === 1 ? matches[0] : undefined)
                      setForm(current => ({ ...current, clientName: value, clientId: match?.id || '', contact: match?.contact ?? current.contact }))
                    }}

                    placeholder="Consumidor final (o ingresá un nombre)"

                    style={
                      inputStyle
                    }
                  />

                  <datalist id="clientes-sugeridos">

                    {clients.map(
                      client => (
                        <option
                          key={
                            client.id
                          }

                          value={
                            client.name
                          }
                        />
                      )
                    )}

                  </datalist>

                </SField>

                {/* EMPRESA */}

                <SField label="Nombre Empresa">

                  <input
                    value={
                      form.contact
                    }

                    list="empresas-sugeridas"
                    onChange={e => {
                      const value = e.target.value
                      const matches = clients.filter(c => c.contact.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase())
                      const match = matches.find(c => c.name === form.clientName) || (matches.length === 1 ? matches[0] : undefined)
                      setForm(current => ({ ...current, contact: value, clientId: match?.id || '', clientName: match?.name ?? current.clientName }))
                    }}

                    placeholder="Nombre de la empresa"

                    style={
                      inputStyle
                    }
                  />

<datalist id="empresas-sugeridas">{[...new Set(clients.map(c => c.contact).filter(Boolean))].map(company => <option key={company} value={company} />)}</datalist>
                </SField>

                {/* VENDEDOR */}

                <SField label="Vendedor">

                  <input
                    value={
                      form.seller
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          seller:
                            e.target.value
                        })
                      )
                    }

                    placeholder="Nombre del vendedor"

                    style={
                      inputStyle
                    }
                  />

                </SField>

                {/* TIPO */}

                <SField label="Tipo de venta">

                  <select
                    value={
                      form.type
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          type:
                            e.target.value,
                          items: current.items.map(item => catalog && readCatalogId(item.productId) ? priceCatalogItem(item, catalog, e.target.value) : item)
                        })
                      )
                    }

                    style={
                      inputStyle
                    }
                  >

                    {SALE_TYPES.map(
                      type => (
                        <option
                          key={
                            type
                          }

                          value={
                            type
                          }
                        >
                          {type}
                        </option>
                      )
                    )}

                  </select>

                </SField>

                {/* FACTURA */}

                <SField label="N° de factura">

                  <input
                    value={
                      form.invoiceNo
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          invoiceNo:
                            e.target.value
                        })
                      )
                    }

                    placeholder="B-00005-XXXX"

                    style={
                      inputStyle
                    }
                  />

                </SField>

                {/* MÉTODO DE PAGO */}

                <SField label="Método de pago">

                  <select
                    value={
                      form.payMethod
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          payMethod:
                            e.target.value
                        })
                      )
                    }

                    style={
                      inputStyle
                    }
                  >

                    <option value="">Seleccionar medio de pago</option>
{[...new Set([...paymentMethods, ...(form.payMethod ? [form.payMethod] : [])])].map(
                      method => (
                        <option
                          key={
                            method
                          }

                          value={
                            method
                          }
                        >
                          {method}
                        </option>
                      )
                    )}

                  </select>
<SharedOptions group="metodosPago"/>

                </SField>

                {/* DESPACHO */}

                <SField label="Despacho">

                  <select
                    value={
                      form.shippingMethod
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          shippingMethod:
                            e.target.value
                        })
                      )
                    }

                    style={
                      inputStyle
                    }
                  >

                    {SHIPPING_METHODS.map(
                      method => (
                        <option
                          key={
                            method
                          }

                          value={
                            method
                          }
                        >
                          {method}
                        </option>
                      )
                    )}

                  </select>

                </SField>

                {/* OBSERVACIONES */}

                <SField
                  label="Observaciones"
                  className="col-span-2"
                >

                  <textarea
                    value={
                      form.notes
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          notes:
                            e.target.value
                        })
                      )
                    }

                    rows={2}

                    placeholder="Observaciones..."

                    style={{
                      ...inputStyle,

                      resize:
                        'none'
                    }}
                  />

                </SField>

              </div>

            </div>

            {/* PRODUCTOS / ÍTEMS */}

            <div style={cardStyle}>

              <div className="flex justify-between items-center mb-4">

                <div>

                  <p style={sectionTitle}>
                    Productos
                  </p>

                  <p
                    style={{
                      color:
                        '#9B8EBB',

                      fontSize:
                        11,

                      marginTop:
                        -10
                    }}
                  >
                    Usá la lista de precios para elegir la prenda y su personalización exactas.
                  </p>

                </div>

                <button
                  type="button"

                  onClick={
                    addItem
                  }

                  style={{
                    background:
                      '#EDE9FE',

                    color:
                      '#6D28D9',

                    borderRadius:
                      8,

                    padding:
                      '6px 14px',

                    fontSize:
                      12,

                    fontWeight:
                      600,

                    display:
                      'flex',

                    alignItems:
                      'center',

                    gap:
                      5,

                    border:
                      'none',

                    cursor:
                      'pointer'
                  }}
                >

                  <Plus
                    size={13}
                  />

                  Agregar desde catálogo

                </button>

              </div>

              {catalog ? <CatalogSalePicker catalog={catalog} saleType={form.type} onAdd={id => {
                const item = priceCatalogItem({ ...createEmptyItem(), productId: id }, catalog, form.type)
                setForm(current => ({ ...current, items: [...current.items, item] }))
              }} /> : <p role="status" className="mb-4 text-sm text-purple-700">La lista de precios no está disponible. Volvé a abrir la venta para reintentar.</p>}

              {form.items.length ===
                0 && (
                <p
                  style={{
                    color:
                      '#9B8EBB',

                    fontSize:
                      13,

                    textAlign:
                      'center',

                    padding:
                      24
                  }}
                >
                  Agregá productos a la venta
                </p>
              )}

              {form.items.map(
                (
                  item,
                  index
                ) => {
                  const identity = readCatalogId(item.productId)
                  if (identity) return <div key={index} className="mb-4 rounded-xl border border-purple-200 bg-white p-4">
                    <div className="flex justify-between gap-4"><div><p className="font-semibold text-purple-950">{item.productName}</p><p className="text-xs text-purple-700">{identity[2] === 'LISO' ? 'Liso / sin personalización' : identity[2]} · Precio de lista completo</p></div><button type="button" onClick={() => setForm(current => ({ ...current, items: current.items.filter((_, i) => i !== index) }))} className="text-sm text-red-700">Quitar</button></div>
                    <div className="mt-3 flex flex-wrap items-end gap-4"><label className="text-sm">Cantidad<input type="number" min="1" step="1" value={item.qty} onChange={e => { const qty = Math.max(1, Math.floor(Number(e.target.value) || 1)); setForm(current => ({ ...current, items: current.items.map((it, i) => i === index ? { ...it, qty, subtotal: moneyRound(it.unitPriceFinal * qty) } : it) })) }} className="ml-2 w-24 rounded border border-purple-200 p-2" /></label><label className="text-sm">Color<input value={item.color} onChange={e => setForm(current => ({ ...current, items: current.items.map((it, i) => i === index ? { ...it, color: e.target.value } : it) }))} className="ml-2 w-32 rounded border border-purple-200 p-2" /></label><span className="text-sm">Unitario con IVA: {fmt(item.unitPriceFinal)}</span><strong className="text-purple-800">Subtotal: {fmt(item.subtotal)}</strong></div>
                    {item.unitPriceBase <= 0 && <p role="alert" className="mt-2 text-sm text-red-700">Falta un precio válido para esta lista. Completalo en Productos → Lista de precios y volvé a agregar el producto.</p>}
                  </div>
                  const hasPrice =
                    item.garmentPrice >
                    0

                  return (
                    <div
                      key={
                        index
                      }
                      style={{
                        border:
                          '1px solid #E5E0F5',

                        borderRadius:
                          12,

                        padding:
                          18,

                        marginBottom:
                          16,

                        background:
                          '#FDFCFF'
                      }}
                    >

                      {/* FILA 1 */}

                      <div className="grid grid-cols-3 gap-3 mb-3">

                        {/* CATEGORIA */}

                        <div>

                          <label style={labelStyle}>
                            Categoría
                          </label>

                          <select
                            value={
                              item.category
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'category',

                                e.target.value
                              )
                            }

                            style={
                              inputStyle
                            }
                          >

                            {PRODUCT_CATEGORIES.map(
                              category => (
                                <option
                                  key={
                                    category
                                  }

                                  value={
                                    category
                                  }
                                >
                                  {category}
                                </option>
                              )
                            )}

                          </select>

                        </div>

                        {/* MATERIAL */}

                        <div>

                          <label style={labelStyle}>
                            Material
                          </label>

                          <select
                            value={
                              item.material
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'material',

                                e.target.value
                              )
                            }

                            style={
                              inputStyle
                            }
                          >

                            {PRODUCT_MATERIALS.map(
                              material => (
                                <option
                                  key={
                                    material
                                  }

                                  value={
                                    material
                                  }
                                >
                                  {material}
                                </option>
                              )
                            )}

                          </select>

                        </div>

                        {/* COLOR */}

                        <div>

                          <label style={labelStyle}>
                            Color
                          </label>

                          <input
                            value={
                              item.color
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'color',

                                e.target.value
                              )
                            }

                            placeholder="Ej: Negro"

                            style={
                              inputStyle
                            }
                          />

                        </div>

                      </div>

                      {/* SI NO ENCUENTRA PRECIO */}

                      {!hasPrice && (
                        <div
                          style={{
                            background:
                              '#FFFBEB',

                            border:
                              '1px solid #FDE68A',

                            borderRadius:
                              8,

                            padding:
                              '8px 12px',

                            marginBottom:
                              12,

                            display:
                              'flex',

                            alignItems:
                              'center',

                            gap:
                              7,

                            color:
                              '#92400E',

                            fontSize:
                              12
                          }}
                        >

                          <AlertCircle
                            size={14}
                          />

                          No hay un precio cargado para {item.category} + {item.material}. Cargalo primero en Productos.

                        </div>
                      )}

                      {/* FILA 2 */}

                      <div className="grid grid-cols-3 gap-3 mb-3">

                        {/* PERSONALIZACION */}

                        <div>

                          <label style={labelStyle}>
                            Personalización
                          </label>

                          <select
                            value={
                              item.personalizationType
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'personalizationType',

                                e.target
                                  .value as PersonalizationType
                              )
                            }

                            style={
                              inputStyle
                            }
                          >

                            {PERSONALIZATION_TYPES.map(
                              type => (
                                <option
                                  key={
                                    type
                                  }

                                  value={
                                    type
                                  }
                                >
                                  {type}
                                </option>
                              )
                            )}

                          </select>

                        </div>

                        {/* APLICACION */}

                        <div>

                          <label style={labelStyle}>
                            Aplicación
                          </label>

                          <select
                            value={
                              item.placement
                            }

                            disabled={
                              item.personalizationType ===
                              'Sin personalización'
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'placement',

                                e.target
                                  .value as PersonalizationPlacement
                              )
                            }

                            style={{
                              ...inputStyle,

                              background:
                                item.personalizationType ===
                                'Sin personalización'
                                  ? '#F3F4F6'
                                  : '#FFFFFF',

                              cursor:
                                item.personalizationType ===
                                'Sin personalización'
                                  ? 'not-allowed'
                                  : 'pointer'
                            }}
                          >

                            {PLACEMENTS.map(
                              placement => (
                                <option
                                  key={
                                    placement
                                  }

                                  value={
                                    placement
                                  }
                                >
                                  {placement}
                                </option>
                              )
                            )}

                          </select>

                        </div>

                        {/* EXTRAS */}

                        <div>

                          <label style={labelStyle}>
                            Logos extra
                          </label>

                          <input
                            type="number"

                            min={0}

                            disabled={
                              item.personalizationType ===
                              'Sin personalización'
                            }

                            value={
                              item.extraLogos
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'extraLogos',

                                Math.max(
                                  0,

                                  parseInt(
                                    e.target.value
                                  ) || 0
                                )
                              )
                            }

                            style={{
                              ...inputStyle,

                              background:
                                item.personalizationType ===
                                'Sin personalización'
                                  ? '#F3F4F6'
                                  : '#FFFFFF'
                            }}
                          />

                        </div>

                      </div>

                      {/* DESGLOSE */}

                      <div
                        className="grid grid-cols-3 gap-3 mb-3"
                      >

                        <PriceBox
                          label="Precio prenda"
                          value={
                            item.garmentPrice
                          }
                        />

                        <PriceBox
                          label="Personalización"
                          value={
                            item.personalizationPrice
                          }
                        />

                        <PriceBox
                          label="Logos extra"
                          value={
                            item.extraLogosPrice
                          }
                        />

                      </div>

                      {/* FILA FINAL */}

                      <div className="grid grid-cols-5 gap-3 items-end">

                        {/* CANTIDAD */}

                        <div>

                          <label style={labelStyle}>
                            Cantidad
                          </label>

                          <input
                            type="number"

                            min={1}

                            value={
                              item.qty
                            }

                            onChange={e =>
                              updateItem(
                                index,

                                'qty',

                                Math.max(
                                  1,

                                  parseInt(
                                    e.target.value
                                  ) || 1
                                )
                              )
                            }

                            style={
                              inputStyle
                            }
                          />

                        </div>

                        {/* SIN IVA */}

                        <PriceBox
                          label="Precio s/IVA"
                          value={
                            item.unitPriceBase
                          }
                        />

                        {/* IVA */}

                        <div>

                          <label style={labelStyle}>
                            IVA
                          </label>

                          <div
                            style={
                              readonlyBox
                            }
                          >
                            {
                              item.ivaPercent
                            }
                            %
                          </div>

                        </div>

                        {/* CON IVA */}

                        <PriceBox
                          label="Precio c/IVA"
                          value={
                            item.unitPriceFinal
                          }
                          highlight
                        />

                        {/* SUBTOTAL + ELIMINAR */}

                        <div>

                          <label style={labelStyle}>
                            Subtotal
                          </label>

                          <div
                            style={{
                              display:
                                'flex',

                              gap:
                                6
                            }}
                          >

                            <div
                              style={{
                                ...readonlyBox,

                                flex:
                                  1,

                                color:
                                  '#8B5CF6',

                                fontWeight:
                                  700
                              }}
                            >
                              {fmt(
                                item.subtotal
                              )}
                            </div>

                            <button
                              type="button"

                              onClick={() =>
                                removeItem(
                                  index
                                )
                              }

                              style={{
                                background:
                                  '#FEF2F2',

                                color:
                                  '#EF4444',

                                borderRadius:
                                  8,

                                padding:
                                  '10px 12px',

                                border:
                                  'none',

                                cursor:
                                  'pointer'
                              }}
                            >
                              <X
                                size={14}
                              />
                            </button>

                          </div>

                        </div>

                      </div>

                    </div>
                  )
                }
              )}

            </div>

          </div>

          {/* COLUMNA DERECHA */}

          <div
            style={{
              alignSelf:
                'start'
            }}
          >

            <div style={cardStyle}>

              <p style={sectionTitle}>
                Resumen de la venta
              </p>

              {[
                [
                  'Subtotal s/IVA',
                  fmt(
                    moneyRound(
                      subtotal
                    )
                  )
                ],

                [
                  'IVA',
                  fmt(
                    moneyRound(
                      iva
                    )
                  )
                ],

                [
                  'Total',
                  fmt(
                    moneyRound(
                      total
                    )
                  )
                ]
              ].map(
                ([label, value]) => (
                  <div
                    key={
                      label
                    }
                    style={{
                      display:
                        'flex',

                      justifyContent:
                        'space-between',

                      marginBottom:
                        8,

                      borderBottom:
                        label ===
                        'Total'
                          ? '2px solid #E5E0F5'
                          : 'none',

                      paddingBottom:
                        label ===
                        'Total'
                          ? 8
                          : 0
                    }}
                  >

                    <span
                      style={{
                        color:
                          '#9B8EBB',

                        fontSize:
                          13
                      }}
                    >
                      {label}
                    </span>

                    <span
                      style={{
                        color:
                          '#1E1535',

                        fontSize:
                          13,

                        fontWeight:
                          label ===
                          'Total'
                            ? 700
                            : 500
                      }}
                    >
                      {value}
                    </span>

                  </div>
                )
              )}

              {/* ANTICIPO */}

              <div className="mt-4 mb-4">

                <SField label="Anticipo recibido">

                  <input
                    type="number"

                    min={0}

                    value={
                      form.advance ||
                      ''
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          advance:
                            parseFloat(
                              e.target.value
                            ) || 0
                        })
                      )
                    }

                    placeholder="0"

                    style={
                      inputStyle
                    }
                  />

                </SField>

              </div>

              {/* SALDO */}

              <div
                style={{
                  background:
                    balance > 0
                      ? '#FEF2F2'
                      : '#DCFCE7',

                  borderRadius:
                    8,

                  padding:
                    '10px 14px',

                  display:
                    'flex',

                  justifyContent:
                    'space-between'
                }}
              >

                <span
                  style={{
                    color:
                      '#6B5E8E',

                    fontSize:
                      13
                  }}
                >
                  Saldo
                </span>

                <span
                  style={{
                    color:
                      balance > 0
                        ? '#B91C1C'
                        : '#15803D',

                    fontWeight:
                      700,

                    fontSize:
                      15
                  }}
                >
                  {fmt(
                    Math.max(
                      0,

                      moneyRound(
                        balance
                      )
                    )
                  )}
                </span>

              </div>

              {/* ESTADO */}

              <div className="mt-4">

                <SField label="Estado">

                  <select
                    value={
                      form.status
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          status:
                            e.target
                              .value as Sale['status']
                        })
                      )
                    }

                    style={
                      inputStyle
                    }
                  >

                    <option value="Pendiente">
                      Pendiente
                    </option>

                    <option value="Parcial">
                      Parcial
                    </option>

                    <option value="Pagada">
                      Pagada
                    </option>

                    <option value="Cancelada">
                      Cancelada
                    </option>

                  </select>

                </SField>

              </div>

              {/* ESTADO DESPACHO */}

              <div className="mt-4">

                <SField label="Estado de despacho">

                  <select
                    value={
                      form.dispatch
                    }

                    onChange={e =>
                      setForm(
                        current => ({
                          ...current,

                          dispatch:
                            e.target
                              .value as Sale['dispatch']
                        })
                      )
                    }

                    style={
                      inputStyle
                    }
                  >

                    <option value="Preparando">
                      Preparando
                    </option>

                    <option value="Pendiente">
                      Pendiente
                    </option>

                    <option value="Despachado">
                      Despachado
                    </option>

                    <option value="Entregado">
                      Entregado
                    </option>

                  </select>

                </SField>

              </div>

              {/* BOTONES */}

              <div className="flex flex-col gap-2 mt-5">

                <button
                  onClick={
                    saveSale
                  }

                  disabled={savingSale}

                  style={{
                    background:
                      savingSale ? '#DDD6FE' : '#8B5CF6',

                    color:
                      '#FFFFFF',

                    borderRadius:
                      8,

                    padding:
                      '10px',

                    fontSize:
                      13,

                    fontWeight:
                      600,

                    border:
                      'none',

                    cursor:
                      savingSale ? 'wait' : 'pointer'
                  }}
                >
                  {savingSale ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Guardar venta'}
                </button>

                <button
                  onClick={() =>
                    setView(
                      editingId
                        ? 'detail'
                        : 'list'
                    )
                  }

                  style={{
                    background:
                      '#F7F6FB',

                    color:
                      '#6B5E8E',

                    borderRadius:
                      8,

                    padding:
                      '10px',

                    fontSize:
                      13,

                    border:
                      'none',

                    cursor:
                      'pointer'
                  }}
                >
                  Cancelar
                </button>

              </div>

            </div>

          </div>

        </div>

      </div>
    )
  }

  // ═════════════════════════════════════════════════════════════
  // LISTADO
  // ═════════════════════════════════════════════════════════════

  return (
    <div className="p-6 overflow-y-auto h-full">

      {/* MENSAJE */}

      {successMsg && (
        <div
          style={{
            background:
              '#DCFCE7',

            color:
              '#15803D',

            border:
              '1px solid #BBF7D0',

            borderRadius:
              10
          }}
          className="flex items-center gap-2 px-4 py-3 mb-4 text-sm font-medium"
        >
          <Check
            size={16}
          />

          {successMsg}
        </div>
      )}

      {/* HEADER */}

      <div className="flex justify-between items-center mb-5">

        <div>

          <h2
            style={{
              color:
                '#1E1535'
            }}
            className="text-xl font-bold"
          >
            Ventas
          </h2>

          <p
            style={{
              color:
                '#9B8EBB'
            }}
            className="text-sm mt-0.5"
          >
            {
              sales.length
            }{' '}
            ventas registradas
          </p>

        </div>

        <button
          onClick={
            openCreate
          }
          style={{
            background:
              '#8B5CF6',

            color:
              '#FFFFFF',

            borderRadius:
              8
          }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold"
        >
          <Plus
            size={15}
          />

          Registrar venta
        </button>

      </div>

      {/* FILTROS */}

      <div className="flex gap-3 mb-4">

        <div
          style={{
            background:
              '#FFFFFF',

            border:
              '1px solid #E5E0F5',

            borderRadius:
              8
          }}
          className="flex items-center gap-2 px-3 py-2 flex-1 max-w-xs"
        >

          <Search
            size={14}
            style={{
              color:
                '#9B8EBB'
            }}
          />

          <input
            value={
              search
            }

            onChange={e =>
              setSearch(
                e.target.value
              )
            }

            placeholder="Buscar cliente, empresa, vendedor, factura..."

            style={{
              color:
                '#1E1535',

              background:
                'transparent',

              border:
                'none',

              fontSize:
                13,

              outline:
                'none'
            }}

            className="flex-1 placeholder:text-[#9B8EBB]"
          />

        </div>

        <select
          value={
            filterStatus
          }

          onChange={e =>
            setFilterStatus(
              e.target.value
            )
          }

          style={
            filterStyle
          }
        >

          <option value="">
            Todos los estados
          </option>

          <option value="Pagada">
            Pagada
          </option>

          <option value="Parcial">
            Parcial
          </option>

          <option value="Pendiente">
            Pendiente
          </option>

          <option value="Cancelada">
            Cancelada
          </option>

        </select>

        <select
          value={
            filterType
          }

          onChange={e =>
            setFilterType(
              e.target.value
            )
          }

          style={
            filterStyle
          }
        >

          <option value="">
            Todos los tipos
          </option>

          {SALE_TYPES.map(
            type => (
              <option
                key={
                  type
                }

                value={
                  type
                }
              >
                {type}
              </option>
            )
          )}

        </select>

      </div>

      {/* TABLA */}

      <div
        style={{
          background:
            '#FFFFFF',

          border:
            '1px solid #E5E0F5',

          borderRadius:
            12,

          overflowX:
            'auto'
        }}
      >

        <table
          className="w-full"
          style={{
            minWidth:
              1250
          }}
        >

          <thead
            style={{
              background:
                '#F7F6FB'
            }}
          >
            <tr>

              {[
                'Fecha',
                'Cliente',
                'Nombre Empresa',
                'Vendedor',
                'Tipo',
                'Factura',
                'Total',
                'Anticipo',
                'Saldo',
                'Estado',
                'Despacho',
                'Estado despacho',
                ''
              ].map(
                (
                  header,
                  index
                ) => (
                  <th
                    key={`${header}-${index}`}
                    style={
                      tableHeader
                    }
                  >
                    {header}
                  </th>
                )
              )}

            </tr>
          </thead>

          <tbody>

            {filtered.length ===
              0 && (
              <tr>

                <td
                  colSpan={
                    13
                  }
                  style={{
                    color:
                      '#9B8EBB',

                    textAlign:
                      'center',

                    padding:
                      40,

                    fontSize:
                      14
                  }}
                >
                  No se encontraron ventas
                </td>

              </tr>
            )}

            {filtered.map(
              (
                sale,
                index
              ) => (
                <tr
                  key={
                    sale.id
                  }

                  onClick={() =>
                    openDetail(
                      sale.id
                    )
                  }

                  style={{
                    borderTop:
                      '1px solid #F5F3FF',

                    background:
                      index % 2 ===
                      0
                        ? '#FFFFFF'
                        : '#FDFCFF',

                    cursor:
                      'pointer'
                  }}
                >

                  <td style={tableCell}>
                    {sale.date}
                  </td>

                  <td
                    style={{
                      ...tableCell,

                      color:
                        '#1E1535',

                      fontWeight:
                        600
                    }}
                  >
                    {sale.clientName}
                  </td>

                  <td style={tableCell}>
                    {sale.contact ||
                      '—'}
                  </td>

                  <td style={tableCell}>
                    {sale.seller ||
                      '—'}
                  </td>

                  <td
                    style={{
                      ...tableCell,

                      color:
                        '#8B5CF6'
                    }}
                  >
                    {sale.type}
                  </td>

                  <td
                    style={{
                      ...tableCell,

                      fontFamily:
                        'monospace'
                    }}
                  >
                    {sale.invoiceNo ||
                      '—'}
                  </td>

                  <td
                    style={{
                      ...tableCell,

                      color:
                        '#1E1535',

                      fontWeight:
                        700
                    }}
                  >
                    {fmt(
                      sale.total
                    )}
                  </td>

                  <td
                    style={{
                      ...tableCell,

                      color:
                        '#8B5CF6',

                      fontWeight:
                        600
                    }}
                  >
                    {fmt(
                      sale.advance
                    )}
                  </td>

                  <td
                    style={{
                      ...tableCell,

                      color:
                        sale.debt >
                        0
                          ? '#EF4444'
                          : '#22C55E',

                      fontWeight:
                        700
                    }}
                  >
                    {fmt(
                      sale.debt
                    )}
                  </td>

                  <td
                    style={{
                      padding:
                        '11px 12px'
                    }}
                  >
                    <StatusBadge
                      status={
                        sale.status
                      }
                    />
                  </td>

                  <td style={tableCell}>
                    {sale.shippingMethod ||
                      '—'}
                  </td>

                  <td
                    style={{
                      padding:
                        '11px 12px'
                    }}
                  >
                    <DispatchBadge
                      status={
                        sale.dispatch
                      }
                    />
                  </td>

                  <td
                    style={{
                      padding:
                        '11px 12px'
                    }}

                    onClick={e =>
                      e.stopPropagation()
                    }
                  >

                    <button
                      onClick={() =>
                        openDetail(
                          sale.id
                        )
                      }

                      style={{
                        color:
                          '#8B5CF6',

                        padding:
                          5,

                        borderRadius:
                          6,

                        background:
                          '#F5F3FF',

                        border:
                          'none',

                        cursor:
                          'pointer'
                      }}
                    >
                      <Eye
                        size={12}
                      />
                    </button>

                  </td>

                </tr>
              )
            )}

          </tbody>

        </table>

      </div>

    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// COMPONENTES AUXILIARES
// ═══════════════════════════════════════════════════════════════

function SField({
  label,
  children,
  className
}: {
  label: string
  children:
    React.ReactNode
  className?: string
}) {
  return (
    <div
      className={
        className
      }
    >

      <label
        style={
          labelStyle
        }
      >
        {label}
      </label>

      {children}

    </div>
  )
}

function PriceBox({
  label,
  value,
  highlight = false
}: {
  label: string
  value: number
  highlight?: boolean
}) {
  return (
    <div>

      <label
        style={
          labelStyle
        }
      >
        {label}
      </label>

      <div
        style={{
          ...readonlyBox,

          color:
            highlight
              ? '#8B5CF6'
              : '#6B5E8E',

          fontWeight:
            highlight
              ? 700
              : 600
        }}
      >
        {fmt(
          value
        )}
      </div>

    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// ESTILOS
// ═══════════════════════════════════════════════════════════════

const cardStyle:
  React.CSSProperties = {
    background:
      '#FFFFFF',

    border:
      '1px solid #E5E0F5',

    borderRadius:
      12,

    padding:
      24
  }

const sectionTitle:
  React.CSSProperties = {
    color:
      '#8B5CF6',

    fontSize:
      11,

    fontWeight:
      700,

    textTransform:
      'uppercase',

    letterSpacing:
      '0.05em',

    marginBottom:
      16
  }

const labelStyle:
  React.CSSProperties = {
    color:
      '#6B5E8E',

    fontSize:
      11,

    fontWeight:
      600,

    display:
      'block',

    marginBottom:
      5
  }

const inputStyle:
  React.CSSProperties = {
    width:
      '100%',

    border:
      '1px solid #E5E0F5',

    borderRadius:
      8,

    padding:
      '9px 12px',

    fontSize:
      13,

    color:
      '#1E1535',

    background:
      '#FFFFFF',

    outline:
      'none',

    display:
      'block',

    boxSizing:
      'border-box'
  }

const readonlyBox:
  React.CSSProperties = {
    width:
      '100%',

    border:
      '1px solid #E5E0F5',

    borderRadius:
      8,

    padding:
      '9px 12px',

    fontSize:
      13,

    color:
      '#6B5E8E',

    background:
      '#F5F3FF',

    boxSizing:
      'border-box',

    minHeight:
      38,

    display:
      'flex',

    alignItems:
      'center'
  }

const filterStyle:
  React.CSSProperties = {
    background:
      '#FFFFFF',

    border:
      '1px solid #E5E0F5',

    borderRadius:
      8,

    color:
      '#6B5E8E',

    fontSize:
      13,

    padding:
      '8px 12px'
  }

const tableHeader:
  React.CSSProperties = {
    padding:
      '12px 12px',

    textAlign:
      'left',

    fontSize:
      11,

    color:
      '#9B8EBB',

    fontWeight:
      600,

    whiteSpace:
      'nowrap'
  }

const tableCell:
  React.CSSProperties = {
    padding:
      '11px 12px',

    fontSize:
      12,

    color:
      '#6B5E8E',

    verticalAlign:
      'middle',

    whiteSpace:
      'nowrap'
  }

const detailTh:
  React.CSSProperties = {
    padding:
      '8px 12px',

    textAlign:
      'left',

    fontSize:
      11,

    color:
      '#9B8EBB',

    fontWeight:
      600,

    whiteSpace:
      'nowrap'
  }

const detailCell:
  React.CSSProperties = {
    padding:
      '10px 12px',

    fontSize:
      12,

    color:
      '#6B5E8E',

    verticalAlign:
      'middle',

    whiteSpace:
      'nowrap'
  }

const backButton:
  React.CSSProperties = {
    color:
      '#8B5CF6',

    fontSize:
      13,

    border:
      'none',

    background:
      'transparent',

    cursor:
      'pointer'
  }
