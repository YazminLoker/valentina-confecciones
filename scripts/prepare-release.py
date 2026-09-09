from pathlib import Path
import json
p=Path('database.cjs');s=p.read_text(encoding='utf-8');s=s.replace("const path = require('path')","const path = require('path')\nconst fs = require('fs')")
s=s.replace("  db.pragma('foreign_keys = ON')",'''  db.pragma('foreign_keys = ON')
  // A consistent SQLite snapshot, including committed WAL data, before migrations.
  if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ventas'").get()) {
    const folder = path.join(path.dirname(dbPath), 'copias-automaticas')
    fs.mkdirSync(folder, { recursive: true })
    const version = require('./package.json').version
    const target = path.join(folder, `datos-${new Date().toISOString().slice(0, 10)}-v${version}.db`)
    if (!fs.existsSync(target)) db.prepare('VACUUM INTO ?').run(target)
  }
''',1)
s=s.replace('  insertInitialData()', '''  db.exec("CREATE TABLE IF NOT EXISTS app_migrations (id TEXT PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)")
  db.transaction(() => {
    if (!db.prepare("SELECT id FROM app_migrations WHERE id='initial-defaults-v1'").get()) {
      // Existing databases already received their defaults in earlier releases.
      if (!db.prepare("SELECT id FROM app_migrations WHERE id='shared-options-v1'").get()) insertInitialData()
      db.prepare("INSERT INTO app_migrations(id) VALUES ('initial-defaults-v1')").run()
    }
  })()''',1)
p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');needle="const fs = require('fs')";s=s.replace(needle,needle+"\n\n// Keep the same data folder across development, installers and future versions.\napp.setPath('userData', path.join(app.getPath('appData'), 'valentina-confecciones-desktop'))\nif (!app.requestSingleInstanceLock()) app.quit()\n",1);p.write_text(s,encoding='utf-8')
p=Path('auth.cjs');s=p.read_text(encoding='utf-8').replace("if (channel.startsWith('usuarios:') && current.rol !== 'administrador')", "if ((channel.startsWith('usuarios:') || channel === 'backup:restaurar') && current.rol !== 'administrador')").replace('Solo un administrador puede gestionar usuarios.','Esta acción requiere permisos de administrador.');p.write_text(s,encoding='utf-8')
p=Path('package.json');d=json.loads(p.read_text(encoding='utf-8'));d['version']='1.0.3';d['build']['nsis']['deleteAppDataOnUninstall']=False;d['build']['directories']['output']='release/entrega-1.0.3';p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=Path('package-lock.json')
if p.exists():
 d=json.loads(p.read_text(encoding='utf-8'));d['version']='1.0.3';d.get('packages',{}).get('',{})['version']='1.0.3';p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
