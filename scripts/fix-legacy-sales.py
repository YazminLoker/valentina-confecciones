from pathlib import Path
p=Path('database.cjs'); s=p.read_text(encoding='utf-8'); s=s.replace("    upgrade('venta_items', [", "    upgrade('venta_items', [\n      ['catalogo_ref', 'TEXT'],"); p.write_text(s,encoding='utf-8')
p=Path('electron-main.cjs');s=p.read_text(encoding='utf-8');start=s.index("  'ventas:obtener'");end=s.index("  'ventas:eliminar'",start) if "  'ventas:eliminar'" in s[start:] else s.index('// ============================================================',s.index("  'ventas:actualizar'",start)); part=s[start:end]
part=part.replace('SELECT *\n        FROM venta_items', 'SELECT *, COALESCE(catalogo_ref, producto_id) AS producto_id\n        FROM venta_items')
part=part.replace('                producto_id,\n', '                producto_id,\n                catalogo_ref,\n')
part=part.replace('?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?', '?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?')
part=part.replace("item.producto_id ||\n                '',", "String(item.producto_id || '').startsWith('lista:') ? null : (item.producto_id || null),\n              String(item.producto_id || '').startsWith('lista:') ? item.producto_id : null,")
part=part.replace("venta.cliente_id ||\n                  '',", "venta.cliente_id || null,").replace("venta.cliente_id ||\n                '',", "venta.cliente_id || null,")
s=s[:start]+part+s[end:];p.write_text(s,encoding='utf-8')
p=Path('scripts/test-database-prices.cjs');s=p.read_text(encoding='utf-8');s=s.replace("const dir = path.resolve('backups/precios-20260907/database-test')", "const dir = path.resolve(process.env.VALENTINA_TEST_DB_DIR || 'backups/precios-20260907/database-test')");p.write_text(s,encoding='utf-8')
