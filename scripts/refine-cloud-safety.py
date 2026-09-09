from pathlib import Path
p=Path('server/schema.sql');s=p.read_text(encoding='utf-8');pos=s.rfind('COMMIT;');s=s[:pos]+'''-- Referential integrity while retaining the original text identifier fields.
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS id_ref text GENERATED ALWAYS AS (id::text) STORED;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS id_ref text GENERATED ALWAYS AS (id::text) STORED;
CREATE UNIQUE INDEX IF NOT EXISTS clientes_id_ref ON clientes(id_ref);
CREATE UNIQUE INDEX IF NOT EXISTS productos_id_ref ON productos(id_ref);
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ventas_cliente_fk' AND connamespace='valentina'::regnamespace) THEN
 ALTER TABLE ventas ADD CONSTRAINT ventas_cliente_fk FOREIGN KEY(cliente_id) REFERENCES clientes(id_ref);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='items_producto_fk' AND connamespace='valentina'::regnamespace) THEN
 ALTER TABLE venta_items ADD CONSTRAINT items_producto_fk FOREIGN KEY(producto_id) REFERENCES productos(id_ref);
 END IF;
END $$;
'''+s[pos:];p.write_text(s,encoding='utf-8')
p=Path('server/import-sqlite.cjs');s=p.read_text(encoding='utf-8').replace("    const keys=Object.keys(record)","    for (const field of table==='ventas'?['cliente_id']:table==='venta_items'?['producto_id']:[]) if(record[field]!=null && record[field]!=='' && Number.isInteger(Number(record[field]))) record[field]=String(Number(record[field]))\n    const keys=Object.keys(record)",1);p.write_text(s,encoding='utf-8')
p=Path('server/service.cjs');s=p.read_text(encoding='utf-8').replace(" if(!p)throw error('Uno de los productos ya no existe.')"," if(!p || delta>0&&!p.activo)throw error('Uno de los productos ya no está disponible.')");p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8').replace("const fs = require('fs')","const fs = require('fs')\nif (!app.isPackaged && fs.existsSync(path.join(__dirname, '.env'))) process.loadEnvFile(path.join(__dirname, '.env'))",1).replace('return { success: true, filePath: target.filePath }','return { success: true, path: target.filePath }');p.write_text(s,encoding='utf-8')
p=Path('src/types.ts');s=p.read_text(encoding='utf-8').replace('export interface Product {','export interface Product {\n  description?: string');p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8').replace('producto => ({','producto => ({\n              description: producto.descripcion || \'\',',1);p.write_text(s,encoding='utf-8')
p=Path('src/components/Products.tsx');s=p.read_text(encoding='utf-8').replace("descripcion:\n          '',","descripcion:\n          products.find(p => p.id === editingId)?.description || '',",1).replace("descripcion:\n                '',","descripcion:\n                product.description || '',",1);p.write_text(s,encoding='utf-8')
p=Path('src/components/Sales.tsx');s=p.read_text(encoding='utf-8').replace('  const savingSaleRef = useRef(false)','  const savingSaleRef = useRef(false)\n  const requestId = useRef(crypto.randomUUID())',1).replace('  function openCreate() {','  function openCreate() {\n    requestId.current = crypto.randomUUID()',1).replace('    sale: Sale\n  ) {','    sale: Sale\n  ) {\n    requestId.current = crypto.randomUUID()',1).replace('    const ventaDB = {','    const ventaDB = {\n      _requestId: requestId.current,',1);p.write_text(s,encoding='utf-8')
p=Path('remote-client.cjs');s=p.read_text(encoding='utf-8').replace('requestId=pending[fingerprint]||randomUUID()','requestId=data?._requestId||pending[fingerprint]||randomUUID()');p.write_text(s,encoding='utf-8')
