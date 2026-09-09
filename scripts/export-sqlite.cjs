// Ejecutar con Electron en modo Node para usar la misma versión nativa de SQLite.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),Database=require('better-sqlite3')
const source=process.argv[2],output=process.argv[3]
if(!source||!output)throw new Error('Uso: export-sqlite.cjs RUTA_BASE RUTA_SALIDA.migration.json')
if(fs.existsSync(output))throw new Error('El archivo de salida ya existe. Elegí otro nombre.')
const db=new Database(path.resolve(source),{readonly:true,fileMustExist:true})
try{
 if(db.pragma('integrity_check',{simple:true})!=='ok')throw new Error('La base no supera la verificación de integridad.')
 db.exec('BEGIN')
 const tables={},schema={}
 for(const {name,sql} of db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()){
  const q='"'+name.replace(/"/g,'""')+'"';tables[name]=db.prepare(`SELECT * FROM ${q}`).all();schema[name]={sql,columns:db.prepare(`PRAGMA table_info(${q})`).all()}
 }
 const payload={tables,schema},sourceHash=crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')
 fs.writeFileSync(output,JSON.stringify({format:'valentina-sqlite-v1',sourceHash,createdAt:new Date().toISOString(),...payload}),{flag:'wx'})
 db.exec('COMMIT');console.log('Exportación verificada. La base original no fue modificada. Tablas:',Object.keys(tables).length)
}finally{db.close()}
