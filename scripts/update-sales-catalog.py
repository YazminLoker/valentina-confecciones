from pathlib import Path
p=Path('src/components/Sales.tsx'); s=p.read_text(encoding='utf-8'); s=s.replace('useState, useMemo','useState, useMemo, useEffect'); pos=s.index('// ─'); s=s[:pos]+"import CatalogSalePicker from './CatalogSalePicker'\nimport { readCatalogId, priceCatalogItem, moneyRound, type PriceCatalog } from '../priceCatalog'\n\n"+s[pos:]
needle="  const [view, setView] = useState<View>('list')"; s=s.replace(needle,needle+"\n  const [catalog, setCatalog] = useState<PriceCatalog | null>(null)\n  useEffect(() => {\n    if (view === 'form') window.electronAPI.listaPrecios.obtener().then(setCatalog).catch(() => setCatalog(null))\n  }, [view])")
needle='  ): SaleItem {\n    const matchedProduct'; s=s.replace(needle, "  ): SaleItem {\n    if (catalog && readCatalogId(item.productId)) return priceCatalogItem(item, catalog, form.type)\n    const matchedProduct")
needle='  async function saveSale() {'; s=s.replace(needle,needle+"\n    if (form.items.some(item => readCatalogId(item.productId) && (!(item.qty > 0) || !(item.unitPriceBase > 0)))) {\n      window.alert('Revisá la cantidad y los precios de la lista antes de guardar la venta.'); return\n    }")
s=s.replace('const roundedSubtotal =\n      Math.round(', 'const roundedSubtotal =\n      moneyRound(').replace('const roundedIva =\n      Math.round(', 'const roundedIva =\n      moneyRound(').replace('const roundedTotal =\n      Math.round(', 'const roundedTotal =\n      moneyRound(').replace('Math.round(\n          balance', 'moneyRound(\n          balance')
s=s.replace('type:\n                            e.target.value', "type:\n                            e.target.value,\n                          items: current.items.map(item => catalog && readCatalogId(item.productId) ? priceCatalogItem(item, catalog, e.target.value) : item)")
needle='              {form.items.length ==='; idx=s.index(needle)
s=s[:idx]+'''              {catalog ? <CatalogSalePicker catalog={catalog} saleType={form.type} onAdd={id => {
                const item = priceCatalogItem({ ...createEmptyItem(), productId: id }, catalog, form.type)
                setForm(current => ({ ...current, items: [...current.items, item] }))
              }} /> : <p role="status" className="mb-4 text-sm text-purple-700">La lista de precios no está disponible. Volvé a abrir la venta para reintentar.</p>}

'''+s[idx:]
needle='                  const hasPrice ='; idx=s.index(needle)
s=s[:idx]+'''                  const identity = readCatalogId(item.productId)
                  if (identity) return <div key={index} className="mb-4 rounded-xl border border-purple-200 bg-white p-4">
                    <div className="flex justify-between gap-4"><div><p className="font-semibold text-purple-950">{item.productName}</p><p className="text-xs text-purple-700">{identity[2] === 'LISO' ? 'Liso / sin personalización' : identity[2]} · Precio de lista completo</p></div><button type="button" onClick={() => setForm(current => ({ ...current, items: current.items.filter((_, i) => i !== index) }))} className="text-sm text-red-700">Quitar</button></div>
                    <div className="mt-3 flex flex-wrap items-end gap-4"><label className="text-sm">Cantidad<input type="number" min="1" step="1" value={item.qty} onChange={e => { const qty = Math.max(1, Math.floor(Number(e.target.value) || 1)); setForm(current => ({ ...current, items: current.items.map((it, i) => i === index ? { ...it, qty, subtotal: moneyRound(it.unitPriceFinal * qty) } : it) })) }} className="ml-2 w-24 rounded border border-purple-200 p-2" /></label><label className="text-sm">Color<input value={item.color} onChange={e => setForm(current => ({ ...current, items: current.items.map((it, i) => i === index ? { ...it, color: e.target.value } : it) }))} className="ml-2 w-32 rounded border border-purple-200 p-2" /></label><span className="text-sm">Unitario con IVA: {fmt(item.unitPriceFinal)}</span><strong className="text-purple-800">Subtotal: {fmt(item.subtotal)}</strong></div>
                    {item.unitPriceBase <= 0 && <p role="alert" className="mt-2 text-sm text-red-700">Falta un precio válido para esta lista. Completalo en Productos → Lista de precios y volvé a agregar el producto.</p>}
                  </div>
'''+s[idx:]
s=s.replace('maximumFractionDigits: 0','maximumFractionDigits: 2'); p.write_text(s,encoding='utf-8')
