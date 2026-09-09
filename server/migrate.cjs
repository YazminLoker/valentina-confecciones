const fs=require('node:fs'),path=require('node:path'),{createDatabase}=require('./database.cjs'),{hashPassword}=require('./security.cjs')
async function migrate(db,{seed=false,admin=null}={}){
 await db.query(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'))
 await db.transaction(async tx=>{
  await tx.query('SELECT revision FROM api_clock WHERE id=1 FOR UPDATE')
  if(seed){
   const present=(await tx.query("SELECT id FROM app_migrations WHERE id='cloud-seed-v1'")).rows[0]
   if(!present){
    const tables=require('./seed.json')
    for(const [table,rows] of Object.entries(tables))for(const row of rows){const keys=Object.keys(row);await tx.query(`INSERT INTO ${table} (${keys.map(k=>'"'+k+'"').join(',')}) VALUES (${keys.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT DO NOTHING`,keys.map(k=>row[k]))}
    await tx.query("INSERT INTO app_migrations(id) VALUES('cloud-seed-v1')")
   }
  }
  if(admin){
   if((await tx.query("SELECT id FROM usuarios WHERE activo=1 AND rol='administrador' AND password_hash IS NOT NULL")).rows.length)throw new Error('Ya existe un administrador. No se reemplazó su acceso.')
   if(!admin.nombre||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email||''))throw new Error('Revisá ADMIN_NAME y ADMIN_EMAIL.')
   const hash=await hashPassword(admin.password)
   await tx.query("INSERT INTO usuarios(nombre,email,cargo,activo,rol,password_hash) VALUES($1,$2,'Administrador',1,'administrador',$3)",[admin.nombre,admin.email.toLowerCase(),hash])
  }
  for(const [table,info] of Object.entries(require('./schema-source.json')))if(info.columns.some(c=>c.name==='id'&&c.pk&&c.type.toUpperCase().includes('INT')))await tx.query(`SELECT setval(pg_get_serial_sequence('valentina.${table}','id'),COALESCE((SELECT MAX(id) FROM ${table}),1),(SELECT COUNT(*)>0 FROM ${table}))`)
 })
}
if(require.main===module){const db=createDatabase();migrate(db,{seed:process.argv.includes('--seed-empty'),admin:process.argv.includes('--create-admin')?{nombre:process.env.ADMIN_NAME,email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}:null}).then(()=>console.log('Esquema preparado.')).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.close())}
module.exports={migrate}
