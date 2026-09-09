const path=require('node:path'),fs=require('node:fs')
if(fs.existsSync('.env'))process.loadEnvFile('.env')
const verification=process.argv.includes('--verify-only'),apiUrl=verification?'https://api-valentina.invalid':process.env.VALENTINA_API_URL
if(!apiUrl)throw new Error('Completá VALENTINA_API_URL con la URL HTTPS del backend antes de generar el EXE definitivo.')
const url=new URL(apiUrl)
if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!verification&&(url.hostname.endsWith('.invalid')||url.hostname==='api.tu-dominio.com'))throw new Error('Usá la dirección HTTPS real del backend, sin credenciales.')
const configPath=path.resolve('cloud/client-config.json');fs.mkdirSync(path.dirname(configPath),{recursive:true});fs.writeFileSync(configPath,JSON.stringify({mode:'cloud',apiUrl:url.toString().replace(/\/$/,'')}))
require('electron-builder').build({config:{electronDist:path.resolve('node_modules/electron/dist'),directories:{output:verification?'release/cloud-verificacion-2.0.0':'release/cloud-cliente-2.0.0'},extraResources:[{from:configPath,to:'client-config.json'}],win:{artifactName:verification?'Valentina-Confecciones-VERIFICACION-${version}.${ext}':'Valentina-Confecciones-Compartido-${version}.${ext}'}}}).catch(e=>{console.error(e);process.exitCode=1})
