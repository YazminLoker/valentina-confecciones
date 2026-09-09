const crypto = require('crypto')
const publicFields = 'id,nombre,email,cargo,activo,rol'
function initializeAuth(db) {
  const columns = db.prepare('PRAGMA table_info(usuarios)').all()
  if (!columns.some(c => c.name === 'password_hash')) db.exec('ALTER TABLE usuarios ADD COLUMN password_hash TEXT')
  if (!columns.some(c => c.name === 'rol')) db.exec("ALTER TABLE usuarios ADD COLUMN rol TEXT NOT NULL DEFAULT 'operador'")
}
function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new Error('La contraseña debe tener entre 8 y 128 caracteres.')
  const salt = crypto.randomBytes(16).toString('hex')
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex')
}
function verify(password, hash) {
  if (typeof password !== 'string' || password.length > 128 || !hash) return false
  const [salt, value] = hash.split(':')
  const actual = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(value, 'hex')
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}
function createAuth(getDatabase) {
  const sessions = new Map(), failures = new Map()
  const user = event => {
    const session = sessions.get(event.sender.id)
    if (!session) return null
    const row = getDatabase().prepare(`SELECT ${publicFields},password_hash FROM usuarios WHERE id=? AND activo=1`).get(session.id)
    if (!row || row.password_hash !== session.hash) { sessions.delete(event.sender.id); return null }
    delete row.password_hash
    return row
  }
  const enter = (event, id) => {
    const row = getDatabase().prepare('SELECT password_hash FROM usuarios WHERE id=?').get(id)
    sessions.set(event.sender.id, { id, hash: row.password_hash })
    event.sender.once('destroyed', () => { sessions.delete(event.sender.id); failures.delete(event.sender.id) })
    return user(event)
  }
  const requireUser = event => { const current = user(event); if (!current) throw new Error('Iniciá sesión para continuar.'); return current }
  return {
    requireUser,
    authorize(channel, event) {
      if (channel.startsWith('auth:')) return
      const current = requireUser(event)
      if ((channel.startsWith('usuarios:') || channel === 'backup:restaurar') && current.rol !== 'administrador') throw new Error('Esta acción requiere permisos de administrador.')
    },
    register(ipcMain) {
      ipcMain.handle('auth:estado', event => ({ usuario: user(event), configurar: !getDatabase().prepare('SELECT id FROM usuarios WHERE password_hash IS NOT NULL LIMIT 1').get() }))
      ipcMain.handle('auth:configurar', (event, data) => {
        const db = getDatabase()
        return db.transaction(() => {
          if (db.prepare('SELECT id FROM usuarios WHERE password_hash IS NOT NULL LIMIT 1').get()) throw new Error('El acceso ya está configurado.')
          const nombre = String(data.nombre || '').trim(), email = String(data.email || '').trim().toLowerCase()
          if (!nombre || nombre.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('Ingresá tu nombre y un correo válido.')
          const hash = hashPassword(data.password)
          const existing = db.prepare('SELECT id FROM usuarios WHERE email=?').get(email)
          let id = existing?.id
          if (!id) id = Number(db.prepare("INSERT INTO usuarios(nombre,email,cargo,activo,rol,password_hash) VALUES (?,?,'Administrador',1,'administrador',?)").run(nombre,email,hash).lastInsertRowid)
          else db.prepare("UPDATE usuarios SET nombre=?,activo=1,rol='administrador',password_hash=? WHERE id=?").run(nombre,hash,id)
          return enter(event,id)
        })()
      })
      ipcMain.handle('auth:ingresar', (event, data) => {
        const fail = failures.get(event.sender.id)
        if (fail && fail.count >= 5 && Date.now() - fail.time < 30000) throw new Error('Esperá 30 segundos antes de volver a intentar.')
        const row = getDatabase().prepare('SELECT * FROM usuarios WHERE email=? AND activo=1').get(String(data.email || '').trim().toLowerCase())
        if (!row || !verify(data.password,row.password_hash)) {
          failures.set(event.sender.id,{count: fail && Date.now()-fail.time<30000 ? fail.count+1:1,time:Date.now()})
          throw new Error('Correo o contraseña incorrectos, o usuario inactivo.')
        }
        failures.delete(event.sender.id)
        return enter(event,row.id)
      })
      ipcMain.handle('auth:salir', event => { sessions.delete(event.sender.id); return {success:true} })
      ipcMain.handle('auth:password', (event, data) => {
        const current=requireUser(event), db=getDatabase()
        if (!verify(data.actual,db.prepare('SELECT password_hash FROM usuarios WHERE id=?').get(current.id).password_hash)) throw new Error('La contraseña actual es incorrecta.')
        db.prepare('UPDATE usuarios SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(hashPassword(data.password),current.id)
        enter(event,current.id);return {success:true}
      })
    }
  }
}
module.exports = { initializeAuth, hashPassword, createAuth, publicFields }
