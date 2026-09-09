const seed = require('./data/precios-iniciales.json')

// Run once per database. Subsequent customer edits, including cleared prices, remain intact.
function importPrices(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS app_migrations (id TEXT PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS price_import_backup (migration TEXT PRIMARY KEY, previous_json TEXT NOT NULL);`)
  db.transaction(() => {
    const migration = 'costos-act-2026-09-07'
    if (db.prepare('SELECT id FROM app_migrations WHERE id = ?').get(migration)) return
    const previous = db.prepare('SELECT * FROM lista_precios_config WHERE id = 1').get()
    db.prepare('INSERT INTO price_import_backup VALUES (?, ?)').run(migration, JSON.stringify(previous || null))
    const categories = previous ? JSON.parse(previous.categorias_json) : []
    const products = previous ? JSON.parse(previous.productos_json) : {}
    const prices = previous ? JSON.parse(previous.precios_json) : {}
    for (const category of seed.categorias) {
      if (!categories.includes(category)) categories.push(category)
      products[category] = [...new Set([...(products[category] || []), ...seed.productos[category]])]
    }
    Object.assign(prices, seed.precios)
    db.prepare(`INSERT INTO lista_precios_config (id, categorias_json, productos_json, precios_json)
      VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET categorias_json=excluded.categorias_json,
      productos_json=excluded.productos_json, precios_json=excluded.precios_json, updated_at=CURRENT_TIMESTAMP`)
      .run(JSON.stringify(categories), JSON.stringify(products), JSON.stringify(prices))
    db.prepare('INSERT INTO app_migrations (id) VALUES (?)').run(migration)
  })()
}

// Only normalize spelling differences seen between the original catalogue and Excel.
// Keep sizes, materials, placements and finishes distinct.
function normalizedName(name) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/^GORRAS\b/, 'GORRA').replace(/^CHALECOS\b/, 'CHALECO')
    .replace(/^CAMPERAS\b/, 'CAMPERA').replace(/\bINFLABLES\b/g, 'INFLABLE')
    .replace(/\s+/g, ' ').trim()
}

function deduplicatePrices(db) {
  db.transaction(() => {
    const migration = 'costos-act-nombres-unicos-v1'
    if (db.prepare('SELECT id FROM app_migrations WHERE id=?').get(migration)) return
    const row = db.prepare('SELECT * FROM lista_precios_config WHERE id=1').get()
    if (!row) return
    const products = JSON.parse(row.productos_json)
    const prices = JSON.parse(row.precios_json)
    db.prepare('INSERT INTO price_import_backup VALUES (?, ?)').run(migration, JSON.stringify(row))
    for (const [category, names] of Object.entries(products)) {
      const groups = new Map()
      for (const name of names) {
        const normalized = normalizedName(name)
        if (!groups.has(normalized)) groups.set(normalized, [])
        if (!groups.get(normalized).includes(name)) groups.get(normalized).push(name)
      }
      products[category] = []
      for (const aliases of groups.values()) {
        const canonical = aliases.find(name => seed.productos[category]?.includes(name)) || aliases[0]
        products[category].push(canonical)
        for (const alias of aliases) {
          if (alias === canonical) continue
          const prefix = `${category}|${alias}|`
          const entries = Object.entries(prices).filter(([key]) => key.startsWith(prefix))
          // Never discard a distinct manually entered price: retain that row for review.
          const conflict = entries.some(([key, value]) => {
            const target = prices[`${category}|${canonical}|${key.slice(prefix.length)}`]
            return String(value).trim() !== '' && target !== undefined && String(target).trim() !== '' && Number(value) !== Number(target)
          })
          if (conflict) { products[category].push(alias); continue }
          for (const [key, value] of entries) {
            const target = `${category}|${canonical}|${key.slice(prefix.length)}`
            if (prices[target] === undefined || String(prices[target]).trim() === '') prices[target] = value
            delete prices[key]
          }
        }
      }
    }
    db.prepare('UPDATE lista_precios_config SET productos_json=?, precios_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=1')
      .run(JSON.stringify(products), JSON.stringify(prices))
    db.prepare('INSERT INTO app_migrations (id) VALUES (?)').run(migration)
  })()
}

function seedPrices(db) {
  importPrices(db)
  deduplicatePrices(db)
}

module.exports = { seedPrices, deduplicatePrices }
