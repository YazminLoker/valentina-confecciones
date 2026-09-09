from pathlib import Path
import re
p=Path('src/electron.d.ts');s=p.read_text(encoding='utf-8');s=s.replace('export interface UsuarioDB {','export interface UsuarioDB {\n  _version?: number')
pos=s.index('      auth:');s=s[:pos]+'''      sync: {
        config: () => Promise<{mode: string; apiUrl: string}>
        estado: () => Promise<{revision: string; database_id: string}>
        onStatus: (callback: (state: {online?: boolean; message?: string; changed?: boolean; sessionExpired?: boolean; conflict?: boolean}) => void) => () => void
      }
'''+s[pos:]
s=re.sub(r'((?:data|producto|cliente|movimiento|venta): \{)',r'\1\n          _version?: number',s)
s=s.replace('Promise<{','Promise<{\n          _version?: number')
s=re.sub(r'(eliminar:\s*\(\s*id:)\s*(?:number \| string|number|string)',r'\1 number | string | {id: number | string; _version?: number}',s)
p.write_text(s,encoding='utf-8')
p=Path('src/types.ts');s=p.read_text(encoding='utf-8');
for typ in ['Product','Client','Sale','FinanceEntry']:s=s.replace('export interface '+typ+' {','export interface '+typ+' {\n  _version?: number')
p.write_text(s,encoding='utf-8')
p=Path('src/priceCatalog.ts');s=p.read_text(encoding='utf-8').replace('export type PriceCatalog = {','export type PriceCatalog = {\n  _version?: number');p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8');s="import { useCloudRevision } from './components/CloudStatus'\n"+s;s=s.replace('  const session = useSession()','  const cloudRevision = useCloudRevision()\n  const session = useSession()',1)
s=s.replace("    nombre: 'Valentina Confecciones',", "    _version: undefined as number | undefined,\n    nombre: 'Valentina Confecciones',",1)
s=s.replace('      setCompany({','      setCompany({\n        _version: empresaDB._version,',1)
for name in ['producto','cliente','venta','movimiento']:s=s.replace(name+' => ({',name+' => ({\n              _version: '+name+'._version,',1)
# Refresh data only; individual forms retain their initial version.
for call in ['cargarEmpresa()','cargarProductos()']:
 pos=s.index('  '+call+'\n');end=s.index('}, [])',pos);s=s[:end]+s[end:].replace('}, [])','}, [cloudRevision])',1)
