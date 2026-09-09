const fs=require('node:fs'),{Pool,types}=require('pg')
types.setTypeParser(1700,Number)
function createDatabase(env=process.env){
 if(!env.DATABASE_URL)throw new Error('Falta DATABASE_URL en el servidor.')
 const url=new URL(env.DATABASE_URL),local=['localhost','127.0.0.1','::1'].includes(url.hostname)
 for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(key)
 const pool=new Pool({connectionString:url.toString(),max:5,connectionTimeoutMillis:10000,idleTimeoutMillis:30000,ssl:local&&env.ALLOW_LOCAL_DATABASE==='1'?false:{rejectUnauthorized:true,...(env.PGSSLROOTCERT?{ca:fs.readFileSync(env.PGSSLROOTCERT,'utf8')}:{})}})
 async function connect(){const client=await pool.connect();try{await client.query("SET search_path TO valentina; SET statement_timeout TO '20s'");return client}catch(e){client.release();throw e}}
 return {async query(...args){const client=await connect();try{return await client.query(...args)}finally{client.release()}},async transaction(fn){const client=await connect();try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}},close:()=>pool.end()}
}
module.exports={createDatabase}
