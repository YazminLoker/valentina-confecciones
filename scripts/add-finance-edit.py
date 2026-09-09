from pathlib import Path
p=Path('src/components/Finance.tsx');s=p.read_text(encoding='utf-8').replace('useState, useMemo, useEffect','useState, useMemo, useEffect, useRef').replace('Trash2, Check','Trash2, Check, Pencil')
s=s.replace("  const [search,", "  const [editingId, setEditingId] = useState<string | null>(null)\n  const [saving, setSaving] = useState(false)\n  const savingRef = useRef(false)\n  const [search,",1)
s=s.replace('    setForm({ ...EMPTY, type,', '    setEditingId(null)\n    setForm({ ...EMPTY, type,',1)
a=s.index('  async function save()');b=s.index('  async function del(',a)
s=s[:a]+'''  function openEdit(entry: FinanceEntry) {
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
      const payload = { fecha: form.date, tipo: form.type, concepto: form.concept.trim(), categoria: form.category, metodo_pago: form.payMethod, monto: form.amount, descripcion: form.notes }
      const result = editingId
        ? await window.electronAPI.movimientos.actualizar({ ...payload, id: editingId })
        : await window.electronAPI.movimientos.crear(payload)
      if (!result.success) throw new Error('No se pudo guardar el movimiento.')
      const saved = { ...form, concept: payload.concepto, id: editingId || String(result.id) }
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

'''+s[b:]
s=s.replace('>Nuevo {form.type.toLowerCase()}</h2>',">{editingId ? 'Editar' : 'Nuevo'} {form.type.toLowerCase()}</h2>")
s=s.replace('{categories.map(c =>','{[...new Set([...categories, ...(form.category ? [form.category] : [])])].map(c =>',1).replace('{paymentMethods.map(p =>','{[...new Set([...paymentMethods, ...(form.payMethod ? [form.payMethod] : [])])].map(p =>',1)
s=s.replace('disabled={!form.concept || form.amount <= 0}', 'disabled={saving || !form.date || !form.concept.trim() || !Number.isFinite(form.amount) || form.amount <= 0}')
s=s.replace('            Guardar {form.type.toLowerCase()}',"            {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : `Guardar ${form.type.toLowerCase()}`}")
s=s.replace('<button onClick={() => setView(\'list\')}', '<button disabled={saving} onClick={() => setView(\'list\')}')
s=s.replace('      <div style={{ background: \'#FFFFFF\', border: \'1px solid #E5E0F5\', borderRadius: 16, padding: 32 }}>','      <fieldset disabled={saving} style={{ background: \'#FFFFFF\', border: \'1px solid #E5E0F5\', borderRadius: 16, padding: 32 }}>')
s=s.replace('      </div>\n    </div>\n  )\n\n  return (','      </fieldset>\n    </div>\n  )\n\n  return (',1)
s=s.replace('                  <button onClick={() => setConfirmDelete(f.id)}', '''                  <button onClick={() => openEdit(f)} title="Editar movimiento" aria-label={`Editar ${f.concept}`}
                    style={{ color: '#8B5CF6', padding: 5, marginRight: 8, borderRadius: 6, background: '#F5F3FF', border: 'none', cursor: 'pointer' }}>
                    <Pencil size={14} />
                  </button>
                  <button title="Eliminar movimiento" aria-label={`Eliminar ${f.concept}`} onClick={() => setConfirmDelete(f.id)}''')
p.write_text(s,encoding='utf-8')
p=Path('preload.cjs');s=p.read_text(encoding='utf-8').replace("      crear: movimiento => ipcRenderer.invoke('movimientos:crear', movimiento),", "      crear: movimiento => ipcRenderer.invoke('movimientos:crear', movimiento),\n      actualizar: movimiento => ipcRenderer.invoke('movimientos:actualizar', movimiento),");p.write_text(s,encoding='utf-8')
p=Path('src/electron.d.ts');s=p.read_text(encoding='utf-8');pos=s.index('        eliminar:',s.index('      movimientos:'));s=s[:pos]+'''        actualizar: (movimiento: {
          id: number | string
          fecha: string
          tipo: 'Ingreso' | 'Egreso'
          concepto: string
          categoria: string
          metodo_pago: string
          monto: number
          descripcion: string
        }) => Promise<{ success: boolean; id: number }>

'''+s[pos:];p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');pos=s.rfind('ipcMain.handle(',0,s.index("'movimientos:eliminar'"));s=s[:pos]+'''ipcMain.handle('movimientos:actualizar', (event, movimiento) => {
  const db = getDatabase()
  const amount = Number(movimiento.monto)
  if (!movimiento.fecha || !String(movimiento.concepto || '').trim() || !['Ingreso', 'Egreso'].includes(movimiento.tipo) || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('Revisá la fecha, el concepto y el importe del movimiento.')
  }
  const result = db.prepare(`UPDATE movimientos SET fecha=?, tipo=?, concepto=?, categoria=?, metodo_pago=?, monto=?, descripcion=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(movimiento.fecha, movimiento.tipo, movimiento.concepto.trim(), movimiento.categoria || '', movimiento.metodo_pago || '', amount, movimiento.descripcion || '', movimiento.id)
  if (!result.changes) throw new Error('El movimiento ya no existe. Volvé a cargar la lista.')
  return { success: true, id: Number(movimiento.id) }
})

'''+s[pos:];p.write_text(s,encoding='utf-8')
