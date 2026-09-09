import { useEffect, useState } from 'react'
export function useCloudRevision(){const [revision,setRevision]=useState(0);useEffect(()=>{const changed=()=>setRevision(r=>r+1);window.addEventListener('cloud:changed',changed);return()=>window.removeEventListener('cloud:changed',changed)},[]);return revision}
export default function CloudStatus({onExpired}:{onExpired:()=>void}){
 const [mode,setMode]=useState('local'),[online,setOnline]=useState(true),[message,setMessage]=useState(''),[database,setDatabase]=useState('')
 useEffect(()=>{
  let alive=true,last='',busy=false,cloud=false
  const poll=async()=>{if(!cloud||busy)return;busy=true;try{const state=await window.electronAPI.sync.estado();if(!alive)return;setOnline(true);setDatabase(state.database_id);if(last&&last!==state.revision)window.dispatchEvent(new Event('cloud:changed'));last=state.revision}catch{if(alive)setOnline(false)}finally{busy=false}}
  window.electronAPI.sync.config().then(c=>{cloud=c.mode==='cloud';if(alive)setMode(c.mode);void poll()}).catch(()=>{})
  const unsubscribe=window.electronAPI.sync.onStatus(s=>{if(!alive)return;if(s.sessionExpired)onExpired();if(s.online!==undefined)setOnline(s.online);if(s.message)setMessage(s.message);if(s.changed){window.dispatchEvent(new Event('cloud:changed'));void poll()}})
  const timer=setInterval(poll,4000);window.addEventListener('focus',poll)
  return()=>{alive=false;unsubscribe();clearInterval(timer);window.removeEventListener('focus',poll)}
 },[])
 if(mode!=='cloud')return null
 return <div role="status" className="fixed bottom-3 right-3 z-50 max-w-lg rounded-lg border border-violet-200 bg-white p-3 text-xs shadow-lg"><div>{online?'Conectado a la base compartida':'Sin conexión: no se confirmarán guardados'}{database&&<span title={database}> · {database.slice(0,8)}</span>}</div>{message&&<div className="mt-2 text-red-700">{message}<button className="ml-3 underline" onClick={()=>setMessage('')}>Cerrar aviso</button></div>}</div>
}
