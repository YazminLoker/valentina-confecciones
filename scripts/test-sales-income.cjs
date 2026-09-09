const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),rr=require('module').createRequire(path.resolve('database.cjs'))
const dir=path.resolve('backups/sales-income-test-'+Date.now());fs.mkdirSync(dir,{recursive:true});const m={exports:{}}
vm.runInNewContext(fs.readFileSync('database.cjs','utf8'),{module:m,console:{log(){}},require:n=>n==='electron'?{app:{getPath:()=>dir}}:rr(n)})
let db=m.exports.initDatabase();const handlers={},source=fs.readFileSync('electron-main.cjs','utf8')
for(const [first,last] of [['ventas:obtener','lista-precios:obtener'],['movimientos:obtener','clientes:obtener']]) {
const start=source.lastIndexOf('ipcMain.handle(',source.indexOf("'"+first+"'")),end=source.lastIndexOf('ipcMain.handle(',source.indexOf("'"+last+"'"))
vm.runInNewContext(source.slice(start,end),{ipcMain:{handle:(n,f)=>handlers[n]=f},getDatabase:()=>db,require:rr,console})
}
const sale={fecha:'2026-09-07',cliente_nombre:'Prueba',nombre_empresa:'Empresa',tipo_venta:'Venta minorista',subtotal:100,iva:21,total:121,anticipo:30,deuda:91,estado:'Parcial',estado_despacho:'Pendiente',metodo_pago:'Efectivo',items:[]}
const {id}=handlers['ventas:crear']({},{...sale})
const incomes=()=>handlers['movimientos:obtener']().filter(r=>r.venta_id!=null)
assert.equal(incomes().length,1);assert.equal(incomes()[0].monto,121);assert.equal(incomes()[0].venta_id,id)
handlers['movimientos:crear']({},{fecha:sale.fecha,tipo:'Egreso',concepto:'Manual',monto:10})
handlers['ventas:actualizar']({},{...sale,id,total:242,metodo_pago:'Mercado Pago'})
assert.equal(incomes().length,1);assert.equal(incomes()[0].monto,242);assert.equal(incomes()[0].metodo_pago,'Mercado Pago')
const category=db.prepare("SELECT id FROM categorias_movimientos WHERE origen='ventas'").get()
rr('./shared-options.cjs').changeOption(db,'actualizar',{group:'categoriasMovimientos',id:category.id,nombre:'Ventas realizadas'})
assert.equal(incomes()[0].categoria,'Ventas realizadas')
handlers['ventas:actualizar']({},{...sale,id,estado:'Cancelada'});assert.equal(incomes().length,0)
handlers['ventas:actualizar']({},{...sale,id,estado:'Pagada',anticipo:121,deuda:0});assert.equal(incomes()[0].monto,121)
m.exports.closeDatabase();db=m.exports.initDatabase();assert.equal(incomes().length,1)
assert.throws(()=>handlers['movimientos:actualizar']({},{id:'venta:'+id,fecha:sale.fecha,tipo:'Ingreso',concepto:'No desacoplar',monto:5}))
handlers['ventas:eliminar']({},id);assert.equal(incomes().length,0);assert.equal(handlers['movimientos:obtener']().length,1)
m.exports.closeDatabase();console.log('PASS: sales automatically appear once, full total without adding advance twice, edits/payment/category names stay linked, cancellation/reopening/deletion, manual entries preserved and restart persistence.')
