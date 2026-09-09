import { useState } from 'react'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'
import { TrendingUp, TrendingDown, DollarSign, ShoppingBag, Clock, AlertCircle, Package, Banknote } from 'lucide-react'

import type { Sale, FinanceEntry } from '../types'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)

const PERIOD_FILTERS = ['Hoy', 'Esta semana', 'Este mes', 'Este año']

const STATUS_COLORS: Record<string, string> = {
  Pagada: '#22C55E',
  Parcial: '#F97316',
  Pendiente: '#F59E0B',
  Cancelada: '#EF4444',
}

const PIE_COLORS = ['#8B5CF6', '#A78BFA', '#C4B5FD', '#DDD6FE', '#EDE9FE']

interface Props {
  sales: Sale[]
  finance: FinanceEntry[]
}

export default function Dashboard({ sales: allSales, finance: allFinance }: Props) {
  const [period, setPeriod] = useState('Este mes')

  const now = new Date()
  const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (period === 'Esta semana') start.setDate(start.getDate() - (start.getDay() + 6) % 7)
  if (period === 'Este mes') start.setDate(1)
  if (period === 'Este año') start.setMonth(0, 1)
  const inPeriod = (date: string) => date >= localDate(start) && date <= localDate(now)
  const periodSales = allSales.filter(s => inPeriod(s.date))
  const sales = periodSales.filter(s => s.status !== 'Cancelada')
  const finance = allFinance.filter(f => inPeriod(f.date))
  const monthlyData = Array.from({ length: 12 }, (_, month) => {
    const prefix = `${now.getFullYear()}-${String(month + 1).padStart(2, '0')}`
    const entries = allFinance.filter(f => f.date.startsWith(prefix))
    const ingresos = entries.filter(f => f.type === 'Ingreso').reduce((sum, f) => sum + f.amount, 0)
    const egresos = entries.filter(f => f.type === 'Egreso').reduce((sum, f) => sum + f.amount, 0)
    return { mes: new Date(now.getFullYear(), month, 1).toLocaleDateString('es-AR', { month: 'short' }), ingresos, egresos, resultado: ingresos - egresos }
  })
  const totalIngresos = finance.filter(f => f.type === 'Ingreso').reduce((a, b) => a + b.amount, 0)
  const totalEgresos = finance.filter(f => f.type === 'Egreso').reduce((a, b) => a + b.amount, 0)
  const resultado = totalIngresos - totalEgresos
  const totalVentas = sales.reduce((a, b) => a + b.total, 0)
  const pendienteCobro = sales.filter(s => s.status !== 'Pagada' && s.status !== 'Cancelada').reduce((a, b) => a + b.debt, 0)
  const anticipos = sales.reduce((a, b) => a + b.advance, 0)
  const ventasCount = sales.length
  const productosVendidos = sales.reduce((a, b) => a + b.items.reduce((c, d) => c + d.qty, 0), 0)

  const statusData = [
    { name: 'Pagada', value: sales.filter(s => s.status === 'Pagada').length },
    { name: 'Parcial', value: sales.filter(s => s.status === 'Parcial').length },
    { name: 'Pendiente', value: sales.filter(s => s.status === 'Pendiente').length },
    { name: 'Cancelada', value: periodSales.filter(s => s.status === 'Cancelada').length },
  ].filter(d => d.value > 0)

  const topProducts = sales
    .flatMap(s => s.items)
    .reduce<Record<string, { name: string; qty: number; total: number }>>((acc, item) => {
      if (!acc[item.productId]) acc[item.productId] = { name: item.productName, qty: 0, total: 0 }
      acc[item.productId].qty += item.qty
      acc[item.productId].total += item.subtotal
      return acc
    }, {})
  const topProductsArr = Object.values(topProducts).sort((a, b) => b.qty - a.qty).slice(0, 5)

  const categoryData = finance
    .filter(f => f.type === 'Egreso')
    .reduce<Record<string, number>>((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + f.amount
      return acc
    }, {})
  const categoryArr = Object.entries(categoryData)
    .map(([name, value]) => ({ name: name.length > 20 ? name.slice(0, 18) + '…' : name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)

  const KPI_CARDS = [
    { label: 'Ingresos del período', value: fmt(totalIngresos), icon: TrendingUp, color: '#22C55E', bg: '#F0FDF4' },
    { label: 'Egresos del período', value: fmt(totalEgresos), icon: TrendingDown, color: '#EF4444', bg: '#FEF2F2' },
    { label: 'Ganancia / Resultado', value: fmt(resultado), icon: DollarSign, color: '#8B5CF6', bg: '#F5F3FF' },
    { label: 'Ventas realizadas', value: ventasCount.toString(), icon: ShoppingBag, color: '#3B82F6', bg: '#EFF6FF' },
    { label: 'Pendiente de cobro', value: fmt(pendienteCobro), icon: Clock, color: '#F59E0B', bg: '#FFFBEB' },
    { label: 'Total ventas', value: fmt(totalVentas), icon: DollarSign, color: '#8B5CF6', bg: '#F5F3FF' },
    { label: 'Productos vendidos', value: productosVendidos.toString(), icon: Package, color: '#10B981', bg: '#ECFDF5' },
    { label: 'Anticipos recibidos', value: fmt(anticipos), icon: Banknote, color: '#F97316', bg: '#FFF7ED' },
  ]

  const recentSales = [...sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      {/* Period filter */}
      <div className="flex items-center gap-2">
        {PERIOD_FILTERS.map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            style={{
              background: period === p ? '#8B5CF6' : '#FFFFFF',
              color: period === p ? '#FFFFFF' : '#6B5E8E',
              border: period === p ? 'none' : '1px solid #E5E0F5',
            }}
            className="px-4 py-1.5 rounded-full text-sm font-medium transition-all"
          >
            {p}
          </button>
        ))}
        <button
          style={{ background: '#FFFFFF', color: '#6B5E8E', border: '1px solid #E5E0F5' }}
          className="px-4 py-1.5 rounded-full text-sm font-medium ml-1"
        >
          Rango personalizado
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        {KPI_CARDS.map(card => (
          <div
            key={card.label}
            style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12 }}
            className="p-4"
          >
            <div className="flex items-start justify-between mb-3">
              <p style={{ color: '#6B5E8E' }} className="text-xs font-medium leading-tight">{card.label}</p>
              <span style={{ background: card.bg, color: card.color, borderRadius: 8, padding: '6px' }} className="flex-shrink-0">
                <card.icon size={14} />
              </span>
            </div>
            <p style={{ color: '#1E1535' }} className="text-xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-3 gap-4">
        {/* Ingresos vs Egresos */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12 }} className="col-span-2 p-5">
          <h3 style={{ color: '#1E1535' }} className="font-semibold mb-4 text-sm">Ingresos vs Egresos — Mensual</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyData} barGap={2}>
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#9B8EBB' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                tickFormatter={v => v === 0 ? '0' : `$${(v / 1000000).toFixed(0)}M`} />
              <Tooltip
                formatter={v => typeof v === 'number' ? fmt(v) : '—'}
                contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }}
              />
              <Bar dataKey="ingresos" name="Ingresos" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="egresos" name="Egresos" fill="#DDD6FE" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Estado ventas */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12 }} className="p-5">
          <h3 style={{ color: '#1E1535' }} className="font-semibold mb-4 text-sm">Estado de ventas</h3>
          {statusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={statusData} dataKey="value" cx="50%" cy="50%" outerRadius={65} paddingAngle={2}>
                  {statusData.map(d => (
                    <Cell key={d.name} fill={STATUS_COLORS[d.name] || '#8B5CF6'} />
                  ))}
                </Pie>
                <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ fontSize: 11, color: '#6B5E8E' }}>{v}</span>} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p style={{ color: '#9B8EBB' }} className="text-sm text-center mt-8">Sin datos</p>
          )}
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-3 gap-4">
        {/* Top productos */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12 }} className="p-5">
          <h3 style={{ color: '#1E1535' }} className="font-semibold mb-4 text-sm">Productos más vendidos</h3>
          {topProductsArr.map((p, i) => (
            <div key={p.name} className="flex items-center gap-3 mb-3">
              <span style={{ background: '#EDE9FE', color: '#8B5CF6', borderRadius: 6, minWidth: 24, height: 24 }}
                className="flex items-center justify-center text-xs font-bold">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p style={{ color: '#1E1535' }} className="text-xs font-medium truncate">{p.name}</p>
                <div style={{ background: '#EDE9FE', borderRadius: 2, height: 4, marginTop: 4 }}>
                  <div style={{
                    background: '#8B5CF6', height: 4, borderRadius: 2,
                    width: `${(p.qty / (topProductsArr[0]?.qty || 1)) * 100}%`
                  }} />
                </div>
              </div>
              <span style={{ color: '#6B5E8E' }} className="text-xs font-semibold flex-shrink-0">{p.qty} u</span>
            </div>
          ))}
        </div>

        {/* Egresos por categoría */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12 }} className="p-5">
          <h3 style={{ color: '#1E1535' }} className="font-semibold mb-4 text-sm">Egresos por categoría</h3>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={categoryArr} dataKey="value" cx="50%" cy="50%" outerRadius={65} paddingAngle={2}>
                {categoryArr.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={v => typeof v === 'number' ? fmt(v) : '—'} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Resumen período */}
        <div style={{ background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', borderRadius: 12 }} className="p-5 text-white">
          <h3 className="font-semibold mb-5 text-sm opacity-80">Resumen del período</h3>
          {[
            { label: 'INGRESOS', value: fmt(totalIngresos), color: '#86EFAC' },
            { label: 'EGRESOS', value: fmt(totalEgresos), color: '#FCA5A5' },
            { label: 'RESULTADO', value: fmt(resultado), color: '#FDE68A' },
            { label: 'PENDIENTE', value: fmt(pendienteCobro), color: '#93C5FD' },
          ].map(item => (
            <div key={item.label} className="mb-4">
              <p className="text-xs opacity-60 mb-1">{item.label}</p>
              <p style={{ color: item.color }} className="text-lg font-bold">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent sales */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12 }} className="p-5">
        <h3 style={{ color: '#1E1535' }} className="font-semibold mb-4 text-sm">Últimas ventas</h3>
        <table className="w-full">
          <thead>
            <tr style={{ borderBottom: '1px solid #E5E0F5' }}>
              {['Fecha', 'Cliente', 'Factura', 'Total', 'Deuda', 'Estado', 'Despacho'].map(h => (
                <th key={h} style={{ color: '#9B8EBB' }} className="text-left text-xs font-semibold pb-2 pr-4">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recentSales.map(sale => (
              <tr key={sale.id} style={{ borderBottom: '1px solid #F5F3FF' }}>
                <td style={{ color: '#6B5E8E' }} className="text-xs py-2.5 pr-4">{sale.date}</td>
                <td style={{ color: '#1E1535' }} className="text-xs py-2.5 pr-4 font-medium">{sale.clientName}</td>
                <td style={{ color: '#6B5E8E' }} className="text-xs py-2.5 pr-4">{sale.invoiceNo || '—'}</td>
                <td style={{ color: '#1E1535' }} className="text-xs py-2.5 pr-4 font-semibold">{fmt(sale.total)}</td>
                <td style={{ color: sale.debt > 0 ? '#EF4444' : '#22C55E' }} className="text-xs py-2.5 pr-4 font-semibold">
                  {fmt(sale.debt)}
                </td>
                <td className="py-2.5 pr-4">
                  <StatusBadge status={sale.status} />
                </td>
                <td className="py-2.5">
                  <DispatchBadge status={sale.dispatch} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    Pagada: { bg: '#DCFCE7', text: '#15803D' },
    Parcial: { bg: '#FFF7ED', text: '#C2410C' },
    Pendiente: { bg: '#FFFBEB', text: '#B45309' },
    Cancelada: { bg: '#FEF2F2', text: '#B91C1C' },
  }
  const c = colors[status] || { bg: '#F5F3FF', text: '#6D28D9' }
  return (
    <span style={{ background: c.bg, color: c.text, borderRadius: 999, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
      {status}
    </span>
  )
}

export function DispatchBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    Pendiente: { bg: '#FFFBEB', text: '#B45309' },
    Preparando: { bg: '#EFF6FF', text: '#1D4ED8' },
    Despachado: { bg: '#F0F9FF', text: '#0369A1' },
    Entregado: { bg: '#DCFCE7', text: '#15803D' },
  }
  const c = colors[status] || { bg: '#F5F3FF', text: '#6D28D9' }
  return (
    <span style={{ background: c.bg, color: c.text, borderRadius: 999, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
      {status}
    </span>
  )
}
