export type Section =
  | 'dashboard'
  | 'products'
  | 'sales'
  | 'clients'
  | 'finance'
  | 'reports'
  | 'config'

export type ProductCategory =
  | 'Gorras'
  | 'Pantalones'
  | 'Remeras'
  | 'Chombas'
  | 'Chalecos'
  | 'Camperas'
  | 'Buzos'
  | 'Coqueros'
  | 'Servicio Bordado'
  | 'Servicio DTF'
  | 'Metro de DTF'

export type ProductMaterial =
  | 'Algodón'
  | 'Piqué'
  | 'Gabardina'
  | 'Polar'
  | 'Matelasé'
  | 'Trucker'
  | 'Otro'

export type PersonalizationType =
  | 'Sin personalización'
  | 'BORDADO'
  | 'DTF'

export type PersonalizationPlacement =
  | 'Corazón'
  | 'Corazón + espalda'
  | 'Corazón + espalda + manga'

export interface Product {
  description?: string
  _version?: number
  id: string
  name: string

  category: string
  material: string
  color: string

  priceBase: number
  ivaPercent: number
  priceFinal: number

  stock: number
  updatedAt: string

  image?: string
}

export interface Client {
  _version?: number
  id: string
  name: string
  contact: string
  phone: string
  email: string
  cuit: string
  province: string
  salesCount: number
  totalBought: number
  totalDebt: number
}

export interface SaleItem {
  productId: string
  productName: string

  category: string
  material: string
  color: string

  personalizationType: PersonalizationType
  placement: PersonalizationPlacement

  extraLogos: number

  garmentPrice: number
  personalizationPrice: number
  extraLogosPrice: number

  qty: number

  unitPriceBase: number
  ivaPercent: number
  unitPriceFinal: number

  subtotal: number
}

export type SaleStatus =
  | 'Pendiente'
  | 'Parcial'
  | 'Pagada'
  | 'Cancelada'

export type DispatchStatus =
  | 'Pendiente'
  | 'Preparando'
  | 'Despachado'
  | 'Entregado'

export interface Sale {
  _version?: number
  id: string

  date: string

  clientId: string
  clientName: string

  contact: string
  seller: string

  type: string
  invoiceNo: string

  items: SaleItem[]

  subtotal: number
  iva: number
  total: number

  advance: number
  debt: number

  status: SaleStatus

  dispatch: DispatchStatus
  shippingMethod: string

  payMethod: string
  notes: string
}

export type FinanceType =
  | 'Ingreso'
  | 'Egreso'

export interface FinanceEntry {
  _version?: number
  saleId?: string
  id: string
  date: string
  concept: string
  type: FinanceType
  category: string
  payMethod: string
  amount: number
  notes: string
}

export interface PriceHistory {
  productId: string
  productName: string
  date: string
  prevPrice: number
  newPrice: number
  changePercent: number
  user: string
}