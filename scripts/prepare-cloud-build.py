from pathlib import Path
import json
p=Path('package.json');d=json.loads(p.read_text(encoding='utf-8'));d['version']='2.0.0';d['build']['files'].append('remote-client.cjs');d['scripts']['electron:build:cloud']='npm run build && node scripts/build-cloud-installer.cjs';d['scripts']['test:central']='npm test --prefix server';p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=Path('package-lock.json')
if p.exists():
 d=json.loads(p.read_text(encoding='utf-8'));d['version']='2.0.0';d.get('packages',{}).get('',{})['version']='2.0.0';p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=Path('server/.dockerignore');p.write_text(p.read_text(encoding='utf-8')+'\n*.migration.json\n',encoding='utf-8')
seed=json.loads(Path('server/seed.json').read_text(encoding='utf-8'))
lines=["BEGIN;","SET search_path TO valentina;","DO $$ BEGIN IF EXISTS (SELECT 1 FROM migration_runs) OR EXISTS(SELECT 1 FROM ventas) OR EXISTS(SELECT 1 FROM app_migrations WHERE id='cloud-seed-v1') THEN RAISE EXCEPTION 'El destino ya tiene datos o precios. No se cargaron valores iniciales.'; END IF; END $$;"]
def sql(v):
 if v is None:return 'NULL'
 if isinstance(v,(int,float)):return str(v)
 return "'"+str(v).replace("'","''")+"'"
for table,records in seed.items():
 for row in records:lines.append('INSERT INTO '+table+' ('+','.join('"'+k+'"' for k in row)+') VALUES ('+','.join(sql(v) for v in row.values())+') ON CONFLICT DO NOTHING;')
 lines.append("SELECT setval(pg_get_serial_sequence('valentina."+table+"','id'),COALESCE((SELECT MAX(id) FROM "+table+"),1),(SELECT COUNT(*)>0 FROM "+table+"));")
lines+=["INSERT INTO app_migrations(id) VALUES('cloud-seed-v1');","COMMIT;"]
Path('server/seed.sql').write_text('\n'.join(lines)+'\n',encoding='utf-8')
