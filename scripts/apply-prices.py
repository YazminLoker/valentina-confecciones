from pathlib import Path
import json
p=Path('database.cjs'); s=p.read_text(encoding='utf-8'); s=s.replace('  insertInitialData()', "  insertInitialData()\n  require('./price-seed.cjs').seedPrices(db)",1); p.write_text(s,encoding='utf-8')
p=Path('package.json'); d=json.loads(p.read_text(encoding='utf-8')); d['build']['files'] += ['price-seed.cjs','data/precios-iniciales.json']; p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=Path('src/components/PriceList.tsx'); s=p.read_text(encoding='utf-8'); start=s.index('const INITIAL_CATS'); end=s.index('function makeKey'); s=s[:start]+"import initialPrices from '../../data/precios-iniciales.json'\nconst INITIAL_CATS = initialPrices.categorias\nconst INITIAL_PRODUCTS: Record<string, string[]> = initialPrices.productos\n\n"+s[end:]; s=s.replace("type Technique = 'DTF' | 'BORDADO'", "type Technique = 'DTF' | 'BORDADO' | 'LISO'")
s=s.replace('${technique}|${mode}', "${technique}|${technique === 'LISO' ? 'UNITARIO' : mode}")
s=s.replace('maximumFractionDigits: 0','maximumFractionDigits: 2'); s=s.replace("  if (!n) return ''", "  if (!raw.trim()) return ''")
s=s.replace("Math.round(\n    parsePrice(raw) *\n      1.21\n  )", "Math.round(parsePrice(raw) * 1.21 * 100) / 100")
s=s.replace("useState<PriceMode>('MINORISTA')", "useState<PriceMode>('MAYORISTA')")
s=s.replace('useState<Record<PriceKey, string>>({})', 'useState<Record<PriceKey, string>>(initialPrices.precios)')
s=s.replace('  const products = productsByCat[cat] ?? []', "  const isPlain = cat === 'PRODUCTOS LISOS'\n  const techniques: Technique[] = isPlain ? ['LISO'] : ['DTF', 'BORDADO']\n  const products = productsByCat[cat] ?? []")
s=s.replace("const filledCount = products.reduce((acc, p) => acc + (getPrice(p, 'DTF') ? 1 : 0) + (getPrice(p, 'BORDADO') ? 1 : 0), 0)", "const filledCount = products.reduce((acc, p) => acc + techniques.filter(t => getPrice(p, t) !== '').length, 0)")
s=s.replace('const totalFields = products.length * 2','const totalFields = products.length * techniques.length')
s=s.replace("{(['MINORISTA', 'MAYORISTA'] as PriceMode[]).map(m => (", "{isPlain ? <span className=\"px-4 py-2 text-sm font-semibold text-purple-700\">LISOS · PRECIO UNITARIO</span> : (['MINORISTA', 'MAYORISTA'] as PriceMode[]).map(m => (")
start=s.index('                    <th colSpan={2}'); end=s.index('                    {editMode && <th',start)
s=s[:start]+"                    {techniques.map(t => <th key={t} colSpan={2} style={thStyle('center', false, false)}>{t === 'LISO' ? 'SIN PERSONALIZACIÓN' : t}</th>)}\n"+s[end:]
start=s.index("                    <th style={subThStyle"); end=s.index('                  </tr>',start)
s=s[:start]+"                    {techniques.map(t => <Fragment key={t}><th style={subThStyle('#F5F3FF', '#8B5CF6')}>PRECIO LISTA</th><th style={subThStyle('#F5F3FF', '#6D28D9')}>FINAL CON IVA 21%</th></Fragment>)}\n"+s[end:]
start=s.index('                        {/* DTF */}'); end=s.index('                        {/* Actions',start)
s=s[:start]+'''                        {techniques.map((technique, ti) => {
                          const key = makeKey(cat, product, technique, mode)
                          return <PriceCell key={key} value={prices[key] ?? ''} isEditing={editingCell === key}
                            editVal={editingCell === key ? editCellVal : ''} technique={technique} isLast={isLast}
                            isLastCol={!editMode && ti === techniques.length - 1} allowClear={editMode}
                            onEditValChange={setEditCellVal} onStartEdit={() => startEditCell(product, technique)}
                            onCommit={() => commitCell(product, technique)} onKeyDown={e => handleCellKey(e, product, technique)}
                            onClear={() => clearPrice(product, technique)} />
                        })}

'''+s[end:]
s=s.replace('useState, useCallback, useEffect','useState, useCallback, useEffect, Fragment'); s=s.replace('colSpan={editMode ? 6 : 5}', 'colSpan={1 + techniques.length * 2 + (editMode ? 1 : 0)}')
s=s.replace('— cargar —', 'Sin precio · cargar'); s=s.replace('autoFocus type="number" min={0}', 'autoFocus type="number" min={0} step="0.01"')
s=s.replace('{(isEditing ? editingFinalPrice : finalPrice) ? (', "{(isEditing ? editVal : value).trim() !== '' ? (")
s=s.replace('      {/* ── Top controls ── */}', '      <p className="px-6 pt-3 text-xs text-purple-800">Precios por unidad. Bordado y DTF incluyen la prenda y la personalización indicada. Lisos tiene una tarifa única. Los importes en cero se muestran tal como fueron cargados.</p>\n      {/* ── Top controls ── */}')
p.write_text(s,encoding='utf-8')
