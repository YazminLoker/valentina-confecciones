import { useCloudRevision } from './CloudStatus'
import { useState, useCallback, useEffect, Fragment } from 'react'
import { Check, Save, Plus, Pencil, Trash2, X, Settings2, Search, FileDown } from 'lucide-react'

// ── Types ─────────────────────────────────────────────────────────────────────

type PriceMode = 'MINORISTA' | 'MAYORISTA'
type Technique = 'DTF' | 'BORDADO' | 'LISO'
type PriceKey = string

import initialPrices from '../../data/precios-iniciales.json'
const INITIAL_CATS = initialPrices.categorias
const INITIAL_PRODUCTS: Record<string, string[]> = initialPrices.productos

function makeKey(cat: string, product: string, technique: Technique, mode: PriceMode): PriceKey {
  return `${cat}|${product}|${technique}|${technique === 'LISO' ? 'UNITARIO' : mode}`
}

const parsePrice = (raw: string) => {
  const normalized = raw
    .trim()
    .replace(/\s/g, '')
    .replace(/\$/g, '')
    .replace(',', '.')

  return Number(normalized) || 0
}

const fmtNumber = (value: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(value)

const fmtDisplay = (raw: string) => {
  const n = parsePrice(raw)
  if (!raw.trim()) return ''
  return fmtNumber(n)
}

const getFinalPrice = (raw: string) =>
  Math.round(parsePrice(raw) * 1.21 * 100) / 100

// ── Component ─────────────────────────────────────────────────────────────────

export default function PriceList() {
  const cloudRevision = useCloudRevision()
  const [version, setVersion] = useState<number | undefined>()
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [mode, setMode] = useState<PriceMode>('MAYORISTA')
  const [cats, setCats] = useState<string[]>(INITIAL_CATS)
  const [productsByCat, setProductsByCat] = useState<Record<string, string[]>>(INITIAL_PRODUCTS)
  const [cat, setCat] = useState<string>('REMERAS')
  const [prices, setPrices] = useState<Record<PriceKey, string>>(initialPrices.precios)
  const [editingCell, setEditingCell] = useState<PriceKey | null>(null)
  const [editCellVal, setEditCellVal] = useState('')
  const [saved, setSaved] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [exportingMode, setExportingMode] = useState<PriceMode | null>(null)

  useEffect(() => {
    if (dirty) return
    let mounted = true

    async function loadPriceList() {
      try {
        const data =
          await window
            .electronAPI
            .listaPrecios
            .obtener()

        if (
          !mounted ||
          !data
        ) {
          return
        }

        if (
          data.categorias.length >
          0
        ) {
          setCats(
            data.categorias
          )

          setCat(
            current =>
              data.categorias.includes(
                current
              )
                ? current
                : data.categorias[0]
          )
        }

        setVersion(data._version)
        setLoaded(true)
        setLoadError('')
        setProductsByCat(
          data.productos
        )

        setPrices(
          data.precios
        )
      } catch (error) {
        setLoadError('No se pudo cargar la lista del servidor. Revisá la conexión.')
        console.error(
          'Error cargando la lista de precios:',
          error
        )
      }
    }

    loadPriceList()

    return () => {
      mounted = false
    }
  }, [cloudRevision, dirty])
  // Category editing
  const [editingCat, setEditingCat] = useState<string | null>(null)
  const [editCatVal, setEditCatVal] = useState('')
  const [addingCat, setAddingCat] = useState(false)
  const [newCatVal, setNewCatVal] = useState('')
  const [deleteCatConfirm, setDeleteCatConfirm] = useState<string | null>(null)

  // Product editing
  const [editingProduct, setEditingProduct] = useState<{ old: string } | null>(null)
  const [editProductVal, setEditProductVal] = useState('')
  const [addingProduct, setAddingProduct] = useState(false)
  const [newProductVal, setNewProductVal] = useState('')
  const [deleteProductConfirm, setDeleteProductConfirm] = useState<string | null>(null)

  const isPlain = cat === 'PRODUCTOS LISOS'
  const techniques: Technique[] = isPlain ? ['LISO'] : ['DTF', 'BORDADO']
  const products = productsByCat[cat] ?? []

  const visibleProducts = products.filter(
    product =>
      product
        .toLocaleLowerCase('es')
        .includes(
          productSearch
            .trim()
            .toLocaleLowerCase('es')
        )
  )

  const getPrice = useCallback((product: string, technique: Technique) =>
    prices[makeKey(cat, product, technique, mode)] || ''
  , [prices, cat, mode])

  // ── Price cell handlers ──────────────────────────────────────────────────

  function startEditCell(product: string, technique: Technique) {
    setDirty(true)
    const key = makeKey(cat, product, technique, mode)
    setEditingCell(key)
    setEditCellVal(prices[key] || '')
  }

  function commitCell(product: string, technique: Technique) {
    setDirty(true)
    const key = makeKey(cat, product, technique, mode)
    setPrices(p => ({ ...p, [key]: editCellVal }))
    setEditingCell(null)
  }

  function handleCellKey(e: React.KeyboardEvent, product: string, technique: Technique) {
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); commitCell(product, technique) }
    if (e.key === 'Escape') setEditingCell(null)
  }

  function clearPrice(product: string, technique: Technique) {
    setDirty(true)
    const key = makeKey(cat, product, technique, mode)
    setPrices(p => { const n = { ...p }; delete n[key]; return n })
  }

  // ── Category handlers ───────────────────────────────────────────────────

  function startEditCat(c: string) {
    setDirty(true)
    setEditingCat(c)
    setEditCatVal(c)
    setAddingCat(false)
  }

  function commitEditCat() {
    setDirty(true)
    const newName = editCatVal.trim().toUpperCase()
    if (!newName || newName === editingCat || cats.includes(newName)) { setEditingCat(null); return }
    const old = editingCat!
    setCats(cs => cs.map(c => c === old ? newName : c))
    setProductsByCat(pb => {
      const n = { ...pb }
      n[newName] = n[old] ?? []
      delete n[old]
      return n
    })
    // Migrate prices
    setPrices(p => {
      const n: Record<string, string> = {}
      for (const [k, v] of Object.entries(p)) {
        const parts = k.split('|')
        if (parts[0] === old) parts[0] = newName
        n[parts.join('|')] = v
      }
      return n
    })
    if (cat === old) setCat(newName)
    setEditingCat(null)
  }

  function addCategory() {
    setDirty(true)
    const name = newCatVal.trim().toUpperCase()
    if (!name || cats.includes(name)) { setAddingCat(false); setNewCatVal(''); return }
    setCats(cs => [...cs, name])
    setProductsByCat(pb => ({ ...pb, [name]: [] }))
    setCat(name)
    setAddingCat(false)
    setNewCatVal('')
  }

  function deleteCategory(c: string) {
    setDirty(true)
    setCats(cs => cs.filter(x => x !== c))
    setProductsByCat(pb => { const n = { ...pb }; delete n[c]; return n })
    if (cat === c) setCat(cats.find(x => x !== c) || '')
    setDeleteCatConfirm(null)
  }

  // ── Product handlers ─────────────────────────────────────────────────────

  function startEditProduct(p: string) {
    setDirty(true)
    setEditingProduct({ old: p })
    setEditProductVal(p)
    setAddingProduct(false)
  }

  function commitEditProduct() {
    setDirty(true)
    const newName = editProductVal.trim()
    const old = editingProduct!.old
    if (!newName || newName === old) { setEditingProduct(null); return }
    setProductsByCat(pb => ({
      ...pb,
      [cat]: pb[cat].map(p => p === old ? newName : p)
    }))
    // Migrate prices for this product
    setPrices(p => {
      const n: Record<string, string> = {}
      for (const [k, v] of Object.entries(p)) {
        const parts = k.split('|')
        // key = cat|product|technique|mode
        if (parts[0] === cat && parts[1] === old) parts[1] = newName
        n[parts.join('|')] = v
      }
      return n
    })
    setEditingProduct(null)
  }

  function addProduct() {
    setDirty(true)
    const name = newProductVal.trim()
    if (!name || (productsByCat[cat] ?? []).includes(name)) { setAddingProduct(false); setNewProductVal(''); return }
    setProductsByCat(pb => ({ ...pb, [cat]: [...(pb[cat] ?? []), name] }))
    setAddingProduct(false)
    setNewProductVal('')
  }

  function deleteProduct(p: string) {
    setDirty(true)
    setProductsByCat(pb => ({ ...pb, [cat]: pb[cat].filter(x => x !== p) }))
    // Remove prices for this product
    setPrices(pr => {
      const n: Record<string, string> = {}
      for (const [k, v] of Object.entries(pr)) {
        if (!k.startsWith(`${cat}|${p}|`)) n[k] = v
      }
      return n
    })
    setDeleteProductConfirm(null)
  }

  async function saveAll() {
    try {
      const result =
        await window
          .electronAPI
          .listaPrecios
          .guardar({
            _version: version,
            categorias:
              cats,

            productos:
              productsByCat,

            precios:
              prices
          })

      if (
        !result.success
      ) {
        throw new Error(
          'No se pudo guardar la lista de precios.'
        )
      }

      setVersion(result._version)
      setDirty(false)
      setSaved(true)

      setTimeout(
        () =>
          setSaved(false),
        2500
      )
    } catch (error) {
      console.error(
        'Error guardando la lista de precios:',
        error
      )

      window.alert(
        error instanceof Error ? error.message : 'No se pudo guardar la lista de precios.'
      )
    }
  }

  async function exportPdf(
    exportMode: PriceMode
  ) {
    try {
      setExportingMode(
        exportMode
      )

      const result =
        await window
          .electronAPI
          .listaPrecios
          .exportarPdf({
            modo:
              exportMode,

            categorias:
              cats,

            productos:
              productsByCat,

            precios:
              prices
          })

      if (
        result.success
      ) {
        window.alert(
          `PDF ${exportMode.toLowerCase()} guardado correctamente.`
        )
      }
    } catch (error) {
      console.error(
        'Error generando el PDF de precios:',
        error
      )

      window.alert(
        'No se pudo generar el PDF de la lista de precios.'
      )
    } finally {
      setExportingMode(
        null
      )
    }
  }

  const filledCount = products.reduce((acc, p) => acc + techniques.filter(t => getPrice(p, t) !== '').length, 0)
  const totalFields = products.length * techniques.length

  // ── Render ──────────────────────────────────────────────────────────────

  if (!loaded) return <div className="p-6">{loadError || 'Cargando precios…'}</div>
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* ── Top controls ── */}
      <div style={{ padding: '14px 24px 0', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          {/* Mode toggle */}
          <div style={{ display: 'flex', gap: 4, background: '#F7F6FB', borderRadius: 12, padding: 4 }}>
            {isPlain ? <span className="px-4 py-2 text-sm font-semibold text-purple-700">LISOS · PRECIO UNITARIO</span> : (['MINORISTA', 'MAYORISTA'] as PriceMode[]).map(m => (
              <button key={m} onClick={() => setMode(m)}
                style={{
                  padding: '8px 26px', borderRadius: 9, border: 'none', cursor: 'pointer',
                  fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 700,
                  background: mode === m ? (m === 'MINORISTA' ? '#8B5CF6' : '#6D28D9') : 'transparent',
                  color: mode === m ? '#FFFFFF' : '#9B8EBB',
                  boxShadow: mode === m ? '0 2px 8px rgba(139,92,246,0.3)' : 'none',
                  transition: 'all 0.15s',
                }}>
                {m}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ background: '#F7F6FB', borderRadius: 8, padding: '5px 12px', fontSize: 12, color: '#9B8EBB' }}>
              <span style={{ color: '#8B5CF6', fontWeight: 700 }}>{filledCount}</span> / {totalFields} precios cargados
            </div>
            <button
              onClick={() => exportPdf('MINORISTA')}
              disabled={exportingMode !== null}
              style={{ background: '#FFFFFF', color: '#6D28D9', border: '1px solid #DDD6FE', borderRadius: 9, padding: '8px 12px', fontSize: 12, fontWeight: 600, cursor: exportingMode === null ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <FileDown size={13} />
              {exportingMode === 'MINORISTA' ? 'Generando...' : 'PDF Minorista'}
            </button>
            <button
              onClick={() => exportPdf('MAYORISTA')}
              disabled={exportingMode !== null}
              style={{ background: '#FFFFFF', color: '#6D28D9', border: '1px solid #DDD6FE', borderRadius: 9, padding: '8px 12px', fontSize: 12, fontWeight: 600, cursor: exportingMode === null ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <FileDown size={13} />
              {exportingMode === 'MAYORISTA' ? 'Generando...' : 'PDF Mayorista'}
            </button>
            <button onClick={() => { setEditMode(e => !e); setEditingCat(null); setEditingProduct(null); setAddingCat(false); setAddingProduct(false) }}
              style={{
                background: editMode ? '#FEF2F2' : '#F7F6FB',
                color: editMode ? '#EF4444' : '#6B5E8E',
                border: `1px solid ${editMode ? '#FECACA' : '#E5E0F5'}`,
                borderRadius: 9, padding: '8px 16px', fontSize: 13, fontWeight: 600,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              }}>
              {editMode ? <><X size={14} /> Salir de edición</> : <><Settings2 size={14} /> Editar</>}
            </button>
            <button onClick={saveAll}
              style={{ background: '#8B5CF6', color: '#FFFFFF', border: 'none', borderRadius: 9, padding: '8px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              {saved ? <><Check size={14} /> Guardado</> : <><Save size={14} /> Guardar precios</>}
            </button>
          </div>
        </div>

        {/* Category pills */}
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', paddingBottom: 12, borderBottom: '1px solid #E5E0F5', alignItems: 'center' }}>
          {cats.map(c => {
            const active = cat === c
            const isEditing = editingCat === c
            return (
              <div key={c} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                {isEditing ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#EDE9FE', borderRadius: 999, padding: '4px 10px', border: '1.5px solid #8B5CF6' }}>
                    <input
                      autoFocus
                      value={editCatVal}
                      onChange={e => setEditCatVal(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') commitEditCat(); if (e.key === 'Escape') setEditingCat(null) }}
                      style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 12, fontWeight: 700, color: '#6D28D9', width: Math.max(60, editCatVal.length * 8), fontFamily: "'Inter', sans-serif" }}
                    />
                    <button onMouseDown={commitEditCat} style={iconBtn('#22C55E')}><Check size={11} /></button>
                    <button onMouseDown={() => setEditingCat(null)} style={iconBtn('#9B8EBB')}><X size={11} /></button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
                    <button onClick={() => setCat(c)}
                      style={{
                        padding: '5px 13px', borderRadius: editMode && active ? '999px 0 0 999px' : 999,
                        border: 'none', cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                        fontSize: 12, fontWeight: 600,
                        background: active ? '#8B5CF6' : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#6B5E8E',
                        boxShadow: active ? '0 2px 8px rgba(139,92,246,0.25)' : '0 0 0 1px #E5E0F5',
                        transition: 'all 0.12s',
                      }}>
                      {c}
                    </button>
                    {editMode && c !== 'PRODUCTOS LISOS' && (
                      <div style={{
                        display: 'flex', alignItems: 'center',
                        background: active ? '#7C3AED' : '#F7F6FB',
                        borderRadius: '0 999px 999px 0',
                        boxShadow: active ? 'none' : '0 0 0 1px #E5E0F5',
                        overflow: 'hidden',
                      }}>
                        <button onClick={() => startEditCat(c)} title="Renombrar categoría"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 5px 5px 4px', display: 'flex', alignItems: 'center', color: active ? '#DDD6FE' : '#9B8EBB' }}>
                          <Pencil size={10} />
                        </button>
                        <button onClick={() => setDeleteCatConfirm(c)} title="Eliminar categoría"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 7px 5px 3px', display: 'flex', alignItems: 'center', color: active ? '#FCA5A5' : '#EF4444' }}>
                          <Trash2 size={10} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}

          {/* Add category — only in edit mode */}
          {editMode && addingCat ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#EDE9FE', borderRadius: 999, padding: '4px 10px', border: '1.5px solid #8B5CF6' }}>
              <input
                autoFocus
                value={newCatVal}
                onChange={e => setNewCatVal(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addCategory(); if (e.key === 'Escape') { setAddingCat(false); setNewCatVal('') } }}
                placeholder="Nueva categoría..."
                style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 12, fontWeight: 600, color: '#6D28D9', width: 140, fontFamily: "'Inter', sans-serif" }}
              />
              <button onMouseDown={addCategory} style={iconBtn('#22C55E')}><Check size={11} /></button>
              <button onMouseDown={() => { setAddingCat(false); setNewCatVal('') }} style={iconBtn('#9B8EBB')}><X size={11} /></button>
            </div>
          ) : editMode ? (
            <button onClick={() => setAddingCat(true)}
              style={{ padding: '5px 12px', borderRadius: 999, border: '1.5px dashed #C4B5FD', background: 'transparent', color: '#8B5CF6', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Plus size={12} /> Categoría
            </button>
          ) : null}
        </div>
      </div>

      {/* ── Table ── */}
      <div style={{ flex: 1, overflow: 'auto', padding: '0 24px 24px' }}>
        <div style={{ paddingTop: 14 }}>
          {cat ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ background: '#EDE9FE', color: '#6D28D9', borderRadius: 999, padding: '3px 12px', fontSize: 11, fontWeight: 700 }}>
                    {isPlain ? 'UNITARIO' : mode}
                  </span>
                  <span style={{ color: '#9B8EBB', fontSize: 13 }}>
                    — {cat} — {productSearch.trim() ? visibleProducts.length : products.length} ítems
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, width: 280, background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 8, padding: '7px 10px' }}>
                    <Search size={13} color="#9B8EBB" />
                    <input
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                      placeholder="Buscar producto..."
                      style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: '#1E1535', fontSize: 12, fontFamily: "'Inter', sans-serif" }}
                    />
                    {productSearch && (
                      <button
                        onClick={() => setProductSearch('')}
                        title="Limpiar búsqueda"
                        style={{ background: 'none', border: 'none', color: '#9B8EBB', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  {editMode && (
                    <button onClick={() => setAddingProduct(true)}
                      style={{ background: '#EDE9FE', color: '#6D28D9', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Plus size={13} /> Agregar producto
                    </button>
                  )}
                </div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
                <thead>
                  <tr>
                    <th rowSpan={2} style={thStyle('left', true, false)}>PRODUCTO</th>
                    {techniques.map(t => <th key={t} colSpan={2} style={thStyle('center', false, false)}>{t === 'LISO' ? 'SIN PERSONALIZACIÓN' : t}</th>)}
                    {editMode && <th rowSpan={2} style={{ ...thStyle('center', false, false), width: 60, borderTop: '1px solid #E5E0F5', borderBottom: '1px solid #E5E0F5', borderRight: '1px solid #E5E0F5', borderRadius: '0 12px 0 0', background: '#F7F6FB' }}></th>}
                  </tr>
                  <tr>
                    {techniques.map(t => <Fragment key={t}><th style={subThStyle('#F5F3FF', '#8B5CF6')}>PRECIO LISTA</th><th style={subThStyle('#F5F3FF', '#6D28D9')}>FINAL CON IVA 21%</th></Fragment>)}
                  </tr>
                </thead>
                <tbody>
                  {visibleProducts.length === 0 && !addingProduct && (
                    <tr>
                      <td
                        colSpan={1 + techniques.length * 2 + (editMode ? 1 : 0)}
                        style={{
                          padding: '30px 16px',
                          textAlign: 'center',
                          color: '#9B8EBB',
                          fontSize: 12,
                          border: '1px solid #E5E0F5',
                          borderTop: 'none',
                          borderRadius: '0 0 12px 12px'
                        }}
                      >
                        No se encontraron productos con ese nombre.
                      </td>
                    </tr>
                  )}
                  {visibleProducts.map((product, idx) => {
                    const dtfKey = makeKey(cat, product, 'DTF', mode)
                    const borKey = makeKey(cat, product, 'BORDADO', mode)
                    const isLast = idx === visibleProducts.length - 1 && !addingProduct
                    const isEditingRow = editingProduct?.old === product
                    return (
                      <tr key={product} style={{ background: idx % 2 === 0 ? '#FFFFFF' : '#FDFCFF' }}>
                        {/* Name cell */}
                        <td style={{ padding: '0 16px', fontSize: 12, color: '#1E1535', fontWeight: 500, borderBottom: isLast ? '1px solid #E5E0F5' : '1px solid #F0EAF8', borderLeft: '1px solid #E5E0F5', borderRadius: isLast ? '0 0 0 12px' : 0, minHeight: 48 }}>
                          {isEditingRow ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 0' }}>
                              <input
                                autoFocus
                                value={editProductVal}
                                onChange={e => setEditProductVal(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') commitEditProduct(); if (e.key === 'Escape') setEditingProduct(null) }}
                                style={{ flex: 1, border: '1px solid #C4B5FD', borderRadius: 6, padding: '6px 10px', fontSize: 12, outline: 'none', fontFamily: "'Inter', sans-serif", color: '#1E1535' }}
                              />
                              <button onMouseDown={commitEditProduct} style={iconBtn('#22C55E')}><Check size={12} /></button>
                              <button onMouseDown={() => setEditingProduct(null)} style={iconBtn('#9B8EBB')}><X size={12} /></button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', minHeight: 48, lineHeight: 1.4 }}>
                              {product}
                            </div>
                          )}
                        </td>

                        {techniques.map((technique, ti) => {
                          const key = makeKey(cat, product, technique, mode)
                          return <PriceCell key={key} value={prices[key] ?? ''} isEditing={editingCell === key}
                            editVal={editingCell === key ? editCellVal : ''} technique={technique} isLast={isLast}
                            isLastCol={!editMode && ti === techniques.length - 1} allowClear={editMode}
                            onEditValChange={setEditCellVal} onStartEdit={() => startEditCell(product, technique)}
                            onCommit={() => commitCell(product, technique)} onKeyDown={e => handleCellKey(e, product, technique)}
                            onClear={() => clearPrice(product, technique)} />
                        })}

                        {/* Actions — only in edit mode */}
                        {editMode && (
                          <td style={{ padding: '0 10px', borderBottom: isLast ? '1px solid #E5E0F5' : '1px solid #F0EAF8', borderRight: '1px solid #E5E0F5', borderRadius: isLast ? '0 0 12px 0' : 0, background: idx % 2 === 0 ? '#FFFFFF' : '#FDFCFF' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 48 }}>
                              <button onClick={() => startEditProduct(product)} title="Renombrar"
                                style={{ background: '#F5F3FF', color: '#8B5CF6', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                                <Pencil size={12} />
                              </button>
                              <button onClick={() => setDeleteProductConfirm(product)} title="Eliminar"
                                style={{ background: '#FEF2F2', color: '#EF4444', border: 'none', borderRadius: 6, padding: '5px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })}

                  {/* Add product row */}
                  {addingProduct && (
                    <tr style={{ background: '#FDFCFF' }}>
                      <td colSpan={1 + techniques.length * 2 + (editMode ? 1 : 0)} style={{ padding: '10px 16px', borderBottom: '1px solid #E5E0F5', borderLeft: '1px solid #E5E0F5', borderRight: '1px solid #E5E0F5', borderRadius: '0 0 12px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input
                            autoFocus
                            value={newProductVal}
                            onChange={e => setNewProductVal(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') addProduct(); if (e.key === 'Escape') { setAddingProduct(false); setNewProductVal('') } }}
                            placeholder="Nombre del nuevo producto..."
                            style={{ flex: 1, border: '1px solid #C4B5FD', borderRadius: 8, padding: '8px 12px', fontSize: 13, outline: 'none', fontFamily: "'Inter', sans-serif", color: '#1E1535' }}
                          />
                          <button onClick={addProduct}
                            style={{ background: '#8B5CF6', color: '#FFFFFF', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Check size={13} /> Agregar
                          </button>
                          <button onClick={() => { setAddingProduct(false); setNewProductVal('') }}
                            style={{ background: '#F7F6FB', color: '#9B8EBB', border: '1px solid #E5E0F5', borderRadius: 8, padding: '8px 12px', fontSize: 13, cursor: 'pointer' }}>
                            <X size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {products.length === 0 && !addingProduct && (
                <div style={{ textAlign: 'center', padding: 40, color: '#9B8EBB', fontSize: 13 }}>
                  Esta categoría no tiene productos todavía.
                  <button onClick={() => setAddingProduct(true)}
                    style={{ display: 'block', margin: '12px auto 0', color: '#8B5CF6', background: 'none', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    + Agregar el primero
                  </button>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: '#9B8EBB', fontSize: 13 }}>
              Seleccioná o creá una categoría.
            </div>
          )}
        </div>
      </div>

      {/* ── Confirm delete category ── */}
      {deleteCatConfirm && (
        <Modal
          title={`Eliminar categoría "${deleteCatConfirm}"`}
          message="Se eliminarán también todos los productos y precios de esta categoría. ¿Confirmar?"
          onConfirm={() => deleteCategory(deleteCatConfirm)}
          onCancel={() => setDeleteCatConfirm(null)}
        />
      )}

      {/* ── Confirm delete product ── */}
      {deleteProductConfirm && (
        <Modal
          title="Eliminar producto"
          message={`¿Eliminar "${deleteProductConfirm}" y todos sus precios cargados?`}
          onConfirm={() => deleteProduct(deleteProductConfirm)}
          onCancel={() => setDeleteProductConfirm(null)}
        />
      )}
    </div>
  )
}

// ── Price cell ────────────────────────────────────────────────────────────────

interface PriceCellProps {
  value: string; isEditing: boolean; editVal: string; technique: Technique
  isLast: boolean; isLastCol?: boolean; allowClear?: boolean; onEditValChange: (v: string) => void
  onStartEdit: () => void; onCommit: () => void
  onKeyDown: (e: React.KeyboardEvent) => void; onClear: () => void
}

function PriceCell({ value, isEditing, editVal, technique, isLast, isLastCol, allowClear, onEditValChange, onStartEdit, onCommit, onKeyDown, onClear }: PriceCellProps) {
  const accent = technique === 'DTF' ? '#8B5CF6' : '#7C3AED'
  const bg = technique === 'DTF' ? '#F5F3FF' : '#EDE9FE'
  const border = '#DDD6FE'
  const finalPrice = getFinalPrice(value)
  const editingFinalPrice = getFinalPrice(editVal)

  return (
    <>
      <td style={{ padding: 0, width: 155, borderBottom: isLast ? `1px solid ${border}` : '1px solid #F0EAF8', borderLeft: `1px solid ${border}`, background: isEditing ? '#FDFCFF' : bg, position: 'relative' }}>
        {isEditing ? (
          <div style={{ display: 'flex', alignItems: 'center', padding: '0 8px', minHeight: 54 }}>
            <span style={{ color: '#9B8EBB', fontSize: 12, marginRight: 3, flexShrink: 0 }}>$</span>
            <input
              autoFocus type="number" min={0} step="0.01" value={editVal}
              onChange={e => onEditValChange(e.target.value)}
              onBlur={onCommit} onKeyDown={onKeyDown}
              placeholder="0"
              style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: 13, fontWeight: 700, color: accent, fontFamily: "'Inter', sans-serif", minWidth: 0 }}
            />
            <button onMouseDown={onCommit}
              style={{ background: accent, color: '#FFFFFF', border: 'none', borderRadius: 5, padding: '3px 6px', fontSize: 10, cursor: 'pointer', flexShrink: 0 }}>
              ✓
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', minHeight: 54, padding: '0 9px', gap: 5 }}>
            <div style={{ flex: 1, cursor: 'text' }} onClick={onStartEdit}>
              {value ? (
                <span style={{ color: accent, fontSize: 13, fontWeight: 700 }}>{fmtDisplay(value)}</span>
              ) : (
                <span style={{ color: '#C4B5FD', fontSize: 11, fontStyle: 'italic' }}>Sin precio · cargar</span>
              )}
            </div>
            {value && allowClear && (
              <button onClick={onClear} title="Borrar precio"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#C4B5FD', padding: 2, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                <X size={11} />
              </button>
            )}
          </div>
        )}
      </td>

      <td style={{ padding: '0 9px', width: 155, borderBottom: isLast ? `1px solid ${border}` : '1px solid #F0EAF8', borderLeft: `1px solid ${border}`, borderRight: isLastCol ? `1px solid ${border}` : 'none', borderRadius: isLast && isLastCol ? '0 0 12px 0' : 0, background: bg }}>
        <div style={{ display: 'flex', alignItems: 'center', minHeight: 54 }}>
          {(isEditing ? editVal : value).trim() !== '' ? (
            <span style={{ color: '#6D28D9', fontSize: 13, fontWeight: 700 }}>
              {fmtNumber(isEditing ? editingFinalPrice : finalPrice)}
            </span>
          ) : (
            <span style={{ color: '#C4B5FD', fontSize: 11 }}>—</span>
          )}
        </div>
      </td>
    </>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function Modal({ title, message, onConfirm, onCancel }: { title: string; message: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 32, maxWidth: 420, width: '90%', boxShadow: '0 8px 32px rgba(0,0,0,0.15)' }}>
        <h3 style={{ color: '#1E1535', fontSize: 17, fontWeight: 700, marginBottom: 10, fontFamily: "'Inter', sans-serif" }}>{title}</h3>
        <p style={{ color: '#6B5E8E', fontSize: 13, marginBottom: 24, lineHeight: 1.5, fontFamily: "'Inter', sans-serif" }}>{message}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button onClick={onCancel} style={{ border: '1px solid #E5E0F5', borderRadius: 8, padding: '9px 22px', color: '#6B5E8E', fontSize: 13, cursor: 'pointer', background: '#FFFFFF', fontFamily: "'Inter', sans-serif" }}>Cancelar</button>
          <button onClick={onConfirm} style={{ background: '#EF4444', borderRadius: 8, padding: '9px 22px', color: '#FFFFFF', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer', fontFamily: "'Inter', sans-serif" }}>Eliminar</button>
        </div>
      </div>
    </div>
  )
}

function thStyle(align: 'left' | 'center', isFirst: boolean, isLast: boolean, bg = '#F7F6FB', borderColor = '#E5E0F5', color = '#9B8EBB'): React.CSSProperties {
  return {
    textAlign: align, padding: '10px 16px', fontSize: 11, fontWeight: 700,
    color, background: bg, letterSpacing: '0.05em',
    borderTop: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}`,
    borderLeft: isFirst ? `1px solid ${borderColor}` : `1px solid ${borderColor}`,
    borderRadius: isFirst ? '12px 0 0 0' : isLast ? '0 12px 0 0' : 0,
  }
}

function subThStyle(
  background: string,
  color: string,
  isLast = false
): React.CSSProperties {
  return {
    textAlign: 'center',
    padding: '7px 10px',
    fontSize: 9,
    fontWeight: 700,
    color,
    background,
    letterSpacing: '0.04em',
    borderLeft: '1px solid #DDD6FE',
    borderBottom: '1px solid #DDD6FE',
    borderRight: isLast
      ? '1px solid #DDD6FE'
      : 'none'
  }
}

function iconBtn(color: string): React.CSSProperties {
  return { background: 'none', border: 'none', cursor: 'pointer', color, display: 'flex', alignItems: 'center', padding: 2 }
}

