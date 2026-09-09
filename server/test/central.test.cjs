const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{fixture}=require('./fixture.cjs'),{createService}=require('../service.cjs')
test('Dos sesiones centrales: versión, idempotencia, stock y cancelación',async()=>{
 const db=await fixture();try{
 const api=createService(db),login=()=>api.invoke('auth:ingresar',{email:'admin@example.test',password:'solo-para-pruebas-123'})
 const a=(await login()).token,b=(await login()).token
 const invoke=(c,d,t=a,id=randomUUID())=>api.invoke(c,d,t,id)
 const p=await invoke('productos:crear',{nombre:'Remera',stock:5,precio_sin_iva:100,iva_porcentaje:21,precio_con_iva:121})
 const [first]=await invoke('productos:obtener'),[second]=await invoke('productos:obtener',undefined,b)
 await invoke('productos:actualizar',{...first,nombre:'Remera editada'})
 await assert.rejects(invoke('productos:actualizar',{...second,nombre:'No pisar'},b),/Otra computadora/)
 assert.equal((await invoke('productos:obtener',undefined,b))[0].nombre,'Remera editada')
 const sale={fecha:'2026-09-08',cliente_nombre:'Ana',nombre_empresa:'Taller',estado:'Parcial',anticipo:20,metodo_pago:'Efectivo',items:[{producto_id:String(p.id),producto_nombre:'Remera editada',cantidad:2,precio_unitario_sin_iva:100,precio_unitario_final:121,iva_porcentaje:21}]}
 const key=randomUUID(),created=await invoke('ventas:crear',sale,a,key),retry=await invoke('ventas:crear',sale,a,key)
 assert.equal(created.id,retry.id);assert.equal((await invoke('ventas:obtener',undefined,b)).length,1)
 assert.equal(Number((await invoke('productos:obtener'))[0].stock),3)
 assert.equal((await invoke('clientes:obtener'))[0].nombre,'Ana')
 assert.equal(Number((await invoke('movimientos:obtener'))[0].monto),242)
 await assert.rejects(invoke('ventas:crear',{...sale,items:[{...sale.items[0],cantidad:4}]},b),/Stock insuficiente/)
 const [saved]=await invoke('ventas:obtener');await invoke('ventas:actualizar',{...saved,estado:'Cancelada'})
 assert.equal(Number((await invoke('productos:obtener'))[0].stock),5);assert.equal((await invoke('movimientos:obtener')).length,0)
 await invoke('ventas:eliminar',{id:saved.id,_version:saved._version+1})
 assert.equal((await invoke('ventas:obtener')).length,0)
 }finally{await db.close()}
})
