from pathlib import Path
p=Path('shared-options.cjs');s=p.read_text(encoding='utf-8');pos=s.index('  db.transaction(() => {');s=s[:pos]+'''  if (!db.prepare('PRAGMA table_info(categorias_movimientos)').all().some(c => c.name === 'origen')) db.exec('ALTER TABLE categorias_movimientos ADD COLUMN origen TEXT')
  db.transaction(() => {
    if (!db.prepare("SELECT id FROM categorias_movimientos WHERE origen='ventas'").get()) {
      db.prepare("INSERT OR IGNORE INTO categorias_movimientos(nombre) VALUES ('Ventas')").run()
      db.prepare("UPDATE categorias_movimientos SET origen='ventas' WHERE nombre='Ventas'").run()
    }
  })()
'''+s[pos:];p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');s=s.replace('  BrowserWindow,','  BrowserWindow,\n  Menu,',1).replace('function createWindow() {','function createWindow() {\n  Menu.setApplicationMenu(null)',1)
a=s.index('    return db',s.index("'movimientos:obtener'"));b=s.index('\n  }\n)',a)
s=s[:a]+'''    return db.prepare(`
      SELECT CAST(id AS TEXT) AS id, fecha, tipo, concepto, categoria, metodo_pago, monto, descripcion, NULL AS venta_id
      FROM movimientos
      UNION ALL
      SELECT 'venta:' || id, fecha, 'Ingreso',
        'Venta #' || id || ' · ' || COALESCE(NULLIF(cliente_nombre, ''), 'Consumidor final') ||
        CASE WHEN COALESCE(nombre_empresa, '') <> '' THEN ' · ' || nombre_empresa ELSE '' END,
        COALESCE((SELECT nombre FROM categorias_movimientos WHERE origen='ventas' LIMIT 1), 'Ventas'),
        COALESCE(metodo_pago, ''), COALESCE(total, 0),
        'Importe total de venta. Anticipo: ' || COALESCE(anticipo, 0) || '. Saldo pendiente: ' || COALESCE(deuda, 0), id
      FROM ventas WHERE COALESCE(estado, '') <> 'Cancelada'
      ORDER BY fecha DESC, id DESC
    `).all()'''+s[b:]
p.write_text(s,encoding='utf-8')
p=Path('src/types.ts');s=p.read_text(encoding='utf-8').replace('export interface FinanceEntry {','export interface FinanceEntry {\n  saleId?: string');p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8');a=s.index('const movimientosFormateados:');pos=s.index('movimiento => ({',a)+len('movimiento => ({');s=s[:pos]+"\n              saleId: movimiento.venta_id == null ? undefined : String(movimiento.venta_id),"+s[pos:];pos=s.index('}, [optionsRevision])',a);s=s[:pos]+s[pos:].replace('}, [optionsRevision])','}, [optionsRevision, sales])',1);p.write_text(s,encoding='utf-8')
p=Path('src/components/Finance.tsx');s=p.read_text(encoding='utf-8');s=s.replace('                  <button onClick={() => openEdit(f)}', '''                  {f.saleId ? <span className="text-xs text-violet-600" title="Este ingreso se actualiza al editar, cancelar o eliminar la venta en Ventas.">Desde Ventas</span> : <>
                  <button onClick={() => openEdit(f)}''');needle='                    <Trash2 size={12} />\n                  </button>';s=s.replace(needle,needle+'\n                  </>}');s=s.replace('      {/* Summary cards */}', '      <p className="text-sm text-violet-600 mb-4">Los ingresos incluyen el total de las ventas. Sus saldos pendientes se consultan en Ventas. Los ingresos automáticos se modifican desde la venta original.</p>\n      {/* Summary cards */}');p.write_text(s,encoding='utf-8')
p=Path('src/components/Dashboard.tsx');s=p.read_text(encoding='utf-8').replace("import { MONTHLY_DATA } from '../data'",'');s=s.replace('export default function Dashboard({ sales, finance }: Props)', 'export default function Dashboard({ sales: allSales, finance: allFinance }: Props)');pos=s.index('  const totalIngresos');s=s[:pos]+'''  const now = new Date()
  const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (period === 'Esta semana') start.setDate(start.getDate() - (start.getDay() + 6) % 7)
  if (period === 'Este mes') start.setDate(1)
  if (period === 'Este año') start.setMonth(0, 1)
  const inPeriod = (date: string) => date >= localDate(start) && date <= localDate(now)
  const periodSales = allSales.filter(s => inPeriod(s.date))
  const sales = periodSales.filter(s => s.status !== 'Cancelada')
  const finance = allFinance.filter(f => inPeriod(f.date))
  const monthlyData = Array.from({ length: 12 }, (_, month) => {
    const prefix = `${now.getFullYear()}-${String(month + 1).padStart(2, '0')}`
    const entries = allFinance.filter(f => f.date.startsWith(prefix))
    const ingresos = entries.filter(f => f.type === 'Ingreso').reduce((sum, f) => sum + f.amount, 0)
    const egresos = entries.filter(f => f.type === 'Egreso').reduce((sum, f) => sum + f.amount, 0)
    return { mes: new Date(now.getFullYear(), month, 1).toLocaleDateString('es-AR', { month: 'short' }), ingresos, egresos, resultado: ingresos - egresos }
  })
'''+s[pos:];s=s.replace("sales.filter(s => s.status === 'Cancelada')","periodSales.filter(s => s.status === 'Cancelada')").replace('MONTHLY_DATA','monthlyData');p.write_text(s,encoding='utf-8')
