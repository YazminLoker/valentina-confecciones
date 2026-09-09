const fs=require('fs'),path=require('path'),vm=require('vm'),rr=require('module').createRequire(path.resolve('database.cjs'))
const dir=path.resolve('backups/cloud-schema-source');fs.mkdirSync(dir,{recursive:true});const m={exports:{}}
vm.runInNewContext(fs.readFileSync('database.cjs','utf8'),{module:m,console:{log(){}},require:n=>n==='electron'?{app:{getPath:()=>dir}}:rr(n)})
const db=m.exports.initDatabase(),tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name)
const meta={};for(const t of tables)meta[t]={columns:db.prepare(`PRAGMA table_info(${t})`).all(),foreignKeys:db.prepare(`PRAGMA foreign_key_list(${t})`).all()}
fs.writeFileSync('server/schema-source.json',JSON.stringify(meta,null,2))
const skip=['usuarios','clientes','ventas','venta_items','movimientos','historial_precios','price_import_backup','sales_link_backup','app_migrations']
const seed={};for(const t of tables.filter(t=>!skip.includes(t)))seed[t]=db.prepare(`SELECT * FROM ${t}`).all()
fs.writeFileSync('server/seed.json',JSON.stringify(seed,null,2));m.exports.closeDatabase()
console.log('Schema audited:',tables.join(', '))
