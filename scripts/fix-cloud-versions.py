from pathlib import Path
import re
p=Path('src/electron.d.ts');s=p.read_text(encoding='utf-8');s=re.sub(r'_version\?: number(?=[A-Za-z])','_version?: number; ',s);s=re.sub(r'_version\?: number (?=[A-Za-z])','_version?: number; ',s);p.write_text(s,encoding='utf-8')
p=Path('src/components/PriceList.tsx');s=p.read_text(encoding='utf-8');s=s.replace(" onInputCapture={() => setDirty(true)} onClickCapture={e => { if ((e.target as HTMLElement).closest('button')) setDirty(true) }}",'')
for name in ['startEditCell','commitCell','clearPrice','startEditCat','commitEditCat','addCategory','deleteCategory','startEditProduct','commitEditProduct','addProduct','deleteProduct']:
 s=re.sub(r'(  function '+name+r'\([^\n]+\{)',r'\1\n    setDirty(true)',s)
p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8').replace('  async function cargarEmpresa() {','  async function cargarEmpresa() {\n    if (section === \'config\') return',1);pos=s.index('  cargarEmpresa()');end=s.index('}, [cloudRevision])',pos);s=s[:end]+s[end:].replace('}, [cloudRevision])','}, [cloudRevision, section])',1);p.write_text(s,encoding='utf-8')
for file,collection,var in [('Clients','clients','c'),('Finance','finance','f')]:
 p=Path('src/components/'+file+'.tsx');s=p.read_text(encoding='utf-8').replace('  const [confirmDelete,','  const [deleteVersion, setDeleteVersion] = useState<number | undefined>()\n  const [confirmDelete,',1)
 s=re.sub(r'_version: '+collection+r'\.find\([^\n]+\)\?\._version', '_version: deleteVersion',s)
 s=s.replace('onClick={() => setConfirmDelete('+var+'.id)}','onClick={() => { setDeleteVersion('+var+'._version); setConfirmDelete('+var+'.id) }}')
 p.write_text(s,encoding='utf-8')
p=Path('src/components/Products.tsx');s=p.read_text(encoding='utf-8').replace('  const [editVersion,','  const [deleteVersion, setDeleteVersion] = useState<number | undefined>()\n  const [editVersion,',1).replace('_version: products.find(p => p.id === id)?._version','_version: deleteVersion')
s=s.replace('onClick={() =>\n                            setConfirmDelete(\n                              product.id\n                            )\n                          }','onClick={() => { setDeleteVersion(product._version); setConfirmDelete(product.id) }}')
p.write_text(s,encoding='utf-8')
p=Path('server/service.cjs');s=p.read_text(encoding='utf-8').replace("if(reads.has(channel)){const u=await authenticate(database,token);return read(database,channel,data,u)}","if(reads.has(channel))return database.transaction(async db=>{await db.query('SELECT revision FROM api_clock WHERE id=1 FOR SHARE');const u=await authenticate(db,token);return read(db,channel,data,u)})")
p.write_text(s,encoding='utf-8')
