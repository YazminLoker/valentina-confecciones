const fs=require('node:fs'),path=require('node:path'),{randomUUID,createHash}=require('node:crypto')
function loadConfig(app){
 let config={}
 const file=path.join(process.resourcesPath,'client-config.json')
 if(app.isPackaged&&fs.existsSync(file))config=JSON.parse(fs.readFileSync(file,'utf8'))
 const mode=process.env.VALENTINA_DATA_MODE||config.mode||'local',apiUrl=process.env.VALENTINA_API_URL||config.apiUrl||''
 if(!['cloud','local'].includes(mode))throw new Error('Modo de datos inválido.')
 if(mode==='cloud'){const u=new URL(apiUrl);if(u.username||u.password||u.search||u.hash||u.protocol!=='https:'&&!(u.protocol==='http:'&&!app.isPackaged&&['localhost','127.0.0.1'].includes(u.hostname)))throw new Error('La API debe tener una dirección HTTPS pública sin credenciales.');}
 return {mode,apiUrl:apiUrl.replace(/\/$/,'')}
}
function createRemoteClient({apiUrl,journalPath,fetchImpl=fetch,notify=()=>{}}){
 const sessions=new Map();let pending={}
 if(journalPath&&fs.existsSync(journalPath))pending=JSON.parse(fs.readFileSync(journalPath,'utf8'))
 const persist=()=>{if(!journalPath)return;fs.mkdirSync(path.dirname(journalPath),{recursive:true});const temp=journalPath+'.tmp';fs.writeFileSync(temp,JSON.stringify(pending));fs.renameSync(temp,journalPath)}
 async function invoke(sender,channel,data){
  const session=sessions.get(sender)||{}
  if(channel==='auth:salir'){sessions.delete(sender);try{await send(channel,data,session.token)}catch{}return {success:true}}
  if(channel==='auth:estado'&&!session.token)return {usuario:null,configurar:false}
  const mutating=!['auth:ingresar','auth:estado','sync:estado'].includes(channel)&&!channel.endsWith(':obtener')&&channel!=='configuracion:listar'&&channel!=='backup:crear'
  const fingerprint=createHash('sha256').update(JSON.stringify([session.userId,channel,data])).digest('hex')
  let requestId
  if(mutating){requestId=data?._requestId||pending[fingerprint]||randomUUID();pending[fingerprint]=requestId;persist()}
  try{
   const result=await send(channel,data,session.token,requestId)
   if(channel==='auth:ingresar'){sessions.set(sender,{token:result.token,userId:result.usuario.id});return result.usuario}
   if(result?.loginRequired){sessions.delete(sender);notify({sessionExpired:true})}
   if(channel==='auth:estado'&&!result.usuario&&session.token){sessions.delete(sender);notify({sessionExpired:true})}
   if(mutating){delete pending[fingerprint];persist();notify({changed:true})}
   return result
  }catch(e){if(e.status&&e.status<500){delete pending[fingerprint];persist()}if(e.status===401&&channel!=='auth:ingresar'){sessions.delete(sender);notify({sessionExpired:true})}throw e}
 }
 async function send(channel,data,token,requestId){
  let response
  try{response=await fetchImpl(apiUrl+'/v1/invoke',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({channel,data,requestId}),signal:AbortSignal.timeout(30000),redirect:'error'})}catch{notify({online:false,message:'No se pudo conectar al servidor. Los cambios no están confirmados; reintentá al recuperar Internet.'});throw new Error('No se pudo conectar al servidor. No se confirmó el guardado. Reintentá la misma operación cuando vuelva Internet.')}
  let body;try{body=await response.json()}catch{throw new Error('El servidor devolvió una respuesta inválida. No se confirmó el guardado.')}
  if(!response.ok){const e=Object.assign(new Error(body.error||'No se pudo guardar en el servidor.'),{status:response.status});if(response.status===409)notify({message:e.message,conflict:true});throw e}
  notify({online:true});return body.result
 }
 return {invoke,forget:sender=>sessions.delete(sender)}
}
module.exports={loadConfig,createRemoteClient}
