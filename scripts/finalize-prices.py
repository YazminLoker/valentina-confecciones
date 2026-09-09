from pathlib import Path
import json
p=Path('src/components/Sales.tsx'); s=p.read_text(encoding='utf-8').replace('Math.round(', 'moneyRound(').replace('El precio de la prenda se obtiene automáticamente según categoría y material.', 'Usá la lista de precios para elegir la prenda y su personalización exactas.').replace('                  Agregar producto\n', '                  Agregar desde catálogo\n'); p.write_text(s,encoding='utf-8')
for filename in ['package.json','package-lock.json']:
 p=Path(filename); d=json.loads(p.read_text(encoding='utf-8')); d['version']='1.0.2'
 if filename=='package-lock.json': d['packages']['']['version']='1.0.2'
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
