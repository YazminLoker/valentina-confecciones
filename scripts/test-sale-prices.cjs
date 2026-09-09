const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const ts = require('typescript')
const catalog = require('../data/precios-iniciales.json')
const exportsObject = {}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/priceCatalog.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText, { exports: exportsObject })
const { catalogId, catalogPrice, priceCatalogItem } = exportsObject
const item = { productId: catalogId('CHOMBAS', 'CHOMBA ALGODÓN ADULTO AL CORAZÓN', 'BORDADO'), qty: 2 }
assert.equal(priceCatalogItem(item, catalog, 'Venta minorista').subtotal, 70180)
assert.equal(priceCatalogItem(item, catalog, 'Venta mayorista').subtotal, 52635)
assert.equal(priceCatalogItem(item, catalog, 'Venta mayorista').personalizationPrice, 0)
const plain = { productId: catalogId('PRODUCTOS LISOS', 'REMERA ADULTO', 'LISO'), qty: 3 }
assert.equal(priceCatalogItem(plain, catalog, 'Venta mayorista').subtotal, 23232)
assert.equal(priceCatalogItem(plain, catalog, 'Venta minorista').subtotal, 23232)
assert.equal(catalogPrice(catalog, 'PRODUCTOS LISOS', 'CHOMBA ALGODÓN NIÑO', 'LISO', 'Venta minorista'), null)
assert.equal(catalogPrice(catalog, 'CHOMBAS', 'CHOMBA PIQUÉ CORAZÓN, ESPALDA Y MANGA', 'BORDADO', 'Venta mayorista'), 0)
const dtf = { productId: catalogId('REMERAS', 'REMERA ALGODÓN ADULTO CORAZÓN + ESPALDA + MANGA', 'DTF'), qty: 2 }
assert.equal(priceCatalogItem(dtf, catalog, 'Venta mayorista').subtotal, 33033)
console.log('Verified retail, wholesale, plain, missing/zero prices, VAT cents and no double customization charge.')
