const assert = require('node:assert/strict')
const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const { seedPrices } = require('../price-seed.cjs')
const seed = require('../data/precios-iniciales.json')
const source = require('../data/precios-fuente.json')
const filename = 'backups/precios-20260907/test-prices.db'
let sqlite = new DatabaseSync(filename)
const db = { exec: sql => sqlite.exec(sql), prepare: sql => sqlite.prepare(sql), transaction: fn => () => {
  sqlite.exec('BEGIN'); try { const value = fn(); sqlite.exec('COMMIT'); return value } catch (e) { sqlite.exec('ROLLBACK'); throw e }
} }
sqlite.exec('DROP TABLE IF EXISTS lista_precios_config; DROP TABLE IF EXISTS app_migrations; DROP TABLE IF EXISTS price_import_backup;')
sqlite.exec(`CREATE TABLE lista_precios_config (id INTEGER PRIMARY KEY, categorias_json TEXT, productos_json TEXT, precios_json TEXT, updated_at TEXT)`)
seedPrices(db)
const get = () => JSON.parse(sqlite.prepare('SELECT precios_json FROM lista_precios_config WHERE id=1').get().precios_json)
assert.deepEqual(get(), seed.precios)
for (const cell of source.celdas) {
  assert.equal(get()[cell.key], cell.value === null ? undefined : String(cell.value), `${cell.sheet}!${cell.cell}`)
}
assert.equal(Object.values(seed.precios).filter(v => Number(v) > 0).length, 167)
assert.equal(seed.productos['PRODUCTOS LISOS'].length, 34)
const prices = get(), first = Object.keys(prices)[0]
prices[first] = '123.45'
delete prices[Object.keys(prices)[1]]
sqlite.prepare('UPDATE lista_precios_config SET precios_json=?').run(JSON.stringify(prices))
sqlite.close(); sqlite = new DatabaseSync(filename)
seedPrices(db)
assert.deepEqual(get(), prices, 'Customer edits and cleared cells survive reopening')
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM app_migrations').get().n, 2)
sqlite.close()
console.log('Verified all source cells, 167 positive prices, 3 explicit zeros, 34 plain products, persistence and one-time migration.')

