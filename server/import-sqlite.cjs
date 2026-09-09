const fs=require('node:fs'),{digest}=require('./security.cjs'),schema=require('./schema-source.json'),{createDatabase}=require('./database.cjs')
const aliases={ventas:{cliente_nombre:'contacto',nombre_empresa:'cliente_empresa',subtotal:'monto',total:'monto',metodo_despacho:'despacho',observaciones:'detalle'},venta_items:{ubicacion_personalizacion:'aplicacion',precio_logos_extra:'precio_logos_extra_total',precio_unitario_final:'precio_unitario_con_iva'}}
async function importSnapshot(db,snapshot,{dryRun=false}={}){
 if(snapshot.format!=='valentina-sqlite-v1'||digest(JSON.stringify({tables:snapshot.tables,schema:snapshot.schema}))!==snapshot.sourceHash)throw new Error('La exportación no coincide con su huella de integridad.')
 try { return await db.transaction(async tx=>{
  await tx.query('SELECT revision FROM api_clock WHERE id=1 FOR UPDATE')
  if((await tx.query('SELECT source_hash FROM migration_runs WHERE source_hash=$1',[snapshot.sourceHash])).rows.length)throw new Error('Esta base ya fue importada. No se duplicaron registros.')
  for(const table of Object.keys(schema))if((await tx.query(`SELECT 1 FROM ${table} LIMIT 1`)).rows.length)throw new Error(`El destino no está vacío (${table}). No se reemplazó información. Importá en un proyecto nuevo sin ejecutar --seed-empty.`)
  const counts={}
  for(const [table,records] of Object.entries(snapshot.tables)){
   counts[table]=records.length
   for(let i=0;i<records.length;i++)await tx.query('INSERT INTO migration_source_rows(source_hash,table_name,row_number,row_data) VALUES($1,$2,$3,$4)',[snapshot.sourceHash,table,i,JSON.stringify(records[i])])
  }
  for(const [table,definition] of Object.entries(schema)){
   for(const original of snapshot.tables[table]||[]){
    const known=new Set(definition.columns.map(c=>c.name)),record={...original}
    for(const [column,legacy] of Object.entries(aliases[table]||{}))if(record[column]==null&&record[legacy]!=null)record[column]=record[legacy]
    if(table==='venta_items'&&String(record.producto_id||'').startsWith('lista:')){record.catalogo_ref=record.producto_id;record.producto_id=null}
    for (const field of table==='ventas'?['cliente_id']:table==='venta_items'?['producto_id']:[]) if(record[field]!=null && record[field]!=='' && Number.isInteger(Number(record[field]))) record[field]=String(Number(record[field]))
    const keys=Object.keys(record).filter(k=>known.has(k)),extra={...(original.legacy_extra||{}),...Object.fromEntries(Object.entries(original).filter(([k])=>!known.has(k)&&!['legacy_extra','_version','id_ref'].includes(k)))}
    const values=keys.map(k=>record[k]);keys.push('legacy_extra');values.push(JSON.stringify(extra))
    await tx.query(`INSERT INTO ${table} (${keys.map(k=>'"'+k+'"').join(',')}) VALUES (${keys.map((_,i)=>'$'+(i+1)).join(',')})`,values)
   }
   const count=Number((await tx.query(`SELECT COUNT(*) n FROM ${table}`)).rows[0].n)
   if(count!==(snapshot.tables[table]||[]).length)throw new Error('No coincide el conteo importado de '+table)
   if(definition.columns.some(c=>c.name==='id'&&c.pk&&c.type.toUpperCase().includes('INT')))await tx.query(`SELECT setval(pg_get_serial_sequence('valentina.${table}','id'),COALESCE((SELECT MAX(id) FROM ${table}),1),(SELECT COUNT(*)>0 FROM ${table}))`)
  }
  // Preserve the current inventory exactly; future edits apply the difference from this baseline.
  await tx.query("INSERT INTO stock_ledger(venta_id,producto_id,cantidad) SELECT i.venta_id,p.id,SUM(i.cantidad)::integer FROM venta_items i JOIN ventas v ON v.id=i.venta_id JOIN productos p ON p.id::text=i.producto_id WHERE v.estado<>'Cancelada' GROUP BY i.venta_id,p.id HAVING SUM(i.cantidad)>0")
  await tx.query('INSERT INTO migration_runs(source_hash,manifest) VALUES($1,$2)',[snapshot.sourceHash,JSON.stringify({counts,sourceSchema:snapshot.schema})])
  await tx.query('UPDATE api_clock SET revision=revision+1 WHERE id=1')
  const result={success:true,counts,sourceHash:snapshot.sourceHash,dryRun}
  if(dryRun)throw Object.assign(new Error('Validación sin importar'),{dryRunResult:result})
  return result
 }) } catch(e) {if(e.dryRunResult)return e.dryRunResult;throw e}
}
if(require.main===module){const file=process.argv[2];if(!file)throw new Error('Indicá el archivo .migration.json');const db=createDatabase();importSnapshot(db,JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')),{dryRun:process.argv.includes('--dry-run')}).then(result=>console.log(JSON.stringify(result))).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.close())}
module.exports={importSnapshot}
