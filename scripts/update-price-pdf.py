from pathlib import Path
p=Path('electron-main.cjs'); s=p.read_text(encoding='utf-8')
a=s.index("  'lista-precios:exportar-pdf'"); b=s.index('    const pdfWindow',a); part=s[a:b]
part=part.replace("maximumFractionDigits:\n                0", "maximumFractionDigits:\n                2")
part=part.replace('      value > 0','      value !== null')
part=part.replace('`${category}|${product}|${technique}|${mode}`', "`${category}|${product}|${technique}|${technique === 'LISO' ? 'UNITARIO' : mode}`")
x=part.index('            const rows ='); y=part.index('            return `',x)
# Replace through the end of the rows calculation, not the inner return.
y=part.index('            return `\n              <section>',x)
part=part[:x]+'''            const techniques = category === 'PRODUCTOS LISOS' ? ['LISO'] : ['DTF', 'BORDADO']
            const rows = products.map(product => `<tr><td class="product">${escapeHtml(product)}</td>${techniques.map(technique => {
              const raw = prices[makeKey(category, product, technique)]
              const final = raw === undefined || String(raw).trim() === '' ? null : Math.round(parsePrice(raw) * 1.21 * 100) / 100
              return `<td class="final">${formatPrice(final)}</td>`
            }).join('')}</tr>`).join('')

'''+part[y:]
part=part.replace('<th>DTF</th>\n                      <th>Bordado</th>', "${techniques.map(t => `<th>${t === 'LISO' ? 'Liso unitario' : t}</th>`).join('')}")
part=part.replace('Precio final calculado con IVA del 21%.', 'Precio final por unidad con IVA del 21%. Las prendas personalizadas incluyen la personalización indicada. Lisos: tarifa única. — indica precio sin cargar.')
s=s[:a]+part+s[b:]; p.write_text(s,encoding='utf-8')
