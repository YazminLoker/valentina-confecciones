const fs = require('fs')
const path = require('path')
const vm = require('vm')
const assert = require('assert/strict')
const dir = path.resolve(process.env.VALENTINA_TEST_DB_DIR || 'backups/precios-20260907/database-test')
fs.mkdirSync(dir, { recursive: true })
const databaseModule = { exports: {} }
vm.runInNewContext(fs.readFileSync('database.cjs', 'utf8'), {
  module: databaseModule, console: { log() {} },
  require: name => name === 'electron' ? { app: { getPath: () => dir } } : name === './price-seed.cjs' ? require('../price-seed.cjs') : name === './client-links.cjs' ? require('../client-links.cjs') : require(name)
})
const api = databaseModule.exports
let db = api.initDatabase()
assert.equal(JSON.parse(db.prepare('SELECT precios_json FROM lista_precios_config WHERE id=1').get().precios_json)['PRODUCTOS LISOS|REMERA ADULTO|LISO|UNITARIO'], '6400')
api.closeDatabase()
db = api.initDatabase()
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM app_migrations').get().n, 3)
const handlers = {}
const main = fs.readFileSync('electron-main.cjs', 'utf8')
const start = main.lastIndexOf('ipcMain.handle(', main.indexOf("'ventas:obtener'"))
const end = main.lastIndexOf('ipcMain.handle(', main.indexOf("'ventas:eliminar'"))
vm.runInNewContext(main.slice(start, end), { ipcMain: { handle: (name, handler) => { handlers[name] = handler } }, getDatabase: () => db, require: require('module').createRequire(path.resolve('electron-main.cjs')) })
const payload = {
  fecha: '2026-09-07', cliente_id: '', cliente_nombre: 'Consumidor final',
  nombre_empresa: '', vendedor: '', tipo_venta: 'Venta mayorista', numero_factura: '',
  subtotal: 21750, iva: 4567.5, total: 26317.5, anticipo: 25000, deuda: 1317.5,
  estado: 'Parcial', estado_despacho: 'Preparando', metodo_despacho: 'BusPack', metodo_pago: 'Efectivo', observaciones: '',
  items: [{ producto_id: 'lista:["CHOMBAS","CHOMBA ALGODÓN ADULTO AL CORAZÓN","BORDADO"]', producto_nombre: 'CHOMBA ALGODÓN ADULTO AL CORAZÓN', categoria: 'CHOMBAS', tipo_personalizacion: 'BORDADO', cantidad: 1, precio_prenda: 21750, precio_unitario_sin_iva: 21750, iva_porcentaje: 21, precio_unitario_final: 26317.5, subtotal: 26317.5 }]
}
const result = handlers['ventas:crear']({}, payload)
assert.equal(result.success, true)
api.closeDatabase()
db = api.initDatabase()
const sale = db.prepare('SELECT * FROM ventas WHERE id=?').get(result.id)
assert.equal(sale.cliente_nombre, 'Consumidor final')
assert.equal(sale.total, 26317.5)
assert.equal(sale.deuda, 1317.5)
assert.equal(handlers['ventas:obtener']().find(s => s.id === result.id).items[0].producto_id, payload.items[0].producto_id)
assert.equal(handlers['ventas:actualizar']({}, { ...payload, id: result.id, cliente_nombre: 'Cliente de prueba' }).success, true)
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM venta_items WHERE venta_id=?').get(result.id).n, 1)
api.closeDatabase()
console.log('Verified full Electron database initialization, sale creation for Consumidor final, advance payment, VAT cents, items and persistence after reopening.')



