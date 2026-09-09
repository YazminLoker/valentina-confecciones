import { useState } from 'react'
import { catalogId, catalogPrice, salePriceMode, type PriceCatalog } from '../priceCatalog'

export default function CatalogSalePicker({ catalog, saleType, onAdd }: {
  catalog: PriceCatalog; saleType: string; onAdd: (id: string) => void
}) {
  const [technique, setTechnique] = useState('BORDADO')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const options = catalog.categorias.flatMap(category =>
    (category === 'PRODUCTOS LISOS') === (technique === 'LISO')
      ? (catalog.productos[category] || []).map(product => ({ category, product, id: catalogId(category, product, technique), price: catalogPrice(catalog, category, product, technique, saleType) }))
      : []).filter(o => o.product.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const chosen = options.find(o => o.id === selected)
  const field = 'rounded-lg border border-purple-200 bg-white p-2 text-sm w-full'
  return <section className="mb-5 rounded-xl border border-purple-200 bg-purple-50 p-4">
    <h3 className="mb-2 font-semibold text-purple-900">Agregar desde la lista de precios</h3>
    <p className="mb-3 text-xs text-purple-800">{technique === 'LISO' ? 'Lisos: precio unitario único.' : `Lista ${salePriceMode(saleType).toLowerCase()}. El precio incluye la prenda y la personalización del detalle.`}</p>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <label className="text-sm">Terminación<select className={field} value={technique} onChange={e => { setTechnique(e.target.value); setSelected('') }}><option>BORDADO</option><option>DTF</option><option value="LISO">Liso / sin personalización</option></select></label>
      <label className="text-sm">Buscar producto<input className={field} value={query} onChange={e => { setQuery(e.target.value); setSelected('') }} placeholder="Ej.: remera, niño, delantal" /></label>
    </div>
    <label className="mt-3 block text-sm">Producto y personalización<select className={field} value={selected} onChange={e => setSelected(e.target.value)}><option value="">Seleccionar producto…</option>{options.map(o => <option key={o.id} value={o.id} disabled={o.price === null || o.price <= 0}>{o.product} — {o.price === null ? 'Sin precio' : o.price === 0 ? '$0 · revisar precio' : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(o.price)} sin IVA</option>)}</select></label>
    <button type="button" disabled={!chosen || chosen.price === null || chosen.price <= 0} onClick={() => { if (chosen) { onAdd(chosen.id); setSelected('') } }} className="mt-3 rounded-lg bg-purple-700 px-4 py-2 text-sm text-white disabled:opacity-40">Agregar a la venta</button>
    <p className="mt-2 text-xs text-purple-800">Los precios faltantes o en cero se completan en Productos → Lista de precios.</p>
  </section>
}
