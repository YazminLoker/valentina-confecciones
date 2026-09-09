from pathlib import Path
import json
p=Path('database.cjs');s=p.read_text(encoding='utf-8').replace("  require('./price-seed.cjs').seedPrices(db)","  require('./price-seed.cjs').seedPrices(db)\n  require('./client-links.cjs').linkExistingSales(db)");p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');a=s.index("  'ventas:crear'");b=s.index("  'ventas:eliminar'",a);part=s[a:b];part=part.replace('        venta => {\n',"        venta => {\n          venta.cliente_id = require('./client-links.cjs').resolveSaleClient(db, venta)\n");part=part.replace('      id\n    }','      id,\n      cliente_id: sale.cliente_id\n    }');part=part.replace('      success:\n        true\n    }','      success:\n        true,\n      cliente_id: sale.cliente_id\n    }');s=s[:a]+part+s[b:];s=s.replace('ON v.cliente_id = c.id','ON v.cliente_id = c.id AND v.estado != \'Cancelada\'');p.write_text(s,encoding='utf-8')
p=Path('src/electron.d.ts');s=p.read_text(encoding='utf-8');a=s.index('      ventas: {');s=s[:a]+s[a:].replace('          success: boolean','          success: boolean\n          cliente_id?: number | null');p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8');a=s.index('    async function cargarClientes()');b=s.index('  }, [])',a);s=s[:b]+s[b:].replace('  }, [])','  }, [sales])',1);p.write_text(s,encoding='utf-8')
p=Path('package.json');d=json.loads(p.read_text(encoding='utf-8'));d['build']['files'].append('client-links.cjs');p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=Path('src/components/Sales.tsx');s=p.read_text(encoding='utf-8');s=s.replace("      let savedId =", "      let linkedClientId = form.clientId\n      let savedId =");s=s.replace("        if (\n          !result?.success", "        linkedClientId = result.cliente_id == null ? '' : String(result.cliente_id)\n        if (\n          !result?.success")
s=s.replace("clientId:\n          form.clientId ||\n          '',", "clientId:\n          linkedClientId,")
a=s.index('                    onChange={e =>',s.index('list="clientes-sugeridos"'));b=s.index('                    placeholder=',a)
s=s[:a]+'''                    onChange={e => {
                      const value = e.target.value
                      const matches = clients.filter(c => c.name.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase())
                      const match = matches.find(c => c.contact === form.contact) || (matches.length === 1 ? matches[0] : undefined)
                      setForm(current => ({ ...current, clientName: value, clientId: match?.id || '', contact: match?.contact ?? current.contact }))
                    }}

'''+s[b:]
s=s.replace('contact:\n                            e.target.value','clientId: \'\',\n                          contact:\n                            e.target.value');p.write_text(s,encoding='utf-8')
p=Path('src/components/Clients.tsx');s=p.read_text(encoding='utf-8').replace("['Contacto', detailClient.contact]","['Empresa / Razón social', detailClient.contact]").replace("label: 'Nombre / Razón social', placeholder: 'Empresa SA'", "label: 'Nombre del cliente', placeholder: 'Juan García'").replace("label: 'Persona de contacto', placeholder: 'Juan García'", "label: 'Empresa / Razón social', placeholder: 'Empresa SA'").replace("'Nombre / Razón social',", "'Nombre del cliente',").replace("'Contacto',", "'Empresa / Razón social',");p.write_text(s,encoding='utf-8')
