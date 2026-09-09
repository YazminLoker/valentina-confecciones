const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{fixture}=require('./fixture.cjs'),{createService}=require('../service.cjs'),{randomUUID}=require('node:crypto')
test('Permisos API y RLS: sin acceso público ni administración por operador',async()=>{
 const db=await fixture();try{
 const api=createService(db),login=await api.invoke('auth:ingresar',{email:'admin@example.test',password:'solo-para-pruebas-123'}),token=login.token
 await assert.rejects(api.invoke('productos:obtener'),/Iniciá sesión/)
 const op=await api.invoke('usuarios:guardar',{nombre:'Operador',email:'op@example.test',cargo:'Ventas',rol:'operador',activo:1,password:'prueba-operador-123'},token,randomUUID())
 assert(!('password_hash' in op.usuario))
 const opLogin=await api.invoke('auth:ingresar',{email:'op@example.test',password:'prueba-operador-123'})
 await assert.rejects(api.invoke('usuarios:obtener',undefined,opLogin.token),/administrador/)
 await assert.rejects(api.invoke('backup:crear',undefined,opLogin.token),/administrador/)
 await api.invoke('usuarios:guardar',{...op.usuario,activo:0},token,randomUUID())
 await assert.rejects(api.invoke('productos:obtener',undefined,opLogin.token),/sesión venció/)
 await db.query(fs.readFileSync(path.join(__dirname,'../runtime-role.sql'),'utf8'))
 await db.query('CREATE ROLE visitante; SET ROLE visitante;')
 await assert.rejects(db.query('SELECT * FROM valentina.usuarios'),/permission denied/)
 await db.query('RESET ROLE; SET ROLE valentina_api;')
 assert((await db.query('SELECT id FROM valentina.usuarios')).rows.length>0)
 await db.query('RESET ROLE')
 }finally{await db.close()}
})