s=s.replace('[optionsRevision, sales]','[optionsRevision, sales, cloudRevision]').replace('}, [sales])','}, [sales, cloudRevision])').replace('}, [optionsRevision])','}, [optionsRevision, cloudRevision])')
# Company draft must not be overwritten by polling while editing settings.
s=s.replace('}, [cloudRevision])',"}, [cloudRevision])",1)
s=s.replace('      setCompany(data)','      setCompany({...data, _version: result._version})',1)
p.write_text(s,encoding='utf-8')
p=Path('src/components/AuthGate.tsx');s=p.read_text(encoding='utf-8');s="import CloudStatus from './CloudStatus'\n"+s;s=s.replace('>{children}{account&&','>{children}<CloudStatus onExpired={()=>setUser(null)}/>{account&&');s=s.replace('Cerrá y reiniciá la aplicación para activar el inicio de sesión.','No se pudo conectar. Verificá Internet y la configuración del servidor.');p.write_text(s,encoding='utf-8')
p=Path('src/components/Products.tsx');s=p.read_text(encoding='utf-8');s="import { useCloudRevision } from './CloudStatus'\n"+s;s=s.replace("}: Props) {","}: Props) {\n  const cloudRevision = useCloudRevision()\n  const [editVersion, setEditVersion] = useState<number | undefined>()",1)
s=s.replace('    product: Product\n  ) {\n    setForm({','    product: Product\n  ) {\n    setEditVersion(product._version)\n    setForm({',1)
s=s.replace('.actualizar({\n              id:', '.actualizar({\n              _version: editVersion,\n              id:',1)
# Bulk uses each row's captured version; the server rejects concurrent edits.
pos=s.index('const massPreview') if 'const massPreview' in s else s.index('const updatedProducts:')
a=s.index('.actualizar({',s.index('const updatedProducts:'));s=s[:a]+s[a:].replace('.actualizar({','.actualizar({\n              _version: product._version,',1)
s=s.replace('.eliminar(\n            id','.eliminar(\n            {id, _version: products.find(p => p.id === id)?._version}',1)
s=s.replace('  }, [])','  }, [cloudRevision])',2)
p.write_text(s,encoding='utf-8')
p=Path('src/components/Clients.tsx');s=p.read_text(encoding='utf-8');s=s.replace("  const [confirmDelete,", "  const [editVersion, setEditVersion] = useState<number | undefined>()\n  const [confirmDelete,",1).replace('  function openEdit(c: Client) {','  function openEdit(c: Client) {\n    setEditVersion(c._version)')
s=s.replace('.actualizar({','.actualizar({\n              _version: editVersion,',1).replace('.eliminar(\n            id','.eliminar(\n            {id, _version: clients.find(c => c.id === id)?._version}',1);p.write_text(s,encoding='utf-8')
p=Path('src/components/Sales.tsx');s=p.read_text(encoding='utf-8');s="import { useCloudRevision } from './CloudStatus'\n"+s;s=s.replace('  const { user: currentUser }','  const cloudRevision = useCloudRevision()\n  const [editVersion, setEditVersion] = useState<number | undefined>()\n  const { user: currentUser }',1).replace('  }, [view])','  }, [view, cloudRevision])',1).replace('    sale: Sale\n  ) {\n    setForm({','    sale: Sale\n  ) {\n    setEditVersion(sale._version)\n    setForm({',1).replace('.actualizar({','.actualizar({\n              _version: editVersion,',1);p.write_text(s,encoding='utf-8')
p=Path('src/components/Finance.tsx');s=p.read_text(encoding='utf-8').replace('const payload = { fecha:', 'const payload = { _version: form._version, fecha:').replace('const saved = { ...form,','const saved = { ...form, _version: result._version,').replace('.eliminar(\n            id','.eliminar(\n            {id, _version: finance.find(f => f.id === id)?._version}',1);p.write_text(s,encoding='utf-8')
p=Path('src/components/SharedOptions.tsx');s=p.read_text(encoding='utf-8');s="import { useCloudRevision } from './CloudStatus'\n"+s;s=s.replace('export function useSharedOptions(group: OptionGroup) {','export function useSharedOptions(group: OptionGroup) {\n  const cloudRevision = useCloudRevision()').replace('id: number; nombre: string; activo: number','id: number; nombre: string; activo: number; _version?: number').replace('}, [group])','}, [group, cloudRevision])');s=s.replace("  const [editing,", "  const [editVersion, setEditVersion] = useState<number | undefined>()\n  const [editing,",1).replace('api.eliminar({ group, id: removeId })','api.eliminar({ group, id: removeId, _version: rows.find(r => r.id === removeId)?._version })').replace('api.actualizar({ group, id: editing,','api.actualizar({ group, id: editing, _version: editVersion,').replace('setEditing(r.id); setName(r.nombre)','setEditVersion(r._version); setEditing(r.id); setName(r.nombre)');p.write_text(s,encoding='utf-8')
p=Path('src/components/UsersSettings.tsx');s=p.read_text(encoding='utf-8');s="import { useCloudRevision } from './CloudStatus'\n"+s;s=s.replace('  const { user: currentUser }','  const cloudRevision = useCloudRevision()\n  const { user: currentUser }',1).replace('[currentUser.rol])','[currentUser.rol, cloudRevision])');p.write_text(s,encoding='utf-8')
p=Path('src/components/PriceList.tsx');s=p.read_text(encoding='utf-8');s="import { useCloudRevision } from './CloudStatus'\n"+s;s=s.replace('export default function PriceList() {', "export default function PriceList() {\n  const cloudRevision = useCloudRevision()\n  const [version, setVersion] = useState<number | undefined>()\n  const [loaded, setLoaded] = useState(false)\n  const [loadError, setLoadError] = useState('')\n  const [dirty, setDirty] = useState(false)")
s=s.replace('    let mounted = true','    if (dirty) return\n    let mounted = true',1).replace('        setProductsByCat(','        setVersion(data._version)\n        setLoaded(true)\n        setLoadError(\'\')\n        setProductsByCat(',1).replace('      } catch (error) {','      } catch (error) {\n        setLoadError(\'No se pudo cargar la lista del servidor. Revisá la conexión.\')',1).replace('  }, [])','  }, [cloudRevision, dirty])',1)
s=s.replace('.guardar({','.guardar({\n            _version: version,',1).replace('      setSaved(true)','      setVersion(result._version)\n      setDirty(false)\n      setSaved(true)',1)
s=s.replace("        'No se pudo guardar la lista de precios.'\n      )", "        error instanceof Error ? error.message : 'No se pudo guardar la lista de precios.'\n      )",1)
pos=s.index('  return (',s.index('  async function exportPdf'))
s=s[:pos]+"  if (!loaded) return <div className=\"p-6\">{loadError || 'Cargando precios…'}</div>\n"+s[pos:]
# Capture any edit before the next refresh; changes in inputs and editing buttons preserve the draft.
pos=s.index('  return (',pos);end=s.index('<div',pos);s=s[:end]+s[end:].replace('<div','<div onInputCapture={() => setDirty(true)} onClickCapture={e => { if ((e.target as HTMLElement).closest(\'button\')) setDirty(true) }}',1)
p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8').replace('  auth.authorize(channel, event)\n  return handler',"  auth.authorize(channel, event)\n  if (channel.endsWith(':eliminar') && channel !== 'configuracion:eliminar' && args[0] && typeof args[0] === 'object') args[0] = args[0].id\n  return handler",1);p.write_text(s,encoding='utf-8')
p=Path('server/service.cjs');s=p.read_text(encoding='utf-8').replace('  if(channel===\'auth:configurar\')',"  data = data === undefined ? undefined : structuredClone(data)\n  if(channel==='auth:configurar')",1);p.write_text(s,encoding='utf-8')
