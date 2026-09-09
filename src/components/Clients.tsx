import { useState } from 'react'
import { Plus, Search, Eye, Edit2, Trash2, Check } from 'lucide-react'
import type { Client, Sale } from '../types'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)

type View = 'list' | 'form' | 'detail'

interface Props {
  clients: Client[]
  setClients: React.Dispatch<React.SetStateAction<Client[]>>
  sales: Sale[]
  setSales: React.Dispatch<React.SetStateAction<Sale[]>>
}

const PROVINCES = [
  'Buenos Aires',
  'Ciudad Autónoma de Buenos Aires',
  'Catamarca',
  'Chaco',
  'Chubut',
  'Córdoba',
  'Corrientes',
  'Entre Ríos',
  'Formosa',
  'Jujuy',
  'La Pampa',
  'La Rioja',
  'Mendoza',
  'Misiones',
  'Neuquén',
  'Río Negro',
  'Salta',
  'San Juan',
  'San Luis',
  'Santa Cruz',
  'Santa Fe',
  'Santiago del Estero',
  'Tierra del Fuego',
  'Tucumán'
]

const EMPTY: Omit<Client, 'id' | 'salesCount' | 'totalBought' | 'totalDebt'> = {
  name: '', 
  contact: '',
  phone: '', 
  email: '',
  cuit: '', 
  province: ''
}

