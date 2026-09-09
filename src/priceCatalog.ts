import type { SaleItem } from './types'

export type PriceCatalog = {
  _version?: number
  categorias: string[]
  productos: Record<string, string[]>
  precios: Record<string, string>
}
export const moneyRound = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100
export const salePriceMode = (saleType: string) => saleType === 'Venta mayorista' ? 'MAYORISTA' : 'MINORISTA'
export const catalogId = (category: string, product: string, technique: string) => 'lista:' + JSON.stringify([category, product, technique])
export function readCatalogId(id: string): [string, string, string] | null {
  if (!id.startsWith('lista:')) return null
  try {
    const value = JSON.parse(id.slice(6))
    return Array.isArray(value) && value.length === 3 && value.every(v => typeof v === 'string') ? value as [string, string, string] : null
  } catch { return null }
}
export function catalogPrice(catalog: PriceCatalog, category: string, product: string, technique: string, saleType: string) {
  const mode = technique === 'LISO' ? 'UNITARIO' : salePriceMode(saleType)
  const raw = catalog.precios[`${category}|${product}|${technique}|${mode}`]
  if (raw === undefined || raw.trim() === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}
export function priceCatalogItem(item: SaleItem, catalog: PriceCatalog, saleType: string): SaleItem {
  const identity = readCatalogId(item.productId)
  if (!identity) return item
  const [category, product, technique] = identity
  const price = catalogPrice(catalog, category, product, technique, saleType) ?? 0
  const final = moneyRound(price * 1.21)
  return { ...item, productName: product, category, material: '',
    personalizationType: technique === 'LISO' ? 'Sin personalización' : technique === 'DTF' ? 'DTF' : 'BORDADO',
    garmentPrice: price, personalizationPrice: 0, extraLogos: 0, extraLogosPrice: 0,
    unitPriceBase: price, ivaPercent: 21, unitPriceFinal: final, subtotal: moneyRound(final * item.qty) }
}
