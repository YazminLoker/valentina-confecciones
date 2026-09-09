const groups = { categoriasMovimientos: 'categorias_movimientos', metodosPago: 'metodos_pago' }
function initializeOptions(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS categorias_movimientos (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL UNIQUE, activo INTEGER NOT NULL DEFAULT 1, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
  if (!db.prepare('PRAGMA table_info(categorias_movimientos)').all().some(c => c.name === 'origen')) db.exec('ALTER TABLE categorias_movimientos ADD COLUMN origen TEXT')
  db.transaction(() => {
    if (!db.prepare("SELECT id FROM categorias_movimientos WHERE origen='ventas'").get()) {
      db.prepare("INSERT OR IGNORE INTO categorias_movimientos(nombre) VALUES ('Ventas')").run()
      db.prepare("UPDATE categorias_movimientos SET origen='ventas' WHERE nombre='Ventas'").run()
    }
  })()
  db.transaction(() => {
    if (db.prepare('SELECT id FROM app_migrations WHERE id=?').get('shared-options-v1')) return
    const categories = ['Pago cliente', 'Gastos en servicios', 'Gastos de oficina/operativos', 'Campaña Meta', 'Gastos personales', 'Proveedor DTF', 'Proveedor matrices', 'Proveedor remeras y chombas', 'Proveedor gorras', 'Pago a proveedor', 'Honorarios personal', 'Tarjeta de crédito']
    for (const row of db.prepare('SELECT DISTINCT categoria AS nombre FROM movimientos').all()) if (row.nombre) categories.push(row.nombre)
    for (const name of categories) db.prepare('INSERT OR IGNORE INTO categorias_movimientos (nombre) VALUES (?)').run(name)
    const payments = ['Mercado Pago', 'Efectivo', 'Tarjeta de débito', 'Transferencia bancaria', 'Débito bancario']
    for (const table of ['ventas', 'movimientos']) for (const row of db.prepare(`SELECT DISTINCT metodo_pago AS nombre FROM ${table}`).all()) if (row.nombre) payments.push(row.nombre)
    for (const name of payments) db.prepare('INSERT OR IGNORE INTO metodos_pago (nombre, activo) VALUES (?, 1)').run(name)
    db.prepare('INSERT INTO app_migrations (id) VALUES (?)').run('shared-options-v1')
  })()
}
function changeOption(db, action, data) {
  const table = groups[data.group]
  if (!table) throw new Error('Lista inválida.')
  return db.transaction(() => {
    const old = data.id ? db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(data.id) : null
    if (action !== 'crear' && !old) throw new Error('La opción ya no existe.')
    if (action === 'eliminar') {
      db.prepare(`UPDATE ${table} SET activo=0 WHERE id=?`).run(data.id)
      return { success: true, anterior: old.nombre }
    }
    const name = String(data.nombre || '').trim().replace(/\s+/g, ' ')
    if (!name || name.length > 100) throw new Error('Ingresá un nombre de hasta 100 caracteres.')
    const duplicate = db.prepare(`SELECT * FROM ${table}`).all().find(r => r.nombre.toLocaleLowerCase('es') === name.toLocaleLowerCase('es') && String(r.id) !== String(data.id || ''))
    if (duplicate) {
      if (action === 'crear' && !duplicate.activo) { db.prepare(`UPDATE ${table} SET activo=1 WHERE id=?`).run(duplicate.id); return { success: true, id: duplicate.id } }
      throw new Error('Ya existe una opción con ese nombre.')
    }
    if (action === 'crear') return { success: true, id: Number(db.prepare(`INSERT INTO ${table} (nombre, activo) VALUES (?, 1)`).run(name).lastInsertRowid) }
    db.prepare(`UPDATE ${table} SET nombre=?, activo=1 WHERE id=?`).run(name, data.id)
    if (data.group === 'metodosPago') {
      for (const target of ['ventas', 'movimientos']) db.prepare(`UPDATE ${target} SET metodo_pago=? WHERE metodo_pago=?`).run(name, old.nombre)
    } else db.prepare('UPDATE movimientos SET categoria=? WHERE categoria=?').run(name, old.nombre)
    return { success: true, anterior: old.nombre, nombre: name }
  })()
}
module.exports = { initializeOptions, changeOption }
