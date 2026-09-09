const {spawn}=require('node:child_process'),path=require('node:path'),{fixture}=require('./test/fixture.cjs'),{createServer}=require('./index.cjs')
;(async()=>{const db=await fixture(),server=createServer(db);await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
 const env={...process.env,VALENTINA_DATA_MODE:'cloud',VALENTINA_API_URL:`http://127.0.0.1:${server.address().port}`};delete env.ELECTRON_RUN_AS_NODE
 const child=spawn(path.resolve('node_modules/electron/dist/electron.exe'),[path.resolve('scripts/electron-cloud-smoke.cjs')],{env,stdio:'inherit',windowsHide:true})
 const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve)});if(code!==0)throw new Error('Falló Electron con código '+code)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await db.close()}})().catch(e=>{console.error(e.message);process.exitCode=1})