export default function Clients({ clients, setClients, sales, setSales }: Props) {
  const [view, setView] = useState<View>('list')
  const [form, setForm] = useState({ ...EMPTY })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editVersion, setEditVersion] = useState<number | undefined>()
  const [deleteVersion, setDeleteVersion] = useState<number | undefined>()
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState('')

  function openCreate() {
    setForm({ ...EMPTY })
    setEditingId(null)
    setView('form')
  }

  function openEdit(c: Client) {
    setEditVersion(c._version)
    setForm({ 
      name: c.name,
      contact: c.contact,
      phone: c.phone,
      email: c.email, 
      cuit: c.cuit, 
      province: c.province
    })
    setEditingId(c.id)
    setView('form')
  }

  async function save() {
    const data = {
      nombre:
        form.name.trim(),

      empresa:
        form.contact.trim(),

      telefono:
        form.phone.trim(),

      email:
        form.email.trim(),

      cuit:
        form.cuit.trim(),

      provincia:
        form.province.trim(),
    }

    try {
      if (editingId) {
        const result =
          await window
            .electronAPI
            .clientes
            .actualizar({
              _version: editVersion,
              id:
                editingId,

              ...data
            })

        if (!result.success) {
          throw new Error(
            'No se pudo actualizar el cliente.'
          )
        }

        setClients(
          current =>
            current.map(
              client =>
                client.id ===
                editingId
                  ? {
                      ...client,
                      ...form
                    }
                  : client
            )
        )
      } else {
        const result =
          await window
            .electronAPI
            .clientes
            .crear(
              data
            )

        if (!result.success) {
          throw new Error(
            'No se pudo crear el cliente.'
          )
        }

        setClients(
          current => [
            ...current,
            {
              id:
                String(
                  result.id
                ),

              ...form,

              salesCount:
                0,

              totalBought:
                0,

              totalDebt:
                0
            }
          ]
        )
      }

      if (editingId) setSales(current => current.map(s => s.clientId === editingId ? { ...s, clientName: data.nombre, contact: data.empresa } : s))
      setView(
        'list'
      )

      showMsg(
        editingId
          ? 'Cliente actualizado'
          : 'Cliente creado'
      )
    } catch (error) {
      console.error(
        'Error guardando el cliente:',
        error
      )

      window.alert(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el cliente.'
      )
    }
  }

  async function del(id: string) {
    try {
      const result =
        await window
          .electronAPI
          .clientes
          .eliminar(
            {id, _version: deleteVersion}
          )

      if (!result.success) {
        throw new Error(
          'No se pudo eliminar el cliente.'
        )
      }

      setClients(
        current =>
          current.filter(
            client =>
              client.id !== id
          )
      )

      setConfirmDelete(
        null
      )

      showMsg(
        'Cliente eliminado'
      )
    } catch (error) {
      console.error(
        'Error eliminando el cliente:',
        error
      )

      window.alert(
        error instanceof Error
          ? error.message
          : 'No se pudo eliminar el cliente.'
      )
    }
  }

  function showMsg(m: string) { setSuccessMsg(m); setTimeout(() => setSuccessMsg(''), 3000) }

  const filtered = clients.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.contact.toLowerCase().includes(search.toLowerCase()) ||
    c.cuit.includes(search) ||
    (c.province || '').toLowerCase().includes(search.toLowerCase())
  )

  const detailClient = clients.find(c => c.id === viewingId)
  const clientSales = sales.filter(s => s.clientId === viewingId)

  if (view === 'detail' && detailClient) return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex gap-3 mb-6">
        <button onClick={() => setView('list')} style={{ color: '#8B5CF6', fontSize: 13 }}>← Volver</button>
        <h2 style={{ color: '#1E1535' }} className="text-xl font-bold">{detailClient.name}</h2>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }}>
          <p style={{ color: '#8B5CF6', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 16 }}>Información</p>
          {[
            ['Empresa / Razón social', detailClient.contact],
            ['Teléfono', detailClient.phone], 
            ['Email', detailClient.email], 
            ['CUIT', detailClient.cuit],
            ['Provincia', detailClient.province]
          ].map(([k, v]) => (
            <div key={k} className="mb-4">
              <p style={{ color: '#9B8EBB', fontSize: 11 }}>{k}</p>
              <p style={{ color: '#1E1535', fontSize: 13, fontWeight: 500 }}>{v || '—'}</p>
            </div>
          ))}
          <div className="mt-4" style={{ borderTop: '1px solid #E5E0F5', paddingTop: 16 }}>
            {[
              ['Total comprado', fmt(detailClient.totalBought), '#1E1535'],
              ['Total pagado', fmt(detailClient.totalBought - detailClient.totalDebt), '#22C55E'],
              ['Deuda actual', fmt(detailClient.totalDebt), detailClient.totalDebt > 0 ? '#EF4444' : '#22C55E'],
            ].map(([k, v, c]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ color: '#9B8EBB', fontSize: 12 }}>{k}</span>
                <span style={{ color: c, fontSize: 13, fontWeight: 700 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, padding: 24 }} className="col-span-2">
          <p style={{ color: '#8B5CF6', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 16 }}>Historial de ventas</p>
          {clientSales.length === 0 ? (
            <p style={{ color: '#9B8EBB', textAlign: 'center', padding: 24, fontSize: 13 }}>Sin ventas registradas</p>
          ) : (
            <table className="w-full">
              <thead style={{ background: '#F7F6FB' }}>
                <tr>
                  {['Fecha', 'Factura', 'Total', 'Deuda'].map(h => (
                    <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: 11, color: '#9B8EBB', fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clientSales.map(s => (
                  <tr key={s.id} style={{ borderTop: '1px solid #F5F3FF' }}>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6B5E8E' }}>{s.date}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6B5E8E', fontFamily: 'monospace' }}>{s.invoiceNo || '—'}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#1E1535', fontWeight: 600 }}>{fmt(s.total)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: s.debt > 0 ? '#EF4444' : '#22C55E', fontWeight: 600 }}>{fmt(s.debt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )

  if (view === 'form') return (
    <div className="p-6 overflow-y-auto h-full max-w-xl mx-auto">
      <div className="flex gap-3 mb-6">
        <button onClick={() => setView('list')} style={{ color: '#8B5CF6', fontSize: 13 }}>← Volver</button>
        <h2 style={{ color: '#1E1535' }} className="text-xl font-bold">{editingId ? 'Editar cliente' : 'Nuevo cliente'}</h2>
      </div>
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 16, padding: 32 }}>
        <div className="grid grid-cols-2 gap-4">
          {[
            { key: 'name', label: 'Nombre del cliente', placeholder: 'Juan García', req: true },
            { key: 'contact', label: 'Empresa / Razón social', placeholder: 'Empresa SA' },
            { key: 'phone', label: 'Teléfono', placeholder: '11-1234-5678' },
            { key: 'email', label: 'Email', placeholder: 'contacto@empresa.com' },
            { key: 'cuit', label: 'CUIT', placeholder: '30-12345678-9' },
          ].map(f => (
            <div key={f.key}>
              <label style={{ color: '#6B5E8E', fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                {f.label}{f.req && <span style={{ color: '#EF4444', marginLeft: 2 }}>*</span>}
              </label>
              <input value={String((form as unknown as Record<string, unknown>)[f.key] ?? '')}
                onChange={e => setForm(fr => ({ ...fr, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                style={{ width: '100%', border: '1px solid #E5E0F5', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#1E1535', background: '#FFFFFF', outline: 'none' }} />
            </div>
          ))}

          <div>
            <label
              style={{
                color: '#6B5E8E',
                fontSize: 12,
                fontWeight: 600,
                display: 'block',
                marginBottom: 6
              }}
            >
              Provincia
            </label>

            <select
              value={form.province}
              onChange={e =>
                setForm(f => ({
                  ...f,
                  province: e.target.value
                }))
              }
              style={{
                width: '100%',
                border: '1px solid #E5E0F5',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 13,
                color: '#1E1535',
                background: '#FFFFFF',
                outline: 'none'
              }}
            >
              <option value="">Seleccionar provincia</option>

              {PROVINCES.map(province => (
                <option
                  key={province}
                  value={province}
                >
                  {province}
                </option>
              ))}
            </select>
          </div>

        </div>
        <div className="flex gap-3 justify-end mt-6">
          <button onClick={() => setView('list')} style={{ border: '1px solid #E5E0F5', borderRadius: 8, padding: '10px 24px', color: '#6B5E8E', fontSize: 14 }}>Cancelar</button>
          <button onClick={save} disabled={!form.name}
            style={{ background: form.name ? '#8B5CF6' : '#DDD6FE', borderRadius: 8, padding: '10px 24px', color: '#FFFFFF', fontSize: 14, fontWeight: 600, border: 'none', cursor: form.name ? 'pointer' : 'not-allowed' }}>
            {editingId ? 'Guardar cambios' : 'Crear cliente'}
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="p-6 overflow-y-auto h-full">
      {successMsg && (
        <div style={{ background: '#DCFCE7', color: '#15803D', border: '1px solid #BBF7D0', borderRadius: 10 }}
          className="flex items-center gap-2 px-4 py-3 mb-4 text-sm font-medium">
          <Check size={16} /> {successMsg}
        </div>
      )}
      <div className="flex justify-between items-center mb-5">
        <div>
          <h2 style={{ color: '#1E1535' }} className="text-xl font-bold">Clientes / Empresas</h2>
          <p style={{ color: '#9B8EBB' }} className="text-sm mt-0.5">{clients.length} clientes</p>
        </div>
        <button onClick={openCreate} style={{ background: '#8B5CF6', color: '#FFFFFF', borderRadius: 8 }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold">
          <Plus size={15} /> Nuevo cliente
        </button>
      </div>
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 8 }}
        className="flex items-center gap-2 px-3 py-2 mb-4 max-w-xs">
        <Search size={14} style={{ color: '#9B8EBB' }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente, CUIT..."
          style={{ color: '#1E1535', background: 'transparent', border: 'none', fontSize: 13, outline: 'none', flex: 1 }}
          className="placeholder:text-[#9B8EBB]" />
      </div>
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E0F5', borderRadius: 12, overflow: 'hidden' }}>
        <table className="w-full">
          <thead style={{ background: '#F7F6FB' }}>
            <tr>
              {[
                'Nombre del cliente',
                'Empresa / Razón social', 
                'Teléfono', 
                'Email', 
                'CUIT',
                'Provincia',
                'Ventas', 
                'Total comprado', 
                'Deuda',
                ''
              ].map(h => (
                <th key={h} style={{ padding: '12px 14px', textAlign: 'left', fontSize: 11, color: '#9B8EBB', fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((c, i) => (
              <tr key={c.id} style={{ borderTop: '1px solid #F5F3FF', background: i % 2 === 0 ? '#FFFFFF' : '#FDFCFF' }}>
                <td style={{ padding: '12px 14px', fontSize: 13, color: '#1E1535', fontWeight: 600 }}>{c.name}</td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#6B5E8E' }}>{c.contact}</td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#6B5E8E' }}>{c.phone}</td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#6B5E8E' }}>{c.email}</td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#6B5E8E', fontFamily: 'monospace' }}>{c.cuit}</td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#6B5E8E' }}>{c.province || '—'}</td>
                <td style={{ padding: '12px 14px', fontSize: 13, color: '#1E1535', textAlign: 'center' }}>{c.salesCount}</td>
                <td style={{ padding: '12px 14px', fontSize: 13, color: '#1E1535', fontWeight: 600 }}>{fmt(c.totalBought)}</td>
                <td style={{ padding: '12px 14px', fontSize: 13, color: c.totalDebt > 0 ? '#EF4444' : '#22C55E', fontWeight: 600 }}>{fmt(c.totalDebt)}</td>
                <td style={{ padding: '12px 14px' }}>
                  <div className="flex gap-1">
                    <button onClick={() => { setViewingId(c.id); setView('detail') }}
                      style={{ color: '#8B5CF6', padding: 5, borderRadius: 6, background: '#F5F3FF', border: 'none', cursor: 'pointer' }}>
                      <Eye size={12} />
                    </button>
                    <button onClick={() => openEdit(c)}
                      style={{ color: '#8B5CF6', padding: 5, borderRadius: 6, background: '#F5F3FF', border: 'none', cursor: 'pointer' }}>
                      <Edit2 size={12} />
                    </button>
                    <button onClick={() => { setDeleteVersion(c._version); setConfirmDelete(c.id) }}
                      style={{ color: '#EF4444', padding: 5, borderRadius: 6, background: '#FEF2F2', border: 'none', cursor: 'pointer' }}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 32, maxWidth: 400, width: '90%' }}>
            <h3 style={{ color: '#1E1535', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Eliminar cliente</h3>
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

