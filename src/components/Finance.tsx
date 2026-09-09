import { useState, useMemo, useEffect, useRef } from 'react'
import { Plus, Search, Trash2, Check, Pencil } from 'lucide-react'
import type { FinanceEntry, FinanceType } from '../types'
import SharedOptions, { useSharedOptions, OPTIONS_EVENT } from './SharedOptions'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)

interface Props {
  finance: FinanceEntry[]
  setFinance: React.Dispatch<React.SetStateAction<FinanceEntry[]>>
}

type View = 'list' | 'form'

const EMPTY: Omit<FinanceEntry, 'id'> = {
  date: new Date().toISOString().split('T')[0],
  concept: '', type: 'Ingreso', category: '',
  payMethod: '', amount: 0, notes: ''
}

export default function Finance({ finance, setFinance }: Props) {
  const { names: categories } = useSharedOptions('categoriasMovimientos')
  const { names: paymentMethods } = useSharedOptions('metodosPago')
  const [tab, setTab] = useState<FinanceType>('Ingreso')
  const [view, setView] = useState<View>('list')
  const [form, setForm] = useState<Omit<FinanceEntry, 'id'>>({ ...EMPTY })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const [filterPay, setFilterPay] = useState('')
  const [deleteVersion, setDeleteVersion] = useState<number | undefined>()
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    const changed = (event: Event) => {
      const { group, oldName, newName } = (event as CustomEvent).detail || {}
      if (!oldName) return
      setForm(f => ({ ...f, category: group === 'categoriasMovimientos' && f.category === oldName ? newName : f.category, payMethod: group === 'metodosPago' && f.payMethod === oldName ? newName : f.payMethod }))
      if (group === 'categoriasMovimientos') setFilterCat(c => c === oldName ? newName : c)
      if (group === 'metodosPago') setFilterPay(c => c === oldName ? newName : c)
    }
    window.addEventListener(OPTIONS_EVENT, changed)
    return () => window.removeEventListener(OPTIONS_EVENT, changed)
  }, [])
  const managers = <div><SharedOptions group="categoriasMovimientos"/><SharedOptions group="metodosPago"/></div>
  const filtered = useMemo(() => {
    let arr = finance.filter(f => f.type === tab)
    if (search) arr = arr.filter(f => f.concept.toLowerCase().includes(search.toLowerCase()))
    if (filterCat) arr = arr.filter(f => f.category === filterCat)
    if (filterPay) arr = arr.filter(f => f.payMethod === filterPay)
    return [...arr].sort((a, b) => b.date.localeCompare(a.date))
  }, [finance, tab, search, filterCat, filterPay])

  const total = filtered.reduce((a, b) => a + b.amount, 0)
  const totalIngresos = finance.filter(f => f.type === 'Ingreso').reduce((a, b) => a + b.amount, 0)
  const totalEgresos = finance.filter(f => f.type === 'Egreso').reduce((a, b) => a + b.amount, 0)

  function openForm(type: FinanceType) {
    setEditingId(null)
    setForm({ ...EMPTY, type, category: categories[0] || '', payMethod: paymentMethods[0] || '' })
    setView('form')
  }

  function openEdit(entry: FinanceEntry) {
    const { id, ...values } = entry
    setEditingId(id)
    setForm({ ...values })
    setView('form')
  }

  async function save() {
    if (savingRef.current || !form.concept.trim() || !form.date || !Number.isFinite(form.amount) || form.amount <= 0) return
    savingRef.current = true
    setSaving(true)
    try {
      const payload = { _version: form._version, fecha: form.date, tipo: form.type, concepto: form.concept.trim(), categoria: form.category, metodo_pago: form.payMethod, monto: form.amount, descripcion: form.notes }
      const result = editingId
        ? await window.electronAPI.movimientos.actualizar({ ...payload, id: editingId })
        : await window.electronAPI.movimientos.crear(payload)
      if (!result.success) throw new Error('No se pudo guardar el movimiento.')
      const saved = { ...form, _version: result._version, concept: payload.concepto, id: editingId || String(result.id) }
      setFinance(current => editingId ? current.map(entry => entry.id === editingId ? saved : entry) : [...current, saved])
      setTab(form.type)
      setSearch(''); setFilterCat(''); setFilterPay('')
      setView('list')
      setSuccessMsg(`${form.type} ${editingId ? 'actualizado' : 'registrado'} correctamente`)
      setEditingId(null)
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'No se pudo guardar el movimiento.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function del(id: string) {
    try {
      const result =
        await window
          .electronAPI
          .movimientos
          .eliminar(
            {id, _version: deleteVersion}
          )

      if (!result.success) {
        throw new Error(
          'No se pudo eliminar el movimiento.'
        )
      }

      setFinance(
        current =>
          current.filter(
            movimiento =>
              movimiento.id !== id
          )
      )

      setConfirmDelete(
        null
      )

      setSuccessMsg(
        'Movimiento eliminado correctamente'
      )

      setTimeout(
        () =>
          setSuccessMsg(''),
        3000
      )
    } catch (error) {
      console.error(
        'Error eliminando el movimiento:',
        error
      )

      window.alert(
        error instanceof Error
          ? error.message
          : 'No se pudo eliminar el movimiento.'
      )
    }
  }



  if (view === 'form') return (
    <div className="p-6 overflow-y-auto h-full max-w-xl mx-auto">{managers}
      <div className="flex gap-3 mb-6">
        <button disabled={saving} onClick={() => setView('list')} style={{ color: '#8B5CF6', fontSize: 13 }}>← Volver</button>
        <h2 style={{ color: '#1E1535' }} className="text-xl font-bold">{editingId ? 'Editar' : 'Nuevo'} {form.type.toLowerCase()}</h2>
      </div>
      <fieldset disabled={saving} style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 16, padding: 32 }}>
        <div className="flex gap-2 mb-6">
          {(['Ingreso', 'Egreso'] as FinanceType[]).map(t => (
            <button key={t} onClick={() => setForm(f => ({ ...f, type: t, category: f.category }))}
              style={{ background: form.type === t ? (t === 'Ingreso' ? '#DCFCE7' : '#FEF2F2') : '#F7F6FB', color: form.type === t ? (t === 'Ingreso' ? '#15803D' : '#B91C1C') : '#6B5E8E', borderRadius: 8, padding: '8px 20px', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>
              {t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label style={lbl}>Fecha</label>
            <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={inp} />
          </div>
          <div>
            <label style={lbl}>Importe ($)</label>
            <input type="number" min={0} value={form.amount || ''} onChange={e => setForm(f => ({ ...f, amount: parseFloat(e.target.value) || 0 }))} placeholder="0" style={inp} />
          </div>
          <div className="col-span-2">
            <label style={lbl}>Concepto *</label>
            <input value={form.concept} onChange={e => setForm(f => ({ ...f, concept: e.target.value }))} placeholder="Descripción del movimiento" style={inp} />
          </div>
          <div>
            <label style={lbl}>Categoría</label>
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} style={inp}>
              <option value="">Seleccionar categoría</option>{[...new Set([...categories, ...(form.category ? [form.category] : [])])].map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Medio de pago</label>
            <select value={form.payMethod} onChange={e => setForm(f => ({ ...f, payMethod: e.target.value }))} style={inp}>
              <option value="">Seleccionar medio</option>{[...new Set([...paymentMethods, ...(form.payMethod ? [form.payMethod] : [])])].map(p => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label style={lbl}>Observaciones</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Notas adicionales..." style={{ ...inp, resize: 'none' }} />
          </div>
        </div>
        <div className="flex gap-3 justify-end mt-6">
          <button disabled={saving} onClick={() => setView('list')} style={{ border: '1px solid #E5E0F5', borderRadius: 8, padding: '10px 24px', color: '#6B5E8E', fontSize: 14, cursor: 'pointer' }}>Cancelar</button>
          <button onClick={save} disabled={saving || !form.date || !form.concept.trim() || !Number.isFinite(form.amount) || form.amount <= 0}
            style={{ background: form.concept && form.amount > 0 ? '#8B5CF6' : '#DDD6FE', borderRadius: 8, padding: '10px 24px', color: '#FFFFFF', fontSize: 14, fontWeight: 600, border: 'none', cursor: form.concept && form.amount > 0 ? 'pointer' : 'not-allowed' }}>
            {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : `Guardar ${form.type.toLowerCase()}`}
          </button>
        </div>
      </fieldset>
    </div>
  )

  return (
    <div className="p-6 overflow-y-auto h-full">{managers}
      {successMsg && (
        <div style={{ background: '#DCFCE7', color: '#15803D', border: '1px solid #BBF7D0', borderRadius: 10 }}
          className="flex items-center gap-2 px-4 py-3 mb-4 text-sm font-medium">
          <Check size={16} /> {successMsg}
        </div>
      )}

      <p className="text-sm text-violet-600 mb-4">Los ingresos incluyen el total de las ventas. Sus saldos pendientes se consultan en Ventas. Los ingresos automáticos se modifican desde la venta original.</p>
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-5">
        <div style={{ background: '#DCFCE7', border: '1px solid #BBF7D0', borderRadius: 12, padding: 20 }}>
          <p style={{ color: '#15803D', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>TOTAL INGRESOS</p>
          <p style={{ color: '#14532D', fontSize: 22, fontWeight: 800 }}>{fmt(totalIngresos)}</p>
        </div>
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 12, padding: 20 }}>
          <p style={{ color: '#B91C1C', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>TOTAL EGRESOS</p>
          <p style={{ color: '#7F1D1D', fontSize: 22, fontWeight: 800 }}>{fmt(totalEgresos)}</p>
        </div>
        <div style={{ background: totalIngresos - totalEgresos >= 0 ? '#F5F3FF' : '#FFF7ED', border: `1px solid ${totalIngresos - totalEgresos >= 0 ? '#DDD6FE' : '#FED7AA'}`, borderRadius: 12, padding: 20 }}>
          <p style={{ color: totalIngresos - totalEgresos >= 0 ? '#6D28D9' : '#C2410C', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>RESULTADO</p>
          <p style={{ color: totalIngresos - totalEgresos >= 0 ? '#4C1D95' : '#7C2D12', fontSize: 22, fontWeight: 800 }}>{fmt(totalIngresos - totalEgresos)}</p>
        </div>
      </div>

      <div className="flex justify-between items-center mb-4">
        <div className="flex gap-1" style={{ background: '#F7F6FB', borderRadius: 10, padding: 3 }}>
          {(['Ingreso', 'Egreso'] as FinanceType[]).map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{ background: tab === t ? '#FFFFFF' : 'transparent', color: tab === t ? '#1E1535' : '#9B8EBB', borderRadius: 8, padding: '7px 20px', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer', boxShadow: tab === t ? '0 1px 4px rgba(0,0,0,0.08)' : 'none' }}>
              {t === 'Ingreso' ? '↑ Ingresos' : '↓ Egresos'}
            </button>
          ))}
        </div>
        <button onClick={() => openForm(tab)}
          style={{ background: '#8B5CF6', color: '#FFFFFF', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>
          <Plus size={14} /> Nuevo {tab.toLowerCase()}
        </button>
      </div>

      <div className="flex gap-3 mb-4">
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', flex: 1, maxWidth: 280 }}>
          <Search size={14} style={{ color: '#9B8EBB' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar concepto..."
            style={{ background: 'transparent', border: 'none', outline: 'none', fontSize: 13, color: '#1E1535', flex: 1 }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
          style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 8, color: '#6B5E8E', fontSize: 13, padding: '8px 12px' }}>
          <option value="">Todas las categorías</option>
          {[...new Set([...categories, ...finance.map(f => f.category)])].map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={filterPay} onChange={e => setFilterPay(e.target.value)}
          style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 8, color: '#6B5E8E', fontSize: 13, padding: '8px 12px' }}>
          <option value="">Todos los medios</option>
          {[...new Set([...paymentMethods, ...finance.map(f => f.payMethod)])].map(p => <option key={p}>{p}</option>)}
        </select>
        <div style={{ marginLeft: 'auto', background: tab === 'Ingreso' ? '#DCFCE7' : '#FEF2F2', borderRadius: 8, padding: '8px 16px' }}>
          <span style={{ color: tab === 'Ingreso' ? '#15803D' : '#B91C1C', fontSize: 13, fontWeight: 700 }}>
            {tab === 'Ingreso' ? '↑' : '↓'} {fmt(total)}
          </span>
        </div>
      </div>

      <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, overflow: 'hidden' }}>
        <table className="w-full">
          <thead style={{ background: '#F7F6FB' }}>
            <tr>
              {['Fecha', 'Concepto', 'Categoría', 'Medio de pago', 'Monto', 'Observaciones', ''].map(h => (
                <th key={h} style={{ padding: '12px 14px', textAlign: 'left', fontSize: 11, color: '#9B8EBB', fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={{ color: '#9B8EBB', textAlign: 'center', padding: 40, fontSize: 14 }}>Sin movimientos registrados</td></tr>
            )}
            {filtered.map((f, i) => (
              <tr key={f.id} style={{ borderTop: '1px solid #F5F3FF', background: i % 2 === 0 ? '#FFFFFF' : '#FDFCFF' }}>
                <td style={{ padding: '11px 14px', fontSize: 12, color: '#6B5E8E' }}>{f.date}</td>
                <td style={{ padding: '11px 14px', fontSize: 13, color: '#1E1535', fontWeight: 500 }}>{f.concept}</td>
                <td style={{ padding: '11px 14px', fontSize: 12, color: '#8B5CF6' }}>{f.category}</td>
                <td style={{ padding: '11px 14px', fontSize: 12, color: '#6B5E8E' }}>{f.payMethod}</td>
                <td style={{ padding: '11px 14px', fontSize: 13, fontWeight: 700, color: f.type === 'Ingreso' ? '#15803D' : '#B91C1C' }}>
                  {f.type === 'Ingreso' ? '+' : '-'}{fmt(f.amount)}
                </td>
                <td style={{ padding: '11px 14px', fontSize: 12, color: '#9B8EBB' }}>{f.notes || '—'}</td>
                <td style={{ padding: '11px 14px' }}>
                  {f.saleId ? <span className="text-xs text-violet-600" title="Este ingreso se actualiza al editar, cancelar o eliminar la venta en Ventas.">Desde Ventas</span> : <>
                  <button onClick={() => openEdit(f)} title="Editar movimiento" aria-label={`Editar ${f.concept}`}
                    style={{ color: '#8B5CF6', padding: 5, marginRight: 8, borderRadius: 6, background: '#F5F3FF', border: 'none', cursor: 'pointer' }}>
                    <Pencil size={14} />
                  </button>
                  <button title="Eliminar movimiento" aria-label={`Eliminar ${f.concept}`} onClick={() => { setDeleteVersion(f._version); setConfirmDelete(f.id) }}
                    style={{ color: '#EF4444', padding: 5, borderRadius: 6, background: '#FEF2F2', border: 'none', cursor: 'pointer' }}>
                    <Trash2 size={12} />
                  </button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 32, maxWidth: 360, width: '90%' }}>
            <h3 style={{ color: '#1E1535', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Eliminar movimiento</h3>
            <p style={{ color: '#6B5E8E', fontSize: 14, marginBottom: 24 }}>¿Confirmar eliminación?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setConfirmDelete(null)} style={{ border: '1px solid #E5E0F5', borderRadius: 8, padding: '8px 20px', color: '#6B5E8E', fontSize: 14, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={() => del(confirmDelete)} style={{ background: '#EF4444', borderRadius: 8, padding: '8px 20px', color: '#FFFFFF', fontSize: 14, fontWeight: 600, border: 'none', cursor: 'pointer' }}>Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const lbl: React.CSSProperties = { color: '#6B5E8E', fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }
const inp: React.CSSProperties = { width: '100%', border: '1px solid #E5E0F5', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#1E1535', background: '#FFFFFF', outline: 'none', display: 'block' }

