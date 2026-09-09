from pathlib import Path
p=Path('scripts/build-cloud-installer.cjs');s=p.read_text(encoding='utf-8').replace("extraResources:[{from:'build/icon.ico',to:'assets/icon.ico'},{from:configPath,to:'client-config.json'}]","extraResources:[{from:configPath,to:'client-config.json'}]");p.write_text(s,encoding='utf-8')
