const normalized = value => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')

function resolveSaleClient(db, sale) {
  const name = String(sale.cliente_nombre || '').trim()
  const company = String(sale.nombre_empresa || '').trim()
  if ((!name || normalized(name) === 'consumidor final') && !company) return null
  const clients = db.prepare('SELECT id, nombre, empresa FROM clientes ORDER BY id').all()
  const matches = client => normalized(client.nombre) === normalized(name || company) && normalized(client.empresa) === normalized(company)
  const selected = clients.find(client => String(client.id) === String(sale.cliente_id) && matches(client))
  const existing = selected || clients.find(matches)
  if (existing) return existing.id
  return Number(db.prepare('INSERT INTO clientes (nombre, empresa, activo) VALUES (?, ?, 1)').run(name || company, company).lastInsertRowid)
}

function linkExistingSales(db) {
  const migration = 'sales-client-links-v1'
  db.transaction(() => {
    if (db.prepare('SELECT id FROM app_migrations WHERE id=?').get(migration)) return
    const sales = db.prepare(`SELECT v.* FROM ventas v LEFT JOIN clientes c ON c.id=v.cliente_id WHERE c.id IS NULL`).all()
    db.exec('CREATE TABLE IF NOT EXISTS sales_link_backup (venta_id INTEGER PRIMARY KEY, previous_client_id TEXT)')
    for (const sale of sales) {
      const id = resolveSaleClient(db, sale)
      if (id === null) continue
      db.prepare('INSERT OR IGNORE INTO sales_link_backup VALUES (?, ?)').run(sale.id, sale.cliente_id)
      db.prepare('UPDATE ventas SET cliente_id=? WHERE id=?').run(id, sale.id)
    }
    db.prepare('INSERT INTO app_migrations (id) VALUES (?)').run(migration)
  })()
}

module.exports = { resolveSaleClient, linkExistingSales, normalized }
