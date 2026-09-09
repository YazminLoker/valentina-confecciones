from pathlib import Path
import sqlite3
out=Path('backups/client-recovery-current');out.mkdir(exist_ok=True)
source=Path.home()/'AppData/Roaming/valentina-confecciones-desktop/valentina-confecciones.db'
with sqlite3.connect(source.as_uri()+'?mode=ro',uri=True) as src,sqlite3.connect(out/'valentina-confecciones.db') as dst: src.backup(dst)
p=Path('src/components/Sales.tsx');s=p.read_text(encoding='utf-8');s=s.replace('{[...new Set([...paymentMethods,', '<option value="">Seleccionar medio de pago</option>\n{[...new Set([...paymentMethods,',1);p.write_text(s,encoding='utf-8')
