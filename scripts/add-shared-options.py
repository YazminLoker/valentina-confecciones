from pathlib import Path
import json
p=Path('database.cjs');s=p.read_text(encoding='utf-8').replace("  require('./client-links.cjs').linkExistingSales(db)","  require('./client-links.cjs').linkExistingSales(db)\n  require('./shared-options.cjs').initializeOptions(db)");s=s.replace('  paymentMethods.forEach(',"  const optionsInitialized = db.prepare(\"SELECT name FROM sqlite_master WHERE type='table' AND name='app_migrations'\").get() && db.prepare(\"SELECT id FROM app_migrations WHERE id='shared-options-v1'\").get()\n  if (!optionsInitialized) paymentMethods.forEach(");p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8').replace("const CONFIG_TABLES = {", "const CONFIG_TABLES = {\n  categoriasMovimientos: 'categorias_movimientos',");
for action in ['crear','actualizar','eliminar']:
 a=s.index("  'configuracion:"+action+"'");b=s.index('    const table =',a);s=s[:b]+"    if (['metodosPago', 'categoriasMovimientos'].includes(data.group)) return require('./shared-options.cjs').changeOption(db, '"+action+"', data)\n\n"+s[b:]
p.write_text(s,encoding='utf-8')
p=Path('package.json');d=json.loads(p.read_text(encoding='utf-8'));d['build']['files'].append('shared-options.cjs');p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
