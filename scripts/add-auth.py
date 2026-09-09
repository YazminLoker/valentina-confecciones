from pathlib import Path
p=Path('database.cjs');s=p.read_text(encoding='utf-8');needle="  require('./shared-options.cjs').initializeOptions(db)";s=s.replace(needle,needle+"\n  require('./auth.cjs').initializeAuth(db)");p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');pos=s.index("const Database = require('better-sqlite3')");s=s[:pos]+'''const auth = require('./auth.cjs').createAuth(getDatabase)
const registerHandler = ipcMain.handle.bind(ipcMain)
ipcMain.handle = (channel, handler) => registerHandler(channel, (event, ...args) => {
  auth.authorize(channel, event)
  return handler(event, ...args)
})
auth.register(ipcMain)

'''+s[pos:];s=s.replace('// Usuarios: registro de personas, sin autenticación ni permisos de acceso.','// Usuarios y acceso: administración protegida por la sesión.').replace('SELECT id, nombre, email, cargo, activo FROM usuarios','SELECT id, nombre, email, cargo, activo, rol FROM usuarios')
needle='      let id = data.id';s=s.replace(needle,'''      const rol = data.rol
      if (!['administrador', 'operador'].includes(rol)) return fail('Seleccioná un permiso válido.')
      const old = data.id ? db.prepare('SELECT * FROM usuarios WHERE id=?').get(data.id) : null
      if (data.id === auth.requireUser(event).id && (!data.activo || rol !== 'administrador')) return fail('No podés desactivar ni quitar permisos a tu propia cuenta.')
      if (old?.rol === 'administrador' && old.activo && (!data.activo || rol !== 'administrador') && db.prepare("SELECT COUNT(*) n FROM usuarios WHERE rol='administrador' AND activo=1 AND password_hash IS NOT NULL").get().n <= 1) return fail('Debe quedar un administrador activo.')
      let hash = old?.password_hash || null
      if (data.password) hash = require('./auth.cjs').hashPassword(data.password)
      if (!hash && data.activo) return fail('Asigná una contraseña para habilitar el acceso.')
      let id = data.id''',1)
needle="      return { success: true, usuario:";s=s.replace(needle,"      db.prepare('UPDATE usuarios SET rol=?,password_hash=? WHERE id=?').run(rol,hash,id)\n"+needle,1)
s=s.replace("return fail('No se pudo guardar el usuario. Intentá nuevamente.')", "return fail(error.message || 'No se pudo guardar el usuario. Intentá nuevamente.')")
p.write_text(s,encoding='utf-8')
p=Path('preload.cjs');s=p.read_text(encoding='utf-8');pos=s.index('    usuarios:');s=s[:pos]+'''    auth: {
      estado: () => ipcRenderer.invoke('auth:estado'),
      configurar: data => ipcRenderer.invoke('auth:configurar', data),
      ingresar: data => ipcRenderer.invoke('auth:ingresar', data),
      salir: () => ipcRenderer.invoke('auth:salir'),
      password: data => ipcRenderer.invoke('auth:password', data)
    },
'''+s[pos:];p.write_text(s,encoding='utf-8')
p=Path('src/electron.d.ts');s=p.read_text(encoding='utf-8').replace('export interface UsuarioDB {',"export interface UsuarioDB {\n  rol: 'administrador' | 'operador'");s=s.replace("{ id?: number }) => Promise<", "{ id?: number; password?: string }) => Promise<",1);pos=s.index('      usuarios:');s=s[:pos]+'''      auth: {
        estado: () => Promise<{ usuario: UsuarioDB | null; configurar: boolean }>
        configurar: (data: {nombre: string; email: string; password: string}) => Promise<UsuarioDB>
        ingresar: (data: {email: string; password: string}) => Promise<UsuarioDB>
        salir: () => Promise<{success: boolean}>
        password: (data: {actual: string; password: string}) => Promise<{success: boolean}>
      }
'''+s[pos:];p.write_text(s,encoding='utf-8')
p=Path('package.json');import json;data=json.loads(p.read_text(encoding='utf-8'));data['build']['files'].append('auth.cjs');p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
