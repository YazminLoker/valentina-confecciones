import { useState } from 'react'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'
import type { Sale, FinanceEntry, Client } from '../types'


const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)

interface Props {
  sales: Sale[]
  finance: FinanceEntry[]
  clients: Client[]
}

const PIE_COLORS = ['#8B5CF6', '#A78BFA', '#C4B5FD', '#7C3AED', '#6D28D9', '#5B21B6', '#DDD6FE']
const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

export default function Reports({ sales, finance, clients }: Props) {
  const [tab, setTab] = useState<'ingresos' | 'egresos' | 'resultado' | 'anual'>('resultado')
  const [year, setYear] = useState(new Date().getFullYear())

  const reportFinance = finance.filter(f => f.date.startsWith(String(year) + '-'))
  const reportSales = sales.filter(s => s.date.startsWith(String(year) + '-') && s.status !== 'Cancelada')
  const monthlyData = MONTHS.map((mes, index) => {
    const period = `${year}-${String(index + 1).padStart(2, '0')}`
    const entries = reportFinance.filter(f => f.date.startsWith(period))
    const ingresos = entries.filter(f => f.type === 'Ingreso').reduce((sum, f) => sum + f.amount, 0)
    const egresos = entries.filter(f => f.type === 'Egreso').reduce((sum, f) => sum + f.amount, 0)
    return { mes: mes.slice(0, 3), ingresos, egresos, resultado: ingresos - egresos }
  })
  const totalIngresos = reportFinance.filter(f => f.type === 'Ingreso').reduce((a, b) => a + b.amount, 0)
  const totalEgresos = reportFinance.filter(f => f.type === 'Egreso').reduce((a, b) => a + b.amount, 0)
  const resultado = totalIngresos - totalEgresos

  const clientsByProvince = clients.reduce<Record<string, number>>(
  (acc, client) => {
    const province =
      client.province?.trim() || 'Sin provincia'

    acc[province] =
      (acc[province] || 0) + 1

    return acc
  },
  {}
)

const totalClients = clients.length

const provinceData = Object.entries(clientsByProvince)
  .map(([name, count]) => ({
    name,
    count,
    percentage:
      totalClients > 0
        ? Number(((count / totalClients) * 100).toFixed(1))
        : 0
  }))
  .sort((a, b) => b.count - a.count)

  const byPayMethod = reportFinance.reduce<Record<string, { ingreso: number; egreso: number }>>((acc, f) => {
    if (!acc[f.payMethod]) acc[f.payMethod] = { ingreso: 0, egreso: 0 }
    if (f.type === 'Ingreso') acc[f.payMethod].ingreso += f.amount
    else acc[f.payMethod].egreso += f.amount
    return acc
  }, {})

  const payMethodData = Object.entries(byPayMethod).map(([name, v]) => ({ name, ingreso: v.ingreso, egreso: v.egreso }))

  const byCategory = reportFinance
    .filter(f => f.type === 'Egreso')
    .reduce<Record<string, number>>((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + f.amount
      return acc
    }, {})
  const categoryData = Object.entries(byCategory).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)

  const byClient = reportSales.reduce<Record<string, number>>((acc, sale) => {
    const id = sale.clientId || `sin-cliente:${sale.clientName}|${sale.contact}`
    acc[id] = (acc[id] || 0) + sale.total
    return acc
  }, {})
  const clientData = Object.entries(byClient).map(([id, value]) => {
    const client = clients.find(c => c.id === id)
    const sale = reportSales.find(s => s.clientId === id || `sin-cliente:${s.clientName}|${s.contact}` === id)
    return { id, name: client ? `${client.name}${client.contact ? ' · ' + client.contact : ''}` : sale?.clientName || 'Consumidor final', value }
  }).sort((a, b) => b.value - a.value).slice(0, 5)

  const monthBest = monthlyData.reduce((best, m) => m.ingresos > best.ingresos ? m : best, monthlyData[0])
  const monthWorst = monthlyData.reduce((worst, m) => m.egresos > worst.egresos && m.egresos > 0 ? m : worst, monthlyData[0])
  const monthBestSave = monthlyData.reduce((best, m) => m.resultado > best.resultado ? m : best, monthlyData[0])

  const TABS = [
    { key: 'resultado', label: 'Resultado' },
    { key: 'ingresos', label: 'Ingresos' },
    { key: 'egresos', label: 'Egresos' },
    { key: 'anual', label: 'Informe Anual' },
  ] as const

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex justify-between items-center mb-5">
        <h2 style={{ color: '#1E1535' }} className="text-xl font-bold">Reportes</h2>
        <div className="flex gap-1" style={{ background: '#F7F6FB', borderRadius: 10, padding: 3 }}>
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key as typeof tab)}
              style={{ background: tab === t.key ? '#FFFFFF' : 'transparent', color: tab === t.key ? '#1E1535' : '#9B8EBB', borderRadius: 8, padding: '7px 16px', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer', boxShadow: tab === t.key ? '0 1px 4px rgba(0,0,0,0.08)' : 'none' }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-4 gap-4 mb-5">
        {[
          { label: 'Total ingresos', value: fmt(totalIngresos), color: '#15803D', bg: '#DCFCE7' },
          { label: 'Total egresos', value: fmt(totalEgresos), color: '#B91C1C', bg: '#FEF2F2' },
          { label: 'Resultado', value: fmt(resultado), color: '#6D28D9', bg: '#EDE9FE' },
          { label: 'Ventas realizadas', value: reportSales.length.toString(), color: '#1D4ED8', bg: '#EFF6FF' },
        ].map(card => (
          <div key={card.label} style={{ background: card.bg, borderRadius: 12, padding: 20 }}>
            <p style={{ color: card.color, fontSize: 11, fontWeight: 700, marginBottom: 6 }}>{card.label.toUpperCase()}</p>
            <p style={{ color: card.color, fontSize: 22, fontWeight: 800 }}>{card.value}</p>
          </div>
        ))}
      </div>

      {tab === 'resultado' && (
        <div className="grid grid-cols-2 gap-4">
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Ingresos vs Egresos mensual</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData}>
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#9B8EBB' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                  tickFormatter={v => v === 0 ? '0' : `$${(v / 1000000).toFixed(0)}M`} />
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                <Legend iconType="circle" iconSize={8} formatter={v => <span style={{ fontSize: 11, color: '#6B5E8E' }}>{v}</span>} />
                <Bar dataKey="ingresos" name="Ingresos" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="egresos" name="Egresos" fill="#DDD6FE" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Resultado mensual</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={monthlyData.filter(m => m.resultado !== 0)}>
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#9B8EBB' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                  tickFormatter={v => `$${(v / 1000000).toFixed(0)}M`} />
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                <Line dataKey="resultado" name="Resultado" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 4, fill: '#8B5CF6' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Por medio de pago</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={payMethodData} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                  tickFormatter={v => `$${(v / 1000000).toFixed(1)}M`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#9B8EBB' }} axisLine={false} tickLine={false} width={120} />
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                <Bar dataKey="ingreso" name="Ingreso" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                <Bar dataKey="egreso" name="Egreso" fill="#DDD6FE" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Distribución de egresos</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={categoryData} dataKey="value" cx="50%" cy="50%" outerRadius={80} paddingAngle={2}>
                  {categoryData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div
            className="col-span-2"
            style={{
              background: '#FFFFFF',
              border: '1px solid #E5E0F5',
              borderRadius: 12,
              padding: 24
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16
              }}
            >
              <div>
                <h3
                  style={{
                    color: '#1E1535',
                    fontWeight: 700,
                    fontSize: 14,
                    marginBottom: 3
                  }}
                >
                  Clientes por provincia
                </h3>

                <p
                  style={{
                    color: '#9B8EBB',
                    fontSize: 11
                  }}
                >
                  Distribución porcentual sobre {totalClients} clientes
                </p>
              </div>
            </div>

            {provinceData.length === 0 ? (
              <p
                style={{
                  color: '#9B8EBB',
                  fontSize: 13,
                  textAlign: 'center',
                  padding: 30
                }}
              >
                No hay clientes registrados.
              </p>
            ) : (
              <>
                <ResponsiveContainer
                  width="100%"
                  height={Math.max(220, provinceData.length * 38)}
                >
                  <BarChart
                    data={provinceData}
                    layout="vertical"
                    margin={{
                      top: 5,
                      right: 40,
                      left: 20,
                      bottom: 5
                    }}
                  >
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tickFormatter={v => `${v}%`}
                      tick={{
                        fontSize: 10,
                        fill: '#9B8EBB'
                      }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <YAxis
                      type="category"
                      dataKey="name"
                      width={150}
                      tick={{
                        fontSize: 11,
                        fill: '#6B5E8E'
                      }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <Tooltip
                      formatter={(value, name, props) => {
                        const numericValue = Number(value ?? 0)
                        const count = Number(props?.payload?.count ?? 0)

                        if (String(name) === 'Porcentaje') {
                          return [
                            `${numericValue}% · ${count} cliente${count !== 1 ? 's' : ''}`,
                            'Clientes'
                          ]
                        }

                        return numericValue
                      }}
                      contentStyle={{
                        borderRadius: 8,
                        border: '1px solid #E5E0F5',
                        fontSize: 12
                      }}
                    />

                    <Bar
                      dataKey="percentage"
                      name="Porcentaje"
                      fill="#8B5CF6"
                      radius={[0, 5, 5, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>

                <div
                  style={{
                    borderTop: '1px solid #F0EAF8',
                    marginTop: 16,
                    paddingTop: 16
                  }}
                >
                  {provinceData.map(item => (
                    <div
                      key={item.name}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8
                      }}
                    >
                      <span
                        style={{
                          color: '#6B5E8E',
                          fontSize: 12
                        }}
                      >
                        {item.name}
                      </span>

                      <span
                        style={{
                          color: '#1E1535',
                          fontSize: 12,
                          fontWeight: 700
                        }}
                      >
                        {item.count} cliente{item.count !== 1 ? 's' : ''} · {item.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'ingresos' && (
        <div className="grid grid-cols-2 gap-4">
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }} className="col-span-2">
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Clientes con más compras</h3>
            {clientData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-3 mb-3">
                <span style={{ background: '#EDE9FE', color: '#8B5CF6', borderRadius: 6, minWidth: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{i + 1}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 13, color: '#1E1535', fontWeight: 500 }}>{d.name}</span>
                    <span style={{ fontSize: 13, color: '#8B5CF6', fontWeight: 700 }}>{fmt(d.value)}</span>
                  </div>
                  <div style={{ background: '#EDE9FE', borderRadius: 2, height: 4 }}>
                    <div style={{ background: '#8B5CF6', height: 4, borderRadius: 2, width: `${(d.value / (clientData[0]?.value || 1)) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Ingresos por medio de pago</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={payMethodData.filter(p => p.ingreso > 0)} dataKey="ingreso" cx="50%" cy="50%" outerRadius={80}>
                  {payMethodData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Legend iconType="circle" iconSize={8} formatter={v => <span style={{ fontSize: 11, color: '#6B5E8E' }}>{v}</span>} />
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Evolución de ingresos</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={monthlyData.filter(m => m.ingresos > 0)}>
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#9B8EBB' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                  tickFormatter={v => `$${(v / 1000000).toFixed(0)}M`} />
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                <Line dataKey="ingresos" name="Ingresos" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 4, fill: '#8B5CF6' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'egresos' && (
        <div className="grid grid-cols-2 gap-4">
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }} className="col-span-2">
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Egresos por categoría</h3>
            {categoryData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-3 mb-3">
                <span style={{ background: PIE_COLORS[i % PIE_COLORS.length] + '22', borderRadius: 6, minWidth: 10, height: 10 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 13, color: '#1E1535', fontWeight: 500 }}>{d.name}</span>
                    <span style={{ fontSize: 13, color: '#EF4444', fontWeight: 700 }}>{fmt(d.value)}</span>
                  </div>
                  <div style={{ background: '#FEE2E2', borderRadius: 2, height: 4 }}>
                    <div style={{ background: PIE_COLORS[i % PIE_COLORS.length], height: 4, borderRadius: 2, width: `${(d.value / (categoryData[0]?.value || 1)) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Distribución</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={categoryData} dataKey="value" cx="50%" cy="50%" outerRadius={80}>
                  {categoryData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Por medio de pago</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={payMethodData.filter(p => p.egreso > 0)}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                  tickFormatter={v => `$${(v / 1000000).toFixed(1)}M`} />
                <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                <Bar dataKey="egreso" name="Egreso" fill="#A78BFA" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'anual' && (
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span style={{ color: '#6B5E8E', fontSize: 13 }}>Año:</span>
            <select value={year} onChange={e => setYear(parseInt(e.target.value))}
              style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 8, color: '#1E1535', fontSize: 13, padding: '6px 12px' }}>
              {[...new Set([new Date().getFullYear(), ...finance.map(f => Number(f.date.slice(0, 4))), ...sales.map(s => Number(s.date.slice(0, 4)))])].filter(Number.isFinite).sort((a,b) => b-a).map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-4">
            {[
              { label: 'Mes con mayor ingreso', value: monthBest.mes, sub: fmt(monthBest.ingresos), color: '#8B5CF6' },
              { label: 'Mes con mayor gasto', value: monthWorst.mes, sub: fmt(monthWorst.egresos), color: '#EF4444' },
              { label: 'Mes con mayor resultado', value: monthBestSave.mes, sub: fmt(monthBestSave.resultado), color: '#22C55E' },
            ].map(card => (
              <div key={card.label} style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 20 }}>
                <p style={{ color: '#9B8EBB', fontSize: 11, fontWeight: 600 }}>{card.label.toUpperCase()}</p>
                <p style={{ color: card.color, fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{card.value}</p>
                <p style={{ color: '#6B5E8E', fontSize: 13 }}>{card.sub}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }} className="col-span-2">
              <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Ingresos / Egresos / Resultado — {year}</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={monthlyData}>
                  <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#9B8EBB' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#9B8EBB' }} axisLine={false} tickLine={false}
                    tickFormatter={v => v === 0 ? '0' : `$${(v / 1000000).toFixed(0)}M`} />
                  <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                  <Legend iconType="circle" iconSize={8} formatter={v => <span style={{ fontSize: 11, color: '#6B5E8E' }}>{v}</span>} />
                  <Bar dataKey="ingresos" name="Ingresos" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="egresos" name="Egresos" fill="#DDD6FE" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="resultado" name="Resultado" fill="#C4B5FD" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
              <h3 style={{ color: '#1E1535', fontWeight: 700, marginBottom: 16, fontSize: 14 }}>Ingresos vs Egresos</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={[{ name: 'Ingresos', value: totalIngresos }, { name: 'Egresos', value: totalEgresos }]}
                    dataKey="value" cx="50%" cy="50%" outerRadius={80} paddingAngle={3}>
                    <Cell fill="#8B5CF6" /><Cell fill="#DDD6FE" />
                  </Pie>
                  <Legend iconType="circle" iconSize={8} formatter={v => <span style={{ fontSize: 11, color: '#6B5E8E' }}>{v}</span>} />
                  <Tooltip formatter={(v) => fmt(Number(v ?? 0))} contentStyle={{ borderRadius: 8, border: '1px solid #E5E0F5', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ marginTop: 16, borderTop: '1px solid #E5E0F5', paddingTop: 16 }}>
                {[['Total ingresos', fmt(totalIngresos), '#8B5CF6'], ['Total egresos', fmt(totalEgresos), '#EF4444'], ['Resultado anual', fmt(resultado), resultado >= 0 ? '#22C55E' : '#EF4444']].map(([k, v, c]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ color: '#9B8EBB', fontSize: 12 }}>{k}</span>
                    <span style={{ color: c, fontSize: 13, fontWeight: 700 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

