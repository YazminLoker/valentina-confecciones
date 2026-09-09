import { useCloudRevision } from './CloudStatus'
import { useSession } from './AuthGate'
import { useEffect, useRef, useState } from 'react'

type User = Awaited<ReturnType<Window['electronAPI']['usuarios']['obtener']>>[number]
type Draft = Omit<User, 'id'> & { id?: number; password?: string }
const emptyUser: Draft = { nombre: '', email: '', cargo: '', activo: 1, rol: 'operador', password: '' }
const inputClass = 'w-full rounded-lg border border-[#DDD6FE] px-3 py-2 text-sm'
const buttonClass = 'rounded-lg bg-[#7C3AED] px-4 py-2 text-sm text-white disabled:opacity-50'

export default function UsersSettings({ onBack }: { onBack: () => void }) {
  const cloudRevision = useCloudRevision()
  const { user: currentUser } = useSession()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setUsers(await window.electronAPI.usuarios.obtener())
    } catch {
      setError('No se pudieron cargar los usuarios. Reiniciá la aplicación y reintentá.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (currentUser.rol === 'administrador') void load() }, [currentUser.rol, cloudRevision])

  function edit(user: Draft) {
    setDraft({ ...user })
    setMessage('')
    setError('')
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!draft || savingRef.current) return
    const data = { ...draft, nombre: draft.nombre.trim(), email: draft.email.trim().toLowerCase(), cargo: draft.cargo.trim() }
    if (!data.nombre) { setError('Ingresá el nombre del usuario.'); return }
    savingRef.current = true
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const result = await window.electronAPI.usuarios.guardar(data)
      if (!result.success) { setError(result.error); return }
      setUsers(previous => [...previous.filter(user => user.id !== result.usuario.id), result.usuario]
        .sort((a, b) => a.nombre.localeCompare(b.nombre)))
      window.dispatchEvent(new Event('users-changed'))
      setDraft(null)
      setMessage(data.id ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.')
    } catch {
      setError('No se pudo guardar el usuario. Reiniciá la aplicación y reintentá.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  if (currentUser.rol !== 'administrador') return <div className="p-6"><button onClick={onBack}>← Volver</button><p>Solo un administrador puede gestionar usuarios.</p></div>

  const filtered = users.filter(user => `${user.nombre} ${user.email} ${user.cargo}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))

  return <div className="p-6 overflow-y-auto h-full text-[#1E1535]">
    <button type="button" onClick={onBack} disabled={saving} className="mb-5 text-sm text-[#7C3AED]">← Volver a Configuración</button>
    <h2 className="text-xl font-bold mb-5">Usuarios</h2>
    <section className="rounded-xl border border-[#E5E0F5] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div><h3 className="font-semibold">Usuarios del sistema</h3><p className="text-sm text-[#6B5E8E]">El operador trabaja con ventas, productos y movimientos. El administrador también gestiona usuarios y restablece contraseñas. Los usuarios inactivos no pueden ingresar.</p></div>
        <button type="button" className={buttonClass} disabled={loading || saving || !!draft || !!error} onClick={() => edit(emptyUser)}>+ Nuevo usuario</button>
      </div>
      {message && <p role="status" className="mb-4 text-green-700">{message}</p>}
      {error && <div role="alert" className="mb-4 text-red-700">{error} {!draft && <button type="button" className="ml-3 underline" onClick={() => void load()}>Reintentar</button>}</div>}
      {draft && <form onSubmit={save} className="mb-6 rounded-lg border border-[#DDD6FE] p-4">
        <fieldset disabled={saving}>
          <legend className="font-semibold mb-4">{draft.id ? 'Editar usuario' : 'Nuevo usuario'}</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="text-sm">Nombre completo *<input autoFocus required maxLength={120} autoComplete="name" className={inputClass} value={draft.nombre} onChange={e => setDraft({ ...draft, nombre: e.target.value })} /></label>
            <label className="text-sm">Correo electrónico *<input required type="email" maxLength={254} autoComplete="email" className={inputClass} value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} /></label>
            <label className="text-sm">Cargo<input maxLength={80} placeholder="Ej.: Administrador, Ventas" className={inputClass} value={draft.cargo} onChange={e => setDraft({ ...draft, cargo: e.target.value })} /></label>
            <label className="text-sm">Permisos<select className={inputClass} value={draft.rol} onChange={e => setDraft({ ...draft, rol: e.target.value as User['rol'] })}><option value="operador">Operador</option><option value="administrador">Administrador</option></select></label>
            <label className="text-sm">{draft.id ? 'Nueva contraseña (dejar vacía para conservar)' : 'Contraseña *'}<input type="password" autoComplete="new-password" required={!draft.id} minLength={8} maxLength={128} className={inputClass} value={draft.password || ''} onChange={e => setDraft({ ...draft, password: e.target.value })}/></label>
            <label className="text-sm">Estado<select className={inputClass} value={draft.activo} onChange={e => setDraft({ ...draft, activo: Number(e.target.value) })}><option value={1}>Activo</option><option value={0}>Inactivo</option></select></label>
          </div>
          <div className="flex gap-3 mt-4"><button className={buttonClass} type="submit">{saving ? 'Guardando…' : 'Guardar usuario'}</button><button type="button" className="px-4 py-2 text-sm" onClick={() => { setDraft(null); setError('') }}>Cancelar</button></div>
        </fieldset>
      </form>}
      <label className="block text-sm mb-4">Buscar usuario<input type="search" className={inputClass} placeholder="Nombre, correo o cargo" value={query} onChange={e => setQuery(e.target.value)} /></label>
      {loading ? <p role="status">Cargando usuarios…</p> : <div className="overflow-x-auto">
        <table className="w-full text-left text-sm"><thead className="text-[#6B5E8E]"><tr>{['Nombre', 'Correo', 'Cargo', 'Permisos', 'Estado', 'Acciones'].map(title => <th key={title} className="p-3 font-medium">{title}</th>)}</tr></thead>
          <tbody>{filtered.map(user => <tr key={user.id} className="border-t border-[#E5E0F5]"><td className="p-3">{user.nombre}</td><td className="p-3">{user.email}</td><td className="p-3">{user.cargo || '—'}</td><td className="p-3">{user.rol === 'administrador' ? 'Administrador' : 'Operador'}</td><td className="p-3">{user.activo ? 'Activo' : 'Inactivo'}</td><td className="p-3"><button type="button" aria-label={`Editar a ${user.nombre}`} disabled={saving || !!draft} className="text-[#7C3AED] disabled:opacity-50" onClick={() => edit(user)}>Editar</button></td></tr>)}</tbody>
        </table>{!filtered.length && !error && <p className="p-3">{query ? 'No hay usuarios que coincidan con la búsqueda.' : 'Todavía no hay usuarios.'}</p>}
      </div>}
    </section>
  </div>
}
