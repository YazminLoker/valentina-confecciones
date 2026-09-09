from pathlib import Path
p=Path('src/components/Finance.tsx');s=p.read_text(encoding='utf-8');s=s.replace('useState, useMemo','useState, useMemo, useEffect').replace("import { EXPENSE_CATEGORIES, PAY_METHODS } from '../data'", "import SharedOptions, { useSharedOptions, OPTIONS_EVENT } from './SharedOptions'")
s=s.replace("category: 'Pago cliente'", "category: ''").replace('payMethod: PAY_METHODS[0]', "payMethod: ''")
s=s.replace("  const [tab,", "  const { names: categories } = useSharedOptions('categoriasMovimientos')\n  const { names: paymentMethods } = useSharedOptions('metodosPago')\n  const [tab,",1)
s=s.replace("  const filtered =", """  useEffect(() => {
    const changed = (event: Event) => {
      const { group, oldName, newName } = (event as CustomEvent).detail || {}
      if (!oldName) return
      setForm(f => ({ ...f, category: group === 'categoriasMovimientos' && f.category === oldName ? newName : f.category, payMethod: group === 'metodosPago' && f.payMethod === oldName ? newName : f.payMethod }))
      if (group === 'categoriasMovimientos') setFilterCat(c => c === oldName ? newName : c)
      if (group === 'metodosPago') setFilterPay(c => c === oldName ? newName : c)
    }
    window.addEventListener(OPTIONS_EVENT, changed)
    return () => window.removeEventListener(OPTIONS_EVENT, changed)
  }, [])
  const managers = <div><SharedOptions group="categoriasMovimientos"/><SharedOptions group="metodosPago"/></div>
  const filtered =""",1)
s=s.replace("category: type === 'Egreso' ? EXPENSE_CATEGORIES[1] : 'Pago cliente'", "category: categories[0] || '', payMethod: paymentMethods[0] || ''")
s=s.replace("  const categories = tab === 'Ingreso' ? ['Pago cliente'] : EXPENSE_CATEGORIES.filter(c => c !== 'Pago cliente')",'')
s=s.replace("category: t === 'Egreso' ? EXPENSE_CATEGORIES[1] : 'Pago cliente'",'category: f.category')
s=s.replace('{categories.map(c =>', '<option value="">Seleccionar categoría</option>{categories.map(c =>',1)
s=s.replace('{PAY_METHODS.map(p =>','<option value="">Seleccionar medio</option>{paymentMethods.map(p =>',1)
s=s.replace("(tab === 'Ingreso' ? ['Pago cliente'] : EXPENSE_CATEGORIES.filter(c => c !== 'Pago cliente'))", '[...new Set([...categories, ...finance.map(f => f.category)])]')
s=s.replace('PAY_METHODS.map', '[...new Set([...paymentMethods, ...finance.map(f => f.payMethod)])].map')
s=s.replace('<div className="p-6 overflow-y-auto h-full max-w-xl mx-auto">','<div className="p-6 overflow-y-auto h-full max-w-xl mx-auto">{managers}')
s=s.replace('<div className="p-6 overflow-y-auto h-full">','<div className="p-6 overflow-y-auto h-full">{managers}')
p.write_text(s,encoding='utf-8')
p=Path('src/components/Sales.tsx');s=p.read_text(encoding='utf-8');s="import SharedOptions, { useSharedOptions } from './SharedOptions'\n"+s
start=s.index('const PAYMENT_METHODS = [');end=s.index('\n]',start)+2;s=s[:start]+s[end:];s=s.replace('payMethod: PAYMENT_METHODS[0]',"payMethod: ''")
s=s.replace("  const [view, setView]", "  const { names: paymentMethods } = useSharedOptions('metodosPago')\n  const [view, setView]",1)
s=s.replace('...EMPTY_SALE,\n','...EMPTY_SALE,\n      payMethod: paymentMethods[0] || \'\',\n',1)
s=s.replace('PAYMENT_METHODS[0]', "(paymentMethods[0] || '')")
s=s.replace('{PAYMENT_METHODS.map(', '{[...new Set([...paymentMethods, ...(form.payMethod ? [form.payMethod] : [])])].map(')
s=s.replace('Método de pago\n','Método de pago\n',1)
# Place the manager next to the actual payment selector.
needle='{[...new Set([...paymentMethods';pos=s.index(needle);selectend=s.index('</select>',pos)+len('</select>');s=s[:selectend]+'\n<SharedOptions group="metodosPago"/>'+s[selectend:]
p.write_text(s,encoding='utf-8')
p=Path('src/App.tsx');s=p.read_text(encoding='utf-8');s=s.replace('export default function App() {',"""export default function App() {
  const [optionsRevision, setOptionsRevision] = useState(0)
  useEffect(() => {
    const refresh = () => setOptionsRevision(r => r + 1)
    window.addEventListener('shared-options-changed', refresh)
    return () => window.removeEventListener('shared-options-changed', refresh)
  }, [])
""")
for call in ['cargarMovimientos()','cargarVentas()']:
 pos=s.index('    '+call+'\n'); end=s.index('}, [])',pos);s=s[:end]+s[end:].replace('}, [])','}, [optionsRevision])',1)
p.write_text(s,encoding='utf-8')
