import { useCloudRevision } from './CloudStatus'
import { useEffect, useState } from 'react'

export type OptionGroup = 'categoriasMovimientos' | 'metodosPago'
export const OPTIONS_EVENT = 'shared-options-changed'
export function useSharedOptions(group: OptionGroup) {
  const cloudRevision = useCloudRevision()
  const [rows, setRows] = useState<{ id: number; nombre: string; activo: number; _version?: number }[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    const load = () => window.electronAPI.configuracion.listar(group).then(data => {
      if (alive) { setRows(data.filter(r => r.activo)); setError('') }
    }).catch(() => { if (alive) setError('No se pudo cargar la lista. Cerrá y volvé a abrir la aplicación.') })
    load()
    window.addEventListener(OPTIONS_EVENT, load)
    return () => { alive = false; window.removeEventListener(OPTIONS_EVENT, load) }
  }, [group, cloudRevision])
  return { rows, names: rows.map(r => r.nombre), error }
}

export default function SharedOptions({ group }: { group: OptionGroup }) {
  const { rows, error } = useSharedOptions(group)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [editVersion, setEditVersion] = useState<number | undefined>()
  const [editing, setEditing] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const title = group === 'metodosPago' ? 'medios de pago' : 'categorías'
  async function save(removeId?: number) {
    setBusy(true); setMessage('')
    try {
      const id = removeId ?? editing
      const oldName = rows.find(r => r.id === id)?.nombre
      const api = window.electronAPI.configuracion
      const result = removeId != null ? await api.eliminar({ group, id: removeId, _version: rows.find(r => r.id === removeId)?._version })
        : editing != null ? await api.actualizar({ group, id: editing, _version: editVersion, nombre: name, activo: 1 })
          : await api.crear({ group, nombre: name, activo: 1 })
      if (!result.success) throw new Error('No se pudo guardar el cambio.')
      window.dispatchEvent(new CustomEvent(OPTIONS_EVENT, { detail: { group, oldName, newName: removeId == null ? name.trim().replace(/\s+/g, ' ') : '' } }))
      setEditing(null); setName('')
    } catch (e) { setMessage(e instanceof Error ? e.message : 'No se pudo guardar.') }
    finally { setBusy(false) }
  }
  return <span>
    <button type="button" className="text-violet-600 text-sm underline mr-4 mb-3" onClick={() => setOpen(true)}>Administrar {title}</button>
    {open && <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-6">
      <div role="dialog" aria-modal="true" aria-label={`Administrar ${title}`} className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto text-sm">
        <div className="flex justify-between mb-4"><h2 className="font-bold">Administrar {title}</h2><button disabled={busy} onClick={() => setOpen(false)}>Cerrar</button></div>
        <p className="mb-4">Los cambios se aplican en todo el sistema. Eliminar una opción la retira de las listas para nuevas cargas y conserva los registros anteriores.</p>
        {rows.map(r => <div key={r.id} className="flex items-center gap-3 border-b py-2"><span className="flex-1">{r.nombre}</span><button disabled={busy} onClick={() => { setEditVersion(r._version); setEditing(r.id); setName(r.nombre) }}>Editar</button><button disabled={busy} className="text-red-600" onClick={() => save(r.id)}>Eliminar</button></div>)}
        <form className="flex gap-2 mt-4" onSubmit={e => { e.preventDefault(); save() }}><input aria-label="Nombre" maxLength={100} className="border rounded p-2 flex-1 min-w-0" value={name} onChange={e => setName(e.target.value)} placeholder="Nombre de la opción"/><button disabled={busy || !name.trim()} type="submit">{editing == null ? 'Agregar' : 'Guardar'}</button></form>
        {editing != null && <button onClick={() => { setEditing(null); setName('') }}>Cancelar edición</button>}
        {(message || error) && <p role="alert" className="text-red-600 mt-3">{message || error}</p>}
      </div>
    </div>}
  </span>
}
