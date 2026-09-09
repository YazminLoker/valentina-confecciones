const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./fixture.cjs'),{createService}=require('../service.cjs'),{restoreBackup}=require('../restore-backup.cjs'),{randomUUID}=require('node:crypto')
test('Opciones compartidas, precios, datos extra y respaldo central restituible',async()=>{
 const db=await fixture();let dest
 try{
 const api=createService(db),token=(await api.invoke('auth:ingresar',{email:'admin@example.test',password:'solo-para-pruebas-123'})).token
 const call=(ch,d)=>api.invoke(ch,d,token,randomUUID())
 const client=await call('clientes:crear',{nombre:'Cliente',empresa:'Taller',direccion:'Dirección preservada',provincia:'Santa Fe'})
 const row=(await call('clientes:obtener'))[0];await call('clientes:actualizar',{id:client.id,_version:row._version,nombre:'Cliente editado',empresa:'Taller',provincia:'Santa Fe'})
 assert.equal((await call('clientes:obtener'))[0].direccion,'Dirección preservada')
 const cats=await call('configuracion:listar','categoriasMovimientos'),cat=cats.find(c=>c.nombre==='Pago cliente')
 const move=await call('movimientos:crear',{fecha:'2026-09-08',tipo:'Ingreso',concepto:'Otro ingreso',categoria:cat.nombre,metodo_pago:'Efectivo',monto:20})
 await call('configuracion:actualizar',{group:'categoriasMovimientos',id:cat.id,_version:cat._version,nombre:'Cobros',activo:1})
 assert.equal((await call('movimientos:obtener'))[0].categoria,'Cobros')
 const prices=await call('lista-precios:obtener'),changed={...prices,precios:{...prices.precios,'Personalizado|Modelo|DTF|MINORISTA':'123'}}
 await call('lista-precios:guardar',changed);await assert.rejects(call('lista-precios:guardar',prices),/Otra computadora/)
 const backup=await call('backup:crear');dest=await fixture({seed:false})
 await restoreBackup(dest,backup)
 assert.equal((await dest.query('SELECT direccion FROM clientes')).rows[0].direccion,'Dirección preservada')
 assert.equal(Number((await dest.query('SELECT monto FROM movimientos')).rows[0].monto),20)
 assert.equal(JSON.parse((await dest.query('SELECT precios_json FROM lista_precios_config')).rows[0].precios_json)['Personalizado|Modelo|DTF|MINORISTA'],'123')
 }finally{if(dest)await dest.close();await db.close()}
})
