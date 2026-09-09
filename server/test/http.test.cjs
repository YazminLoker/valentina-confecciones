const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./fixture.cjs'),{createServer}=require('../index.cjs'),{createRemoteClient}=require('../../remote-client.cjs')
test('Dos clientes HTTP, corte después de confirmar y reintento sin duplicado',async()=>{
 const db=await fixture(),server=createServer(db);await new Promise(r=>server.listen(0,'127.0.0.1',r));const apiUrl=`http://127.0.0.1:${server.address().port}`
 let drop=false
 const a=createRemoteClient({apiUrl,fetchImpl:async(...args)=>{const response=await fetch(...args);if(drop){drop=false;throw new Error('Simular respuesta perdida')}return response}}),b=createRemoteClient({apiUrl})
 const call=(c,ch,d)=>c.invoke(1,ch,d)
 try{
 await call(a,'auth:ingresar',{email:'admin@example.test',password:'solo-para-pruebas-123'});await call(b,'auth:ingresar',{email:'admin@example.test',password:'solo-para-pruebas-123'})
 assert.equal((await call(a,'sync:estado')).database_id,(await call(b,'sync:estado')).database_id)
 const data={nombre:'Desde A',empresa:'Empresa',provincia:'Mendoza'};drop=true
 await assert.rejects(call(a,'clientes:crear',data),/No se pudo conectar/)
 await call(a,'clientes:crear',data)
 assert.equal((await call(b,'clientes:obtener')).length,1)
 const old=(await call(a,'clientes:obtener'))[0];await call(b,'clientes:actualizar',{...old,nombre:'Desde B'})
 await assert.rejects(call(a,'clientes:actualizar',{...old,nombre:'No sobrescribir'}),/Otra computadora/)
 assert.equal((await call(a,'clientes:obtener'))[0].nombre,'Desde B')
 await call(a,'auth:salir');await assert.rejects(call(a,'clientes:obtener'),/Iniciá sesión/)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await db.close()}
})
