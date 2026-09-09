const http=require('node:http'),{createService}=require('./service.cjs')
function createServer(database,{production=false}={}){
 const service=createService(database),limits=new Map()
 const server=http.createServer(async(req,res)=>{
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
  if(req.url==='/health'&&req.method==='GET'){try{await database.query('SELECT 1');return send(200,{ok:true})}catch{return send(503,{ok:false})}}
  if(req.url!=='/v1/invoke'||req.method!=='POST')return send(404,{error:'Recurso inexistente.'})
  const ip=req.socket.remoteAddress,now=Date.now(),rate=limits.get(ip)
  if(rate&&rate.until>now&&rate.count>=300)return send(429,{error:'Demasiadas solicitudes. Esperá un momento.'})
  limits.set(ip,{until:rate&&rate.until>now?rate.until:now+60000,count:rate&&rate.until>now?rate.count+1:1})
  if(limits.size>10000)for(const [key,value] of limits)if(value.until<now)limits.delete(key)
  try{
   let content='',size=0
   for await(const chunk of req){size+=chunk.length;if(size>10*1024*1024){send(413,{error:'El contenido supera el límite permitido.'});req.destroy();return}content+=chunk}
   const body=JSON.parse(content),token=(req.headers.authorization||'').replace(/^Bearer /,'')
   if(typeof body.channel!=='string'||body.channel.length>100)throw Object.assign(new Error('Operación inválida.'),{status:400})
   const result=await service.invoke(body.channel,body.data,token,body.requestId)
   if(result?.loginError)return send(401,{error:result.loginError})
   send(200,{result})
  }catch(e){const status=e.status||(e.code==='23505'?409:e.code==='23503'?409:500);if(status>=500)console.error('Fallo API',e.code||e.name);send(status,{error:status===500?'No se pudo completar la operación en el servidor. Reintentá; el sistema evita duplicarla.':e.code==='23505'?'Ya existe un registro con esos datos.':e.code==='23503'?'El registro tiene datos relacionados.':e.message})}
 })
 server.requestTimeout=35000;server.headersTimeout=10000
 return server
}
if(require.main===module){const {createDatabase}=require('./database.cjs'),database=createDatabase();const server=createServer(database,{production:process.env.NODE_ENV==='production'});server.listen(Number(process.env.PORT||3001),'0.0.0.0',()=>console.log('API de Valentina iniciada.'));process.on('SIGTERM',()=>server.close(()=>database.close()))}
module.exports={createServer}
