const {createDatabase}=require('./database.cjs'),{hashPassword}=require('./security.cjs')
async function bootstrap(db,{nombre,email,password}){
 if(!nombre||nombre.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email||''))throw new Error('Completá ADMIN_NAME y ADMIN_EMAIL con datos válidos.')
 const hash=await hashPassword(password)
 return db.transaction(async tx=>{
  await tx.query('SELECT revision FROM api_clock WHERE id=1 FOR UPDATE')
  if((await tx.query("SELECT id FROM usuarios WHERE activo=1 AND rol='administrador' AND password_hash IS NOT NULL")).rows.length)throw new Error('Ya existe un administrador. No se reemplazó su contraseña.')
  const previous=(await tx.query('SELECT id FROM usuarios WHERE lower(email)=$1',[email.toLowerCase()])).rows[0]
  if(previous)await tx.query("UPDATE usuarios SET nombre=$1,rol='administrador',activo=1,password_hash=$2,_version=_version+1 WHERE id=$3",[nombre,hash,previous.id])
  else await tx.query("INSERT INTO usuarios(nombre,email,cargo,rol,activo,password_hash) VALUES($1,$2,'Administrador','administrador',1,$3)",[nombre,email.toLowerCase(),hash])
  await tx.query('UPDATE api_clock SET revision=revision+1 WHERE id=1')
 })
}
if(require.main===module){const db=createDatabase();bootstrap(db,{nombre:process.env.ADMIN_NAME,email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}).then(()=>console.log('Administrador configurado. Retirá ADMIN_PASSWORD del entorno.')).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.close())}
module.exports={bootstrap}
