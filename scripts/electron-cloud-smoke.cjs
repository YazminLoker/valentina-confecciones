const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const isolated=path.resolve('backups/electron-cloud-smoke-'+Date.now());fs.mkdirSync(isolated,{recursive:true})
const setPath=app.setPath.bind(app);app.setPath=(name,value)=>setPath(name,name==='userData'?isolated:value)
BrowserWindow.prototype.show=function(){}
BrowserWindow.prototype.loadURL=function(){return this.loadFile(path.resolve('dist/index.html'))}
let tested=false
app.on('browser-window-created',(event,win)=>{
 win.webContents.once('did-finish-load',async()=>{if(tested)return;tested=true;try{
 const result=await win.webContents.executeJavaScript(`(async()=>{
  const config=await window.electronAPI.sync.config();
  const user=await window.electronAPI.auth.ingresar({email:'admin@example.test',password:'solo-para-pruebas-123'});
  const created=await window.electronAPI.productos.crear({nombre:'Smoke Electron',stock:3,precio_sin_iva:10,iva_porcentaje:21,precio_con_iva:12.1});
  const products=await window.electronAPI.productos.obtener();
  const shared=await window.electronAPI.sync.estado();
  await window.electronAPI.auth.salir();
  return {config,user,created,products,shared};
 })()`)
 assert.equal(result.config.mode,'cloud');assert(result.created.success);assert(result.products.some(p=>p.nombre==='Smoke Electron'));assert(result.shared.database_id);assert(!fs.existsSync(path.join(isolated,'valentina-confecciones.db')))
 console.log('PASS: Electron real, preload, login, IPC remoto, CRUD y SQLite no inicializado en modo central.');app.exit(0)
 }catch(e){console.error(e);app.exit(1)}})
})
setTimeout(()=>{console.error('Timeout en la prueba de Electron');app.exit(1)},40000).unref()
require('../electron-main.cjs')
