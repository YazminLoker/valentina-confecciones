import CloudStatus from './CloudStatus'
import { createContext, useContext, useEffect, useState } from 'react'
import type { UsuarioDB } from '../electron'
const SessionContext = createContext<{user: UsuarioDB; logout: () => void; account: () => void} | null>(null)
export const useSession = () => useContext(SessionContext)!
const input = 'w-full border border-violet-200 rounded-lg p-3 mt-1'
export default function AuthGate({children}: {children: React.ReactNode}) {
  const [user,setUser]=useState<UsuarioDB|null>(null),[setup,setSetup]=useState(false),[loading,setLoading]=useState(true)
  const [email,setEmail]=useState(''),[nombre,setNombre]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[account,setAccount]=useState(false),[actual,setActual]=useState('')
  useEffect(()=>{
    let alive=true
    const load=()=>window.electronAPI.auth.estado().then(s=>{if(alive){setUser(s.usuario);setSetup(s.configurar);setLoading(false)}}).catch(()=>{if(alive){setError('No se pudo conectar. Verificá Internet y la configuración del servidor.');setLoading(false)}})
    load();const timer=setInterval(load,15000)
    window.addEventListener('users-changed',load)
    return()=>{alive=false;clearInterval(timer);window.removeEventListener('users-changed',load)}
  },[])
  async function logout(){try{await window.electronAPI.auth.salir();setUser(null);setPassword('');setConfirm('');setActual('');setAccount(false);setError('')}catch{setError('No se pudo cerrar la sesión.')}}
  async function submit(e:React.FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError('')
    try{
      if((setup||account)&&password!==confirm)throw new Error('Las contraseñas no coinciden.')
      if(account){await window.electronAPI.auth.password({actual,password});setAccount(false);setActual('')}
      else {const current=setup?await window.electronAPI.auth.configurar({nombre,email,password}):await window.electronAPI.auth.ingresar({email,password});setUser(current);setSetup(false)}
      setPassword('');setConfirm('')
    }catch(e){setError(e instanceof Error?e.message:'No se pudo iniciar sesión.')}finally{setBusy(false)}
  }
  if(loading)return <div className="p-10">Cargando…</div>
  const form=<form onSubmit={submit} className="bg-white rounded-2xl border border-violet-200 p-8 w-full max-w-md text-[#1E1535]">
    <h1 className="text-xl font-bold mb-3">{account?'Cambiar contraseña':setup?'Configurar acceso':'Iniciar sesión'}</h1>
    {setup&&<p className="text-sm mb-4">Creá tu cuenta administradora. Se conservarán las ventas, clientes y precios existentes.</p>}
    <fieldset disabled={busy} className="space-y-4">
      {setup&&<label className="block">Nombre completo<input required maxLength={120} value={nombre} onChange={e=>setNombre(e.target.value)} className={input}/></label>}
      {!account&&<label className="block">Correo electrónico<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} className={input}/></label>}
      {account&&<label className="block">Contraseña actual<input required type="password" autoComplete="current-password" value={actual} onChange={e=>setActual(e.target.value)} className={input}/></label>}
      <label className="block">{account?'Nueva contraseña':'Contraseña'}<input required type="password" minLength={setup||account?8:undefined} maxLength={128} autoComplete={setup||account?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className={input}/></label>
      {(setup||account)&&<label className="block">Repetir contraseña<input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className={input}/></label>}
      {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
      <button className="bg-violet-600 text-white rounded-lg p-3 w-full" type="submit">{busy?'Guardando…':account?'Guardar contraseña':setup?'Crear acceso':'Ingresar'}</button>
      {account?<button type="button" onClick={()=>{setAccount(false);setPassword('');setConfirm('');setActual('');setError('')}}>Cancelar</button>:!setup&&<p className="text-xs text-gray-500">Si olvidaste tu contraseña, pedile a un administrador que la restablezca en Usuarios.</p>}
    </fieldset>
  </form>
  if(!user)return <div className="h-screen flex items-center justify-center bg-violet-50 p-6">{form}</div>
  return <SessionContext.Provider value={{user,logout,account:()=>{setAccount(true);setError('')}}}>{children}<CloudStatus onExpired={()=>setUser(null)}/>{account&&<div className="fixed inset-0 z-[100] bg-black/30 flex items-center justify-center p-6">{form}</div>}</SessionContext.Provider>
}
