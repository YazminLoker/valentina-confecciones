"""Extract the supplied workbook without changing it. Keep source cells for auditing."""
import json
from pathlib import Path
import openpyxl

source = Path(r'C:\Users\Yazmín\Downloads\COSTOS act.xlsx')
values = openpyxl.load_workbook(source, data_only=True)
formulas = openpyxl.load_workbook(source, data_only=False)
categories = ['REMERAS', 'CHOMBAS', 'CHALECOS', 'CAMPERAS', 'BUZOS', 'GORRAS', 'PANTALONES', 'COQUEROS', 'PRODUCTOS LISOS']
products = {c: [] for c in categories}
prices, provenance = {}, []

def name(value):
    return ' '.join(str(value).replace('NIÑOAL', 'NIÑO AL').replace(',', ', ').split())

def category(product):
    for prefix, cat in [('REMERA', 'REMERAS'), ('CHOMBA', 'CHOMBAS'), ('CHALECO', 'CHALECOS'), ('CAMPERA', 'CAMPERAS'), ('BUZO', 'BUZOS'), ('GORRA', 'GORRAS'), ('PANTAL', 'PANTALONES'), ('BERMUDA', 'PANTALONES'), ('BOMBACHA', 'PANTALONES')]:
        if product.startswith(prefix): return cat
    return 'COQUEROS'

for sheet in values:
    technique = sheet.title.split()[-1]
    for r in range(2 if technique == 'LISO' else 3, sheet.max_row + 1):
        if not sheet.cell(r, 2).value: continue
        product = name(sheet.cell(r, 2).value)
        # The workbook uses these two descriptions for the same one-logo garment.
        if product == 'BUZO CANGURO ADULTO DE ALGODÓN LOGO CORAZÓN':
            product = 'BUZO CANGURO ADULTO DE ALGODÓN 1 LOGO'
        cat = 'PRODUCTOS LISOS' if technique == 'LISO' else category(product)
        if product not in products[cat]: products[cat].append(product)
        for mode, col in ([('UNITARIO', 3)] if technique == 'LISO' else [('MAYORISTA', 3), ('MINORISTA', 8)]):
            cell = sheet.cell(r, col)
            value = cell.value
            assert value is None or isinstance(value, (int, float)), (sheet.title, cell.coordinate, value)
            key = '|'.join([cat, product, technique, mode])
            if value is not None:
                assert key not in prices, key
                prices[key] = str(value)
            final = sheet.cell(r, col + 1)
            formula = formulas[sheet.title][final.coordinate].value
            if isinstance(formula, str) and formula.startswith('=') and value is not None:
                assert abs(final.value - value * 1.21) < .00001, (sheet.title, final.coordinate)
            provenance.append(dict(key=key, sheet=sheet.title, cell=cell.coordinate, value=value, final=final.value, formula=formula))

Path('data/precios-iniciales.json').write_text(json.dumps(dict(categorias=categories, productos=products, precios=prices), ensure_ascii=False, indent=2), encoding='utf-8')
Path('data/precios-fuente.json').write_text(json.dumps(dict(archivo=source.name, celdas=provenance), ensure_ascii=False, indent=2), encoding='utf-8')
for technique in ['BORDADO', 'DTF', 'LISO']:
    entries = [p for p in provenance if ('|' + technique + '|') in p['key']]
    print(technique, 'positive', sum((p['value'] or 0) > 0 for p in entries), 'zero', sum(p['value'] == 0 for p in entries), 'blank', sum(p['value'] is None for p in entries))
