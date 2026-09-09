from pathlib import Path
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');needle="const auth = require('./auth.cjs').createAuth(getDatabase)";s=s.replace(needle,"""const dataConfig = require('./remote-client.cjs').loadConfig(app)
const remote = dataConfig.mode === 'cloud' ? require('./remote-client.cjs').createRemoteClient({
  apiUrl: dataConfig.apiUrl,
  journalPath: path.join(app.getPath('userData'), 'operaciones-pendientes.json'),
  notify: state => BrowserWindow.getAllWindows().forEach(w => w.webContents.send('cloud:status', state))
}) : null
"""+needle)
s=s.replace("  auth.authorize(channel, event)\n  return handler(event, ...args)","""  if (remote) {
    if (channel === 'lista-precios:exportar-pdf') return remote.invoke(event.sender.id, 'sync:estado').then(() => handler(event, ...args))
    if (channel === 'backup:restaurar') throw new Error('La restauración central se realiza desde el servidor para proteger a todas las computadoras. Consultá la guía de respaldo central.')
    if (channel === 'backup:crear') return (async () => {
      const backup = await remote.invoke(event.sender.id, channel)
      const target = await dialog.showSaveDialog({ title: 'Guardar copia central', defaultPath: 'valentina-central.json', filters: [{ name: 'Respaldo central', extensions: ['json'] }] })
      if (target.canceled || !target.filePath) return { success: false, canceled: true }
      await fs.promises.writeFile(target.filePath, JSON.stringify(backup))
      return { success: true, filePath: target.filePath }
    })()
    return remote.invoke(event.sender.id, channel, args[0])
  }
  auth.authorize(channel, event)
  return handler(event, ...args)""")
s=s.replace('auth.register(ipcMain)',"""auth.register(ipcMain)
registerHandler('sync:config', () => ({ mode: dataConfig.mode, apiUrl: dataConfig.apiUrl }))
registerHandler('sync:estado', event => remote ? remote.invoke(event.sender.id, 'sync:estado') : { revision: '0', database_id: 'local' })""")
# Only initialization at process startup; explicit local restore remains in its local handler.
pos=s.index('// INICIO DE ELECTRON');tail=s[pos:].replace('      initDatabase()','      if (!remote) initDatabase()',1);s=s[:pos]+tail;p.write_text(s,encoding='utf-8')
p=Path('preload.cjs');s=p.read_text(encoding='utf-8');pos=s.index('    auth:');s=s[:pos]+"""    sync: {
      config: () => ipcRenderer.invoke('sync:config'),
      estado: () => ipcRenderer.invoke('sync:estado'),
      onStatus: callback => {
        const listener = (event, state) => callback(state)
        ipcRenderer.on('cloud:status', listener)
        return () => ipcRenderer.removeListener('cloud:status', listener)
      }
    },
"""+s[pos:];p.write_text(s,encoding='utf-8')
p=Path('server/service.cjs');s=p.read_text(encoding='utf-8').replace("'auth:estado','sync:estado'","'auth:estado','sync:estado','backup:crear'",1);s=s.replace(" if(channel==='sync:estado')return", """ if(channel==='backup:crear'){
 if(user.rol!=='administrador')throw error('El respaldo completo requiere administrador.',403)
 const tables={};for(const table of Object.keys(schema))tables[table]=await rows(db,`SELECT * FROM ${table}`)
 return {format:'valentina-central-v1',createdAt:new Date().toISOString(),tables}
 }
 if(channel==='sync:estado')return""",1);p.write_text(s,encoding='utf-8')
