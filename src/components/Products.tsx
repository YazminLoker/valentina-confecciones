import { useCloudRevision } from './CloudStatus'
import { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  TrendingUp,
  TrendingDown,
  Eye,
  ChevronUp,
  ChevronDown,
  Check,
  History,
  RefreshCw,
  List,
  DollarSign
} from 'lucide-react'

import type { Product, PriceHistory } from '../types'
import PriceList from './PriceList'

// ============================================================
// OPCIONES DE RESPALDO
// ============================================================

const FALLBACK_CATEGORIES = [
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

const FALLBACK_MATERIALS = [
  'Algodón',
  'Piqué',
  'Gabardina',
  'Polar',
  'Matelasé',
  'Trucker',
  'Otro'
]

// ============================================================
// FORMATOS
// ============================================================

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0
  }).format(n)

function fmtDate(value: string) {
  if (!value) return '—'

  const normalized = value.includes(' ')
    ? value.replace(' ', 'T')
    : value

  const date = new Date(normalized)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

// ============================================================
// TIPOS
// ============================================================

type View =
  | 'list'
  | 'form'
  | 'mass-update'
  | 'history'
  | 'pricelist'

type MainTab =
  | 'catalog'
  | 'pricelist'

interface Props {
  products: Product[]

  setProducts: React.Dispatch<
    React.SetStateAction<Product[]>
  >
}

// ============================================================
// COMPONENTE
// ============================================================

export default function Products({
  products,
  setProducts
}: Props) {
  const cloudRevision = useCloudRevision()
  const [deleteVersion, setDeleteVersion] = useState<number | undefined>()
  const [editVersion, setEditVersion] = useState<number | undefined>()
  const [
    mainTab,
    setMainTab
  ] =
    useState<MainTab>(
      'pricelist'
    )

  const [
    view,
    setView
  ] =
    useState<View>(
      'list'
    )

  // ==========================================================
  // CONFIGURACIÓN DESDE SQLITE
  // ==========================================================

  const [
    categories,
    setCategories
  ] =
    useState<string[]>(
      FALLBACK_CATEGORIES
    )

  const [
    materials,
    setMaterials
  ] =
    useState<string[]>(
      FALLBACK_MATERIALS
    )

  // ==========================================================
  // FORMULARIO
  // ==========================================================

  const [
    editingId,
    setEditingId
  ] =
    useState<string | null>(
      null
    )

  const [
    form,
    setForm
  ] =
    useState({
      name: '',
      category:
        FALLBACK_CATEGORIES[0],
      material:
        FALLBACK_MATERIALS[0],
      color: '',
      priceBase: 0,
      ivaPercent: 21,
      stock: 0
    })

  // ==========================================================
  // FILTROS
  // ==========================================================

  const [
    search,
    setSearch
  ] =
    useState('')

  const [
    sortCol,
    setSortCol
  ] =
    useState<string>(
      'name'
    )

  const [
    sortDir,
    setSortDir
  ] =
    useState<
      'asc' | 'desc'
    >(
      'asc'
    )

  const [
    filterCat,
    setFilterCat
  ] =
    useState('')

  const [
    filterMaterial,
    setFilterMaterial
  ] =
    useState('')

  // ==========================================================
  // ESTADOS VISUALES
  // ==========================================================

  const [
    confirmDelete,
    setConfirmDelete
  ] =
    useState<string | null>(
      null
    )

  const [
    priceHistory,
    setPriceHistory
  ] =
    useState<
      PriceHistory[]
    >([])

  const [
    successMsg,
    setSuccessMsg
  ] =
    useState('')

  const [
    errorMsg,
    setErrorMsg
  ] =
    useState('')

  const [
    saving,
    setSaving
  ] =
    useState(false)

  // ==========================================================
  // ACTUALIZACIÓN MASIVA
  // ==========================================================

  const [
    selectedIds,
    setSelectedIds
  ] =
    useState<
      Set<string>
    >(
      new Set()
    )

  const [
    massPercent,
    setMassPercent
  ] =
    useState('')

  const [
    massDir,
    setMassDir
  ] =
    useState<
      'increase' |
      'decrease'
    >(
      'increase'
    )

  const [
    massPreview,
    setMassPreview
  ] =
    useState<
      {
        id: string
        name: string
        prev: number
        next: number
      }[]
    >([])

  const [
    showMassPreview,
    setShowMassPreview
  ] =
    useState(false)

  // ==========================================================
  // PRECIO FINAL
  // ==========================================================

  const priceFinal = (
    base: number,
    iva: number
  ) =>
    Math.round(
      base *
      (
        1 +
        iva / 100
      )
    )

  // ==========================================================
  // CARGAR CONFIGURACIÓN
  // ==========================================================

  useEffect(() => {
    async function loadConfiguration() {
      try {
        const [
          categoriesDB,
          materialsDB
        ] =
          await Promise.all([
            window
              .electronAPI
              .categorias
              .obtener(),

            window
              .electronAPI
              .materiales
              .obtener()
          ])

        const categoryNames =
          categoriesDB.map(
            item =>
              item.nombre
          )

        const materialNames =
          materialsDB.map(
            item =>
              item.nombre
          )

        if (
          categoryNames.length >
          0
        ) {
          setCategories(
            categoryNames
          )
        }

        if (
          materialNames.length >
          0
        ) {
          setMaterials(
            materialNames
          )
        }
      } catch (error) {
        console.error(
          'Error cargando categorías y materiales:',
          error
        )
      }
    }

    loadConfiguration()
  }, [cloudRevision])

  // ==========================================================
  // CARGAR HISTORIAL DE PRECIOS
  // ==========================================================

  async function loadPriceHistory() {
    try {
      const historyDB =
        await window
          .electronAPI
          .historialPrecios
          .obtener()

      const formatted:
        PriceHistory[] =
        historyDB.map(
          item => ({
            productId:
              String(
                item.producto_id ||
                ''
              ),

            productName:
              item.producto_nombre ||
              '',

            date:
              item.fecha ||
              '',

            prevPrice:
              Number(
                item.precio_anterior
              ) || 0,

            newPrice:
              Number(
                item.precio_nuevo
              ) || 0,

            changePercent:
              Number(
                item.porcentaje_cambio
              ) || 0,

            user:
              item.usuario ||
              'Administrador'
          })
        )

      setPriceHistory(
        formatted
      )
    } catch (error) {
      console.error(
        'Error cargando historial:',
        error
      )
    }
  }

  useEffect(() => {
    loadPriceHistory()
  }, [cloudRevision])

  // ==========================================================
  // FILTROS Y ORDENAMIENTO
  // ==========================================================

  const filtered =
    useMemo(() => {
      let arr =
        products

      if (search) {
        const term =
          search
            .toLowerCase()
            .trim()

        arr =
          arr.filter(
            product =>
              (
                product.name ||
                ''
              )
                .toLowerCase()
                .includes(
                  term
                ) ||

              (
                product.category ||
                ''
              )
                .toLowerCase()
                .includes(
                  term
                ) ||

              (
                product.material ||
                ''
              )
                .toLowerCase()
                .includes(
                  term
                ) ||

              (
                product.color ||
                ''
              )
                .toLowerCase()
                .includes(
                  term
                )
          )
      }

      if (
        filterCat
      ) {
        arr =
          arr.filter(
            product =>
              product.category ===
              filterCat
          )
      }

      if (
        filterMaterial
      ) {
        arr =
          arr.filter(
            product =>
              product.material ===
              filterMaterial
          )
      }

      return [
        ...arr
      ].sort(
        (
          a,
          b
        ) => {
          let va =
            (
              (
                a as unknown as
                Record<
                  string,
                  unknown
                >
              )[sortCol] as
                | string
                | number
            ) || ''

          let vb =
            (
              (
                b as unknown as
                Record<
                  string,
                  unknown
                >
              )[sortCol] as
                | string
                | number
            ) || ''

          if (
            typeof va ===
            'string'
          ) {
            va =
              va.toLowerCase()
          }

          if (
            typeof vb ===
            'string'
          ) {
            vb =
              vb.toLowerCase()
          }

          if (
            va === vb
          ) {
            return 0
          }

          if (
            sortDir ===
            'asc'
          ) {
            return va <
              vb
              ? -1
              : 1
          }

          return va >
            vb
            ? -1
            : 1
        }
      )
    }, [
      products,
      search,
      filterCat,
      filterMaterial,
      sortCol,
      sortDir
    ])

  // ==========================================================
  // MENSAJES
  // ==========================================================

  function showSuccess(
    message: string
  ) {
    setSuccessMsg(
      message
    )

    setErrorMsg('')

    setTimeout(
      () =>
        setSuccessMsg(
          ''
        ),
      3000
    )
  }

  function showError(
    message: string
  ) {
    setErrorMsg(
      message
    )

    setSuccessMsg('')

    setTimeout(
      () =>
        setErrorMsg(
          ''
        ),
      4000
    )
  }

  // ==========================================================
  // NUEVO PRODUCTO
  // ==========================================================

  function openCreate() {
    setForm({
      name:
        '',

      category:
        categories[0] ||
        '',

      material:
        materials[0] ||
        '',

      color:
        '',

      priceBase:
        0,

      ivaPercent:
        21,

      stock:
        0
    })

    setEditingId(
      null
    )

    setView(
      'form'
    )
  }

  // ==========================================================
  // EDITAR PRODUCTO
  // ==========================================================

  function openEdit(
    product: Product
  ) {
    setEditVersion(product._version)
    setForm({
      name:
        product.name,

      category:
        product.category ||
        categories[0] ||
        '',

      material:
        product.material ||
        materials[0] ||
        '',

      color:
        product.color ||
        '',

      priceBase:
        product.priceBase,

      ivaPercent:
        product.ivaPercent,

      stock:
        product.stock
    })

    setEditingId(
      product.id
    )

    setView(
      'form'
    )
  }

  // ==========================================================
  // GUARDAR PRODUCTO EN SQLITE
  // ==========================================================

  async function saveProduct() {
    if (
      saving
    ) {
      return
    }

    if (
      !form.name.trim()
    ) {
      showError(
        'Ingresá el nombre del producto.'
      )

      return
    }

    if (
      form.priceBase <=
      0
    ) {
      showError(
        'Ingresá un precio mayor a cero.'
      )

      return
    }

    setSaving(
      true
    )

    try {
      const today =
        new Date()
          .toISOString()
          .split(
            'T'
          )[0]

      const final =
        priceFinal(
          form.priceBase,
          form.ivaPercent
        )

      const payload = {
        nombre:
          form.name.trim(),

        categoria:
          form.category,

        material:
          form.material,

        color:
          form.color.trim(),

        descripcion:
          products.find(p => p.id === editingId)?.description || '',

        precio_sin_iva:
          form.priceBase,

        iva_porcentaje:
          form.ivaPercent,

        precio_con_iva:
          final,

        stock:
          form.stock
      }

      // ======================================================
      // EDITAR
      // ======================================================

      if (
        editingId
      ) {
        const response =
          await window
            .electronAPI
            .productos
            .actualizar({
              _version: editVersion,
              id:
                editingId,

              ...payload
            })

        if (
          !response.success
        ) {
          throw new Error(
            'No se pudo actualizar el producto.'
          )
        }

        setProducts(
          current =>
            current.map(
              product =>
                product.id ===
                editingId
                  ? {
                      ...product,

                      name:
                        payload.nombre,

                      category:
                        payload.categoria,

                      material:
                        payload.material,

                      color:
                        payload.color,

                      priceBase:
                        payload.precio_sin_iva,

                      ivaPercent:
                        payload.iva_porcentaje,

                      priceFinal:
                        payload.precio_con_iva,

                      stock:
                        payload.stock,

                      updatedAt:
                        today
                    }
                  : product
            )
        )

        await loadPriceHistory()

        showSuccess(
          'Producto actualizado correctamente'
        )
      }

      // ======================================================
      // CREAR
      // ======================================================

      else {
        const response =
          await window
            .electronAPI
            .productos
            .crear(
              payload
            )

        if (
          !response.success ||
          !response.id
        ) {
          throw new Error(
            'No se pudo crear el producto.'
          )
        }

        const newProduct:
          Product = {
            id:
              String(
                response.id
              ),

            name:
              payload.nombre,

            category:
              payload.categoria,

            material:
              payload.material,

            color:
              payload.color,

            priceBase:
              payload.precio_sin_iva,

            ivaPercent:
              payload.iva_porcentaje,

            priceFinal:
              payload.precio_con_iva,

            stock:
              payload.stock,

            updatedAt:
              today
          }

        setProducts(
          current => [
            newProduct,
            ...current
          ]
        )

        showSuccess(
          'Producto creado correctamente'
        )
      }

      setEditingId(
        null
      )

      setView(
        'list'
      )
    } catch (error) {
      console.error(
        'Error guardando producto:',
        error
      )

      showError(
        'No se pudo guardar el producto en la base de datos.'
      )
    } finally {
      setSaving(
        false
      )
    }
  }

  // ==========================================================
  // ELIMINAR / INACTIVAR PRODUCTO
  // ==========================================================

  async function deleteProduct(
    id: string
  ) {
    try {
      const response =
        await window
          .electronAPI
          .productos
          .eliminar(
            {id, _version: deleteVersion}
          )

      if (
        !response.success
      ) {
        throw new Error(
          'No se pudo eliminar.'
        )
      }

      setProducts(
        current =>
          current.filter(
            product =>
              product.id !==
              id
          )
      )

      setConfirmDelete(
        null
      )

      showSuccess(
        'Producto eliminado correctamente'
      )
    } catch (error) {
      console.error(
        'Error eliminando producto:',
        error
      )

      showError(
        'No se pudo eliminar el producto.'
      )
    }
  }

  // ==========================================================
  // ORDENAMIENTO
  // ==========================================================

  function toggleSort(
    col: string
  ) {
    if (
      sortCol ===
      col
    ) {
      setSortDir(
        current =>
          current ===
          'asc'
            ? 'desc'
            : 'asc'
      )
    } else {
      setSortCol(
        col
      )

      setSortDir(
        'asc'
      )
    }
  }

  // ==========================================================
  // SELECCIÓN MASIVA
  // ==========================================================

  function toggleSelect(
    id: string
  ) {
    setSelectedIds(
      current => {
        const next =
          new Set(
            current
          )

        if (
          next.has(
            id
          )
        ) {
          next.delete(
            id
          )
        } else {
          next.add(
            id
          )
        }

        return next
      }
    )
  }

  function selectAll() {
    setSelectedIds(
      new Set(
        filtered.map(
          product =>
            product.id
        )
      )
    )
  }

  // ==========================================================
  // PREVISUALIZAR ACTUALIZACIÓN MASIVA
  // ==========================================================

  function previewMassUpdate() {
    const pct =
      parseFloat(
        massPercent
      )

    if (
      !pct ||
      selectedIds.size ===
        0
    ) {
      return
    }

    const preview =
      products
        .filter(
          product =>
            selectedIds.has(
              product.id
            )
        )
        .map(
          product => {
            const next =
              massDir ===
              'increase'
                ? Math.round(
                    product.priceBase *
                    (
                      1 +
                      pct /
                      100
                    )
                  )
                : Math.round(
                    product.priceBase *
                    (
                      1 -
                      pct /
                      100
                    )
                  )

            return {
              id:
                product.id,

              name:
                `${product.category} - ${product.material}`,

              prev:
                product.priceBase,

              next
            }
          }
        )

    setMassPreview(
      preview
    )

    setShowMassPreview(
      true
    )
  }

  // ==========================================================
  // APLICAR ACTUALIZACIÓN MASIVA EN SQLITE
  // ==========================================================

  async function applyMassUpdate() {
    if (
      !showMassPreview ||
      massPreview.length ===
        0
    ) {
      return
    }

    setSaving(
      true
    )

    try {
      const today =
        new Date()
          .toISOString()
          .split(
            'T'
          )[0]

      const updatedProducts:
        Product[] =
        []

      for (
        const preview
        of massPreview
      ) {
        const product =
          products.find(
            item =>
              item.id ===
              preview.id
          )

        if (
          !product
        ) {
          continue
        }

        const final =
          priceFinal(
            preview.next,
            product.ivaPercent
          )

        const response =
          await window
            .electronAPI
            .productos
            .actualizar({
              _version: product._version,
              id:
                product.id,

              nombre:
                product.name,

              categoria:
                product.category,

              material:
                product.material,

              color:
                product.color,

              descripcion:
                product.description || '',

              precio_sin_iva:
                preview.next,

              iva_porcentaje:
                product.ivaPercent,

              precio_con_iva:
                final,

              stock:
                product.stock
            })

        if (
          !response.success
        ) {
          throw new Error(
            `No se pudo actualizar ${product.name}`
          )
        }

        updatedProducts.push({
          ...product,

          priceBase:
            preview.next,

          priceFinal:
            final,

          updatedAt:
            today
        })
      }

      setProducts(
        current =>
          current.map(
            product => {
              const updated =
                updatedProducts.find(
                  item =>
                    item.id ===
                    product.id
                )

              return (
                updated ||
                product
              )
            }
          )
      )

      await loadPriceHistory()

      setSelectedIds(
        new Set()
      )

      setMassPercent(
        ''
      )

      setMassPreview(
        []
      )

      setShowMassPreview(
        false
      )

      setView(
        'list'
      )

      showSuccess(
        'Precios actualizados correctamente'
      )
    } catch (error) {
      console.error(
        'Error actualizando precios:',
        error
      )

      showError(
        'No se pudieron actualizar todos los precios.'
      )
    } finally {
      setSaving(
        false
      )
    }
  }

  // ==========================================================
  // ICONO ORDENAMIENTO
  // ==========================================================

  const SortIcon = ({
    col
  }: {
    col: string
  }) => {
    if (
      sortCol !==
      col
    ) {
      return (
        <ChevronUp
          size={12}
          style={{
            opacity:
              0.3
          }}
        />
      )
    }

    return sortDir ===
      'asc'
      ? (
        <ChevronUp
          size={12}
        />
      )
      : (
        <ChevronDown
          size={12}
        />
      )
  }

  // ==========================================================
  // TAB BAR
  // ==========================================================

  const TabBar = () => (
    <div
      style={{
        display:
          'flex',

        gap:
          4,

        background:
          '#F7F6FB',

        borderRadius:
          10,

        padding:
          3,

        width:
          'fit-content'
      }}
    >
      {(
        [
          {
            key:
              'pricelist',

            label:
              'Lista de precios',

            icon:
              DollarSign
          },

          {
            key:
              'catalog',

            label:
              'Catálogo de productos',

            icon:
              List
          }
        ] as {
          key:
            MainTab

          label:
            string

          icon:
            React.ComponentType<{
              size?: number
            }>
        }[]
      ).map(
        tab => (
          <button
            key={
              tab.key
            }

            onClick={() => {
              setMainTab(
                tab.key
              )

              if (
                tab.key ===
                'catalog'
              ) {
                setView(
                  'list'
                )
              }
            }}

            style={{
              background:
                mainTab ===
                tab.key
                  ? '#FFFFFF'
                  : 'transparent',

              color:
                mainTab ===
                tab.key
                  ? '#1E1535'
                  : '#9B8EBB',

              borderRadius:
                8,

              padding:
                '7px 16px',

              fontSize:
                13,

              fontWeight:
                600,

              border:
                'none',

              cursor:
                'pointer',

              boxShadow:
                mainTab ===
                tab.key
                  ? '0 1px 4px rgba(0,0,0,0.08)'
                  : 'none',

              display:
                'flex',

              alignItems:
                'center',

              gap:
                6
            }}
          >
            <tab.icon
              size={14}
            />

            {tab.label}
          </button>
        )
      )}
    </div>
  )

  // ==========================================================
  // LISTA DE PRECIOS
  // ==========================================================

  if (
    mainTab ===
      'pricelist' &&
    (
      view ===
        'list' ||
      view ===
        'pricelist'
    )
  ) {
    return (
      <div
        style={{
          display:
            'flex',

          flexDirection:
            'column',

          height:
            '100%',

          overflow:
            'hidden'
        }}
      >
        <div
          style={{
            padding:
              '16px 24px 12px',

            borderBottom:
              '1px solid #E5E0F5',

            background:
              '#FFFFFF',

            flexShrink:
              0,

            display:
              'flex',

            alignItems:
              'center',

            justifyContent:
              'space-between'
          }}
        >
          <h2
            style={{
              color:
                '#1E1535',

              fontSize:
                18,

              fontWeight:
                700,

              margin:
                0
            }}
          >
            Productos
          </h2>

          <TabBar />
        </div>

        <div
          style={{
            flex:
              1,

            overflow:
              'hidden'
          }}
        >
          <PriceList />
        </div>
      </div>
    )
  }

  // ==========================================================
  // CATÁLOGO
  // ==========================================================

  if (
    view ===
    'list'
  ) {
    return (
      <div className="p-6 overflow-y-auto h-full">

        {/* MENSAJES */}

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

        {errorMsg && (
          <div
            style={{
              background:
                '#FEF2F2',

              color:
                '#B91C1C',

              border:
                '1px solid #FECACA',

              borderRadius:
                10
            }}
            className="px-4 py-3 mb-4 text-sm font-medium"
          >
            {errorMsg}
          </div>
        )}

        {/* HEADER */}

        <div className="flex items-center justify-between mb-3">

          <TabBar />

          <div className="flex gap-2">

            <button
              onClick={async () => {
                await loadPriceHistory()

                setView(
                  'history'
                )
              }}
              style={{
                background:
                  '#FFFFFF',

                color:
                  '#6B5E8E',

                border:
                  '1px solid #E5E0F5',

                borderRadius:
                  8
              }}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium"
            >
              <History
                size={15}
              />

              Historial de precios
            </button>

            <button
              onClick={() => {
                setSelectedIds(
                  new Set()
                )

                setMassPreview(
                  []
                )

                setShowMassPreview(
                  false
                )

                setView(
                  'mass-update'
                )
              }}
              style={{
                background:
                  '#EDE9FE',

                color:
                  '#6D28D9',

                borderRadius:
                  8
              }}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium"
            >
              <RefreshCw
                size={15}
              />

              Actualizar precios
            </button>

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

              Nuevo producto
            </button>

          </div>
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

              onChange={
                e =>
                  setSearch(
                    e.target.value
                  )
              }

              placeholder="Buscar categoría, material o color..."

              style={{
                color:
                  '#1E1535',

                background:
                  'transparent',

                border:
                  'none',

                fontSize:
                  13
              }}

              className="flex-1 outline-none placeholder:text-[#9B8EBB]"
            />
          </div>

          <select
            value={
              filterCat
            }

            onChange={
              e =>
                setFilterCat(
                  e.target.value
                )
            }

            style={
              filterStyle
            }
          >
            <option value="">
              Todas las categorías
            </option>

            {categories.map(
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

          <select
            value={
              filterMaterial
            }

            onChange={
              e =>
                setFilterMaterial(
                  e.target.value
                )
            }

            style={
              filterStyle
            }
          >
            <option value="">
              Todos los materiales
            </option>

            {materials.map(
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
                1050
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
                  {
                    key:
                      'name',

                    label:
                      'Producto'
                  },

                  {
                    key:
                      'category',

                    label:
                      'Categoría'
                  },

                  {
                    key:
                      'material',

                    label:
                      'Material'
                  },

                  {
                    key:
                      'color',

                    label:
                      'Color'
                  },

                  {
                    key:
                      'priceBase',

                    label:
                      'Precio s/IVA'
                  },

                  {
                    key:
                      'ivaPercent',

                    label:
                      'IVA'
                  },

                  {
                    key:
                      'priceFinal',

                    label:
                      'Precio c/IVA'
                  },

                  {
                    key:
                      'stock',

                    label:
                      'Stock'
                  },

                  {
                    key:
                      'updatedAt',

                    label:
                      'Actualizado'
                  }
                ].map(
                  col => (
                    <th
                      key={
                        col.key
                      }

                      onClick={() =>
                        toggleSort(
                          col.key
                        )
                      }

                      style={{
                        color:
                          '#6B5E8E',

                        textAlign:
                          'left',

                        padding:
                          '12px 16px',

                        fontSize:
                          11,

                        fontWeight:
                          600,

                        cursor:
                          'pointer',

                        userSelect:
                          'none',

                        whiteSpace:
                          'nowrap'
                      }}
                    >
                      <span className="flex items-center gap-1">
                        {
                          col.label
                        }

                        <SortIcon
                          col={
                            col.key
                          }
                        />
                      </span>
                    </th>
                  )
                )}

                <th
                  style={{
                    padding:
                      '12px 16px'
                  }}
                />
              </tr>
            </thead>

            <tbody>
              {filtered.length ===
                0 && (
                <tr>
                  <td
                    colSpan={
                      10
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
                    No se encontraron productos
                  </td>
                </tr>
              )}

              {filtered.map(
                (
                  product,
                  index
                ) => (
                  <tr
                    key={
                      product.id
                    }

                    style={{
                      borderTop:
                        '1px solid #F5F3FF',

                      background:
                        index %
                          2 ===
                        0
                          ? '#FFFFFF'
                          : '#FDFCFF'
                    }}
                  >
                    <td style={cellStyleStrong}>
                      {product.name}
                    </td>

                    <td style={cellStyle}>
                      {product.category}
                    </td>

                    <td style={cellStyle}>
                      {product.material ||
                        '—'}
                    </td>

                    <td style={cellStyle}>
                      {product.color ||
                        '—'}
                    </td>

                    <td
                      style={{
                        ...cellStyleStrong,

                        fontWeight:
                          500
                      }}
                    >
                      {fmt(
                        product.priceBase
                      )}
                    </td>

                    <td style={cellStyle}>
                      {
                        product.ivaPercent
                      }
                      %
                    </td>

                    <td
                      style={{
                        ...cellStyleStrong,

                        color:
                          '#8B5CF6',

                        fontWeight:
                          700
                      }}
                    >
                      {fmt(
                        product.priceFinal
                      )}
                    </td>

                    <td
                      style={{
                        ...cellStyleStrong,

                        color:
                          product.stock ===
                          0
                            ? '#EF4444'
                            : product.stock <
                                10
                              ? '#F59E0B'
                              : '#1E1535'
                      }}
                    >
                      {product.stock}
                    </td>

                    <td
                      style={{
                        ...cellStyle,

                        color:
                          '#9B8EBB'
                      }}
                    >
                      {fmtDate(
                        product.updatedAt
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          '12px 16px'
                      }}
                    >
                      <div className="flex items-center gap-1">

                        <button
                          onClick={() =>
                            openEdit(
                              product
                            )
                          }

                          style={{
                            color:
                              '#8B5CF6',

                            padding:
                              6,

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
                          <Edit2
                            size={13}
                          />
                        </button>

                        <button
                          onClick={() => { setDeleteVersion(product._version); setConfirmDelete(product.id) }}

                          style={{
                            color:
                              '#EF4444',

                            padding:
                              6,

                            borderRadius:
                              6,

                            background:
                              '#FEF2F2',

                            border:
                              'none',

                            cursor:
                              'pointer'
                          }}
                        >
                          <Trash2
                            size={13}
                          />
                        </button>

                      </div>
                    </td>

                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>

        {/* CONFIRMAR ELIMINAR */}

        {confirmDelete && (
          <div
            style={{
              position:
                'fixed',

              inset:
                0,

              background:
                'rgba(0,0,0,0.4)',

              zIndex:
                50,

              display:
                'flex',

              alignItems:
                'center',

              justifyContent:
                'center'
            }}
          >
            <div
              style={{
                background:
                  '#FFFFFF',

                borderRadius:
                  16,

                padding:
                  32,

                maxWidth:
                  400,

                width:
                  '90%'
              }}
            >
              <h3
                style={{
                  color:
                    '#1E1535',

                  fontSize:
                    18,

                  fontWeight:
                    700,

                  marginBottom:
                    8
                }}
              >
                Eliminar producto
              </h3>

              <p
                style={{
                  color:
                    '#6B5E8E',

                  fontSize:
                    14,

                  marginBottom:
                    24
                }}
              >
                El producto dejará de aparecer en el sistema, pero sus ventas anteriores se conservarán.
              </p>

              <div className="flex gap-3 justify-end">

                <button
                  onClick={() =>
                    setConfirmDelete(
                      null
                    )
                  }

                  style={{
                    border:
                      '1px solid #E5E0F5',

                    borderRadius:
                      8,

                    padding:
                      '8px 20px',

                    color:
                      '#6B5E8E',

                    fontSize:
                      14,

                    background:
                      '#FFFFFF',

                    cursor:
                      'pointer'
                  }}
                >
                  Cancelar
                </button>

                <button
                  onClick={() =>
                    deleteProduct(
                      confirmDelete
                    )
                  }

                  style={{
                    background:
                      '#EF4444',

                    borderRadius:
                      8,

                    padding:
                      '8px 20px',

                    color:
                      '#FFFFFF',

                    fontSize:
                      14,

                    fontWeight:
                      600,

                    border:
                      'none',

                    cursor:
                      'pointer'
                  }}
                >
                  Eliminar
                </button>

              </div>
            </div>
          </div>
        )}

      </div>
    )
  }

  // ==========================================================
  // FORMULARIO
  // ==========================================================

  if (
    view ===
    'form'
  ) {
    return (
      <div className="p-6 overflow-y-auto h-full max-w-2xl mx-auto">

        <div className="flex items-center gap-3 mb-6">

          <button
            onClick={() =>
              setView(
                'list'
              )
            }

            style={{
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
            }}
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
              ? 'Editar producto'
              : 'Nuevo producto'}
          </h2>
        </div>

        {errorMsg && (
          <div
            style={{
              background:
                '#FEF2F2',

              color:
                '#B91C1C',

              border:
                '1px solid #FECACA',

              borderRadius:
                10,

              padding:
                '10px 14px',

              marginBottom:
                16,

              fontSize:
                13
            }}
          >
            {errorMsg}
          </div>
        )}

        <div
          style={{
            background:
              '#FFFFFF',

            border:
              '1px solid #E5E0F5',

            borderRadius:
              16,

            padding:
              32
          }}
        >
          <div className="grid grid-cols-2 gap-4">

            <Field
              label="Nombre del producto"
              required
              className="col-span-2"
            >
              <input
                value={
                  form.name
                }

                onChange={
                  e =>
                    setForm(
                      current => ({
                        ...current,

                        name:
                          e.target.value
                      })
                    )
                }

                placeholder="Ej: Gorra Gabardina"

                style={
                  inputStyle
                }
              />
            </Field>

            <Field label="Categoría">
              <select
                value={
                  form.category
                }

                onChange={
                  e =>
                    setForm(
                      current => ({
                        ...current,

                        category:
                          e.target.value
                      })
                    )
                }

                style={
                  inputStyle
                }
              >
                {categories.map(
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
            </Field>

            <Field label="Material">
              <select
                value={
                  form.material
                }

                onChange={
                  e =>
                    setForm(
                      current => ({
                        ...current,

                        material:
                          e.target.value
                      })
                    )
                }

                style={
                  inputStyle
                }
              >
                {materials.map(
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
            </Field>

            <Field
              label="Color"
              className="col-span-2"
            >
              <input
                value={
                  form.color
                }

                onChange={
                  e =>
                    setForm(
                      current => ({
                        ...current,

                        color:
                          e.target.value
                      })
                    )
                }

                placeholder="Ej: Negro, blanco, azul..."

                style={
                  inputStyle
                }
              />
            </Field>

            {/* PRECIOS */}

            <div
              className="col-span-2"
              style={{
                border:
                  '1px solid #EDE9FE',

                borderRadius:
                  12,

                padding:
                  20,

                background:
                  '#FDFCFF'
              }}
            >
              <p
                style={{
                  color:
                    '#8B5CF6',

                  fontSize:
                    12,

                  fontWeight:
                    700,

                  marginBottom:
                    12,

                  textTransform:
                    'uppercase',

                  letterSpacing:
                    '0.05em'
                }}
              >
                Precio de la prenda / producto
              </p>

              <div className="grid grid-cols-3 gap-4">

                <Field
                  label="Precio sin IVA ($)"
                  required
                >
                  <input
                    type="number"

                    value={
                      form.priceBase ||
                      ''
                    }

                    min={
                      0
                    }

                    onChange={
                      e =>
                        setForm(
                          current => ({
                            ...current,

                            priceBase:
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
                </Field>

                <Field label="IVA (%)">
                  <select
                    value={
                      form.ivaPercent
                    }

                    onChange={
                      e =>
                        setForm(
                          current => ({
                            ...current,

                            ivaPercent:
                              parseFloat(
                                e.target.value
                              )
                          })
                        )
                    }

                    style={
                      inputStyle
                    }
                  >
                    <option value={0}>
                      0%
                    </option>

                    <option value={10.5}>
                      10.5%
                    </option>

                    <option value={21}>
                      21%
                    </option>

                    <option value={27}>
                      27%
                    </option>
                  </select>
                </Field>

                <Field label="Precio con IVA">
                  <div
                    style={{
                      ...inputStyle,

                      background:
                        '#F5F3FF',

                      color:
                        '#8B5CF6',

                      fontWeight:
                        700,

                      display:
                        'flex',

                      alignItems:
                        'center'
                    }}
                  >
                    {fmt(
                      priceFinal(
                        form.priceBase,
                        form.ivaPercent
                      )
                    )}
                  </div>
                </Field>

              </div>
            </div>

            <Field
              label="Stock"
              className="col-span-2"
            >
              <input
                type="number"

                value={
                  form.stock ||
                  ''
                }

                min={
                  0
                }

                onChange={
                  e =>
                    setForm(
                      current => ({
                        ...current,

                        stock:
                          parseInt(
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
            </Field>

          </div>

          <div className="flex gap-3 justify-end mt-6">

            <button
              onClick={() =>
                setView(
                  'list'
                )
              }

              disabled={
                saving
              }

              style={{
                border:
                  '1px solid #E5E0F5',

                borderRadius:
                  8,

                padding:
                  '10px 24px',

                color:
                  '#6B5E8E',

                fontSize:
                  14,

                background:
                  '#FFFFFF',

                cursor:
                  'pointer'
              }}
            >
              Cancelar
            </button>

            <button
              onClick={
                saveProduct
              }

              disabled={
                saving ||
                !form.name.trim() ||
                form.priceBase <=
                  0
              }

              style={{
                background:
                  !saving &&
                  form.name.trim() &&
                  form.priceBase >
                    0
                    ? '#8B5CF6'
                    : '#DDD6FE',

                borderRadius:
                  8,

                padding:
                  '10px 24px',

                color:
                  '#FFFFFF',

                fontSize:
                  14,

                fontWeight:
                  600,

                border:
                  'none',

                cursor:
                  !saving &&
                  form.name.trim() &&
                  form.priceBase >
                    0
                    ? 'pointer'
                    : 'not-allowed'
              }}
            >
              {saving
                ? 'Guardando...'
                : editingId
                  ? 'Guardar cambios'
                  : 'Crear producto'}
            </button>

          </div>
        </div>
      </div>
    )
  }

  // ==========================================================
  // ACTUALIZACIÓN MASIVA
  // ==========================================================

  if (
    view ===
    'mass-update'
  ) {
    return (
      <div className="p-6 overflow-y-auto h-full">

        <div className="flex items-center gap-3 mb-6">

          <button
            onClick={() =>
              setView(
                'list'
              )
            }
            style={backButtonStyle}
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
            Actualización masiva de precios
          </h2>

        </div>

        {errorMsg && (
          <div
            style={{
              background:
                '#FEF2F2',

              color:
                '#B91C1C',

              border:
                '1px solid #FECACA',

              borderRadius:
                10,

              padding:
                '10px 14px',

              marginBottom:
                16,

              fontSize:
                13
            }}
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-3 gap-4 mb-5">

          <div
            className="col-span-2"
            style={{
              background:
                '#FFFFFF',

              border:
                '1px solid #E5E0F5',

              borderRadius:
                12,

              padding:
                20
            }}
          >

            <div className="flex items-center gap-4 mb-4">

              <div className="flex gap-2">

                <button
                  onClick={() =>
                    setMassDir(
                      'increase'
                    )
                  }

                  style={{
                    background:
                      massDir ===
                      'increase'
                        ? '#DCFCE7'
                        : '#F7F6FB',

                    color:
                      massDir ===
                      'increase'
                        ? '#15803D'
                        : '#6B5E8E',

                    borderRadius:
                      8,

                    padding:
                      '8px 16px',

                    fontSize:
                      13,

                    fontWeight:
                      600,

                    border:
                      'none',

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
                  <TrendingUp
                    size={14}
                  />

                  Aumentar
                </button>

                <button
                  onClick={() =>
                    setMassDir(
                      'decrease'
                    )
                  }

                  style={{
                    background:
                      massDir ===
                      'decrease'
                        ? '#FEF2F2'
                        : '#F7F6FB',

                    color:
                      massDir ===
                      'decrease'
                        ? '#B91C1C'
                        : '#6B5E8E',

                    borderRadius:
                      8,

                    padding:
                      '8px 16px',

                    fontSize:
                      13,

                    fontWeight:
                      600,

                    border:
                      'none',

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
                  <TrendingDown
                    size={14}
                  />

                  Disminuir
                </button>

              </div>

              <div
                style={{
                  background:
                    '#F7F6FB',

                  border:
                    '1px solid #E5E0F5',

                  borderRadius:
                    8,

                  display:
                    'flex',

                  alignItems:
                    'center',

                  gap:
                    8,

                  padding:
                    '6px 12px'
                }}
              >
                <input
                  type="number"

                  min={
                    0
                  }

                  max={
                    100
                  }

                  value={
                    massPercent
                  }

                  onChange={
                    e => {
                      setMassPercent(
                        e.target.value
                      )

                      setShowMassPreview(
                        false
                      )
                    }
                  }

                  placeholder="0"

                  style={{
                    width:
                      60,

                    background:
                      'transparent',

                    border:
                      'none',

                    fontSize:
                      14,

                    fontWeight:
                      700,

                    color:
                      '#1E1535',

                    outline:
                      'none'
                  }}
                />

                <span
                  style={{
                    color:
                      '#6B5E8E',

                    fontSize:
                      14
                  }}
                >
                  %
                </span>
              </div>

              <button
                onClick={
                  selectAll
                }

                style={linkButtonStyle}
              >
                Seleccionar todos
              </button>

              <button
                onClick={() =>
                  setSelectedIds(
                    new Set()
                  )
                }

                style={{
                  ...linkButtonStyle,

                  color:
                    '#9B8EBB'
                }}
              >
                Deseleccionar
              </button>

            </div>

            <table className="w-full">

              <thead
                style={{
                  background:
                    '#F7F6FB'
                }}
              >
                <tr>
                  <th style={smallTh}>
                    ☑
                  </th>

                  <th style={smallTh}>
                    Producto
                  </th>

                  <th style={smallTh}>
                    Categoría
                  </th>

                  <th style={smallTh}>
                    Material
                  </th>

                  <th style={smallTh}>
                    Precio actual
                  </th>

                  <th style={smallTh}>
                    Precio nuevo
                  </th>
                </tr>
              </thead>

              <tbody>
                {products.map(
                  product => {
                    const pct =
                      parseFloat(
                        massPercent
                      ) || 0

                    const newPrice =
                      selectedIds.has(
                        product.id
                      )
                        ? massDir ===
                          'increase'
                          ? Math.round(
                              product.priceBase *
                              (
                                1 +
                                pct /
                                100
                              )
                            )
                          : Math.round(
                              product.priceBase *
                              (
                                1 -
                                pct /
                                100
                              )
                            )
                        : product.priceBase

                    return (
                      <tr
                        key={
                          product.id
                        }

                        style={{
                          borderTop:
                            '1px solid #F5F3FF'
                        }}
                      >
                        <td
                          style={{
                            padding:
                              '10px 12px'
                          }}
                        >
                          <input
                            type="checkbox"

                            checked={
                              selectedIds.has(
                                product.id
                              )
                            }

                            onChange={() =>
                              toggleSelect(
                                product.id
                              )
                            }

                            style={{
                              accentColor:
                                '#8B5CF6',

                              width:
                                15,

                              height:
                                15,

                              cursor:
                                'pointer'
                            }}
                          />
                        </td>

                        <td style={smallCell}>
                          {product.name}
                        </td>

                        <td style={smallCell}>
                          {product.category}
                        </td>

                        <td style={smallCell}>
                          {product.material}
                        </td>

                        <td style={smallCell}>
                          {fmt(
                            product.priceBase
                          )}
                        </td>

                        <td
                          style={{
                            ...smallCell,

                            color:
                              selectedIds.has(
                                product.id
                              ) &&
                              pct >
                                0
                                ? massDir ===
                                  'increase'
                                  ? '#15803D'
                                  : '#B91C1C'
                                : '#6B5E8E',

                            fontWeight:
                              selectedIds.has(
                                product.id
                              ) &&
                              pct >
                                0
                                ? 700
                                : 400
                          }}
                        >
                          {selectedIds.has(
                            product.id
                          ) &&
                          pct > 0
                            ? fmt(
                                newPrice
                              )
                            : '—'}
                        </td>
                      </tr>
                    )
                  }
                )}
              </tbody>
            </table>

          </div>

          {/* RESUMEN */}

          <div
            style={{
              background:
                '#FFFFFF',

              border:
                '1px solid #E5E0F5',

              borderRadius:
                12,

              padding:
                20,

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
              Resumen
            </h3>

            <div style={summaryRow}>
              <span
                style={{
                  color:
                    '#6B5E8E'
                }}
              >
                Seleccionados
              </span>

              <span
                style={{
                  color:
                    '#1E1535',

                  fontWeight:
                    700
                }}
              >
                {
                  selectedIds.size
                }{' '}
                productos
              </span>
            </div>

            <div
              style={{
                ...summaryRow,

                marginTop:
                  12
              }}
            >
              <span
                style={{
                  color:
                    '#6B5E8E'
                }}
              >
                Operación
              </span>

              <span
                style={{
                  color:
                    massDir ===
                    'increase'
                      ? '#15803D'
                      : '#B91C1C',

                  fontWeight:
                    600
                }}
              >
                {massDir ===
                'increase'
                  ? '+'
                  : '-'}

                {massPercent ||
                  '0'}

                %
              </span>
            </div>

            <div className="flex flex-col gap-2 mt-6">

              <button
                onClick={
                  previewMassUpdate
                }

                disabled={
                  selectedIds.size ===
                    0 ||
                  !massPercent
                }

                style={{
                  background:
                    selectedIds.size >
                      0 &&
                    massPercent
                      ? '#EDE9FE'
                      : '#F5F3FF',

                  color:
                    selectedIds.size >
                      0 &&
                    massPercent
                      ? '#6D28D9'
                      : '#C4B5FD',

                  borderRadius:
                    8,

                  padding:
                    '10px',

                  fontSize:
                    13,

                  fontWeight:
                    600,

                  width:
                    '100%',

                  border:
                    'none'
                }}
              >
                <Eye
                  size={13}
                  style={{
                    display:
                      'inline',

                    marginRight:
                      6
                  }}
                />

                Previsualizar
              </button>

              <button
                onClick={
                  applyMassUpdate
                }

                disabled={
                  !showMassPreview ||
                  saving
                }

                style={{
                  background:
                    showMassPreview &&
                    !saving
                      ? '#8B5CF6'
                      : '#DDD6FE',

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

                  width:
                    '100%',

                  border:
                    'none'
                }}
              >
                {saving
                  ? 'Actualizando...'
                  : 'Aplicar actualización'}
              </button>

            </div>

            {showMassPreview &&
              massPreview.length >
                0 && (
                <div
                  style={{
                    marginTop:
                      16,

                    borderTop:
                      '1px solid #E5E0F5',

                    paddingTop:
                      16
                  }}
                >
                  <p
                    style={{
                      color:
                        '#6B5E8E',

                      fontSize:
                        11,

                      fontWeight:
                        600,

                      marginBottom:
                        8
                    }}
                  >
                    PREVISUALIZACIÓN
                  </p>

                  {massPreview.map(
                    item => (
                      <div
                        key={
                          item.id
                        }

                        style={{
                          marginBottom:
                            10,

                          fontSize:
                            12
                        }}
                      >
                        <p
                          style={{
                            color:
                              '#1E1535',

                            fontWeight:
                              500,

                            marginBottom:
                              2
                          }}
                        >
                          {item.name}
                        </p>

                        <div
                          style={{
                            display:
                              'flex',

                            alignItems:
                              'center',

                            gap:
                              6
                          }}
                        >
                          <span
                            style={{
                              color:
                                '#9B8EBB',

                              textDecoration:
                                'line-through'
                            }}
                          >
                            {fmt(
                              item.prev
                            )}
                          </span>

                          <span
                            style={{
                              color:
                                '#8B5CF6'
                            }}
                          >
                            →
                          </span>

                          <span
                            style={{
                              color:
                                massDir ===
                                'increase'
                                  ? '#15803D'
                                  : '#B91C1C',

                              fontWeight:
                                700
                            }}
                          >
                            {fmt(
                              item.next
                            )}
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}

          </div>
        </div>
      </div>
    )
  }

  // ==========================================================
  // HISTORIAL
  // ==========================================================

  if (
    view ===
    'history'
  ) {
    return (
      <div className="p-6 overflow-y-auto h-full">

        <div className="flex items-center gap-3 mb-6">

          <button
            onClick={() =>
              setView(
                'list'
              )
            }

            style={
              backButtonStyle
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
            Historial de precios
          </h2>

        </div>

        <div
          style={{
            background:
              '#FFFFFF',

            border:
              '1px solid #E5E0F5',

            borderRadius:
              12,

            overflow:
              'hidden'
          }}
        >
          <table className="w-full">

            <thead
              style={{
                background:
                  '#F7F6FB'
              }}
            >
              <tr>
                {[
                  'Fecha',
                  'Producto',
                  'Precio anterior',
                  '% cambio',
                  'Precio nuevo',
                  'Usuario'
                ].map(
                  header => (
                    <th
                      key={
                        header
                      }

                      style={{
                        padding:
                          '12px 16px',

                        textAlign:
                          'left',

                        fontSize:
                          11,

                        color:
                          '#9B8EBB',

                        fontWeight:
                          600
                      }}
                    >
                      {header}
                    </th>
                  )
                )}
              </tr>
            </thead>

            <tbody>

              {priceHistory.length ===
                0 && (
                <tr>
                  <td
                    colSpan={
                      6
                    }

                    style={{
                      textAlign:
                        'center',

                      padding:
                        40,

                      color:
                        '#9B8EBB',

                      fontSize:
                        13
                    }}
                  >
                    Todavía no hay cambios de precios registrados.
                  </td>
                </tr>
              )}

              {priceHistory.map(
                (
                  history,
                  index
                ) => (
                  <tr
                    key={
                      `${history.productId}-${history.date}-${index}`
                    }

                    style={{
                      borderTop:
                        '1px solid #F5F3FF'
                    }}
                  >
                    <td style={historyCell}>
                      {fmtDate(
                        history.date
                      )}
                    </td>

                    <td
                      style={{
                        ...historyCell,

                        color:
                          '#1E1535',

                        fontWeight:
                          500
                      }}
                    >
                      {
                        history.productName
                      }
                    </td>

                    <td
                      style={{
                        ...historyCell,

                        color:
                          '#9B8EBB',

                        textDecoration:
                          'line-through'
                      }}
                    >
                      {fmt(
                        history.prevPrice
                      )}
                    </td>

                    <td style={historyCell}>
                      <span
                        style={{
                          background:
                            history.changePercent >
                            0
                              ? '#DCFCE7'
                              : '#FEF2F2',

                          color:
                            history.changePercent >
                            0
                              ? '#15803D'
                              : '#B91C1C',

                          borderRadius:
                            999,

                          padding:
                            '2px 8px',

                          fontWeight:
                            600,

                          fontSize:
                            12,

                          display:
                            'inline-flex',

                          alignItems:
                            'center',

                          gap:
                            3
                        }}
                      >
                        {history.changePercent >
                        0
                          ? (
                            <TrendingUp
                              size={11}
                            />
                          )
                          : (
                            <TrendingDown
                              size={11}
                            />
                          )}

                        {history.changePercent >
                        0
                          ? '+'
                          : ''}

                        {
                          history.changePercent
                        }
                        %
                      </span>
                    </td>

                    <td
                      style={{
                        ...historyCell,

                        color:
                          '#8B5CF6',

                        fontWeight:
                          700
                      }}
                    >
                      {fmt(
                        history.newPrice
                      )}
                    </td>

                    <td style={historyCell}>
                      {history.user}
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

  return null
}

// ============================================================
// FIELD
// ============================================================

function Field({
  label,
  children,
  required,
  className
}: {
  label: string

  children:
    React.ReactNode

  required?: boolean

  className?: string
}) {
  return (
    <div
      className={
        className
      }
    >
      <label
        style={{
          color:
            '#6B5E8E',

          fontSize:
            12,

          fontWeight:
            600,

          display:
            'block',

          marginBottom:
            6
        }}
      >
        {label}

        {required && (
          <span
            style={{
              color:
                '#EF4444',

              marginLeft:
                2
            }}
          >
            *
          </span>
        )}
      </label>

      {children}
    </div>
  )
}

// ============================================================
// ESTILOS
// ============================================================

const inputStyle:
  React.CSSProperties = {
    width:
      '100%',

    border:
      '1px solid #E5E0F5',

    borderRadius:
      8,

    padding:
      '10px 12px',

    fontSize:
      13,

    color:
      '#1E1535',

    background:
      '#FFFFFF',

    outline:
      'none',

    boxSizing:
      'border-box'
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

const cellStyle:
  React.CSSProperties = {
    padding:
      '12px 16px',

    fontSize:
      12,

    color:
      '#6B5E8E',

    whiteSpace:
      'nowrap'
  }

const cellStyleStrong:
  React.CSSProperties = {
    padding:
      '12px 16px',

    fontSize:
      13,

    color:
      '#1E1535',

    fontWeight:
      600,

    whiteSpace:
      'nowrap'
  }

const smallTh:
  React.CSSProperties = {
    padding:
      '10px 12px',

    textAlign:
      'left',

    fontSize:
      11,

    color:
      '#9B8EBB',

    fontWeight:
      600
  }

const smallCell:
  React.CSSProperties = {
    padding:
      '10px 12px',

    fontSize:
      12,

    color:
      '#6B5E8E'
  }

const summaryRow:
  React.CSSProperties = {
    display:
      'flex',

    justifyContent:
      'space-between',

    fontSize:
      13
  }

const historyCell:
  React.CSSProperties = {
    padding:
      '12px 16px',

    fontSize:
      12,

    color:
      '#6B5E8E'
  }

const backButtonStyle:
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

const linkButtonStyle:
  React.CSSProperties = {
    color:
      '#8B5CF6',

    fontSize:
      13,

    fontWeight:
      500,

    border:
      'none',

    background:
      'none',

    cursor:
      'pointer'
  }