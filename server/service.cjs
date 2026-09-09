const {randomBytes}=require('node:crypto')
const {digest,hashPassword,verifyPassword,publicUser,error}=require('./security.cjs')
const schema=require('./schema-source.json')
const groups={categoriasMovimientos:'categorias_movimientos',metodosPago:'metodos_pago',metodosDespacho:'metodos_despacho',tiposVenta:'tipos_venta',iva:'porcentajes_iva',estadosVenta:'estados_venta'}
const simple={productos:'productos',clientes:'clientes',movimientos:'movimientos',categorias:'categorias',materiales:'materiales','metodos-pago':'metodos_pago','metodos-despacho':'metodos_despacho','tipos-venta':'tipos_venta','historial-precios':'historial_precios'}
const reads=new Set(['auth:estado','sync:estado','backup:crear','usuarios:obtener','empresa:obtener','ventas:obtener','personalizaciones:obtener','lista-precios:obtener','configuracion:listar',...Object.keys(simple).map(k=>k+':obtener')])
const normalized=s=>String(s||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es')
const money=n=>Math.round((Number(n)+Number.EPSILON)*100)/100
const rows=async(db,sql,params=[]) => (await db.query(sql,params)).rows
const one=async(db,sql,params=[]) => (await rows(db,sql,params))[0]
async function insert(db,table,data){
 const allowed=schema[table].columns.map(c=>c.name).filter(c=>!['id','created_at','updated_at'].includes(c))
 const keys=Object.keys(data).filter(k=>allowed.includes(k)),values=keys.map(k=>data[k])
 return one(db,`INSERT INTO ${table} (${keys.map(k=>'"'+k+'"').join(',')}) VALUES (${keys.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`,values)
}
async function update(db,table,id,data,expected){
 if(!Number.isInteger(Number(expected))||Number(expected)<1)throw error('Falta la versión del registro. Volvé a abrirlo antes de editar.',409)
 const allowed=schema[table].columns.map(c=>c.name).filter(c=>!['id','created_at','updated_at'].includes(c))
 const keys=Object.keys(data).filter(k=>allowed.includes(k)),values=keys.map(k=>data[k]);values.push(id,expected)
 const changed=await one(db,`UPDATE ${table} SET ${keys.map((k,i)=>'"'+k+'"=$'+(i+1)).concat(['_version=_version+1',...(allowed.length&&schema[table].columns.some(c=>c.name==='updated_at')?["updated_at=CURRENT_TIMESTAMP::text"]:[])]).join(',')} WHERE id=$${keys.length+1} AND _version=$${keys.length+2} RETURNING *`,values)
 if(!changed)throw error('Otra computadora modificó o eliminó este registro. Tus cambios no se guardaron. Cerrá el formulario y abrilo de nuevo.',409)
 return changed
}
async function remove(db,table,id,expected){
 if(!Number.isInteger(Number(expected)))throw error('Volvé a cargar el registro antes de eliminarlo.',409)
 const row=await one(db,`DELETE FROM ${table} WHERE id=$1 AND _version=$2 RETURNING id`,[id,expected])
 if(!row)throw error('El registro cambió en otra computadora. Actualizá la lista.',409)
 return {success:true,id:row.id}
}
function validate(table,data){
 if(['productos','clientes','usuarios','categorias','materiales'].includes(table)&&(!String(data.nombre||'').trim()||String(data.nombre).length>254))throw error('Ingresá un nombre válido.')
 if(table==='movimientos'&&(!data.fecha||!String(data.concepto||'').trim()||!['Ingreso','Egreso'].includes(data.tipo)||!Number.isFinite(Number(data.monto))||Number(data.monto)<=0))throw error('Revisá fecha, concepto e importe.')
 if(table==='productos'&&(!Number.isInteger(Number(data.stock))||Number(data.stock)<0))throw error('El stock debe ser un entero mayor o igual a cero.')
 for(const [key,value] of Object.entries(data))if((key.startsWith('precio')&&!key.endsWith('_json')||['total','subtotal','anticipo','deuda','monto','valor'].includes(key))&&value!=null&&(!Number.isFinite(Number(value))||Number(value)<0))throw error('Hay un importe inválido.')
}
async function resolveClient(db,sale){
 const name=String(sale.cliente_nombre||'').trim(),company=String(sale.nombre_empresa||'').trim()
 if((!name||normalized(name)==='consumidor final')&&!company)return null
 const found=(await rows(db,'SELECT id,nombre,empresa FROM clientes ORDER BY id')).find(c=>normalized(c.nombre)===normalized(name||company)&&normalized(c.empresa)===normalized(company))
 return found?.id||(await insert(db,'clientes',{nombre:name||company,empresa:company,activo:1})).id
}
async function syncStock(db,saleId,items,active){
 const previous=await rows(db,'SELECT producto_id,cantidad FROM stock_ledger WHERE venta_id=$1',[saleId]),desired=new Map()
 if(active)for(const item of items){const id=String(item.producto_id||'');if(/^\d+$/.test(id))desired.set(Number(id),(desired.get(Number(id))||0)+Number(item.cantidad))}
 const old=new Map(previous.map(r=>[Number(r.producto_id),Number(r.cantidad)]))
 for(const id of [...new Set([...old.keys(),...desired.keys()])].sort((a,b)=>a-b)){
 const delta=(desired.get(id)||0)-(old.get(id)||0),p=await one(db,'SELECT * FROM productos WHERE id=$1 FOR UPDATE',[id])
 if(!p || delta>0&&!p.activo)throw error('Uno de los productos ya no está disponible.')
 if(Number(p.stock)-delta<0)throw error(`Stock insuficiente para ${p.nombre}. Disponible: ${p.stock}.`,409)
 if(delta)await update(db,'productos',id,{stock:Number(p.stock)-delta},p._version)
 }
 await db.query('DELETE FROM stock_ledger WHERE venta_id=$1',[saleId])
 for(const [id,qty] of desired)await db.query('INSERT INTO stock_ledger(venta_id,producto_id,cantidad) VALUES ($1,$2,$3)',[saleId,id,qty])
}
async function saveSale(db,data,user){
 const items=data.items
 if(!data.fecha||!Array.isArray(items)||!items.length||items.length>1000)throw error('La venta necesita fecha y productos.')
 let base=0,total=0
 for(const item of items){
  if(!Number.isInteger(Number(item.cantidad))||Number(item.cantidad)<=0)throw error('Revisá la cantidad de los productos.')
  for(const key of ['precio_unitario_sin_iva','precio_unitario_final','iva_porcentaje'])if(!Number.isFinite(Number(item[key]))||Number(item[key])<0)throw error('Revisá los precios de la venta.')
  const expected=money(Number(item.precio_unitario_sin_iva)*(1+Number(item.iva_porcentaje)/100))
  if(Math.abs(expected-Number(item.precio_unitario_final))>0.011)throw error('El precio final no coincide con su IVA.')
  item.subtotal=money(Number(item.precio_unitario_final)*Number(item.cantidad));base+=Number(item.precio_unitario_sin_iva)*Number(item.cantidad);total+=item.subtotal
 }
 total=money(total);base=money(base)
 const advance=money(data.anticipo||0)
 if(!Number.isFinite(advance)||advance<0||advance>total)throw error('El anticipo debe estar entre cero y el total de la venta.')
 if(!['Pendiente','Parcial','Pagada','Cancelada'].includes(data.estado))throw error('Estado de venta inválido.')
 const clientId=await resolveClient(db,data)
 const values={...data,cliente_id:clientId==null?null:String(clientId),subtotal:base,iva:money(total-base),total,anticipo:advance,deuda:money(total-advance),vendedor:data.vendedor||user.nombre,estado:data.estado}
 const sale=data.id?await update(db,'ventas',data.id,values,data._version):await insert(db,'ventas',values)
 await syncStock(db,sale.id,items,sale.estado!=='Cancelada')
 await db.query('DELETE FROM venta_items WHERE venta_id=$1',[sale.id])
 for(const item of items){const id=String(item.producto_id||'');await insert(db,'venta_items',{...item,venta_id:sale.id,producto_id:id.startsWith('lista:')?null:(id||null),catalogo_ref:id.startsWith('lista:')?id:null})}
 return {success:true,id:sale.id,cliente_id:clientId,_version:sale._version}
}
async function read(db,channel,data,user){
 if(channel==='backup:crear'){
 if(user.rol!=='administrador')throw error('El respaldo completo requiere administrador.',403)
 const tables={};for(const table of [...Object.keys(schema),'migration_runs','migration_source_rows'])tables[table]=await rows(db,`SELECT * FROM ${table}`)
 return {format:'valentina-central-v1',createdAt:new Date().toISOString(),tables}
 }
 if(channel==='sync:estado')return one(db,'SELECT revision::text,database_id FROM api_clock WHERE id=1')
 if(channel==='usuarios:obtener'){if(user.rol!=='administrador')throw error('Solo un administrador puede gestionar usuarios.',403);return (await rows(db,'SELECT * FROM usuarios ORDER BY nombre')).map(publicUser)}
 if(channel==='ventas:obtener'){const sales=await rows(db,'SELECT * FROM ventas ORDER BY fecha DESC,id DESC'),items=await rows(db,'SELECT * FROM venta_items ORDER BY id');return sales.map(s=>({...s,cliente_id:s.cliente_id==null?null:Number(s.cliente_id),items:items.filter(i=>i.venta_id===s.id).map(i=>({...i,producto_id:i.catalogo_ref||i.producto_id}))}))}
 if(channel==='clientes:obtener')return rows(db,"SELECT c.*,COUNT(v.id)::integer ventas_count,COALESCE(SUM(v.total),0) total_comprado,COALESCE(SUM(v.deuda),0) deuda_total FROM clientes c LEFT JOIN ventas v ON v.cliente_id=c.id::text AND v.estado<>'Cancelada' GROUP BY c.id ORDER BY c.nombre")
 if(channel==='movimientos:obtener'){
 const manual=await rows(db,'SELECT * FROM movimientos'),sales=await rows(db,"SELECT * FROM ventas WHERE estado<>'Cancelada'"),cat=await one(db,"SELECT nombre FROM categorias_movimientos WHERE origen='ventas'")
 return [...manual,...sales.map(s=>({id:'venta:'+s.id,venta_id:s.id,fecha:s.fecha,tipo:'Ingreso',concepto:`Venta #${s.id} · ${s.cliente_nombre||'Consumidor final'}${s.nombre_empresa?' · '+s.nombre_empresa:''}`,categoria:cat?.nombre||'Ventas',metodo_pago:s.metodo_pago,monto:s.total,descripcion:`Importe total de venta. Anticipo: ${s.anticipo}. Saldo pendiente: ${s.deuda}`,_version:s._version}))].sort((a,b)=>b.fecha.localeCompare(a.fecha))
 }
 if(channel==='empresa:obtener')return one(db,'SELECT * FROM empresa_config WHERE id=1')
 if(channel==='lista-precios:obtener'){const r=await one(db,'SELECT * FROM lista_precios_config WHERE id=1');return r?{categorias:JSON.parse(r.categorias_json),productos:JSON.parse(r.productos_json),precios:JSON.parse(r.precios_json),_version:r._version}:null}
 if(channel==='configuracion:listar'){const table=groups[data];if(!table)throw error('Lista inválida.');return rows(db,`SELECT * FROM ${table} ORDER BY nombre`)}
 if(channel==='personalizaciones:obtener'){const types=await rows(db,'SELECT * FROM tipos_personalizacion WHERE activo=1 ORDER BY id'),options=await rows(db,'SELECT * FROM opciones_personalizacion WHERE activo=1'),logos=await rows(db,'SELECT * FROM precios_logo_extra WHERE activo=1');return types.map(t=>({...t,opciones:options.filter(o=>o.tipo_id===t.id),logoExtra:logos.find(o=>o.tipo_id===t.id)||{precio_minorista:0,precio_mayorista:0}}))}
 const table=simple[channel.split(':')[0]]
 if(table)return rows(db,`SELECT * FROM ${table}${['productos','categorias','materiales','metodos_pago','metodos_despacho','tipos_venta'].includes(table)?' WHERE activo=1':''} ORDER BY id DESC`)
 throw error('Operación desconocida.',404)
}
async function write(db,channel,data,user){
 const [area,action]=channel.split(':')
 if(area==='ventas'){
 if(action==='crear'||action==='actualizar')return saveSale(db,data,user)
 if(action==='eliminar'){const sale=await one(db,'SELECT * FROM ventas WHERE id=$1',[data.id]);if(!sale||sale._version!==Number(data._version))throw error('La venta cambió. Actualizá la lista.',409);await syncStock(db,sale.id,[],false);return remove(db,'ventas',sale.id,data._version)}
 }
 if(channel==='usuarios:guardar'){
 if(user.rol!=='administrador')throw error('Solo un administrador puede gestionar usuarios.',403)
 const old=data.id?await one(db,'SELECT * FROM usuarios WHERE id=$1',[data.id]):null
 const values={nombre:String(data.nombre||'').trim(),email:String(data.email||'').trim().toLowerCase(),cargo:String(data.cargo||''),activo:Number(data.activo),rol:data.rol,password_hash:old?.password_hash||null}
 validate('usuarios',values)
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)||!['administrador','operador'].includes(values.rol)||![0,1].includes(values.activo))throw error('Revisá correo, permisos y estado.')
 if(Number(data.id)===user.id&&(!values.activo||values.rol!=='administrador'))throw error('No podés desactivar ni quitar permisos a tu propia cuenta.')
 if(old?.rol==='administrador'&&old.activo&&(!values.activo||values.rol!=='administrador')&&Number((await one(db,"SELECT COUNT(*) n FROM usuarios WHERE activo=1 AND rol='administrador' AND password_hash IS NOT NULL")).n)<=1)throw error('Debe quedar un administrador activo.')
 if(data.password)values.password_hash=await hashPassword(data.password)
 if(!values.password_hash&&values.activo)throw error('Asigná una contraseña para activar el usuario.')
 const saved=old?await update(db,'usuarios',old.id,values,data._version):await insert(db,'usuarios',values)
 if(old&&(old.password_hash!==saved.password_hash||!saved.activo))await db.query('DELETE FROM api_sessions WHERE usuario_id=$1',[saved.id])
 return {success:true,usuario:publicUser(saved),id:saved.id,_version:saved._version}
 }
 if(channel==='empresa:guardar'){const r=await update(db,'empresa_config',1,data,data._version);return {success:true,_version:r._version}}
 if(channel==='lista-precios:guardar'){
 if(!Array.isArray(data.categorias)||!data.productos||!data.precios)throw error('Lista de precios inválida.')
 for(const v of Object.values(data.precios))if(v!==''&&v!=null&&(!Number.isFinite(Number(v))||Number(v)<0))throw error('Hay precios inválidos.')
 const r=await update(db,'lista_precios_config',1,{categorias_json:JSON.stringify(data.categorias),productos_json:JSON.stringify(data.productos),precios_json:JSON.stringify(data.precios)},data._version);return {success:true,_version:r._version}
 }
 if(area==='personalizaciones'){
 const table=action==='actualizar-precio'?'opciones_personalizacion':action==='actualizar-logo-extra'?'precios_logo_extra':null;if(!table)throw error('Operación inválida.')
 const old=await one(db,`SELECT * FROM ${table} WHERE ${table==='precios_logo_extra'?'tipo_id':'id'}=$1`,[table==='precios_logo_extra'?data.tipo_id:data.id]);if(!old)throw error('Opción inexistente.')
 validate(table,data);const r=await update(db,table,old.id,{precio_minorista:data.precio_minorista,precio_mayorista:data.precio_mayorista},data._version);return {success:true,_version:r._version}
 }
 const table=area==='configuracion'?groups[data.group]:simple[area]
 if(!table||['historial_precios','metodos_pago','metodos_despacho','tipos_venta'].includes(table)&&area!=='configuracion')throw error('Operación inválida.',404)
 if(!['crear','actualizar','eliminar'].includes(action))throw error('Operación inválida.',404)
 if(typeof data==='string')data={nombre:data}
 const old=data.id?await one(db,`SELECT * FROM ${table} WHERE id=$1`,[data.id]):null
 if(action==='eliminar'){
 if(table==='clientes'&&await one(db,'SELECT id FROM ventas WHERE cliente_id=$1 LIMIT 1',[String(data.id)]))throw error('El cliente tiene ventas asociadas.')
 if(['productos','categorias','materiales','categorias_movimientos','metodos_pago','metodos_despacho','tipos_venta','porcentajes_iva','estados_venta'].includes(table)){const r=await update(db,table,data.id,{activo:0},data._version);return {success:true,_version:r._version}}
 return remove(db,table,data.id,data._version)
 }
 validate(table,data)
 if(table==='clientes'){
 const duplicate=(await rows(db,'SELECT id,nombre,empresa FROM clientes')).find(c=>String(c.id)!==String(data.id)&&normalized(c.nombre)===normalized(data.nombre)&&normalized(c.empresa)===normalized(data.empresa))
 if(duplicate)throw error('Ya existe ese cliente con esa empresa.')
 }
 if(area==='configuracion'||['categorias','materiales'].includes(table)){
 data={...data,nombre:String(data.nombre||'').trim().replace(/\s+/g,' ')}
 if(!data.nombre||data.nombre.length>100)throw error('Ingresá un nombre de hasta 100 caracteres.')
 const duplicate=(await rows(db,`SELECT * FROM ${table}`)).find(r=>normalized(r.nombre)===normalized(data.nombre)&&r.id!==Number(data.id))
 if(duplicate){if(action==='crear'&&!duplicate.activo){const r=await update(db,table,duplicate.id,{activo:1},duplicate._version);return {success:true,id:r.id,_version:r._version}}throw error('Ya existe una opción con ese nombre.')}
 }
 const values={...data};delete values.password_hash;delete values.origen
 const saved=action==='crear'?await insert(db,table,values):await update(db,table,data.id,values,data._version)
 if(table==='productos'&&old&&Number(old.precio_sin_iva)!==Number(saved.precio_sin_iva))await insert(db,'historial_precios',{producto_id:saved.id,producto_nombre:saved.nombre,precio_anterior:old.precio_sin_iva,precio_nuevo:saved.precio_sin_iva,porcentaje_cambio:Number(old.precio_sin_iva)?money((Number(saved.precio_sin_iva)-Number(old.precio_sin_iva))/Number(old.precio_sin_iva)*100):0,usuario:user.nombre})
 if(table==='clientes'&&old)await db.query('UPDATE ventas SET cliente_nombre=$1,nombre_empresa=$2,_version=_version+1 WHERE cliente_id=$3',[saved.nombre,saved.empresa||'',String(saved.id)])
 if(old&&old.nombre!==saved.nombre){
 if(table==='metodos_pago')for(const target of ['ventas','movimientos'])await db.query(`UPDATE ${target} SET metodo_pago=$1,_version=_version+1 WHERE metodo_pago=$2`,[saved.nombre,old.nombre])
 if(table==='categorias_movimientos')await db.query('UPDATE movimientos SET categoria=$1,_version=_version+1 WHERE categoria=$2',[saved.nombre,old.nombre])
 }
 return {success:true,id:saved.id,_version:saved._version}
}
function createService(database){
 async function authenticate(db,token){if(!token)throw error('Iniciá sesión para continuar.',401);const u=await one(db,'SELECT u.* FROM usuarios u JOIN api_sessions s ON s.usuario_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.activo=1 AND s.password_fingerprint=u.password_hash',[digest(token)]);if(!u)throw error('La sesión venció. Volvé a ingresar.',401);return u}
 return {async invoke(channel,data,token,requestId){
  data = data === undefined ? undefined : structuredClone(data)
  if(channel==='auth:configurar')throw error('El administrador inicial se configura desde el servidor. Consultá la guía de instalación.',403)
  if(channel==='auth:ingresar')return database.transaction(async db=>{
   const email=String(data?.email||'').trim().toLowerCase(),key=digest(email)
   await db.query('SELECT revision FROM api_clock WHERE id=1 FOR UPDATE')
   const limit=await one(db,'SELECT * FROM api_login_limits WHERE key=$1',[key]);if(limit&&Number(limit.attempts)>=5&&new Date(limit.retry_after)>new Date())return {loginError:'Esperá un minuto antes de volver a intentar.'}
   const u=await one(db,'SELECT * FROM usuarios WHERE lower(email)=$1 AND activo=1',[email])
   if(!u||!await verifyPassword(data?.password,u.password_hash)){await db.query("INSERT INTO api_login_limits(key,attempts,retry_after) VALUES($1,1,now()+interval '1 minute') ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN api_login_limits.retry_after<now() THEN 1 ELSE api_login_limits.attempts+1 END,retry_after=now()+interval '1 minute'",[key]);return {loginError:'Correo o contraseña incorrectos, o usuario inactivo.'}}
   await db.query('DELETE FROM api_login_limits WHERE key=$1',[key]);const session=randomBytes(32).toString('hex');await db.query("INSERT INTO api_sessions(token_hash,usuario_id,expires_at,password_fingerprint) VALUES($1,$2,now()+interval '12 hours',$3)",[digest(session),u.id,u.password_hash]);return {usuario:publicUser(u),token:session}
  })
  if(channel==='auth:estado'){try{return {usuario:publicUser(await authenticate(database,token)),configurar:false}}catch(e){if(e.status===401)return {usuario:null,configurar:false};throw e}}
  if(reads.has(channel))return database.transaction(async db=>{await db.query('SELECT revision FROM api_clock WHERE id=1 FOR SHARE');const u=await authenticate(db,token);return read(db,channel,data,u)})
  return database.transaction(async db=>{
   await db.query('SELECT revision FROM api_clock WHERE id=1 FOR UPDATE')
   const u=await authenticate(db,token)
   if(channel==='auth:salir'){await db.query('DELETE FROM api_sessions WHERE token_hash=$1',[digest(token)]);return {success:true}}
   if(channel==='auth:password'){if(!await verifyPassword(data.actual,u.password_hash))throw error('La contraseña actual es incorrecta.');await update(db,'usuarios',u.id,{password_hash:await hashPassword(data.password)},u._version);await db.query('DELETE FROM api_sessions WHERE usuario_id=$1',[u.id]);return {success:true,loginRequired:true}}
   if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(requestId||''))throw error('Falta el identificador de la operación.')
   const fingerprint=digest(JSON.stringify({channel,data})),prior=await one(db,'SELECT * FROM api_requests WHERE id=$1',[requestId])
   if(prior){if(prior.usuario_id!==u.id||prior.fingerprint!==fingerprint)throw error('El identificador ya corresponde a otra operación.',409);return prior.result}
   const result=await write(db,channel,data,u)
   if(!result.success)throw error('No se guardó la operación.')
   await db.query('INSERT INTO api_requests(id,usuario_id,fingerprint,result) VALUES($1,$2,$3,$4)',[requestId,u.id,fingerprint,JSON.stringify(result)])
   await db.query('UPDATE api_clock SET revision=revision+1 WHERE id=1')
   return result
  })
 },authenticate}
}
module.exports={createService,insert,update,reads}
