from pathlib import Path
p=Path('src/components/Sales.tsx');s=p.read_text(encoding='utf-8');a=s.index('                <SField label="Nombre Empresa">');b=s.index('                {/* VENDEDOR */}',a);part=s[a:b];x=part.index('                    onChange=');y=part.index('                    placeholder=',x);part=part[:x]+'''                    list="empresas-sugeridas"
                    onChange={e => {
                      const value = e.target.value
                      const matches = clients.filter(c => c.contact.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase())
                      const match = matches.find(c => c.name === form.clientName) || (matches.length === 1 ? matches[0] : undefined)
                      setForm(current => ({ ...current, contact: value, clientId: match?.id || '', clientName: match?.name ?? current.clientName }))
                    }}

'''+part[y:];part=part.replace('                </SField>', '<datalist id="empresas-sugeridas">{[...new Set(clients.map(c => c.contact).filter(Boolean))].map(company => <option key={company} value={company} />)}</datalist>\n                </SField>');s=s[:a]+part+s[b:];p.write_text(s,encoding='utf-8')
p=Path('src/components/Reports.tsx');s=p.read_text(encoding='utf-8').replace("import { MONTHLY_DATA } from '../data'",'');s=s.replace('useState(2026)', 'useState(new Date().getFullYear())');needle='  const totalIngresos =';idx=s.index(needle);s=s[:idx]+'''  const reportFinance = finance.filter(f => f.date.startsWith(String(year) + '-'))
  const reportSales = sales.filter(s => s.date.startsWith(String(year) + '-') && s.status !== 'Cancelada')
  const monthlyData = MONTHS.map((mes, index) => {
    const period = `${year}-${String(index + 1).padStart(2, '0')}`
    const entries = reportFinance.filter(f => f.date.startsWith(period))
    const ingresos = entries.filter(f => f.type === 'Ingreso').reduce((sum, f) => sum + f.amount, 0)
    const egresos = entries.filter(f => f.type === 'Egreso').reduce((sum, f) => sum + f.amount, 0)
    return { mes: mes.slice(0, 3), ingresos, egresos, resultado: ingresos - egresos }
  })
'''+s[idx:];s=s.replace('= finance.filter','= reportFinance.filter').replace('= finance.reduce','= reportFinance.reduce').replace('= finance\n','= reportFinance\n');s=s.replace('const reportFinance = reportFinance.filter','const reportFinance = finance.filter');s=s.replace('MONTHLY_DATA','monthlyData').replace('sales.length.toString()', 'reportSales.length.toString()')
a=s.index('  const byClientIngreso =');b=s.index('  const monthBest =',a);s=s[:a]+'''  const byClient = reportSales.reduce<Record<string, number>>((acc, sale) => {
    const id = sale.clientId || `sin-cliente:${sale.clientName}|${sale.contact}`
    acc[id] = (acc[id] || 0) + sale.total
    return acc
  }, {})
  const clientData = Object.entries(byClient).map(([id, value]) => {
    const client = clients.find(c => c.id === id)
    const sale = reportSales.find(s => s.clientId === id || `sin-cliente:${s.clientName}|${s.contact}` === id)
    return { id, name: client ? `${client.name}${client.contact ? ' · ' + client.contact : ''}` : sale?.clientName || 'Consumidor final', value }
  }).sort((a, b) => b.value - a.value).slice(0, 5)

'''+s[b:];s=s.replace('Top ingresos por concepto','Clientes con más compras').replace('<div key={d.name}', '<div key={d.id}');s=s.replace('<option value={2024}>2024</option><option value={2025}>2025</option><option value={2026}>2026</option>',"{[...new Set([new Date().getFullYear(), ...finance.map(f => Number(f.date.slice(0, 4))), ...sales.map(s => Number(s.date.slice(0, 4)))])].filter(Number.isFinite).sort((a,b) => b-a).map(y => <option key={y} value={y}>{y}</option>)}");p.write_text(s,encoding='utf-8')
p=Path('src/components/Clients.tsx');s=p.read_text(encoding='utf-8');s=s.replace('  sales: Sale[]','  sales: Sale[]\n  setSales: React.Dispatch<React.SetStateAction<Sale[]>>');s=s.replace('setClients, sales }: Props','setClients, sales, setSales }: Props');s=s.replace("      setView(\n        'list'", "      if (editingId) setSales(current => current.map(s => s.clientId === editingId ? { ...s, clientName: data.nombre, contact: data.empresa } : s))\n      setView(\n        'list'",1);p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8').replace('            <Clients\n','            <Clients\n              setSales={setSales}\n');p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');a=s.index("  'clientes:actualizar'");b=s.index("  'clientes:eliminar'",a);part=s[a:b];part=part.replace('    const result =\n', '    return db.transaction(() => {\n    const result =\n',1);part=part.replace('    return {\n', "    if (result.changes) db.prepare('UPDATE ventas SET cliente_nombre=?, nombre_empresa=? WHERE cliente_id=?').run(cliente.nombre.trim(), cliente.empresa || '', cliente.id)\n    return {\n",1);part=part.replace('    }\n  }\n)', '    }\n    })()\n  }\n)');s=s[:a]+part+s[b:];p.write_text(s,encoding='utf-8')
