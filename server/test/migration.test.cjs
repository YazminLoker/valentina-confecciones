const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./fixture.cjs'),{importSnapshot}=require('../import-sqlite.cjs'),{digest}=require('../security.cjs')
test('Migración única conserva campos, provincia, valores y columnas heredadas',async()=>{
 const db=await fixture({seed:false});try{
 const payload={tables:{clientes:[{id:12,nombre:'Ana',empresa:'Taller',provincia:'Córdoba',direccion:'Calle 1',campo_antiguo:'Conservar'}],productos:[{id:20,nombre:'Prenda',stock:10,precio_sin_iva:42}],ventas:[{id:9,fecha:'2026-09-08',cliente_id:'12',cliente_nombre:'Ana',total:121,anticipo:20,deuda:101,estado:'Parcial'}],venta_items:[{id:30,venta_id:9,producto_id:'20',cantidad:2,subtotal:121}],tabla_antigua:[{id:7,dato:'No borrar'}]},schema:{original:'esquema íntegro original'}}
 const snapshot={format:'valentina-sqlite-v1',...payload,sourceHash:digest(JSON.stringify(payload))}
 const dry=await importSnapshot(db,snapshot,{dryRun:true});assert.equal(dry.dryRun,true);assert.equal(Number((await db.query('SELECT COUNT(*) n FROM clientes')).rows[0].n),0)
 await importSnapshot(db,snapshot)
 const c=(await db.query('SELECT * FROM clientes')).rows[0];assert.equal(c.provincia,'Córdoba');assert.equal(c.legacy_extra.campo_antiguo,'Conservar')
 assert.equal(Number((await db.query('SELECT stock FROM productos')).rows[0].stock),10)
 assert.equal((await db.query("SELECT row_data FROM migration_source_rows WHERE table_name='tabla_antigua'")).rows[0].row_data.dato,'No borrar')
 await assert.rejects(importSnapshot(db,snapshot),/ya fue importada/)
 assert.equal(Number((await db.query('SELECT COUNT(*) n FROM clientes')).rows[0].n),1)
 assert(Number((await db.query("INSERT INTO clientes(nombre) VALUES('Nuevo') RETURNING id")).rows[0].id)>12)
 }finally{await db.close()}
})
