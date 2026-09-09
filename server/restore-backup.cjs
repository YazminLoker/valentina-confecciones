// Restauración controlada: exige una base central nueva y vacía, nunca borra la actual.
const fs=require('node:fs'),{createDatabase}=require('./database.cjs'),{importSnapshot}=require('./import-sqlite.cjs'),{digest}=require('./security.cjs')
async function restoreBackup(db,backup,{dryRun=false}={}){
 if(backup.format!=='valentina-central-v1'||!backup.tables)throw new Error('El archivo no es un respaldo central de Valentina.')
 const payload={tables:backup.tables,schema:{source:'central-backup',createdAt:backup.createdAt}}
 return importSnapshot(db,{format:'valentina-sqlite-v1',...payload,sourceHash:digest(JSON.stringify(payload))},{dryRun})
}
if(require.main===module){const db=createDatabase();restoreBackup(db,JSON.parse(fs.readFileSync(process.argv[2],'utf8')),{dryRun:process.argv.includes('--dry-run')}).then(result=>console.log(JSON.stringify(result))).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.close())}
module.exports={restoreBackup}
