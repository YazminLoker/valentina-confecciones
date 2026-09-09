const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),rr=require('module').createRequire(path.resolve('database.cjs'))
const dir=path.resolve('backups/client-recovery-current'),m={exports:{}}
vm.runInNewContext(fs.readFileSync('database.cjs','utf8'),{module:m,console:{log(){}},require:n=>n==='electron'?{app:{getPath:()=>dir}}:rr(n)})
const db=m.exports.initDatabase()
const sales=db.prepare('SELECT id,cliente_id,cliente_nombre,nombre_empresa FROM ventas').all()
assert(sales.length>=3); assert(sales.every(s=>s.cliente_id))
console.log('PASS: recovered all '+sales.length+' existing sales on database copy; clients: '+db.prepare('SELECT COUNT(*) n FROM clientes').get().n)
m.exports.closeDatabase()
